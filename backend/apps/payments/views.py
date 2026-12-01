from decimal import Decimal

from django.conf import settings
from django.db.models import Count, Sum
from django.http import HttpResponse
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.views import IsAdmin

from .models import CourseRep, Payment, PaymentCategory
from .serializers import (
    CategorySerializer,
    CourseRepCreateSerializer,
    CourseRepSerializer,
    PaymentSerializer,
)
from .services import (
    compute_split_amounts,
    create_paystack_subaccount,
    initialize_paystack,
    mark_payment_paid,
    paystack_configured,
    verify_paystack,
    verify_webhook_signature,
)


def _is_rep(user):
    return user.is_authenticated and user.role == "rep"


def _rep_for(user):
    return getattr(user, "rep_profile", None)


# ---------------------------------------------------------------------------
# Categories — reps create/manage; admin read-only
# ---------------------------------------------------------------------------


class CategoryListView(APIView):
    def get(self, request):
        if not request.user.is_authenticated:
            return Response(status=status.HTTP_403_FORBIDDEN)

        if _is_rep(request.user):
            # Course reps see only their own active categories.
            qs = PaymentCategory.objects.filter(
                assigned_rep=request.user.rep_profile,
                is_active=True,
            )

        elif request.user.is_admin:
            # Admins can see all categories.
            qs = PaymentCategory.objects.all()

        elif request.user.is_student:
            # Students see all active categories.
            qs = PaymentCategory.objects.filter(is_active=True)

        else:
            return Response(status=status.HTTP_403_FORBIDDEN)

        qs = qs.select_related("assigned_rep").order_by(
            "display_order",
            "name",
        )

        return Response(
            CategorySerializer(qs, many=True).data
        )

    def post(self, request):
        if not request.user.is_authenticated:
            return Response(status=status.HTTP_403_FORBIDDEN)

        # Validate the submitted category data.
        serializer = CategorySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        if request.user.is_admin:
            # Admin can assign an active rep or leave the category
            # unassigned (platform category).
            serializer.save()

        elif _is_rep(request.user):
            # A course rep cannot assign a category to another rep.
            # Always force ownership to the logged-in rep.
            serializer.save(
                assigned_rep=request.user.rep_profile
            )

        else:
            return Response(
                {
                    "detail": "You do not have permission to create categories."
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        return Response(
            CategorySerializer(serializer.instance).data,
            status=status.HTTP_201_CREATED,
        )
 
     


class CategoryDetailView(APIView):
    def _get(self, request, pk):
        qs = PaymentCategory.objects.all()
        if _is_rep(request.user):
            qs = qs.filter(assigned_rep=request.user.rep_profile)
        elif not request.user.is_admin:
            return None
        return qs.filter(pk=pk).first()

    def patch(self, request, pk):
        if not _is_rep(request.user):
            return Response(status=status.HTTP_403_FORBIDDEN)
        cat = self._get(request, pk)
        if not cat:
            return Response(status=404)
        s = CategorySerializer(cat, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(s.data)

    def delete(self, request, pk):
        if not _is_rep(request.user):
            return Response(status=status.HTTP_403_FORBIDDEN)
        cat = self._get(request, pk)
        if not cat:
            return Response(status=404)
        cat.is_active = False
        cat.save(update_fields=["is_active", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Course Reps — superadmin manages
# ---------------------------------------------------------------------------

class RepListCreateView(APIView):
    def get(self, request):
        if not request.user.is_admin:
            return Response(status=status.HTTP_403_FORBIDDEN)
        reps = CourseRep.objects.select_related("user").order_by("display_name")
        return Response(CourseRepSerializer(reps, many=True).data)

    def post(self, request):
        if not request.user.is_admin:
            return Response(status=status.HTTP_403_FORBIDDEN)
        s = CourseRepCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        rep = s.save()
        return Response(
            {
                "rep": CourseRepSerializer(rep).data,
                "generated_password": getattr(rep, "_generated_password", None),
            },
            status=status.HTTP_201_CREATED,
        )


class RepDetailView(APIView):
    def patch(self, request, pk):
        if not request.user.is_admin:
            return Response(status=status.HTTP_403_FORBIDDEN)
        try:
            rep = CourseRep.objects.select_related("user").get(pk=pk)
        except CourseRep.DoesNotExist:
            return Response(status=404)

        if "is_active" in request.data:
            rep.is_active = bool(request.data["is_active"])

        if not rep.paystack_subaccount_code:
            for field in (
                "display_name", "settlement_type", "settlement_bank",
                "account_number", "account_name",
            ):
                if field in request.data:
                    setattr(rep, field, request.data[field])
        else:
            if "display_name" in request.data:
                rep.display_name = request.data["display_name"]
            # If MoMo number/bank changes, subaccount must be recreated
            if (
                "account_number" in request.data
                and request.data["account_number"] != rep.account_number
            ) or (
                "settlement_bank" in request.data
                and request.data["settlement_bank"] != rep.settlement_bank
            ):
                rep.paystack_subaccount_code = None

        rep.save()
        return Response(CourseRepSerializer(rep).data)

    def delete(self, request, pk):
        if not request.user.is_admin:
            return Response(status=status.HTTP_403_FORBIDDEN)
        try:
            rep = CourseRep.objects.get(pk=pk)
        except CourseRep.DoesNotExist:
            return Response(status=404)
        rep.is_active = False
        rep.save(update_fields=["is_active", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class RepCreateSubaccountView(APIView):
    def post(self, request, pk):
        if not request.user.is_admin:
            return Response(status=status.HTTP_403_FORBIDDEN)
        try:
            rep = CourseRep.objects.select_related("user").get(pk=pk)
        except CourseRep.DoesNotExist:
            return Response(status=404)
        if rep.paystack_subaccount_code:
            return Response(
                {"detail": "Subaccount already exists.",
                 "code": rep.paystack_subaccount_code},
                status=status.HTTP_400_BAD_REQUEST,
            )
        code = create_paystack_subaccount(rep)
        if not code:
            return Response(
                {"detail": "Paystack rejected the subaccount. Check server logs."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({"subaccount_code": code})


# ---------------------------------------------------------------------------
# Student payments
# ---------------------------------------------------------------------------

class MyPaymentsView(APIView):
    def get(self, request):
        if not request.user.is_student:
            return Response(status=status.HTTP_403_FORBIDDEN)
        qs = Payment.objects.filter(
            student=request.user.student_profile
        ).select_related("category", "rep")
        return Response(PaymentSerializer(qs, many=True).data)


class InitiatePaymentView(APIView):
    def post(self, request):
        if not request.user.is_student:
            return Response(status=status.HTTP_403_FORBIDDEN)
        category_id = request.data.get("category_id")
        try:
            category = PaymentCategory.objects.select_related(
                "assigned_rep"
            ).get(pk=category_id, is_active=True)
        except PaymentCategory.DoesNotExist:
            return Response({"detail": "Category not found."}, status=404)

        student = request.user.student_profile
        existing = Payment.objects.filter(
            student=student, category=category
        ).first()
        if existing and existing.status == Payment.Status.PAID:
            return Response(
                {"detail": "Already paid."}, status=status.HTTP_400_BAD_REQUEST
            )

        if category.assigned_rep:
            platform_fee, rep_share = compute_split_amounts(category.amount)
        else:
            platform_fee = Decimal("0.00")
            rep_share = Decimal("0.00")

        if existing and existing.status == Payment.Status.PENDING:
            payment = existing
            payment.rep = category.assigned_rep
            payment.platform_fee = platform_fee
            payment.rep_share = rep_share
            payment.save(
                update_fields=["rep", "platform_fee", "rep_share", "updated_at"]
            )
        else:
            payment = Payment.objects.create(
                student=student,
                category=category,
                amount=category.amount,
                rep=category.assigned_rep,
                platform_fee=platform_fee,
                rep_share=rep_share,
            )

        callback_url = f"{settings.FRONTEND_URL}/student/make-payment"
        result = initialize_paystack(payment, callback_url)
        return Response(
            {
                "payment": PaymentSerializer(payment).data,
                "authorization_url": result["authorization_url"] if result else None,
                "access_code": result.get("access_code") if result else None,
                "paystack_configured": paystack_configured(),
            }
        )


class VerifyPaymentView(APIView):
    def post(self, request, pk):
        if not request.user.is_student:
            return Response(status=status.HTTP_403_FORBIDDEN)
        try:
            payment = Payment.objects.get(
                pk=pk, student=request.user.student_profile
            )
        except Payment.DoesNotExist:
            return Response(status=404)
        if payment.status == Payment.Status.PAID:
            return Response({"status": "paid"})
        if not payment.paystack_reference:
            return Response({"status": "unverified"})
        if verify_paystack(payment.paystack_reference):
            mark_payment_paid(payment)
            return Response({"status": "paid"})
        return Response({"status": "unverified"})


class SimulatePaidView(APIView):
    def post(self, request, pk):
        if not settings.DEBUG:
            return Response(status=status.HTTP_403_FORBIDDEN)
        if not (request.user.is_admin or _is_rep(request.user)):
            return Response(status=status.HTTP_403_FORBIDDEN)
        try:
            payment = Payment.objects.get(pk=pk)
        except Payment.DoesNotExist:
            return Response(status=404)
        if _is_rep(request.user) and payment.rep != request.user.rep_profile:
            return Response(status=status.HTTP_403_FORBIDDEN)
        mark_payment_paid(payment)
        return Response({"status": "paid"})


class PaystackWebhookView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        signature = request.headers.get("x-paystack-signature", "")
        if not verify_webhook_signature(request.body, signature):
            return HttpResponse(status=401)
        payload = request.data
        if payload.get("event") != "charge.success":
            return HttpResponse(status=200)
        ref = payload["data"].get("reference", "")
        try:
            payment = Payment.objects.get(paystack_reference=ref)
        except Payment.DoesNotExist:
            return HttpResponse(status=200)
        if verify_paystack(ref):
            mark_payment_paid(payment)
        return HttpResponse(status=200)


class PaymentListView(APIView):
    def get(self, request):
        if _is_rep(request.user):
            qs = Payment.objects.filter(
                rep=request.user.rep_profile
            ).select_related("student", "category", "rep")
        elif request.user.is_admin:
            # Admin sees aggregate only — NOT individual payments.
            return Response(
                {"detail": "Use /platform-overview/ for aggregates."},
                status=status.HTTP_403_FORBIDDEN,
            )
        else:
            return Response(status=status.HTTP_403_FORBIDDEN)

        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        return Response(PaymentSerializer(qs[:500], many=True).data)


# ---------------------------------------------------------------------------
# Rep dashboard & grouped paid students
# ---------------------------------------------------------------------------

class RepDashboardView(APIView):
    def get(self, request):
        if not _is_rep(request.user):
            return Response(status=status.HTTP_403_FORBIDDEN)
        rep = request.user.rep_profile

        paid = Payment.objects.filter(rep=rep, status=Payment.Status.PAID)
        total_received = (
            paid.aggregate(s=Sum("rep_share"))["s"] or Decimal("0.00")
        )

        # Every active category, even zero-payment ones.
        cats = {
            str(c.id): {
                "id": str(c.id),
                "name": c.name,
                "amount_due": str(c.amount),
                "count": 0,
                "received": "0.00",
            }
            for c in rep.categories.filter(is_active=True).order_by(
                "display_order", "name"
            )
        }

        for row in (
            paid.values("category__id")
            .annotate(count=Count("id"), received=Sum("rep_share"))
        ):
            key = str(row["category__id"])
            if key in cats:
                cats[key]["count"] = row["count"]
                cats[key]["received"] = f"{(row['received'] or 0):.2f}"

        return Response({
            "total_received": f"{total_received:.2f}",
            "payment_count": paid.count(),
            "categories": list(cats.values()),
        }) 
     


class PaidStudentsGroupedView(APIView):
    """Rep-only: payments grouped by category, sorted by paid_at ascending."""

    def get(self, request):
        if not _is_rep(request.user):
            return Response(status=status.HTTP_403_FORBIDDEN)
        rep = request.user.rep_profile
        categories = rep.categories.filter(is_active=True).order_by(
            "display_order", "name"
        )
        result = []
        for cat in categories:
            payments = (
                Payment.objects.filter(
                    rep=rep, category=cat, status=Payment.Status.PAID
                )
                .select_related("student")
                .order_by("paid_at", "created_at")
            )
            total_received = sum(
                (p.rep_share for p in payments), Decimal("0.00")
            )
            result.append({
                "category": {
                    "id": str(cat.id),
                    "name": cat.name,
                    "amount": str(cat.amount),
                },
                "payments": [
                    {
                        "id": str(p.id),
                        "index_number": p.student.index_number,
                        "full_name": p.student.full_name,
                        "gender": p.student.gender,
                        "received": str(p.rep_share),
                        "paid_at": p.paid_at.isoformat() if p.paid_at else None,
                        "receipt_number": (
                            p.receipt.receipt_number
                            if hasattr(p, "receipt") else ""
                        ),
                    }
                    for p in payments
                ],
                "count": payments.count(),
                "total_received": f"{total_received:.2f}",
            })
        return Response({"groups": result})
 
     

class PlatformOverviewView(APIView):
    """Superadmin only — aggregate revenue, no breakdown."""

    def get(self, request):
        if not request.user.is_admin:
            return Response(status=status.HTTP_403_FORBIDDEN)

        from apps.students.models import Student

        paid = Payment.objects.filter(status=Payment.Status.PAID)
        gross = paid.aggregate(s=Sum("amount"))["s"] or Decimal("0.00")
        fee = paid.aggregate(s=Sum("platform_fee"))["s"] or Decimal("0.00")
        rep_share = paid.aggregate(s=Sum("rep_share"))["s"] or Decimal("0.00")

        return Response({
            "total_students": Student.objects.filter(is_active=True).count(),
            "total_reps": CourseRep.objects.filter(is_active=True).count(),
            "gross_collected": f"{gross:.2f}",
            "platform_fee": f"{fee:.2f}",
            "rep_share": f"{rep_share:.2f}",
            "payment_count": paid.count(),
        }) 