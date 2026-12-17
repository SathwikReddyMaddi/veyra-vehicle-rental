from drf_spectacular.utils import extend_schema, OpenApiTypes
import re
from django.conf import settings
from django.core.files.storage import default_storage
from django.db import connection, DatabaseError
from django.http import JsonResponse, Http404, HttpResponseRedirect
from django.conf.urls.static import static
from django.contrib import admin
from django.contrib.admin.views.decorators import staff_member_required
from django.db.models import Count
from django.db.models.functions import TruncDate
from django.shortcuts import get_object_or_404
from django.urls import include, path
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.routers import SimpleRouter

from accounts.models import User
from accounts.views import auth, me
from bookings.models import Booking
from bookings.views import estimate, event, trips
from notifications.models import Notice
from support.models import Content, Ticket
from vehicles.models import Vehicle
from vehicles.views import Fleet

from .admin import decide


@extend_schema(responses=OpenApiTypes.ANY)
@api_view(["GET"])
@permission_classes([AllowAny])
def content(r):
    return Response(Content.objects.exclude(kind="Subscriber").values())


@extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
@api_view(["GET", "POST"])
def inbox(r):
    q = Notice.objects.filter(user=r.user)
    if r.method == "POST":
        if r.data.get("text"):
            Ticket.objects.create(user=r.user, text=r.data["text"])
        else:
            q.update(read=True)
    return Response(q.order_by("-id").values()[:50])


@extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
@api_view(["GET", "POST"])
@permission_classes([IsAdminUser])
def stats(r):
    if r.method == "POST":
        v = get_object_or_404(Vehicle, pk=r.data.get("id"), status="Pending")
        v.reason = r.data.get("reason", "")
        decide(v, "Rejected" if v.reason else "Approved")
    q = Booking.objects.all()

    def counts(q, k):
        return list(q.values(k).annotate(total=Count("id")).order_by("-total")[:10])

    return Response(
        dict(
            revenue=sum(
                b["Total"] - b["Deposit"]
                for b in q.filter(status="Completed").values_list("bill", flat=True)
            ),
            pending=Vehicle.objects.filter(status="Pending").values(
                "id", "brand", "model", "city"
            ),
            cities=counts(q, "vehicle__city"),
            vehicles=counts(q, "vehicle__model"),
            days=counts(q.annotate(day=TruncDate("created")), "day"),
            users=counts(User.objects.annotate(day=TruncDate("date_joined")), "day"),
        )
    )


def health(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except DatabaseError:
        return JsonResponse({"status": "unavailable"}, status=503)
    return JsonResponse({"status": "ok"})


@staff_member_required
def document(request, path):
    if settings.USE_CLOUDINARY:
        if not re.fullmatch(r"[0-9a-f]{32}\.(pdf|jpg|jpeg|png|webp)", path):
            raise Http404
        return HttpResponseRedirect(default_storage.download("private/" + path))
    response = serve(request, path, document_root=settings.MEDIA_ROOT / "private")
    response["Content-Disposition"] = "attachment"
    response["X-Content-Type-Options"] = "nosniff"
    return response


router = SimpleRouter()
router.register("vehicles", Fleet, basename="vehicles")
api = [
    path("", include(router.urls)),
    path("auth/<str:action>/", auth),
    path("me/", me),
    path("quote/<int:pk>/", estimate),
    path("bookings/", trips),
    path("bookings/<int:pk>/<str:action>/", event),
    path("inbox/", inbox),
    path("content/", content),
    path("stats/", stats),
]
urlpatterns = [
    path("api/health/", health),
    path("admin/", admin.site.urls),
    path("api/v1/", include(api)),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema")),
    path(
        "media/private/<path:path>",
        document,
        name="document",
    ),
] + static("/media/photos/", document_root=settings.MEDIA_ROOT / "photos")

from rest_framework.decorators import throttle_classes
from rest_framework.serializers import EmailField
from rest_framework.throttling import AnonRateThrottle


@extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([AnonRateThrottle])
def newsletter(r):
    email = EmailField().run_validation(r.data.get("email"))
    Content.objects.get_or_create(kind="Subscriber", title=email)
    return Response({})


urlpatterns.append(path("api/v1/newsletter/", newsletter))
