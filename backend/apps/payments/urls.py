from django.urls import path

from .views import (
    CategoryDetailView,
    CategoryListView,
    InitiatePaymentView,
    MyPaymentsView,
    PaidStudentsGroupedView,
    PaymentListView,
    PaystackWebhookView,
    PlatformOverviewView,
    RepCreateSubaccountView,
    RepDashboardView,
    RepDetailView,
    RepListCreateView,
    SimulatePaidView,
    VerifyPaymentView,
)

urlpatterns = [
    path("categories/", CategoryListView.as_view(), name="categories"),
    path("categories/<uuid:pk>/", CategoryDetailView.as_view(), name="category-detail"),
    path("reps/", RepListCreateView.as_view(), name="reps"),
    path("reps/<uuid:pk>/", RepDetailView.as_view(), name="rep-detail"),
    path(
        "reps/<uuid:pk>/create-subaccount/",
        RepCreateSubaccountView.as_view(),
        name="rep-create-subaccount",
    ),
    path("rep/dashboard/", RepDashboardView.as_view(), name="rep-dashboard"),
    path("rep/paid/", PaidStudentsGroupedView.as_view(), name="rep-paid"),
    path("platform-overview/", PlatformOverviewView.as_view(), name="platform-overview"),
    path("my/", MyPaymentsView.as_view(), name="my-payments"),
    path("initiate/", InitiatePaymentView.as_view(), name="initiate"),
    path("<uuid:pk>/verify/", VerifyPaymentView.as_view(), name="verify"),
    path("<uuid:pk>/simulate-paid/", SimulatePaidView.as_view(), name="simulate-paid"),
    path("", PaymentListView.as_view(), name="payment-list"),
    path("webhook/paystack/", PaystackWebhookView.as_view(), name="paystack-webhook"),
] 