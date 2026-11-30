from django.urls import path

from .views import (
    MyReceiptsView,
    ReceiptDetailView,
    ReceiptPDFView,
    RepReceiptsView,
)

urlpatterns = [
    path("my/", MyReceiptsView.as_view(), name="my-receipts"),
    path("rep/", RepReceiptsView.as_view(), name="rep-receipts"),
    path("<uuid:pk>/", ReceiptDetailView.as_view(), name="receipt-detail"),
    path("<uuid:pk>/pdf/", ReceiptPDFView.as_view(), name="receipt-pdf"),
] 