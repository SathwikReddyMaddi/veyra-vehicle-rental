from drf_spectacular.utils import extend_schema, OpenApiTypes
from django.conf import settings
from django.contrib.auth import authenticate
from django.core import signing
from django.core.mail import send_mail
from rest_framework import serializers as s
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from rest_framework_simplejwt.tokens import RefreshToken, TokenError

from .models import User


class Profile(s.ModelSerializer):
    owner = s.SerializerMethodField()

    def get_owner(self, u) -> bool:
        return u.vehicle_set.exists()

    class Meta:
        model = User
        fields = "id email first_name phone avatar licence document addresses alerts approved verified is_staff owner".split()
        read_only_fields = "email approved verified is_staff".split()
        extra_kwargs = {"document": {"write_only": True}}


def link(u, kind):
    token = signing.dumps([u.pk, u.get_session_auth_hash()], salt=kind)
    send_mail(
        "Veyra · " + kind,
        f"{settings.FRONTEND_URL}/{kind}?token={token}",
        None,
        [u.email],
    )


def password(d):
    p = d.get("password", "")
    if len(p) < 8 or p.isdigit():
        raise s.ValidationError("Choose at least eight characters including a letter.")
    return p


@extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([AnonRateThrottle, UserRateThrottle])
def auth(r, action):
    d = r.data
    email = d.get("email", "").strip().lower()
    if action in ["logout", "refresh"]:
        if r.headers.get("Origin") not in [None, *settings.CORS_ALLOWED_ORIGINS]:
            return Response(status=403)
        res = Response({})
        try:
            token = RefreshToken(r.COOKIES.get("veyra", "invalid"))
            if action == "refresh":
                return Response({"access": str(token.access_token)})
            token.blacklist()
        except TokenError:
            if action == "refresh":
                return Response(status=401)
        res.delete_cookie("veyra", samesite="Lax" if settings.DEBUG else "None")
        return res
    if action == "forgot":
        u = User.objects.filter(email=email).first()
        if u:
            link(u, "reset")
        return Response({})
    if action in ["reset", "verify"]:
        try:
            pk, h = signing.loads(d.get("token", ""), salt=action, max_age=86400)
            u = User.objects.get(pk=pk, is_active=True)
            if h != u.get_session_auth_hash():
                raise signing.BadSignature()
        except (signing.BadSignature, User.DoesNotExist):
            raise s.ValidationError("This link has expired.")
        if action == "reset":
            u.set_password(password(d))
        else:
            u.verified = True
        u.save()
        return Response({})
    if action == "register":
        s.EmailField().run_validation(email)
        if User.objects.filter(email=email).exists():
            raise s.ValidationError("This email is already registered.")
        u = User.objects.create_user(
            email,
            password(d),
            first_name=s.CharField(max_length=150).run_validation(d.get("first_name")),
            phone=s.CharField(max_length=20).run_validation(d.get("phone")),
        )
        link(u, "verify")
    elif action == "login":
        u = authenticate(email=email, password=d.get("password"))
    else:
        return Response(status=404)
    if not u:
        raise s.ValidationError("Check your email and password.")
    token = RefreshToken.for_user(u)
    res = Response({"access": str(token.access_token)})
    res.set_cookie(
        "veyra",
        str(token),
        httponly=True,
        secure=not settings.DEBUG,
        samesite="Lax" if settings.DEBUG else "None",
        max_age=86400,
    )
    return res


@extend_schema(request=Profile, responses=Profile)
@api_view(["GET", "PATCH"])
def me(r):
    u = r.user
    if r.method == "PATCH":
        if "password" in r.data:
            if not u.check_password(r.data.get("current", "")):
                raise s.ValidationError("Current password incorrect.")
            u.set_password(password(r.data))
        form = Profile(u, data=r.data, partial=True)
        form.is_valid(raise_exception=True)
        if "document" in r.FILES or r.data.get("licence", u.licence) != u.licence:
            u.approved = False
        form.save()
    return Response(Profile(u).data)
