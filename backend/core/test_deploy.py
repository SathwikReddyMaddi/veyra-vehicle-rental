from secrets import token_urlsafe
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase, override_settings

from accounts.models import User
from vehicles.models import Vehicle
from core.storage import CloudMedia

ORIGIN = "https://client.example.org"


@override_settings(
    DEBUG=False,
    SEED_DEMO=True,
    SECURE_SSL_REDIRECT=True,
    CORS_ALLOWED_ORIGINS=[ORIGIN],
    FRONTEND_URL=ORIGIN,
    DEMO_PASSWORD=token_urlsafe(),
    DJANGO_SUPERUSER_EMAIL="staff@example.org",
    DJANGO_SUPERUSER_PASSWORD=token_urlsafe(),
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
)
class DeploymentTests(TestCase):
    def test_bootstrap_and_auth(self):
        from django.conf import settings

        call_command("bootstrap")
        call_command("bootstrap")
        self.assertEqual(User.objects.filter(is_superuser=True).count(), 1)
        self.assertFalse(User.objects.filter(email="admin@veyra.test").exists())
        self.assertEqual(Vehicle.objects.count(), 50)
        self.assertEqual(
            self.client.get("/api/health/", secure=True).json()["status"], "ok"
        )

        def post(action, origin=ORIGIN, **data):
            return self.client.post(
                "/api/v1/auth/" + action + "/", data, secure=True, HTTP_ORIGIN=origin
            )

        result = post(
            "login", email="rider1@veyra.test", password=settings.DEMO_PASSWORD
        )
        self.assertEqual(result["access-control-allow-origin"], ORIGIN)
        self.assertEqual(result["access-control-allow-credentials"], "true")
        cookie = result.cookies["veyra"]
        self.assertEqual(cookie["samesite"], "None")
        self.assertTrue(cookie["secure"] and cookie["httponly"])
        self.assertEqual(
            post("refresh", origin="https://other.example.org").status_code, 403
        )
        self.assertIn("access", post("refresh").json())
        self.assertEqual(post("logout").status_code, 200)
        self.assertEqual(post("refresh").status_code, 401)

    @override_settings(CLOUDINARY={"cloud_name": "example"})
    @patch("core.storage.uploader.upload")
    def test_private_storage(self, upload):
        from django.core.files.base import ContentFile

        storage = CloudMedia()
        name = storage.save("private/licence.pdf", ContentFile(b"demo"))
        self.assertEqual(upload.call_args.kwargs["type"], "authenticated")
        self.assertTrue(storage.url(name).startswith("/media/private/"))
        storage.save("photos/car.jpg", ContentFile(b"demo"))
        self.assertEqual(upload.call_args.kwargs["resource_type"], "image")
