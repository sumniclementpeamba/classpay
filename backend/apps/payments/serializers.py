
from rest_framework import serializers

from .models import CourseRep, Payment, PaymentCategory


class CategorySerializer(serializers.ModelSerializer):
    assigned_rep = serializers.PrimaryKeyRelatedField(
        queryset=CourseRep.objects.filter(is_active=True),
        required=False,
        allow_null=True,
    )
    assigned_rep_name = serializers.SerializerMethodField()

    class Meta:
        model = PaymentCategory
        fields = (
            "id",
            "name",
            "amount",
            "description",
            "is_active",
            "display_order",
            "assigned_rep",
            "assigned_rep_name",
        )
        read_only_fields = (
            "id",
            "assigned_rep_name",
        )

    def get_assigned_rep_name(self, obj):
        return (
            obj.assigned_rep.display_name
            if obj.assigned_rep
            else None
        )


class PaymentSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(
        source="category.name",
        read_only=True,
    )
    student_index = serializers.CharField(
        source="student.index_number",
        read_only=True,
    )
    student_name = serializers.CharField(
        source="student.full_name",
        read_only=True,
    )
    rep_name = serializers.SerializerMethodField()

    class Meta:
        model = Payment
        fields = (
            "id",
            "student",
            "student_index",
            "student_name",
            "category",
            "category_name",
            "amount",
            "status",
            "paystack_reference",
            "paid_at",
            "created_at",
            "rep",
            "rep_name",
            "platform_fee",
            "rep_share",
        )
        read_only_fields = fields

    def get_rep_name(self, obj):
        return obj.rep.display_name if obj.rep else None


class CourseRepSerializer(serializers.ModelSerializer):
    username = serializers.CharField(
        source="user.username",
        read_only=True,
    )
    email = serializers.CharField(
        source="user.email",
        read_only=True,
    )
    categories_count = serializers.SerializerMethodField()

    class Meta:
        model = CourseRep
        fields = (
            "id",
            "username",
            "email",
            "display_name",
            "paystack_subaccount_code",
            "settlement_type",
            "settlement_bank",
            "account_number",
            "account_name",
            "is_active",
            "categories_count",
            "created_at",
        )
        read_only_fields = (
            "id",
            "username",
            "email",
            "paystack_subaccount_code",
            "categories_count",
            "created_at",
        )

    def get_categories_count(self, obj):
        return obj.categories.count()


class CourseRepCreateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=64)
    full_name = serializers.CharField(max_length=200)
    display_name = serializers.CharField(max_length=120)
    email = serializers.EmailField(
        required=False,
        allow_blank=True,
    )
    settlement_type = serializers.ChoiceField(
        choices=["momo", "bank"],
    )
    settlement_bank = serializers.CharField(max_length=16)
    account_number = serializers.CharField(max_length=32)
    account_name = serializers.CharField(
        max_length=120,
        required=False,
        allow_blank=True,
    )

    def validate_username(self, value):
        from apps.accounts.models import User

        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError(
                "Username is already taken."
            )

        return value

    def create(self, validated_data):
        import secrets
        import string

        from apps.accounts.models import User, UserRole

        if not hasattr(UserRole, "REP"):
            raise serializers.ValidationError(
                "UserRole.REP is not defined. Add it to "
                "accounts/models.py and migrate first."
            )

        password = "".join(
            secrets.choice(
                string.ascii_letters + string.digits
            )
            for _ in range(12)
        )

        user = User.objects.create_user(
            username=validated_data["username"],
            password=password,
            full_name=validated_data["full_name"],
            email=validated_data.get("email", ""),
            role=UserRole.REP,
            is_staff=False,
        )

        rep = CourseRep.objects.create(
            user=user,
            display_name=validated_data["display_name"],
            settlement_type=validated_data["settlement_type"],
            settlement_bank=validated_data["settlement_bank"],
            account_number=validated_data["account_number"],
            account_name=validated_data.get("account_name", ""),
        )

        rep._generated_password = password
        return rep
 