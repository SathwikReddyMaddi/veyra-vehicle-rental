"""Store public photos and authenticated raw documents in separate namespaces."""

import time
from pathlib import Path
from uuid import uuid4

import cloudinary
from cloudinary import uploader, utils
from django.conf import settings
from django.core.exceptions import SuspiciousFileOperation
from django.core.files.storage import Storage
from django.urls import reverse


class CloudMedia(Storage):
    def __init__(self):
        cloudinary.config(secure=True, **settings.CLOUDINARY)

    def get_available_name(self, name, max_length=None):
        private = name.startswith("private/")
        suffix = Path(name).suffix.lower()
        if private and suffix not in {".pdf", ".png", ".jpg", ".jpeg", ".webp"}:
            raise SuspiciousFileOperation("Unsupported document format")
        return (
            ("private/" if private else "photos/")
            + uuid4().hex
            + (suffix if private else "")
        )

    def _save(self, name, content):
        private = name.startswith("private/")
        content.seek(0)
        uploader.upload(
            content.file,
            public_id=name,
            overwrite=False,
            resource_type="raw" if private else "image",
            type="authenticated" if private else "upload",
        )
        return name

    def url(self, name):
        if name.startswith("private/"):
            return reverse("document", kwargs={"path": name.split("/", 1)[1]})
        return utils.cloudinary_url(name, secure=True, resource_type="image")[0]

    def download(self, name):
        return utils.private_download_url(
            name,
            None,
            resource_type="raw",
            type="authenticated",
            expires_at=int(time.time()) + 60,
            attachment=True,
        )
