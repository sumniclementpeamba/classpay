from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class ImportBatch(BaseModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        FAILED = "failed", "Failed"

    filename = models.CharField(max_length=255)
    status = models.CharField(max_length=16, choices=Status.choices,
                              default=Status.PENDING, db_index=True)
    parsed_rows = models.JSONField(default=list, blank=True)
    created_count = models.IntegerField(default=0)
    error_message = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
        related_name="import_batches", null=True, blank=True,
    )

    class Meta:
        db_table = "imports_batch"
        ordering = ["-created_at"] 