from django.db import models as m


class Ticket(m.Model):
    user = m.ForeignKey("accounts.User", on_delete=m.CASCADE)
    text = m.TextField()
    resolved = m.BooleanField(default=False)


class Content(m.Model):
    kind = m.CharField(
        max_length=20,
        choices=[(x, x) for x in "City Category Brand FAQ Banner Subscriber".split()],
    )
    title = m.CharField(max_length=200)
    body = m.TextField(blank=True)
