from drf_spectacular.utils import extend_schema, OpenApiTypes
from io import BytesIO

import qrcode
from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from notifications.models import Message
from notifications.service import notify
from payments.models import Payment, Payout
from reviews.models import Review
from vehicles.models import Vehicle

from .models import Booking
from .pricing import dates, quote


@extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
@api_view(["POST"])
@permission_classes([AllowAny])
def estimate(r, pk):
    return Response(quote(get_object_or_404(Vehicle, pk=pk, status="Approved"), r.data))


def summary(b):
    v = b.vehicle
    return dict(
        id=b.id,
        title=str(v),
        vehicle=v.id,
        city=v.city,
        owner=v.owner_id,
        renter=b.renter_id,
        name=b.renter.first_name,
        start=b.start,
        end=b.end,
        status=b.status,
        bill=b.bill,
        options=b.options,
        refund=b.refund,
        payout=b.payout.amount if hasattr(b, "payout") else None,
        review=(
            {
                "stars": b.review.stars,
                "comment": b.review.comment,
                "reply": b.review.reply,
            }
            if hasattr(b, "review")
            else None
        ),
        messages=[dict(sender=m.sender_id, text=m.text) for m in b.messages.all()],
    )


@extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
@api_view(["GET", "POST"])
@transaction.atomic
def trips(r):
    u = r.user
    d = r.data
    if r.method == "GET":
        return Response(
            [
                summary(b)
                for b in Booking.objects.filter(Q(renter=u) | Q(vehicle__owner=u))
                .select_related("vehicle", "review", "payout", "renter")
                .prefetch_related("messages")
                .order_by("-id")
            ]
        )
    v = get_object_or_404(
        Vehicle.objects.select_for_update(), pk=d.get("vehicle"), status="Approved"
    )
    if v.owner_id == u.id or not u.approved or not d.get("terms"):
        raise ValidationError(
            "Use a verified driver account and accept the terms to book another host’s vehicle."
        )
    bill = quote(v, d)
    a, b = dates(d)
    method = d.get("method")
    if method not in ["Card", "UPI", "Netbanking", "Wallet"]:
        raise ValidationError("Select a payment method.")
    if d.get("fail"):
        Payment.objects.create(amount=bill["Total"], method=method, success=False)
        return Response({"detail": "Demo payment declined. Try again."}, status=402)
    trip = Booking.objects.create(
        vehicle=v,
        renter=u,
        start=a,
        end=b,
        bill=bill,
        options={
            k: d[k]
            for k in ["delivery", "address", "extras", "promo", "driver"]
            if k in d
        },
        status="Confirmed" if v.instant else "Pending",
    )
    Payment.objects.create(booking=trip, amount=bill["Total"], method=method)
    for person in [u, v.owner]:
        notify(person, f"Veyra #{trip.id} · {v} · {trip.status}")
    return Response({"id": trip.id}, status=201)


@extend_schema(
    methods=["GET"], operation_id="booking_invoice", responses=OpenApiTypes.BINARY
)
@extend_schema(
    methods=["POST"],
    operation_id="booking_action",
    request=OpenApiTypes.OBJECT,
    responses=OpenApiTypes.OBJECT,
)
@api_view(["GET", "POST"])
@transaction.atomic
def event(r, pk, action):
    u = r.user
    d = r.data
    obj = get_object_or_404(
        Booking.objects.filter(Q(renter=u) | Q(vehicle__owner=u)), pk=pk
    )
    v = Vehicle.objects.select_for_update().get(pk=obj.vehicle_id)
    b = Booking.objects.select_for_update().get(pk=pk)
    host = u.id == v.owner_id
    if r.method == "GET":
        if action != "invoice":
            return Response(status=405)
        out = BytesIO()
        pdf = Canvas(out)
        pdf.setFont("Times-Roman", 26)
        pdf.drawString(55, 770, "V E Y R A    /    Demo receipt")
        pdf.setFont("Helvetica", 12)
        for i, x in enumerate(
            [
                f"Booking #{pk}    {v}",
                str(b.start) + " to " + str(b.end),
                *[f"{k}: INR {p}" for k, p in b.bill.items()],
                f"{b.status}   Refund: INR {b.refund}",
                str(
                    b.payment_set.first().transaction
                    if b.payment_set.exists()
                    else "Demo"
                ),
            ]
        ):
            pdf.drawString(55, 710 - i * 25, x)
        pdf.drawImage(
            ImageReader(qrcode.make(f"VEYRA-{pk}").get_image()), 50, 100, 150, 150
        )
        pdf.save()
        out.seek(0)
        return FileResponse(out, as_attachment=True, filename=f"Veyra-{pk}.pdf")
    text = str(d.get("text", "")).strip()
    if action == "message" and text:
        Message.objects.create(booking=b, sender=u, text=text)
    elif (
        action == "review"
        and not host
        and b.status == "Completed"
        and text
        and not hasattr(b, "review")
        and all(d.get(k) in range(1, 6) for k in ["stars", "owner_rating"])
    ):
        Review.objects.create(
            booking=b, stars=d["stars"], owner_rating=d["owner_rating"], comment=text
        )
    elif action == "reply" and host and hasattr(b, "review") and text:
        b.review.reply = text
        b.review.save()
    elif action == "cancel" and not host and b.status in ["Pending", "Confirmed"]:
        b.refund = (
            b.bill["Total"]
            if b.status == "Pending"
            or (b.start - timezone.now()).total_seconds() >= 86400
            else b.bill["Total"] - round((b.bill["Total"] - v.deposit) * 0.5)
        )
        b.status = "Cancelled"
    elif (
        action == "modify"
        and not host
        and b.status in ["Pending", "Confirmed", "Active"]
    ):
        if b.status == "Active":
            a, end = dates(d)
            if end <= b.end:
                raise ValidationError("Choose a later return.")
            from .pricing import LIVE

            if (
                v.trips.filter(status__in=LIVE, start__lt=end, end__gt=b.end)
                .exclude(pk=pk)
                .exists()
            ):
                raise ValidationError("Already reserved.")
            extra = quote(v, {"start": b.end.isoformat(), "end": end.isoformat()}, pk)
            delta = extra["Total"] - extra["Deposit"]
            b.bill["Extension"] = b.bill.get("Extension", 0) + delta
            b.bill["Total"] += delta
            b.end = end
        else:
            bill = quote(
                v, {**b.options, **{"start": d.get("start"), "end": d.get("end")}}, pk
            )
            delta = bill["Total"] - b.bill["Total"]
            b.bill = bill
            b.start, b.end = dates(d)
        Payment.objects.create(booking=b, amount=delta, method="Demo adjustment")
    elif host and (b.status, action) in [
        ("Pending", "Confirmed"),
        ("Pending", "Rejected"),
        ("Confirmed", "Active"),
        ("Active", "Completed"),
    ]:
        b.status = action
        if action == "Rejected":
            b.refund = b.bill["Total"]
        if action == "Completed":
            b.refund = b.bill["Deposit"]
            Payout.objects.create(
                booking=b,
                amount=round(
                    (b.bill["Total"] - b.refund - b.bill["GST"])
                    * (100 - settings.COMMISSION)
                    / 100
                ),
            )
    else:
        raise ValidationError("This action is unavailable.")
    b.save()
    notify(b.renter if host else v.owner, f"Booking #{pk} · {action}")
    return Response(summary(b))
