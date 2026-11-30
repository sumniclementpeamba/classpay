from django.db import models

from apps.core.models import BaseModel


class Gender(models.TextChoices):
    MALE = "male", "Male"
    FEMALE = "female", "Female"
    OTHER = "other", "Other"


class Student(BaseModel):
    index_number = models.CharField(max_length=32, unique=True, db_index=True)
    full_name = models.CharField(max_length=200)
    gender = models.CharField(
        max_length=10, choices=Gender.choices, blank=True, default=""
    )
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=32, blank=True)
    user = models.OneToOneField(
        "accounts.User",
        on_delete=models.PROTECT,
        related_name="student_profile",
        null=True,
        blank=True,
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "students_student"
        ordering = ["index_number"]

    def __str__(self):
        return f"{self.index_number} — {self.full_name}" 