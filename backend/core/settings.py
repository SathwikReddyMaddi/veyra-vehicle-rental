from pathlib import Path

from decouple import Csv, config

BASE_DIR = Path(__file__).resolve().parent.parent
DEBUG = config("DEBUG", default=False, cast=bool)
SECRET_KEY = config("SECRET_KEY")
DEMO_PASSWORD = config("DEMO_PASSWORD", default="") if DEBUG else ""
ALLOWED_HOSTS = config("ALLOWED_HOSTS", default="localhost,127.0.0.1", cast=Csv())
SITE = config("SITE", default="http://localhost:5173")
CORS_ALLOWED_ORIGINS = CSRF_TRUSTED_ORIGINS = [SITE]
CORS_ALLOW_CREDENTIALS = True
INSTALLED_APPS = (
    [
        "django.contrib." + x
        for x in "admin auth contenttypes sessions messages staticfiles".split()
    ]
    + "rest_framework rest_framework_simplejwt.token_blacklist corsheaders django_filters drf_spectacular accounts vehicles bookings payments reviews notifications support core".split()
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
AUTH_USER_MODEL = "accounts.User"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
TIME_ZONE = "Asia/Kolkata"
USE_TZ = True
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
EMAIL_BACKEND = config(
    "EMAIL_BACKEND", default="django.core.mail.backends.console.EmailBackend"
)
DEFAULT_FROM_EMAIL = "Veyra <rides@veyra.example>"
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
SPECTACULAR_SETTINGS = {"TITLE": "Veyra", "VERSION": "1.0"}
