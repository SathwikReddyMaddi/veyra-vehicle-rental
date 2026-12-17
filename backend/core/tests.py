from datetime import timedelta
from secrets import token_urlsafe

from django.conf import settings
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from bookings.pricing import quote
from vehicles.models import Vehicle


@override_settings(
    DEBUG=True,
    SECURE_SSL_REDIRECT=False,
    DEMO_PASSWORD=token_urlsafe(24),
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
)
class Journey(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo")

    def setUp(self):
        self.c = APIClient()
        self.v = Vehicle.objects.first()
        a = timezone.now() + timedelta(days=3)
        self.d = dict(
            vehicle=self.v.pk,
            start=a.isoformat(),
            end=(a + timedelta(hours=24)).isoformat(),
            terms=True,
            method="UPI",
        )

    def login(self, user="rider1"):
        res = self.c.post(
            "/api/v1/auth/login/",
            {"email": user + "@veyra.test", "password": settings.DEMO_PASSWORD},
        )
        self.c.credentials(HTTP_AUTHORIZATION="Bearer " + res.data["access"])

    def test_auth(self):
        self.login()
        self.assertEqual(self.c.get("/api/v1/me/").status_code, 200)

    def test_price(self):
        bill = quote(self.v, self.d)
        self.assertEqual(bill["Rental"], 7500)
        self.assertEqual(bill["Total"], sum(list(bill.values())[:-1]))

    def test_double(self):
        self.login()
        for status in (201, 400):
            self.assertEqual(
                self.c.post("/api/v1/bookings/", self.d, format="json").status_code,
                status,
            )

    def test_approval(self):
        self.v.status = "Pending"
        self.v.save()
        self.login("admin")
        self.assertEqual(
            self.c.post("/api/v1/stats/", {"id": self.v.pk}).status_code, 200
        )
        self.v.refresh_from_db()
        self.assertEqual(self.v.status, "Approved")
