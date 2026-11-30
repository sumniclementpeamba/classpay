from django.contrib import admin

from .models import Student


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = ("index_number", "full_name", "gender", "email", "is_active", "user")
    search_fields = ("index_number", "full_name", "email")
    list_filter = ("is_active", "gender")
    ordering = ("index_number",) 