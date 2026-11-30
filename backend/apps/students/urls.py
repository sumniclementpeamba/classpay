from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import MeView, StudentViewSet

router = DefaultRouter()
router.register("", StudentViewSet, basename="student")

urlpatterns = [
    path("me/", MeView.as_view(), name="student-me"),
] + router.urls 