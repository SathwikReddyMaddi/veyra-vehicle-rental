from datetime import timedelta
from secrets import token_urlsafe
from io import BytesIO

from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import User
from vehicles.models import Vehicle


@override_settings(
    DEBUG=True,
    SECURE_SSL_REDIRECT=False,
    DEMO_PASSWORD=token_urlsafe(24),
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
)
class Market(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo")

    def setUp(self):
        self.c = APIClient()

    def as_user(self, name):
        self.c.force_authenticate(User.objects.get(email=name + "@veyra.test"))

    def post(self, path, data, status=200, fmt="json"):
        result = self.c.post("/api/v1/" + path + "/", data, format=fmt)
        self.assertEqual(result.status_code, status, result.data)
        return result.data

    def test_round_trip(self):
        self.assertEqual(len(self.c.get("/api/v1/vehicles/").data), 50)
        self.post(
            "auth/register",
            dict(
                first_name="Test",
                phone="1234567890",
                email="demo@example.org",
                password=token_urlsafe(24),
            ),
        )
        self.assertIn("access", self.post("auth/refresh", {}))
        self.as_user("rider1")
        v = Vehicle.objects.first()
        a = timezone.now() + timedelta(days=4)
        d = dict(
            vehicle=v.pk,
            start=a.isoformat(),
            end=(a + timedelta(days=2)).isoformat(),
            terms=True,
            method="Card",
        )
        self.post("bookings", dict(d, fail=True), 402)
        url = "bookings/" + str(self.post("bookings", d, 201)["id"])
        self.assertEqual(self.c.get("/api/v1/" + url + "/invoice/").status_code, 200)
        self.post(url + "/message", {"text": "Hello"})
        self.assertEqual(self.post(url + "/cancel", {})["status"], "Cancelled")
        url = "bookings/" + str(self.post("bookings", d, 201)["id"])
        self.as_user("owner1")
        self.post(url + "/Active", {})
        self.post(url + "/Completed", {})
        self.as_user("rider1")
        self.post(url + "/review", {"stars": 5, "owner_rating": 5, "text": "Lovely"})
        self.as_user("owner1")
        self.post(url + "/reply", {"text": "Thanks!"})
        self.assertTrue(self.c.get(f"/api/v1/vehicles/{v.pk}/").data["reviews"])

    def test_listing(self):
        from tempfile import TemporaryDirectory

        self.as_user("rider2")
        data = dict(
            kind="Car",
            category="SUV",
            brand="Test",
            model="Demo",
            registration="TEST123",
            city="Pune",
            fuel="Diesel",
            transmission="Manual",
            seats=5,
            year=2025,
            daily=2000,
            hourly=250,
            weekly=12000,
            deposit=4000,
            details='{"features":"GPS"}',
            blocked="[]",
        )
        stream = BytesIO()
        Image.new("RGB", (10, 10)).save(stream, "PNG")
        data["photos"] = [
            SimpleUploadedFile(f"{i}.png", stream.getvalue(), content_type="image/png")
            for i in range(3)
        ]
        for field in ("rc", "insurance", "puc"):
            data[field] = SimpleUploadedFile(field + ".pdf", b"demo")
        with TemporaryDirectory() as folder, override_settings(MEDIA_ROOT=folder):
            result = self.post("vehicles", data, 201, "multipart")
            self.assertEqual(result["status"], "Pending")
            self.as_user("admin")
            self.post("stats", {"id": result["id"]})
            self.assertEqual(len(self.c.get("/api/v1/vehicles/").data), 51)
