from django.http import FileResponse
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Receipt
from .serializers import ReceiptSerializer
from .services import build_receipt_pdf


class MyReceiptsView(APIView):
    def get(self, request):
        if not request.user.is_student:
            return Response(status=status.HTTP_403_FORBIDDEN)
        receipts = Receipt.objects.filter(
            payment__student=request.user.student_profile
        ).select_related("payment__student", "payment__category", "payment__rep")
        return Response(ReceiptSerializer(receipts, many=True).data)


class RepReceiptsView(APIView):
    """Rep sees receipts for their own payments only."""

    def get(self, request):
        if request.user.role != "rep":
            return Response(status=status.HTTP_403_FORBIDDEN)
        receipts = Receipt.objects.filter(
            payment__rep=request.user.rep_profile
        ).select_related("payment__student", "payment__category", "payment__rep")
        return Response(ReceiptSerializer(receipts, many=True).data)


class ReceiptDetailView(APIView):
    def get(self, request, pk):
        try:
            receipt = Receipt.objects.select_related(
                "payment__student", "payment__category", "payment__rep"
            ).get(pk=pk)
        except Receipt.DoesNotExist:
            return Response(status=404)
        if request.user.is_student and receipt.payment.student.user_id != request.user.id:
            return Response(status=status.HTTP_403_FORBIDDEN)
        if request.user.role == "rep" and receipt.payment.rep != request.user.rep_profile:
            return Response(status=status.HTTP_403_FORBIDDEN)
        return Response(ReceiptSerializer(receipt).data)


class ReceiptPDFView(APIView):
    """Download receipt as PDF. Student (own) or rep (their payments)."""

    def get(self, request, pk):
        try:
            receipt = Receipt.objects.select_related(
                "payment__student", "payment__category", "payment__rep"
            ).get(pk=pk)
        except Receipt.DoesNotExist:
            return Response(status=404)

        if request.user.is_student:
            if receipt.payment.student.user_id != request.user.id:
                return Response(status=status.HTTP_403_FORBIDDEN)
        elif request.user.role == "rep":
            if receipt.payment.rep != request.user.rep_profile:
                return Response(status=status.HTTP_403_FORBIDDEN)
        else:
            return Response(status=status.HTTP_403_FORBIDDEN)

        pdf = build_receipt_pdf(receipt)
        response = FileResponse(
            iter([pdf]),
            content_type="application/pdf",
            as_attachment=True,
            filename=f"{receipt.receipt_number}.pdf",
        )
        return response 