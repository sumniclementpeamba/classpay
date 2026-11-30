from rest_framework import serializers

from .models import Student


class StudentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Student
        fields = (
            "id",
            "index_number",
            "full_name",
            "gender",
            "email",
            "phone",
            "is_active",
            "created_at",
        )
        read_only_fields = ("id", "index_number", "created_at") 