from django.contrib import admin

from .models import CourseRep, Payment, PaymentCategory


@admin.register(CourseRep)
class CourseRepAdmin(admin.ModelAdmin):
    list_display = (
        "display_name",
        "settlement_type",
        "settlement_bank",
        "account_number",
        "has_subaccount",
        "is_active",
    )
    list_filter = ("settlement_type", "settlement_bank", "is_active")
    search_fields = ("display_name", "account_number", "user__username")

    @admin.display(boolean=True, description="Subaccount")
    def has_subaccount(self, obj):
        return bool(obj.paystack_subaccount_code)


@admin.register(PaymentCategory)
class CategoryAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "amount",
        "assigned_rep",
        "is_active",
        "display_order",
    )
    list_filter = ("is_active", "assigned_rep")
    list_select_related = ("assigned_rep",)


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        "student",
        "category",
        "amount",
        "status",
        "rep",
        "platform_fee",
        "paid_at",
    )
    list_filter = ("status", "category", "rep")
    search_fields = (
        "student__index_number",
        "student__full_name",
        "paystack_reference",
    )
    list_select_related = ("student", "category", "rep") 