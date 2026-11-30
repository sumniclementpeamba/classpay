import { useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { StatusPill } from "../../../components/ui/StatusPill";
import { listMyPayments, simulatePaid } from "../../../features/payments/api";
import { formatGHS } from "../../../lib/currency";
import { formatDate } from "../../../lib/utils";
import type { Payment } from "../../../types";

export default function RepPaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      setPayments(await listMyPayments());
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function verify(id: string) {
    setBusy(id);
    try {
      await simulatePaid(id);
      await load();
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <p className="p-8 text-neutral-500">Loading…</p>;

  const pending = payments.filter((p) => p.status === "pending");
  const paid = payments.filter((p) => p.status === "paid");

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Payments</h1>
          <p className="page-subtitle">
            Verify pending payments when they arrive.
          </p>
        </div>
        <Button variant="secondary" onClick={load}>
          <RefreshCw size={16} /> Refresh
        </Button>
      </div>

      <Card>
        <h2 className="mb-3 font-display text-lg font-semibold">
          Pending ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p className="text-sm text-neutral-500">No pending payments.</p>
        ) : (
          <div className="divide-y divide-neutral-100">
            {pending.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between py-3"
              >
                <div>
                  <p className="font-medium">
                    {p.student_name} ·{" "}
                    <span className="font-mono text-xs">{p.student_index}</span>
                  </p>
                  <p className="text-sm text-neutral-500">
                    {p.category_name} · {formatGHS(p.amount)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status={p.status} />
                  <Button
                    size="sm"
                    onClick={() => verify(p.id)}
                    disabled={busy === p.id}
                  >
                    {busy === p.id ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      "Verify"
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 font-display text-lg font-semibold">
          Confirmed ({paid.length})
        </h2>
        {paid.length === 0 ? (
          <p className="text-sm text-neutral-500">No confirmed payments yet.</p>
        ) : (
          <div className="divide-y divide-neutral-100">
            {paid.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between py-3"
              >
                <div>
                  <p className="font-medium">
                    {p.student_name} ·{" "}
                    <span className="font-mono text-xs">{p.student_index}</span>
                  </p>
                  <p className="text-sm text-neutral-500">
                    {p.category_name} · {formatDate(p.paid_at)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-success">
                    {formatGHS(p.rep_share)}
                  </p>
                  <p className="text-xs text-neutral-500">Received</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
} 