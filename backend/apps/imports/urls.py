from django.urls import path

from .views import ImportBatchListView, ImportConfirmView, ImportUploadView

urlpatterns = [
    path("upload/", ImportUploadView.as_view(), name="import-upload"),
    path("<uuid:pk>/confirm/", ImportConfirmView.as_view(), name="import-confirm"),
    path("", ImportBatchListView.as_view(), name="import-list"),
]