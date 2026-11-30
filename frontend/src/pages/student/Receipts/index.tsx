import { useEffect, useState } from "react";
import { Download, Loader2, Receipt as ReceiptIcon } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { EmptyState } from "../../../components/shared/EmptyState";
import {
  downloadReceiptPdf,
  listMyReceipts,
} from "../../../features/receipts/api";
import { formatGHS } from "../../../lib/currency";
import { formatDate } from "../../../lib/utils";
import type { Receipt } from "../../../types";

export default function MyReceiptsPage() {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listMyReceipts()
      .then(setReceipts)
      .finally(() => setLoading(false));
  }, []);

  async function handleDownload(receipt: Receipt) {
    setDownloadingId(receipt.id);
    setError(null);
    try {
      await downloadReceiptPdf(
        receipt.id,
        `${receipt.receipt_number}.pdf`
      );
    } catch (e: any) {
      setError(
        e?.response?.status === 401
          ? "Session expired. Please sign in again."
          : "Could not download the receipt. Please try again."
      );
    } finally {
      setDownloadingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 size={20} className="animate-spin text-neutral-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="page-title">My receipts</h1>
        <p className="page-subtitle">
          {receipts.length === 0
            ? "Receipts appear here after you make a payment."
            : `${receipts.length} receipt${receipts.length !== 1 ? "s" : ""} issued. Download any as PDF for your records.`}
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-danger/20 bg-danger/5 px-3.5 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {receipts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ReceiptIcon size={22} />}
            title="No receipts yet"
            description="Make a payment to generate your first receipt."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {receipts.map((r) => {
            const busy = downloadingId === r.id;
            return (
              <Card key={r.id}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs text-neutral-500">
                      {r.receipt_number}
                    </p>
                    <p className="mt-1 font-display text-lg font-semibold text-neutral-900">
                      {r.category_name}
                    </p>
                    <p className="mt-0.5 text-sm text-neutral-500">
                      Paid {formatDate(r.paid_at)}
                      {r.rep_name && r.rep_name !== "ClassPay" && (
                        <>
                          {" · "}
                          <span className="text-neutral-600">
                            Received by {r.rep_name}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <p className="font-display text-2xl font-bold text-success">
                      {formatGHS(r.amount)}
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleDownload(r)}
                      disabled={busy}
                    >
                      {busy ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span className="hidden sm:inline">Preparing…</span>
                        </>
                      ) : (
                        <>
                          <Download size={14} />
                          <span className="hidden sm:inline">Download PDF</span>
                          <span className="sm:hidden">PDF</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
} 