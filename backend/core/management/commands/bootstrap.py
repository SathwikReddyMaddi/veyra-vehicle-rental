from django.conf import settings
from django.core.management import BaseCommand, CommandError, call_command
from django.db import transaction

from accounts.models import User
from vehicles.models import Vehicle


class Command(BaseCommand):
    help = "Initialize an empty portfolio database and provision the designated administrator."

    @transaction.atomic
    def handle(self, **options):
        email = settings.DJANGO_SUPERUSER_EMAIL.strip().lower()
        password = settings.DJANGO_SUPERUSER_PASSWORD
        if not email or not password or password == settings.DEMO_PASSWORD:
            raise CommandError("Supply independent administrator and demo credentials.")
        if not User.objects.exists() and not Vehicle.objects.exists():
            call_command("seed_demo")
        admin = User.objects.filter(email=email).first()
        if admin is None:
            User.objects.create_superuser(email=email, password=password, verified=True)
        elif not admin.is_superuser:
            raise CommandError(
                "Administrator email already belongs to another account."
            )
