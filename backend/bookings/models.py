from django.db import models as m


class Promo(m.Model):
    code = m.CharField(max_length=30, unique=True)
    percent = m.PositiveSmallIntegerField()


class Booking(m.Model):
    renter = m.ForeignKey("accounts.User", on_delete=m.PROTECT)
    vehicle = m.ForeignKey(
        "vehicles.Vehicle", on_delete=m.PROTECT, related_name="trips"
    )
    start = m.DateTimeField(db_index=True)
    end = m.DateTimeField(db_index=True)
    created = m.DateTimeField(auto_now_add=True)
    status = m.CharField(max_length=20, default="Pending")
    options = m.JSONField(default=dict)
    bill = m.JSONField()
    refund = m.IntegerField(default=0)

    class Meta:
        constraints = [
            m.CheckConstraint(
                condition=m.Q(end__gt=m.F("start")), name="valid_interval"
            )
        ]
