import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  Users,
} from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
// @ts-expect-error EmptyState is a JSX module without a TypeScript declaration.
import { EmptyState } from "../../../components/shared/EmptyState";
import { getPaidStudents } from "../../../features/receipts/api";
import { downloadCSV } from "../../../lib/csv";
import { formatGHS } from "../../../lib/currency";
import { formatDate } from "../../../lib/utils";
import type { PaidStudentsResponse } from "../../../types";

const genderLabel: Record<string, string> = {
  male: "Male",
  female: "Female",
  other: "Other",
};

type Order =
  | "paid_at"
  | "-paid_at"
  | "amount"
  | "-amount"
  | "index_number"
  | "-index_number";

export default function PaidStudentsPage() {
  const [data, setData] = useState<PaidStudentsResponse | null>(null);
  const [order, setOrder] = useState<Order>("paid_at");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load(currentOrder: Order = order) {
    setRefreshing(true);
    try {
      const r = await getPaidStudents(currentOrder);
      setData(r);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    load(order);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);

  function toggleOrder(column: "amount" | "paid_at" | "index_number") {
    setOrder((prev) =>
      prev === column ? (`-${column}` as Order) : (column as Order)
    );
  }

  function SortIcon({
    column,
  }: {
    column: "amount" | "paid_at" | "index_number";
  }) {
    if (order === column) return <ArrowUp size={12} />;
    if (order === `-${column}`) return <ArrowDown size={12} />;
    return <span className="text-neutral-300">↕</span>;
  }

  function handleDownload() {
    if (!data || data.payments.length === 0) return;
    const date = new Date().toISOString().slice(0, 10);
    downloadCSV(
      `classpay-paid-${date}.csv`,
      [
        "Index Number",
        "Full Name",
        "Gender",
        "Category",
        "Amount (GHS)",
        "Paid At",
        "Receipt Number",
      ],
      data.payments.map((p) => [
        p.index_number,
        p.full_name,
        genderLabel[p.gender] ?? p.gender ?? "",
        p.category_name,
        p.amount,
        p.paid_at ? formatDate(p.paid_at) : "",
        p.receipt_number,
      ])
    );
  }

  const orderLabel = order.startsWith("-")
    ? order.slice(1)
    : order;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="page-title">Paid Students</h1>
          <p className="page-subtitle">
            Every confirmed payment — earliest payer first by default. Click a
            column header to re-sort by {orderLabel.replace("_", " ")}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => load()}
            disabled={refreshing}
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button
            onClick={handleDownload}
            disabled={!data || data.payments.length === 0}
          >
            <Download size={16} />
            Download CSV
          </Button>
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-neutral-500">
                  Payments received
                </p>
                <p className="mt-2 font-display text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
                  {data.totals.count}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <CheckCircle2 size={20} />
              </div>
            </div>
          </Card>
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-neutral-500">
                  Total amount
                </p>
                <p className="mt-2 font-display text-2xl font-bold tracking-tight text-success sm:text-3xl">
                  {formatGHS(data.totals.amount)}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">
                <Download size={20} />
              </div>
            </div>
          </Card>
        </div>
      )}

      <Card className="overflow-hidden p-0">
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <Loader2 size={20} className="animate-spin text-neutral-400" />
          </div>
        ) : !data || data.payments.length === 0 ? (
          <EmptyState
            icon={<Users size={22} />}
            title="No payments yet"
            description="Once students complete payments, they'll appear here in order of who paid first."
          />
        ) : (
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className="w-full text-sm">
              <thead className="table-head">
                <tr>
                  <th
                    className="table-cell cursor-pointer select-none whitespace-nowrap text-left font-semibold text-neutral-600"
                    onClick={() => toggleOrder("index_number")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Index <SortIcon column="index_number" />
                    </span>
                  </th>
                  <th className="table-cell text-left font-semibold text-neutral-600">
                    Name
                  </th>
                  <th className="table-cell text-left font-semibold text-neutral-600">
                    Category
                  </th>
                  <th
                    className="table-cell cursor-pointer select-none whitespace-nowrap text-left font-semibold text-neutral-600"
                    onClick={() => toggleOrder("amount")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Amount <SortIcon column="amount" />
                    </span>
                  </th>
                  <th
                    className="table-cell cursor-pointer select-none whitespace-nowrap text-left font-semibold text-neutral-600"
                    onClick={() => toggleOrder("paid_at")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Paid At <SortIcon column="paid_at" />
                    </span>
                  </th>
                  <th className="table-cell text-left font-semibold text-neutral-600">
                    Receipt
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {data.payments.map((p) => (
                  <tr key={p.id} className="table-row">
                    <td className="table-cell whitespace-nowrap font-mono text-neutral-700">
                      {p.index_number}
                    </td>
                    <td className="table-cell whitespace-nowrap font-medium text-neutral-900">
                      {p.full_name}
                    </td>
                    <td className="table-cell whitespace-nowrap text-neutral-600">
                      {p.category_name}
                    </td>
                    <td className="table-cell whitespace-nowrap font-semibold text-success">
                      {formatGHS(p.amount)}
                    </td>
                    <td className="table-cell whitespace-nowrap text-neutral-600">
                      {formatDate(p.paid_at)}
                    </td>
                    <td className="table-cell whitespace-nowrap font-mono text-xs text-neutral-500">
                      {p.receipt_number || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
} 