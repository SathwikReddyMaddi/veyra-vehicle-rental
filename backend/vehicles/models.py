from django.db import models as m


class Vehicle(m.Model):
    owner = m.ForeignKey("accounts.User", on_delete=m.PROTECT)
    status = m.CharField(max_length=20, default="Pending", db_index=True)
    reason = m.TextField(blank=True)
    registration = m.CharField(max_length=30, unique=True)
    kind = m.CharField(max_length=80, db_index=True)
    brand = m.CharField(max_length=80, db_index=True)
    model = m.CharField(max_length=80, db_index=True)
    category = m.CharField(max_length=80, db_index=True)
    city = m.CharField(max_length=80, db_index=True)
    fuel = m.CharField(max_length=80, db_index=True)
    transmission = m.CharField(max_length=80, db_index=True)
    year = m.PositiveIntegerField()
    seats = m.PositiveIntegerField()
    daily = m.PositiveIntegerField()
    hourly = m.PositiveIntegerField()
    weekly = m.PositiveIntegerField()
    deposit = m.PositiveIntegerField()
    instant = m.BooleanField(default=True)
    delivery = m.BooleanField(default=False)
    details = m.JSONField(default=dict, blank=True)
    blocked = m.JSONField(default=list, blank=True)
    rc = m.FileField(upload_to="private/", blank=True)
    insurance = m.FileField(upload_to="private/", blank=True)
    puc = m.FileField(upload_to="private/", blank=True)

    def __str__(self):
        return self.brand + " " + self.model


class Photo(m.Model):
    vehicle = m.ForeignKey(Vehicle, on_delete=m.CASCADE, related_name="photos")
    image = m.ImageField(upload_to="photos/", blank=True)
    url = m.URLField(max_length=1000, blank=True)

    class Meta:
        ordering = ["id"]
