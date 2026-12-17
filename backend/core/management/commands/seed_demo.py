import json
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from accounts.models import User
from bookings.models import Booking, Promo
from payments.models import Payment, Payout
from reviews.models import Review
from support.models import Content
from vehicles.models import Photo, Vehicle


class Command(BaseCommand):
    def handle(self, **kw):
        if not (settings.DEBUG or settings.SEED_DEMO):
            raise CommandError("Local demo only")
        if not settings.DEMO_PASSWORD:
            raise CommandError("Set DEMO_PASSWORD in your local environment.")
        for i, name in enumerate(
            "Admin Arjun Meera Karan Neha Kabir Aditi Tara Vikram Anika".split()
        ):
            if i == 0 and not settings.DEBUG:
                continue
            email = (
                "admin" if i == 0 else f"owner{i}" if i < 7 else f"rider{i-6}"
            ) + "@veyra.test"
            if not User.objects.filter(email=email).exists():
                User.objects.create_user(
                    email,
                    settings.DEMO_PASSWORD,
                    first_name=name,
                    is_staff=i == 0,
                    is_superuser=i == 0,
                    verified=True,
                    approved=True,
                    licence="DEMO",
                    phone="9000000000",
                )
        cities = "Bengaluru Mumbai Delhi Goa Hyderabad Pune Chennai Jaipur".split()
        urls = json.loads((settings.BASE_DIR / "images.json").read_text())

        def content(kind, title, body=""):
            Content.objects.get_or_create(
                kind=kind, title=title, defaults={"body": body}
            )

        for x in cities:
            content("City", x)
        for (
            x
        ) in "SUV Sedan Hatchback Luxury Sports Scooter Cruiser Adventure Electric".split():
            content("Category", x)
        content("Banner", "A better way to get away")
        content(
            "FAQ",
            "What do I need to drive?",
            "Add a valid driving licence in your profile. Our team checks it before your first reservation.",
        )
        content(
            "FAQ",
            "Can my host deliver?",
            "Look for delivery in the filters. Doorstep delivery costs ₹500 per booking.",
        )
        content(
            "FAQ",
            "When do I get my deposit back?",
            "The refundable deposit is released at trip completion.",
        )
        Promo.objects.get_or_create(code="DRIVE10", defaults={"percent": 10})
        fleet = [
            ("BMW_3_Series", "BMW", "3 Series", "Luxury", 7500),
            ("Royal_Enfield_Classic", "Royal Enfield", "Classic 350", "Cruiser", 1250),
            ("Mahindra_Thar", "Mahindra", "Thar", "SUV", 4200),
            ("Toyota_Fortuner", "Toyota", "Fortuner", "SUV", 5600),
            (
                "Royal_Enfield_Himalayan",
                "Royal Enfield",
                "Himalayan",
                "Adventure",
                1600,
            ),
            ("Suzuki_Swift", "Suzuki", "Swift", "Hatchback", 1800),
            ("KTM_390_series", "KTM", "Duke 390", "Sports", 1400),
            ("Honda_Activa", "Honda", "Activa", "Scooter", 550),
            ("hero", "Porsche", "911", "Sports", 18500),
            ("BMW_3_Series", "BMW", "3 Series", "Sedan", 6900),
        ]
        for i in range(50):
            key, brand, model, category, price = fleet[i % 10]
            bike = i % 10 in (1, 4, 6, 7)
            content("Brand", brand)
            v, new = Vehicle.objects.get_or_create(
                registration=f"DEMO{i}",
                defaults=dict(
                    owner=User.objects.get(email=f"owner{i%6+1}@veyra.test"),
                    kind="Bike" if bike else "Car",
                    brand=brand,
                    model=model,
                    category=category,
                    year=2022 + i % 4,
                    seats=(
                        2
                        if bike
                        else (
                            7
                            if model == "Fortuner"
                            else 4 if model in ["Thar", "911"] else 5
                        )
                    ),
                    city=cities[(i + i // 10) % 8],
                    fuel="Diesel" if model in ["Fortuner", "Thar"] else "Petrol",
                    transmission="Manual" if i % 10 in [1, 2, 4, 5, 6] else "Automatic",
                    daily=price,
                    hourly=price // 8,
                    weekly=price * 6,
                    deposit=1500 if bike else 5000,
                    instant=i % 4 != 3,
                    delivery=i % 3 != 2,
                    status="Approved",
                    details={
                        "features": (
                            "Helmet, Phone mount"
                            if bike
                            else "Air conditioning, Bluetooth, USB charging"
                        ),
                        "mileage": "30 km/l" if bike else "14 km/l",
                        "engine": [
                            "1998",
                            "349",
                            "2184",
                            "2755",
                            "411",
                            "1197",
                            "373",
                            "110",
                            "2981",
                            "1998",
                        ][i % 10]
                        + " cc",
                        "location": "City centre",
                        "limit": 250,
                        "extra": 12,
                    },
                ),
            )
            if not new:
                continue
            photo = "/" + key + ".webp"
            if (
                not settings.DEBUG
                or not (
                    settings.BASE_DIR.parent / "frontend" / "public" / photo[1:]
                ).exists()
            ):
                photo = urls[key]
            Photo.objects.create(vehicle=v, url=photo)
            a = timezone.now() - timedelta(days=i + 3)
            b = Booking.objects.create(
                vehicle=v,
                renter=User.objects.get(email=f"rider{i%3+1}@veyra.test"),
                start=a,
                end=a + timedelta(days=1),
                status="Completed",
                bill={
                    "Rental": price,
                    "GST": round(price * 0.18),
                    "Deposit": v.deposit,
                    "Total": round(price * 1.18) + v.deposit,
                },
                refund=v.deposit,
            )
            Booking.objects.filter(pk=b.pk).update(created=a)
            Payment.objects.create(booking=b, amount=b.bill["Total"], method="UPI")
            Payout.objects.create(booking=b, amount=round(price * 0.85))
            Review.objects.create(
                booking=b,
                stars=4 if i % 5 == 4 else 5,
                owner_rating=5,
                comment=[
                    "Ready ten minutes early and spotless inside.",
                    "The host walked me through everything before the ride.",
                    "Smooth handover and an easy return.",
                ][i % 3],
            )
