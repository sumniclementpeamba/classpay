import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Percent,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { getPlatformOverview } from "../../../features/payments/api";
import { formatGHS } from "../../../lib/currency";
import type { PlatformOverview } from "../../../types";

/** Safely coerces numeric/string API fields into a finite number */
function toNum(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "string") {
    const cleaned = val.replace(/[^0-9.-]+/g, "");
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export default function AdminDashboard() {
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [animKey, setAnimKey] = useState(0);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getPlatformOverview();
      setData(res);
      setAnimKey((k) => k + 1);
    } catch {
      setError("Failed to load platform metrics. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  // Normalized numeric fields from API
  const totalStudents = data ? toNum(data.total_students) : null;
  const totalReps = data ? toNum(data.total_reps) : null;
  const grossCollected = data ? toNum(data.gross_collected) : null;
  const platformFee = data ? toNum(data.platform_fee) : null;
  const paymentCount = data ? toNum(data.payment_count) : null;

  // Derived aggregate metrics
  const netRepPayout =
    grossCollected !== null && platformFee !== null ? grossCollected - platformFee : 0;
  const avgPayment =
    grossCollected !== null && paymentCount !== null && paymentCount > 0
      ? grossCollected / paymentCount
      : 0;
  const avgFeePerPayment =
    platformFee !== null && paymentCount !== null && paymentCount > 0
      ? platformFee / paymentCount
      : 0;
  const studentsPerRep =
    totalStudents !== null && totalReps !== null && totalReps > 0
      ? Math.round(totalStudents / totalReps)
      : 0;

  return (
    <div className="relative isolate min-h-screen overflow-hidden rounded-3xl bg-slate-950 p-4 text-slate-100 sm:p-8">
      {/* Custom Keyframes for Glow, Shimmer & Entrance */}
      <style>{`
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(18px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes shimmerSweep {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(250%); }
        }
        @keyframes floatOrb {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(24px, -18px) scale(1.08); }
        }
        .animate-card-in {
          animation: fadeSlideUp 0.65s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .animate-shimmer {
          animation: shimmerSweep 2.6s infinite linear;
        }
        .animate-orb {
          animation: floatOrb 9s ease-in-out infinite;
        }
      `}</style>

      {/* Ambient Glowing Aurora Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 -z-10 h-96 w-96 rounded-full bg-brand-500/25 blur-[110px] animate-orb"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 -right-24 -z-10 h-96 w-96 rounded-full bg-emerald-500/20 blur-[120px] animate-orb"
        style={{ animationDelay: "-4s" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 left-1/3 -z-10 h-80 w-80 rounded-full bg-indigo-500/20 blur-[110px] animate-orb"
        style={{ animationDelay: "-2s" }}
      />

      {/* Subtle Tech Grid Overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,#ffffff06_1px,transparent_1px),linear-gradient(to_bottom,#ffffff06_1px,transparent_1px)] bg-[size:32px_32px]"
      />

      <div className="space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="animate-card-in flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="bg-gradient-to-r from-white via-slate-100 to-emerald-300 bg-clip-text font-display text-2xl font-bold tracking-tight text-transparent sm:text-3xl">
                Platform Overview
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.25)]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <ShieldCheck size={13} />
                Live Aggregate
              </span>
            </div>
            <p className="mt-1.5 text-sm text-slate-400">
              Platform-wide revenue and adoption — individual class details remain private to reps.
            </p>
          </div>

          <button
            onClick={fetchOverview}
            disabled={loading}
            className="group relative inline-flex items-center gap-2 self-start overflow-hidden rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-md transition-all duration-300 hover:border-emerald-400/50 hover:bg-white/10 hover:shadow-[0_0_25px_rgba(16,185,129,0.35)] disabled:opacity-50 sm:self-auto"
          >
            <RefreshCw
              size={15}
              className={`transition-transform duration-500 ${
                loading ? "animate-spin text-emerald-400" : "group-hover:rotate-180 text-emerald-300"
              }`}
            />
            {loading ? "Syncing…" : "Refresh Live"}
          </button>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="animate-card-in flex items-center justify-between rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 shadow-[0_0_25px_rgba(244,63,94,0.2)] backdrop-blur-md">
            <span>{error}</span>
            <button onClick={fetchOverview} className="font-semibold text-white underline">
              Retry
            </button>
          </div>
        )}

        {/* Primary KPI Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <GlowingStatCard
            delay={60}
            label="Total Students"
            rawValue={totalStudents}
            format={(v) => Math.round(v).toLocaleString()}
            animKey={animKey}
            subtext={totalStudents !== null ? `~${studentsPerRep} students per rep` : undefined}
            icon={<Users size={20} />}
            tone="cyan"
          />
          <GlowingStatCard
            delay={140}
            label="Active Reps"
            rawValue={totalReps}
            format={(v) => Math.round(v).toLocaleString()}
            animKey={animKey}
            subtext="Collecting class dues"
            icon={<UserPlus size={20} />}
            tone="indigo"
          />
          <GlowingStatCard
            delay={220}
            label="Gross Collected"
            rawValue={grossCollected}
            format={(v) => formatGHS(v)}
            animKey={animKey}
            subtext={grossCollected !== null ? `Avg. ${formatGHS(avgPayment)} / payment` : undefined}
            icon={<Banknote size={20} />}
            tone="violet"
          />
          <GlowingStatCard
            delay={300}
            label="Platform Revenue (2%)"
            rawValue={platformFee}
            format={(v) => formatGHS(v)}
            animKey={animKey}
            subtext={
              platformFee !== null ? `Avg. ${formatGHS(avgFeePerPayment)} / payment` : undefined
            }
            icon={<TrendingUp size={20} />}
            tone="emerald"
            featured
          />
        </div>

        {/* Secondary Row: Split Breakdown & Transaction Summary */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Revenue Split Card */}
          <div
            style={{ animationDelay: "380ms" }}
            className="animate-card-in group relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur-xl transition-all duration-500 hover:border-emerald-400/30 hover:shadow-[0_0_40px_rgba(16,185,129,0.12)] lg:col-span-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
                  Collection & Fee Distribution
                  <Sparkles size={15} className="animate-pulse text-emerald-400" />
                </h2>
                <p className="text-xs text-slate-400">
                  Real-time split of total funds processed across all class reps
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.25)]">
                <Percent size={13} /> 2.0% Take Rate
              </span>
            </div>

            {/* Glowing Animated Progress Bar */}
            <div className="mt-6">
              <div className="relative flex h-4 w-full overflow-hidden rounded-full bg-slate-800/90 p-0.5 ring-1 ring-white/10">
                <div
                  className="relative h-full overflow-hidden rounded-l-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-blue-500 shadow-[0_0_16px_rgba(56,189,248,0.6)] transition-all duration-1000 ease-out"
                  style={{ width: grossCollected !== null && grossCollected > 0 ? "96%" : "0%" }}
                >
                  <div className="animate-shimmer absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
                </div>
                <div
                  className="ml-0.5 h-full rounded-r-full bg-gradient-to-r from-emerald-400 to-teal-300 shadow-[0_0_18px_rgba(52,211,153,0.9)] transition-all duration-1000 ease-out"
                  style={{ width: grossCollected !== null && grossCollected > 0 ? "4%" : "0%" }}
                />
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/5 p-4 transition-all duration-300 hover:border-cyan-400/40 hover:shadow-[0_0_25px_rgba(34,211,238,0.12)]">
                  <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
                    <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />
                    Disbursed to Reps (98%)
                  </div>
                  <p className="mt-2 font-display text-xl font-bold text-white">
                    {data ? (
                      <AnimatedNumber
                        key={`net-${animKey}`}
                        value={netRepPayout}
                        format={formatGHS}
                      />
                    ) : (
                      <GlowSkeleton className="h-7 w-32" />
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 shadow-[0_0_30px_rgba(16,185,129,0.12)] transition-all duration-300 hover:border-emerald-400/60 hover:shadow-[0_0_35px_rgba(16,185,129,0.25)]">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
                    Net Platform Cut (2%)
                  </div>
                  <p className="mt-2 font-display text-xl font-bold text-emerald-300 drop-shadow-[0_0_12px_rgba(52,211,153,0.45)]">
                    {platformFee !== null ? (
                      <AnimatedNumber
                        key={`fee-${animKey}`}
                        value={platformFee}
                        format={formatGHS}
                      />
                    ) : (
                      <GlowSkeleton className="h-7 w-32" />
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Volume Card */}
          <div
            style={{ animationDelay: "460ms" }}
            className="animate-card-in group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur-xl transition-all duration-500 hover:-translate-y-1 hover:border-emerald-400/40 hover:shadow-[0_0_40px_rgba(16,185,129,0.18)]"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-transform duration-300 group-hover:scale-110">
                <CheckCircle2 size={22} />
              </div>
              <h2 className="mt-4 font-display text-base font-semibold text-white">
                Successful Payments
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Completed student transactions processed via the platform.
              </p>
            </div>

            <div className="mt-6 border-t border-white/10 pt-4">
              <div className="flex items-baseline justify-between">
                <span className="bg-gradient-to-r from-white to-emerald-200 bg-clip-text font-display text-3xl font-bold text-transparent">
                  {paymentCount !== null ? (
                    <AnimatedNumber
                      key={`count-${animKey}`}
                      value={paymentCount}
                      format={(v) => Math.round(v).toLocaleString()}
                    />
                  ) : (
                    <GlowSkeleton className="h-9 w-24" />
                  )}
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.3)]">
                  Settled <ArrowUpRight size={14} />
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                Across {totalReps !== null ? totalReps : "—"} active class representatives
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GlowingStatCardProps {
  label: string;
  rawValue: number | null;
  format: (val: number) => string;
  animKey: number;
  subtext?: string;
  icon: React.ReactNode;
  tone: "cyan" | "indigo" | "violet" | "emerald";
  delay: number;
  featured?: boolean;
}

function GlowingStatCard({
  label,
  rawValue,
  format,
  animKey,
  subtext,
  icon,
  tone,
  delay,
  featured,
}: GlowingStatCardProps) {
  const styles = {
    cyan: {
      iconBox:
        "border-cyan-400/30 bg-cyan-500/15 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.3)]",
      hoverBorder: "hover:border-cyan-400/50 hover:shadow-[0_0_35px_rgba(34,211,238,0.2)]",
      glowOrb: "bg-cyan-500/20",
    },
    indigo: {
      iconBox:
        "border-indigo-400/30 bg-indigo-500/15 text-indigo-300 shadow-[0_0_20px_rgba(129,140,248,0.3)]",
      hoverBorder: "hover:border-indigo-400/50 hover:shadow-[0_0_35px_rgba(129,140,248,0.2)]",
      glowOrb: "bg-indigo-500/20",
    },
    violet: {
      iconBox:
        "border-violet-400/30 bg-violet-500/15 text-violet-300 shadow-[0_0_20px_rgba(167,139,250,0.3)]",
      hoverBorder: "hover:border-violet-400/50 hover:shadow-[0_0_35px_rgba(167,139,250,0.2)]",
      glowOrb: "bg-violet-500/20",
    },
    emerald: {
      iconBox:
        "border-emerald-400/40 bg-emerald-500/20 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.45)]",
      hoverBorder: "hover:border-emerald-400/70 hover:shadow-[0_0_45px_rgba(16,185,129,0.32)]",
      glowOrb: "bg-emerald-500/25",
    },
  }[tone];

  return (
    <div
      style={{ animationDelay: `${delay}ms` }}
      className={`animate-card-in group relative overflow-hidden rounded-2xl border p-5 backdrop-blur-xl transition-all duration-500 hover:-translate-y-1 ${
        featured
          ? "border-emerald-400/40 bg-gradient-to-br from-slate-900/90 via-slate-900/80 to-emerald-950/50 shadow-[0_0_35px_rgba(16,185,129,0.18)]"
          : "border-white/10 bg-slate-900/70"
      } ${styles.hoverBorder}`}
    >
      {/* Corner Glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full blur-2xl transition-opacity duration-500 opacity-50 group-hover:opacity-100 ${styles.glowOrb}`}
      />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-400">{label}</p>
          <div
            className={`mt-2 font-display text-2xl font-bold tracking-tight ${
              featured
                ? "text-emerald-300 drop-shadow-[0_0_14px_rgba(52,211,153,0.45)]"
                : "text-white"
            }`}
          >
            {rawValue !== null ? (
              <AnimatedNumber key={`${label}-${animKey}`} value={rawValue} format={format} />
            ) : (
              <GlowSkeleton className="h-8 w-24" />
            )}
          </div>
          {subtext && <p className="mt-1.5 truncate text-xs text-slate-400">{subtext}</p>}
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 ${styles.iconBox}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}

/** Smoothly counts up from 0 to target value */
function AnimatedNumber({
  value,
  format,
  duration = 950,
}: {
  value: number;
  format: (v: number) => string;
  duration?: number;
}) {
  const [display, setDisplay] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startTime = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration]);

  return <span>{format(display)}</span>;
}

function GlowSkeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-white/10 ${className}`} />;
}
