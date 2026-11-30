from rest_framework import serializers

from .models import ImportBatch


class ImportBatchSerializer(serializers.ModelSerializer):
    class Meta:
        model = ImportBatch
        fields = ("id", "filename", "status", "parsed_rows",
                  "created_count", "created_at")
        read_only_fields = fields