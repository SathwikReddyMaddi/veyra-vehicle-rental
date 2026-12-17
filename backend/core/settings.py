from pathlib import Path

import dj_database_url
from decouple import Csv, config

BASE_DIR = Path(__file__).resolve().parent.parent
DEBUG = config("DEBUG", default=False, cast=bool)
SECRET_KEY = config("SECRET_KEY")
SEED_DEMO = config("SEED_DEMO", default=False, cast=bool)
DEMO_PASSWORD = config("DEMO_PASSWORD", default="")
DJANGO_SUPERUSER_EMAIL = config("DJANGO_SUPERUSER_EMAIL", default="")
DJANGO_SUPERUSER_PASSWORD = config("DJANGO_SUPERUSER_PASSWORD", default="")
ALLOWED_HOSTS = config(
    "ALLOWED_HOSTS", default="localhost,127.0.0.1" if DEBUG else "", cast=Csv()
)
if hostname := config("RENDER_EXTERNAL_HOSTNAME", default=""):
    ALLOWED_HOSTS.append(hostname)
FRONTEND_URL = config(
    "FRONTEND_URL", default="http://localhost:5173" if DEBUG else ""
).rstrip("/")
CORS_ALLOWED_ORIGINS = config("CORS_ALLOWED_ORIGINS", default=FRONTEND_URL, cast=Csv())
CSRF_TRUSTED_ORIGINS = config("CSRF_TRUSTED_ORIGINS", default=FRONTEND_URL, cast=Csv())
CORS_ALLOW_CREDENTIALS = True
INSTALLED_APPS = (
    [
        "django.contrib." + x
        for x in "admin auth contenttypes sessions messages staticfiles".split()
    ]
    + "rest_framework rest_framework_simplejwt.token_blacklist corsheaders django_filters drf_spectacular drf_spectacular_sidecar accounts vehicles bookings payments reviews notifications support core".split()
)
MIDDLEWARE = "django.middleware.security.SecurityMiddleware whitenoise.middleware.WhiteNoiseMiddleware corsheaders.middleware.CorsMiddleware django.contrib.sessions.middleware.SessionMiddleware django.middleware.common.CommonMiddleware django.middleware.csrf.CsrfViewMiddleware django.contrib.auth.middleware.AuthenticationMiddleware django.contrib.messages.middleware.MessageMiddleware django.middleware.clickjacking.XFrameOptionsMiddleware".split()
ROOT_URLCONF = "core.urls"
TEMPLATES = [
    dict(
        BACKEND="django.template.backends.django.DjangoTemplates",
        APP_DIRS=True,
        OPTIONS=dict(
            context_processors=[
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        ),
    )
]
engine = config("DB_ENGINE", default="sqlite3")
DATABASES = {
    "default": dict(
        ENGINE="django.db.backends." + engine,
        NAME=config("DB_NAME", default=str(BASE_DIR / "db.sqlite3")),
        USER=config("DB_USER", default=""),
        PASSWORD=config("DB_PASSWORD", default=""),
        HOST=config("DB_HOST", default="localhost"),
        PORT=config("DB_PORT", default=""),
        OPTIONS=(
            {"transaction_mode": "IMMEDIATE", "timeout": 20}
            if engine == "sqlite3"
            else {}
        ),
    )
}
if database_url := config("DATABASE_URL", default=""):
    DATABASES["default"] = dj_database_url.parse(
        database_url, conn_max_age=60, conn_health_checks=True
    )
    if DATABASES["default"]["ENGINE"].endswith("sqlite3"):
        DATABASES["default"]["OPTIONS"] = {
            "transaction_mode": "IMMEDIATE",
            "timeout": 20,
        }
elif config("RENDER", default=False, cast=bool):
    raise RuntimeError("DATABASE_URL is required on Render")

AUTH_USER_MODEL = "accounts.User"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
TIME_ZONE = "Asia/Kolkata"
USE_TZ = True
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
USE_CLOUDINARY = config("USE_CLOUDINARY", default=False, cast=bool)
if USE_CLOUDINARY:
    CLOUDINARY = {
        k: config("CLOUDINARY_" + k.upper())
        for k in ("cloud_name", "api_key", "api_secret")
    }
STORAGES = {
    "default": {
        "BACKEND": (
            "core.storage.CloudMedia"
            if USE_CLOUDINARY
            else "django.core.files.storage.FileSystemStorage"
        )
    },
    "staticfiles": {
        "BACKEND": (
            "django.contrib.staticfiles.storage.StaticFilesStorage"
            if DEBUG
            else "whitenoise.storage.CompressedManifestStaticFilesStorage"
        )
    },
}
EMAIL_HOST = config("EMAIL_HOST", default="")
EMAIL_HOST_USER = config("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = config("EMAIL_HOST_PASSWORD", default="")
EMAIL_PORT = config("EMAIL_PORT", default=587, cast=int)
EMAIL_USE_SSL = config("EMAIL_USE_SSL", default=False, cast=bool)
EMAIL_USE_TLS = config("EMAIL_USE_TLS", default=not EMAIL_USE_SSL, cast=bool)
EMAIL_TIMEOUT = 10
EMAIL_BACKEND = config(
    "EMAIL_BACKEND",
    default=(
        "django.core.mail.backends.smtp.EmailBackend"
        if EMAIL_HOST
        else "django.core.mail.backends.console.EmailBackend"
    ),
)
DEFAULT_FROM_EMAIL = config("DEFAULT_FROM_EMAIL", default="Veyra <rides@veyra.example>")
SECURE_SSL_REDIRECT = not DEBUG
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_HSTS_SECONDS = 0 if DEBUG else 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = not DEBUG
SESSION_COOKIE_HTTPONLY = CSRF_COOKIE_HTTPONLY = True
X_FRAME_OPTIONS = "DENY"
COMMISSION = config("COMMISSION", default=15, cast=int)
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = not DEBUG
REST_FRAMEWORK = dict(
    DEFAULT_AUTHENTICATION_CLASSES=[
        "rest_framework_simplejwt.authentication.JWTAuthentication"
    ],
    DEFAULT_PERMISSION_CLASSES=["rest_framework.permissions.IsAuthenticated"],
    DEFAULT_SCHEMA_CLASS="drf_spectacular.openapi.AutoSchema",
    DEFAULT_THROTTLE_RATES={"anon": "30/min", "user": "60/min"},
)
SPECTACULAR_SETTINGS = {
    "TITLE": "Veyra",
    "VERSION": "1.0",
    "SWAGGER_UI_DIST": "SIDECAR",
    "SWAGGER_UI_FAVICON_HREF": "SIDECAR",
}
