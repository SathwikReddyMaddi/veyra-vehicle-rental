from datetime import datetime, timedelta
from math import ceil

from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Promo

LIVE = ["Pending", "Confirmed", "Active"]
EXTRAS = {
    "Helmet": 100,
    "Child seat": 300,
    "GPS": 200,
    "Extra km": 600,
    "Insurance": 450,
}


def dates(d):
    try:
        a, b = [datetime.fromisoformat(d[k]) for k in ("start", "end")]
        return tuple(
            timezone.localtime(x) if x.tzinfo else timezone.make_aware(x)
            for x in (a, b)
        )
    except (KeyError, ValueError, TypeError):
        raise ValidationError("Choose both dates and times.")


def quote(v, d, exclude=None):
    a, b = dates(d)
    hours = ceil((b - a).total_seconds() / 3600)
    if a < timezone.now() or b - a < timedelta(hours=2) or hours > 2160:
        raise ValidationError("Choose a future trip of 2 hours to 90 days.")
    if (
        v.trips.filter(status__in=LIVE, start__lt=b, end__gt=a)
        .exclude(pk=exclude)
        .exists()
    ):
        raise ValidationError("These dates are already reserved.")
    if any(
        (a + timedelta(days=i)).date().isoformat() in v.blocked
        for i in range(((b - timedelta(microseconds=1)).date() - a.date()).days + 1)
    ):
        raise ValidationError("The owner has blocked these dates.")
    base = weekend = 0
    for i in range(0, hours, 24):
        rate = min(v.daily, v.hourly * min(hours - i, 24))
        base += rate
        if (a + timedelta(hours=i)).weekday() >= 5:
            weekend += round(rate * 0.15)
    if d.get("delivery") and (not v.delivery or not d.get("address")):
        raise ValidationError("Choose available delivery and enter an address.")
    discount = max(
        0,
        (
            (
                base
                - v.weekly * (hours // 168)
                - min(v.daily * ceil((hours % 168) / 24), base)
            )
            if hours >= 168
            else 0
        ),
        round(base * 0.1) if hours >= 168 else 0,
    )
    bill = {
        "Rental": base,
        "Weekend": weekend,
        "Long stay": -discount,
        "Delivery": 500 if d.get("delivery") else 0,
        **{k: p for k, p in EXTRAS.items() if k in d.get("extras", [])},
    }
    if d.get("promo"):
        promo = Promo.objects.filter(code=d["promo"].upper()).first()
        if not promo:
            raise ValidationError("Invalid promo code.")
        bill["Promo"] = -round(sum(bill.values()) * min(100, promo.percent) / 100)
    bill["GST"] = round(sum(bill.values()) * 0.18)
    bill["Deposit"] = v.deposit
    bill["Total"] = sum(bill.values())
    return bill
