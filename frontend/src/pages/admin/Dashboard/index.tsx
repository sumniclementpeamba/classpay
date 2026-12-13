import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Percent,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { getPlatformOverview } from "../../../features/payments/api";
import { formatGHS } from "../../../lib/currency";
import type { PlatformOverview } from "../../../types";

export default function AdminDashboard() {
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getPlatformOverview();
      setData(res);
    } catch {
      setError("Failed to load platform metrics. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  // Derived aggregate metrics
  const netRepPayout = data ? data.gross_collected - data.platform_fee : 0;
  const avgPayment =
    data && data.payment_count > 0 ? data.gross_collected / data.payment_count : 0;
  const avgFeePerPayment =
    data && data.payment_count > 0 ? data.platform_fee / data.payment_count : 0;
  const studentsPerRep =
    data && data.total_reps > 0 ? Math.round(data.total_students / data.total_reps) : 0;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="page-title">Platform Overview</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-600">
              <ShieldCheck size={13} className="text-brand-600" />
              Aggregate View
            </span>
          </div>
          <p className="page-subtitle mt-1">
            Platform-wide revenue and adoption — individual class details remain private to reps.
          </p>
        </div>

        <button
          onClick={fetchOverview}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-700 shadow-xs transition hover:bg-neutral-50 disabled:opacity-50 sm:self-auto"
        >
          <RefreshCw size={15} className={loading ? "animate-spin text-brand-600" : ""} />
          {loading ? "Syncing…" : "Refresh"}
        </button>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
          <span>{error}</span>
          <button onClick={fetchOverview} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Students"
          value={data ? data.total_students.toLocaleString() : null}
          subtext={data ? `~${studentsPerRep} students per rep` : undefined}
          icon={<Users size={20} />}
          tone="brand"
        />
        <StatCard
          label="Active Reps"
          value={data ? data.total_reps.toLocaleString() : null}
          subtext="Collecting class dues"
          icon={<UserPlus size={20} />}
          tone="indigo"
        />
        <StatCard
          label="Gross Collected"
          value={data ? formatGHS(data.gross_collected) : null}
          subtext={data ? `Avg. ${formatGHS(avgPayment)} / payment` : undefined}
          icon={<Banknote size={20} />}
          tone="neutral"
        />
        <StatCard
          label="Platform Revenue (2%)"
          value={data ? formatGHS(data.platform_fee) : null}
          subtext={data ? `Avg. ${formatGHS(avgFeePerPayment)} / payment` : undefined}
          icon={<TrendingUp size={20} />}
          tone="success"
          highlight
        />
      </div>

      {/* Secondary Row: Split Breakdown & Transaction Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Revenue Split Card (2 columns on desktop) */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-neutral-900">
                Collection & Fee Distribution
              </h2>
              <p className="text-xs text-neutral-500">
                Breakdown of total funds processed across all class reps
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-lg bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
              <Percent size={13} /> 2.0% Take Rate
            </span>
          </div>

          {/* Visual Progress Bar */}
          <div className="mt-6">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-neutral-100">
              <div
                className="bg-neutral-800 transition-all duration-500"
                style={{ width: data && data.gross_collected > 0 ? "98%" : "0%" }}
              />
              <div
                className="bg-success transition-all duration-500"
                style={{ width: data && data.gross_collected > 0 ? "2%" : "0%" }}
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-neutral-100 bg-neutral-50/70 p-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
                  <span className="h-2.5 w-2.5 rounded-full bg-neutral-800" />
                  Disbursed to Reps (98%)
                </div>
                <p className="mt-1.5 font-display text-lg font-bold text-neutral-900">
                  {data ? formatGHS(netRepPayout) : <Skeleton className="h-6 w-28" />}
                </p>
              </div>

              <div className="rounded-xl border border-success/20 bg-success/5 p-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-success">
                  <span className="h-2.5 w-2.5 rounded-full bg-success" />
                  Net Platform Cut (2%)
                </div>
                <p className="mt-1.5 font-display text-lg font-bold text-success">
                  {data ? formatGHS(data.platform_fee) : <Skeleton className="h-6 w-28" />}
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* Payment Volume Card (1 column on desktop) */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success">
              <CheckCircle2 size={20} />
            </div>
            <h2 className="mt-4 font-display text-base font-semibold text-neutral-900">
              Successful Payments
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Completed student transactions processed via the platform.
            </p>
          </div>

          <div className="mt-6 border-t border-neutral-100 pt-4">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-3xl font-bold text-neutral-900">
                {data ? data.payment_count.toLocaleString() : <Skeleton className="h-8 w-20" />}
              </span>
              <span className="inline-flex items-center gap-0.5 text-xs font-medium text-success">
                Settled <ArrowUpRight size={14} />
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              Across {data ? data.total_reps : "—"} active class representatives
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: string | null;
  subtext?: string;
  icon: React.ReactNode;
  tone: "brand" | "indigo" | "neutral" | "success";
  highlight?: boolean;
}

function StatCard({ label, value, subtext, icon, tone, highlight }: StatCardProps) {
  const tones = {
    brand: "bg-brand-50 text-brand-600",
    indigo: "bg-indigo-50 text-indigo-600",
    neutral: "bg-neutral-100 text-neutral-700",
    success: "bg-success/10 text-success",
  };

  return (
    <Card
      className={
        highlight
          ? "relative overflow-hidden border-success/30 bg-gradient-to-br from-white to-success/[0.03]"
          : ""
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-neutral-500">{label}</p>
          <div className="mt-2 font-display text-2xl font-bold tracking-tight text-neutral-900">
            {value !== null ? value : <Skeleton className="h-8 w-24" />}
          </div>
          {subtext && <p className="mt-1.5 truncate text-xs text-neutral-400">{subtext}</p>}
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

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-neutral-200/70 ${className}`} />;
}
