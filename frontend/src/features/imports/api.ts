import { api } from "../../api/client";
import type { CreatedCredential, ImportBatch } from "../../types";

export async function uploadFile(file: File): Promise<ImportBatch> {
  const form = new FormData();
  form.append("file", file);
  const res = await api.post<ImportBatch>("/imports/upload/", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}

export async function confirmImport(batchId: string) {
  const res = await api.post<{
    created: CreatedCredential[];
    batch: ImportBatch;
  }>(`/imports/${batchId}/confirm/`);
  return res.data;
}

export async function listBatches(): Promise<ImportBatch[]> {
  const res = await api.get<ImportBatch[]>("/imports/");
  return res.data;
} 