from django.core.mail import send_mail
from django.db import transaction

from .models import Notice


def notify(user, text):
    Notice.objects.create(user=user, text=text)
    if user.alerts:
        transaction.on_commit(
            lambda: send_mail(
                "Veyra · Trip desk", text, None, [user.email], fail_silently=True
            )
        )
