from django.db import models

from apps.core.models import BaseModel


class Receipt(BaseModel):
    payment = models.OneToOneField(
        "payments.Payment", on_delete=models.PROTECT, related_name="receipt",
    )
    receipt_number = models.CharField(max_length=32, unique=True, db_index=True)

    class Meta:
        db_table = "receipts_receipt"
        ordering = ["-created_at"]

    def __str__(self):
        return self.receipt_number 