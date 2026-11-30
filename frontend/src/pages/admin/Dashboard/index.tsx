import { useEffect, useState } from "react";
import { Banknote, TrendingUp, UserPlus, Users } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { getPlatformOverview } from "../../../features/payments/api";
import { formatGHS } from "../../../lib/currency";
import type { PlatformOverview } from "../../../types";

export default function AdminDashboard() {
  const [data, setData] = useState<PlatformOverview | null>(null);

  useEffect(() => {
    getPlatformOverview().then(setData);
  }, []);

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="page-title">Platform Overview</h1>
        <p className="page-subtitle">Aggregate revenue only — class details belong to reps.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Students" value={data ? String(data.total_students) : "…"} icon={<Users size={20} />} tone="brand" />
        <Stat label="Reps" value={data ? String(data.total_reps) : "…"} icon={<UserPlus size={20} />} tone="brand" />
        <Stat label="Gross collected" value={data ? formatGHS(data.gross_collected) : "…"} icon={<Banknote size={20} />} tone="success" />
        <Stat label="Your 2% cut" value={data ? formatGHS(data.platform_fee) : "…"} icon={<TrendingUp size={20} />} tone="danger" />
      </div>
      <Card>
        <p className="text-sm text-neutral-500">
          {data ? `${data.payment_count} successful payments across all reps.` : "Loading…"}
        </p>
      </Card>
    </div>
  );
}

function Stat({ label, value, icon, tone }: { label: string; value: string; icon: React.ReactNode; tone: "brand" | "success" | "danger" }) {
  const tones = { brand: "bg-brand-50 text-brand-600", success: "bg-success/10 text-success", danger: "bg-danger/10 text-danger" };
  return (
    <Card>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-neutral-500">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold">{value}</p>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</div>
      </div>
    </Card>
  );
}  