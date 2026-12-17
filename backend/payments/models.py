import uuid

from django.db import models as m


class Payment(m.Model):
    booking = m.ForeignKey("bookings.Booking", on_delete=m.PROTECT, null=True)
    transaction = m.UUIDField(default=uuid.uuid4, unique=True)
    method = m.CharField(max_length=30)
    amount = m.IntegerField()
    success = m.BooleanField(default=True)


class Payout(m.Model):
    booking = m.OneToOneField("bookings.Booking", on_delete=m.PROTECT)
    amount = m.IntegerField()
    date = m.DateField(auto_now_add=True)
