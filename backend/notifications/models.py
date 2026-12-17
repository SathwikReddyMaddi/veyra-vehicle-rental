from django.db import models as m


class Notice(m.Model):
    user = m.ForeignKey("accounts.User", on_delete=m.CASCADE)
    text = m.TextField()
    read = m.BooleanField(default=False)


class Message(m.Model):
    booking = m.ForeignKey(
        "bookings.Booking", on_delete=m.CASCADE, related_name="messages"
    )
    sender = m.ForeignKey("accounts.User", on_delete=m.CASCADE)
    text = m.TextField()
