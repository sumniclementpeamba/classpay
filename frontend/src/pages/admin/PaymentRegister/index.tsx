import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { StatusPill } from "../../../components/ui/StatusPill";
import { getRegister } from "../../../features/receipts/api";
import { simulatePaid } from "../../../features/payments/api";
import { formatGHS } from "../../../lib/currency";
import type { RegisterResponse } from "../../../types";

export default function PaymentRegisterPage() {
  const [data, setData] = useState<RegisterResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    setRefreshing(true);
    try {
      setData(await getRegister());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  if (loading) return <p className="p-8 text-neutral-500">Loading…</p>;
  if (!data) return <p className="p-8 text-neutral-500">No data.</p>;

  async function markPaid(paymentId: string) {
    await simulatePaid(paymentId);
    load();
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-neutral-900">
            Payment Register
          </h1>
          <p className="mt-1 text-neutral-500">Sorted by index number.</p>
        </div>
        <Button variant="secondary" onClick={load} disabled={refreshing}>
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <Card>
          <p className="text-sm font-medium text-neutral-500">Expected</p>
          <p className="mt-2 font-display text-2xl font-bold">
            {formatGHS(data.totals.expected)}
          </p>
        </Card>
        <Card>
          <p className="text-sm font-medium text-neutral-500">Collected</p>
          <p className="mt-2 font-display text-2xl font-bold text-success">
            {formatGHS(data.totals.collected)}
          </p>
        </Card>
        <Card>
          <p className="text-sm font-medium text-neutral-500">Outstanding</p>
          <p className="mt-2 font-display text-2xl font-bold text-danger">
            {formatGHS(data.totals.outstanding)}
          </p>
        </Card>
      </div>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="table-head">
              <tr>
                <th className="table-cell text-left font-semibold text-neutral-600">Index</th>
                <th className="table-cell text-left font-semibold text-neutral-600">Name</th>
                {data.categories.map((c) => (
                  <th key={c.id} className="table-cell text-left font-semibold text-neutral-600">
                    <div>{c.name}</div>
                    <div className="text-xs font-normal text-neutral-500">
                      {formatGHS(c.amount)}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {data.students.map((s) => (
                <tr key={s.id} className="table-row">
                  <td className="table-cell font-mono font-medium text-neutral-700">
                    {s.index_number}
                  </td>
                  <td className="table-cell font-medium text-neutral-900">{s.full_name}</td>
                  {data.categories.map((c) => {
                    const p = s.payments[c.id] ?? { status: "unpaid" as const, payment_id: null };
                    return (
                      <td key={c.id} className="table-cell">
                        <div className="flex items-center gap-2">
                          <StatusPill status={p.status} />
                          {p.status === "pending" && p.payment_id && (
                            <Button
                              size="sm"
                              variant="subtle"
                              onClick={() => markPaid(p.payment_id!)}
                            >
                              Verify
                            </Button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
              {data.students.length === 0 && (
                <tr>
                  <td
                    colSpan={2 + data.categories.length}
                    className="p-10 text-center text-neutral-500"
                  >
                    No students. Import first.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
} 