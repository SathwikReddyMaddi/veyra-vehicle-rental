from django.db import models as m


class Review(m.Model):
    booking = m.OneToOneField(
        "bookings.Booking", on_delete=m.CASCADE, related_name="review"
    )
    stars = m.PositiveSmallIntegerField()
    owner_rating = m.PositiveSmallIntegerField()
    comment = m.TextField()
    reply = m.TextField(blank=True)
