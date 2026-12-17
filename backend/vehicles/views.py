from datetime import timedelta

from django.db import transaction
from django.db.models import Avg, Count
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import serializers as s
from rest_framework import viewsets
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from bookings.pricing import LIVE, dates
from notifications.service import notify
from reviews.models import Review

from .models import Photo, Vehicle


class Listing(s.ModelSerializer):
    images = s.SerializerMethodField()
    host = s.CharField(source="owner.first_name", read_only=True)
    rating = s.FloatField(read_only=True)
    popularity = s.IntegerField(read_only=True)

    class Meta:
        model = Vehicle
        fields = "id owner host status reason registration kind brand model city fuel transmission category year seats daily hourly weekly deposit instant delivery details blocked images rating popularity rc insurance puc".split()
        read_only_fields = "owner status reason".split()
        extra_kwargs = {
            k: {"write_only": True} for k in ["registration", "rc", "insurance", "puc"]
        }

    def get_images(self, v) -> list[str]:
        return [p.image.url if p.image else p.url for p in v.photos.all()]

    def validate(self, d):
        if "details" in d and (
            not isinstance(d["details"], dict)
            or any(
                not isinstance(value, (str, int, float))
                for value in d["details"].values()
            )
        ):
            raise s.ValidationError("Use text or numbers for vehicle details.")
        if "blocked" in d and not isinstance(d["blocked"], list):
            raise s.ValidationError("Provide blocked dates as a list.")
        if any(d.get(k, 1) < 1 for k in ["daily", "weekly", "hourly", "seats"]):
            raise s.ValidationError("Rates and seats must be positive.")
        if "blocked" in d:
            from datetime import date

            try:
                for x in d["blocked"]:
                    date.fromisoformat(x)
            except (ValueError, TypeError):
                raise s.ValidationError("Use YYYY-MM-DD for blocked dates.")
        return d


class Fleet(viewsets.ModelViewSet):
    serializer_class = Listing
    filter_backends = [DjangoFilterBackend]
    filterset_fields = (
        "kind brand city category fuel transmission seats year instant delivery".split()
    )
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        return (
            [AllowAny()] if self.action in ("list", "retrieve") else [IsAuthenticated()]
        )

    def get_queryset(self):
        r = self.request
        d = r.query_params
        q = (
            Vehicle.objects.select_related("owner")
            .prefetch_related("photos")
            .annotate(rating=Avg("trips__review__stars"), popularity=Count("trips"))
            .order_by("pk")
        )
        if self.action not in ("list", "retrieve") or d.get("mine"):
            return q.filter(owner=r.user) if r.user.is_authenticated else q.none()
        q = q.filter(status="Approved")
        if d.get("start") and d.get("end"):
            a, b = dates(d)
            if not a < b <= a + timedelta(days=90):
                raise s.ValidationError("Select a valid date range.")
            busy = q.filter(
                trips__status__in=LIVE, trips__start__lt=b, trips__end__gt=a
            ).values("pk")
            days = {
                (a + timedelta(days=i)).date().isoformat()
                for i in range(
                    ((b - timedelta(microseconds=1)).date() - a.date()).days + 1
                )
            }
            q = q.exclude(pk__in=busy).exclude(
                pk__in=[
                    pk
                    for pk, blocks in q.values_list("id", "blocked")
                    if days.intersection(blocks)
                ]
            )
        return q

    def retrieve(self, r, *args, **kwargs):
        v = self.get_object()
        return Response(
            {
                **Listing(v).data,
                "busy": list(
                    v.trips.filter(status__in=LIVE, end__gte=timezone.now()).values(
                        "start", "end"
                    )
                ),
                "reviews": list(
                    Review.objects.filter(booking__vehicle=v).values(
                        "stars",
                        "comment",
                        "reply",
                        "owner_rating",
                        "booking__renter__first_name",
                    )
                ),
            }
        )

    @transaction.atomic
    def perform_create(self, form):
        files = self.request.FILES
        if len(files.getlist("photos")) < 3 or not all(
            k in files for k in ["rc", "insurance", "puc"]
        ):
            raise s.ValidationError("Add three photos and all three documents.")
        photos = [s.ImageField().run_validation(f) for f in files.getlist("photos")]
        v = form.save(owner=self.request.user)
        for photo in photos:
            Photo.objects.create(vehicle=v, image=photo)
        notify(v.owner, f"{v} submitted for review.")

    def perform_update(self, form):
        pause = self.request.data.get("pause")
        form.save(status="Paused" if pause else "Pending", reason="")

    def perform_destroy(self, v):
        if v.trips.exists():
            raise s.ValidationError("This vehicle has trip history. Pause it instead.")
        v.delete()
