from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models as m


class Manager(BaseUserManager):
    def create_user(self, email, password=None, **kw):
        u = self.model(email=email.lower(), **kw)
        u.set_password(password)
        u.save()
        return u

    def create_superuser(self, email, password, **kw):
        return self.create_user(email, password, is_staff=True, is_superuser=True, **kw)


class User(AbstractUser):
    username = None
    email = m.EmailField(unique=True)
    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []
    objects = Manager()
    phone = m.CharField(max_length=20, blank=True)
    verified = m.BooleanField(default=False)
    avatar = m.ImageField(upload_to="photos/", blank=True)
    licence = m.CharField(max_length=60, blank=True)
    document = m.FileField(upload_to="private/", blank=True)
    approved = m.BooleanField(default=False)
    addresses = m.TextField(blank=True)
    alerts = m.BooleanField(default=True)
