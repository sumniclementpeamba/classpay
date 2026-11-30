from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.db import models
from django.utils import timezone

from apps.core.models import BaseModel

from .managers import UserManager


class UserRole(models.TextChoices):
    ADMIN = "admin", "Administrator"
    STUDENT = "student", "Student"
    REP = "rep", "Course Rep"


class User(AbstractBaseUser, PermissionsMixin, BaseModel):
    username = models.CharField(max_length=64, unique=True, db_index=True)
    email = models.EmailField(blank=True)
    full_name = models.CharField(max_length=200, blank=True)
    role = models.CharField(max_length=16, choices=UserRole.choices,
                            default=UserRole.STUDENT, db_index=True)
    must_change_password = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "username"
    REQUIRED_FIELDS = []

    class Meta:
        db_table = "accounts_user"

    def __str__(self):
        return self.username

    @property
    def is_admin(self):
        return self.role == UserRole.ADMIN

    @property
    def is_student(self):
        return self.role == UserRole.STUDENT 