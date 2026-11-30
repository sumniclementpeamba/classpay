from rest_framework import serializers

from .models import Receipt


class ReceiptSerializer(serializers.ModelSerializer):
    student_index = serializers.CharField(
        source="payment.student.index_number", read_only=True
    )
    student_name = serializers.CharField(
        source="payment.student.full_name", read_only=True
    )
    category_name = serializers.CharField(
        source="payment.category.name", read_only=True
    )
    amount = serializers.DecimalField(
        source="payment.amount", max_digits=10, decimal_places=2, read_only=True
    )
    paid_at = serializers.DateTimeField(source="payment.paid_at", read_only=True)
    rep_name = serializers.SerializerMethodField()
    payment_reference = serializers.CharField(
        source="payment.paystack_reference", read_only=True
    )

    class Meta:
        model = Receipt
        fields = (
            "id", "receipt_number", "student_index", "student_name",
            "category_name", "amount", "paid_at", "rep_name",
            "payment_reference", "created_at",
        )
        read_only_fields = fields

    def get_rep_name(self, obj):
        return obj.payment.rep.display_name if obj.payment.rep else "ClassPay" 