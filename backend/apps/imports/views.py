from rest_framework import status
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.views import IsAdmin

from .models import ImportBatch
from .serializers import ImportBatchSerializer
from .services import confirm_import, parse_file


class ImportUploadView(APIView):
    permission_classes = [IsAdmin]
    parser_classes = [MultiPartParser]

    def post(self, request):
        file = request.FILES.get("file")
        if not file:
            return Response(
                {"detail": "No file provided."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            rows = parse_file(file.name, file.read())
        except Exception as exc:
            return Response(
                {"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST
            )
        if not rows:
            return Response(
                {"detail": "No data rows found."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        batch = ImportBatch.objects.create(
            filename=file.name,
            parsed_rows=rows,
            created_by=request.user,
        )
        return Response(
            ImportBatchSerializer(batch).data, status=status.HTTP_201_CREATED
        )


class ImportConfirmView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, pk):
        try:
            batch = ImportBatch.objects.get(pk=pk)
        except ImportBatch.DoesNotExist:
            return Response({"detail": "Batch not found."}, status=404)
        if batch.status == ImportBatch.Status.CONFIRMED:
            return Response(
                {"detail": "Already confirmed."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        created = confirm_import(batch)
        return Response(
            {"created": created, "batch": ImportBatchSerializer(batch).data}
        )


class ImportBatchListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        batches = ImportBatch.objects.all()[:50]
        return Response(ImportBatchSerializer(batches, many=True).data) 