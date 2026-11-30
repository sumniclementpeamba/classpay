from decimal import Decimal

from django.db import models

from apps.core.models import BaseModel


class CourseRep(BaseModel):
    """A course representative who receives payments via Paystack split.

    One rep owns zero or more categories. When a student pays for a category
    assigned to this rep, Paystack splits the transaction:
      · ``percentage_charge`` (2%) → platform (superadmin)
      · remainder → this rep's subaccount, settling to MoMo or bank

    The ``paystack_subaccount_code`` is populated by calling
    :func:`apps.payments.services.create_paystack_subaccount`.
    """

    class SettlementType(models.TextChoices):
        MOMO = "momo", "Mobile Money"
        BANK = "bank", "Bank"

    user = models.OneToOneField(
        "accounts.User",
        on_delete=models.PROTECT,
        related_name="rep_profile",
    )
    display_name = models.CharField(max_length=120)
    paystack_subaccount_code = models.CharField(
        max_length=64,
        unique=True,
        blank=True,
        null=True,
        help_text="Returned by Paystack when the subaccount is created (ACCT_xxx).",
    )
    settlement_type = models.CharField(
        max_length=8,
        choices=SettlementType.choices,
        default=SettlementType.MOMO,
    )
    settlement_bank = models.CharField(
        max_length=16,
        help_text="For MoMo: MTN, VOD, or ATL. For bank: the Paystack bank code.",
    )
    account_number = models.CharField(
        max_length=32,
        help_text="MoMo phone number or bank account number.",
    )
    account_name = models.CharField(max_length=120, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "payments_course_rep"
        ordering = ["display_name"]

    def __str__(self):
        return self.display_name


class PaymentCategory(BaseModel):
    name = models.CharField(max_length=100, unique=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    display_order = models.IntegerField(default=0)

    assigned_rep = models.ForeignKey(
        CourseRep,
        on_delete=models.PROTECT,
        related_name="categories",
        null=True,
        blank=True,
        help_text=(
            "If set, payments split to this rep via Paystack. "
            "If null, the full amount settles to the platform account."
        ),
    )

    class Meta:
        db_table = "payments_category"
        ordering = ["display_order", "name"]

    def __str__(self):
        return f"{self.name} — GHS {self.amount}"


class Payment(BaseModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"

    student = models.ForeignKey(
        "students.Student",
        on_delete=models.PROTECT,
        related_name="payments",
    )
    category = models.ForeignKey(
        PaymentCategory,
        on_delete=models.PROTECT,
        related_name="payments",
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    paystack_reference = models.CharField(
        max_length=100,
        unique=True,
        db_index=True,
        blank=True,
        null=True,
    )
    paid_at = models.DateTimeField(null=True, blank=True)

    # ----- Split snapshot (for reporting; Paystack does the real split) -----
    rep = models.ForeignKey(
        CourseRep,
        on_delete=models.PROTECT,
        related_name="payments",
        null=True,
        blank=True,
    )
    platform_fee = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        help_text="2% of amount retained by the platform (superadmin).",
    )
    rep_share = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        help_text="Amount that settles to the rep (amount − platform_fee).",
    )

    class Meta:
        db_table = "payments_payment"
        constraints = [
            models.UniqueConstraint(
                fields=["student", "category"],
                name="unique_payment_per_student_category",
            ),
            models.CheckConstraint(
                check=models.Q(amount__gte=0),
                name="payment_amount_non_negative",
            ),
        ]
        ordering = ["-created_at"]

    def __str__(self):
        return (
            f"{self.student.index_number} — "
            f"{self.category.name} — {self.status}"
        ) 