import { useEffect, useState } from "react";
import { Banknote, CreditCard, TrendingUp } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { getRepDashboard } from "../../../features/payments/api";
import { formatGHS } from "../../../lib/currency";
import type { RepDashboard } from "../../../types";

export default function RepDashboardPage() {
  const [data, setData] = useState<RepDashboard | null>(null);

  useEffect(() => {
    getRepDashboard().then(setData);
  }, []);

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Your class collections at a glance.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Stat
          label="Received"
          value={data ? formatGHS(data.total_received) : "…"}
          tone="success"
          icon={<Banknote size={20} />}
        />
        <Stat
          label="Payments"
          value={data ? String(data.payment_count) : "…"}
          tone="brand"
          icon={<TrendingUp size={20} />}
        />
      </div>

      <Card>
        <h2 className="mb-3 font-display text-lg font-semibold text-neutral-900">
          By category
        </h2>
        {data && data.categories.length > 0 ? (
          <div className="divide-y divide-neutral-100">
            {data.categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-neutral-900">
                    {c.name}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {formatGHS(c.amount_due)} due · {c.count} paid
                  </p>
                </div>
                <span
                  className={
                    c.count === 0
                      ? "text-sm font-medium text-neutral-400"
                      : "text-sm font-semibold text-success"
                  }
                >
                  {formatGHS(c.received)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
              <CreditCard size={22} />
            </div>
            <p className="font-medium text-neutral-900">No categories yet</p>
            <p className="mt-1 text-sm text-neutral-500">
              Create one from the Categories page to start collecting payments.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string;
  tone: "brand" | "success";
  icon: React.ReactNode;
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-600",
    success: "bg-success/10 text-success",
  };
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-neutral-500">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold text-neutral-900">
            {value}
          </p>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}
        >
          {icon}
        </div>
      </div>
    </Card>
  );
} 