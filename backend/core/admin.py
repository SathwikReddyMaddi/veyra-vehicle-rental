from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from accounts.models import User
from bookings.models import Booking, Promo
from notifications.service import notify
from payments.models import Payment, Payout
from reviews.models import Review
from support.models import Content, Ticket
from vehicles.models import Photo, Vehicle

admin.site.site_header = "V E Y R A   /   Operations"
admin.site.site_title = "Veyra"
admin.site.index_title = "Marketplace"


def decide(v, status):
    v.status = status
    v.save()
    notify(v.owner, f"{v} · {status} {v.reason}")


class Images(admin.TabularInline):
    model = Photo
    extra = 0


@admin.register(Vehicle)
class Garage(admin.ModelAdmin):
    list_display = ["model", "brand", "city", "daily", "status", "owner"]
    list_filter = ["status", "kind", "city"]
    search_fields = ["brand", "model", "registration"]
    inlines = [Images]
    actions = ["approve", "reject"]

    def approve(self, r, q):
        for v in q:
            decide(v, "Approved")

    def reject(self, r, q):
        for v in q:
            if not v.reason:
                v.reason = "Please check your registration and insurance details."
            decide(v, "Rejected")


@admin.register(User)
class People(UserAdmin):
    ordering = ["email"]
    list_display = ["email", "first_name", "verified", "approved", "is_staff"]
    list_filter = ["approved", "verified", "is_staff"]
    search_fields = ["email", "first_name"]
    fieldsets = [
        (
            None,
            {
                "fields": [
                    "email",
                    "password",
                    "first_name",
                    "phone",
                    "document",
                    "licence",
                    "approved",
                    "verified",
                    "is_active",
                    "is_staff",
                    "is_superuser",
                    "groups",
                ]
            },
        )
    ]
    add_fieldsets = [(None, {"fields": ["email", "password1", "password2"]})]
    actions = ["approve_licence"]

    def approve_licence(self, r, q):
        for u in q.exclude(document="").exclude(licence=""):
            u.approved = True
            u.save()
            notify(u, "Your licence has been verified.")


@admin.register(Content)
class Editorial(admin.ModelAdmin):
    list_display = ["kind", "title"]
    list_filter = ["kind"]


admin.site.register([Ticket, Payment, Payout, Booking, Promo, Review])
