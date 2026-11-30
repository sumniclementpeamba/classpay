import { api } from "../../api/client";
import type { Receipt } from "../../types";

export async function listMyReceipts(): Promise<Receipt[]> {
  const res = await api.get<Receipt[]>("/receipts/my/");
  return res.data;
}

export async function listRepReceipts(): Promise<Receipt[]> {
  const res = await api.get<Receipt[]>("/receipts/rep/");
  return res.data;
}

/**
 * Fetch the receipt PDF as a blob (authenticated) and trigger a browser
 * download. Returns void on success; throws on failure.
 *
 * Why not a plain <a href>? Browsers don't send the Authorization header
 * on navigation, so the DRF endpoint returns 401. Fetching via axios uses
 * the interceptor that attaches the JWT.
 */
export async function downloadReceiptPdf(
  receiptId: string,
  filename?: string
): Promise<void> {
  const res = await api.get(`/receipts/${receiptId}/pdf/`, {
    responseType: "blob",
  });
  const blob = new Blob([res.data], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename ?? `receipt-${receiptId.slice(0, 8)}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
} 