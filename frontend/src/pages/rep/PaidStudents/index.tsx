import { useEffect, useState } from "react";
import { CheckCircle2, Download, Loader2, RefreshCw } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { EmptyState } from "../../../components/shared/EmptyState";
import { getRepPaidGrouped } from "../../../features/payments/api";
import { downloadCSV } from "../../../lib/csv";
import { formatGHS } from "../../../lib/currency";
import { formatDate } from "../../../lib/utils";
import type { PaidGroupedResponse, PaidGroup } from "../../../types";

export default function RepPaidStudentsPage() {
  const [data, setData] = useState<PaidGroupedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    setRefreshing(true);
    try {
      setData(await getRepPaidGrouped());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  function downloadGroup(group: PaidGroup) {
    const date = new Date().toISOString().slice(0, 10);
    downloadCSV(
      `classpay-${group.category.name.toLowerCase().replace(/\s+/g, "-")}-${date}.csv`,
      ["Index", "Name", "Received (GHS)", "Paid At", "Receipt"],
      group.payments.map((p) => [
        p.index_number,
        p.full_name,
        p.received,
        p.paid_at ? formatDate(p.paid_at) : "",
        p.receipt_number,
      ])
    );
  }

  if (loading) return <p className="p-8 text-neutral-500">Loading…</p>;
  if (!data) return <p className="p-8 text-neutral-500">No data.</p>;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Paid Students</h1>
          <p className="page-subtitle">
            Grouped by what they paid — earliest payer first.
          </p>
        </div>
        <Button variant="secondary" onClick={load} disabled={refreshing}>
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          Refresh
        </Button>
      </div>

      {data.groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CheckCircle2 size={22} />}
            title="No payments yet"
            description="Once students pay, they'll appear here grouped by category."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {data.groups.map((g) => (
            <Card key={g.category.id} className="overflow-hidden p-0">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4">
                <div>
                  <h2 className="font-display text-lg font-semibold">
                    {g.category.name}
                  </h2>
                  <p className="text-xs text-neutral-500">
                    {g.count} payment{g.count !== 1 ? "s" : ""} ·{" "}
                    {formatGHS(g.total_received)} received ·{" "}
                    {formatGHS(g.category.amount)} each
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => downloadGroup(g)}
                  disabled={g.payments.length === 0}
                >
                  <Download size={14} />
                  Download
                </Button>
              </div>
              {g.payments.length === 0 ? (
                <p className="px-5 py-6 text-sm text-neutral-500">
                  No paid students in this category yet.
                </p>
              ) : (
                <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                  <table className="w-full text-sm">
                    <thead className="table-head">
                      <tr>
                        <th className="table-cell text-left">Index</th>
                        <th className="table-cell text-left">Name</th>
                        <th className="table-cell text-left">Received</th>
                        <th className="table-cell text-left">Paid At</th>
                        <th className="table-cell text-left">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {g.payments.map((p) => (
                        <tr key={p.id} className="table-row">
                          <td className="table-cell font-mono">{p.index_number}</td>
                          <td className="table-cell font-medium">{p.full_name}</td>
                          <td className="table-cell font-semibold text-success">
                            {formatGHS(p.received)}
                          </td>
                          <td className="table-cell text-neutral-600">
                            {formatDate(p.paid_at)}
                          </td>
                          <td className="table-cell font-mono text-xs text-neutral-500">
                            {p.receipt_number || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
} 