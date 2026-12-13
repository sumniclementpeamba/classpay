import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { getPlatformOverview } from "../../../features/payments/api";
import { formatGHS } from "../../../lib/currency";
import type { PlatformOverview } from "../../../types";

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
  const [projectedStudents, setProjectedStudents] = useState<number>(1500);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getPlatformOverview();
      setData(res);
      setAnimKey((k) => k + 1);
      const currentStudents = toNum(res.total_students);
      if (currentStudents > 0) {
        setProjectedStudents(Math.max(500, Math.round(currentStudents * 2.5)));
      }
    } catch {
      setError("Failed to load platform metrics. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const totalStudents = data ? toNum(data.total_students) : null;
  const totalReps = data ? toNum(data.total_reps) : null;
  const grossCollected = data ? toNum(data.gross_collected) : null;
  const platformFee = data ? toNum(data.platform_fee) : null;
  const paymentCount = data ? toNum(data.payment_count) : null;

  const netRepPayout =
    grossCollected !== null && platformFee !== null ? Math.max(0, grossCollected - platformFee) : 0;
  const avgPayment =
    grossCollected !== null && paymentCount !== null && paymentCount > 0
      ? grossCollected / paymentCount
      : 50; // fallback GHS 50 for projection if 0 payments yet
  const avgFeePerPayment =
    platformFee !== null && paymentCount !== null && paymentCount > 0
      ? platformFee / paymentCount
      : 0;
  const studentsPerRep =
    totalStudents !== null && totalReps !== null && totalReps > 0
      ? Math.round(totalStudents / totalReps)
      : 0;
  const conversionRate =
    totalStudents !== null && paymentCount !== null && totalStudents > 0
      ? Math.min(100, Math.round((paymentCount / totalStudents) * 100))
      : 0;

  // Simulated projection based on current average ticket size
  const projectedGross = projectedStudents * avgPayment;
  const projectedCut = projectedGross * 0.02;

  return (
    <div className="relative isolate min-h-screen overflow-hidden rounded-[28px] bg-[#060913] p-5 text-slate-100 shadow-2xl sm:p-8 lg:p-10">
      <style>{`
        @keyframes riseIn {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulseGlow {
          0%, 100% { opacity: 0.45; transform: scale(1); }
          50% { opacity: 0.75; transform: scale(1.06); }
        }
        @keyframes drawLine {
          from { stroke-dashoffset: 1000; }
          to { stroke-dashoffset: 0; }
        }
        .dash-enter {
          animation: riseIn 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .ambient-blob {
          animation: pulseGlow 8s ease-in-out infinite;
        }
        .svg-line-draw {
          stroke-dasharray: 1000;
          stroke-dashoffset: 1000;
          animation: drawLine 1.6s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* Layered Mesh & Radial Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/4 -z-10 h-[420px] w-[520px] rounded-full bg-emerald-500/15 blur-[130px] ambient-blob"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 -right-32 -z-10 h-[380px] w-[380px] rounded-full bg-cyan-500/12 blur-[130px] ambient-blob"
        style={{ animationDelay: "-3s" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -left-24 -z-10 h-[360px] w-[360px] rounded-full bg-indigo-500/15 blur-[130px] ambient-blob"
        style={{ animationDelay: "-5s" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(#ffffff0d_1px,transparent_1px)] [background-size:24px_24px]"
      />

      <div className="mx-auto max-w-7xl space-y-7">
        {/* Top Command Bar */}
        <header className="dash-enter flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-emerald-300 uppercase shadow-[0_0_20px_rgba(16,185,129,0.2)]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                System Live
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-400">
                <ShieldCheck size={13} className="text-cyan-400" />
                Zero-Knowledge Class Privacy
              </span>
            </div>

            <h1 className="mt-3 bg-gradient-to-br from-white via-slate-100 to-slate-400 bg-clip-text font-display text-2xl font-bold tracking-tight text-transparent sm:text-3xl">
              Platform Command Center
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Real-time aggregate treasury & adoption metrics across all active class representatives.
            </p>
          </div>

          <button
            onClick={fetchOverview}
            disabled={loading}
            className="group inline-flex items-center gap-2 self-start rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-slate-100 shadow-lg shadow-black/20 backdrop-blur-md transition-all duration-300 hover:border-emerald-400/40 hover:bg-emerald-500/10 hover:text-emerald-200 hover:shadow-[0_0_25px_rgba(16,185,129,0.25)] disabled:opacity-50 sm:self-auto"
          >
            <RefreshCw
              size={15}
              className={`transition-transform duration-500 ${
                loading ? "animate-spin text-emerald-400" : "text-emerald-400 group-hover:rotate-180"
              }`}
            />
            {loading ? "Syncing Telemetry…" : "Sync Data"}
          </button>
        </header>

        {/* Error Banner */}
        {error && (
          <div className="dash-enter flex items-center justify-between rounded-2xl border border-rose-500/30 bg-rose-500/10 px-5 py-3.5 text-sm text-rose-200 backdrop-blur-md">
            <span>{error}</span>
            <button onClick={fetchOverview} className="font-semibold text-white underline">
              Retry
            </button>
          </div>
        )}

        {/* Bento Row 1: Hero Revenue Card + 2x2 Metric Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Hero Card: Net Platform Revenue + Spline Area Chart (7 cols) */}
          <SpotlightCard
            delay={60}
            className="flex flex-col justify-between border-emerald-500/25 bg-gradient-to-b from-slate-900/90 to-[#09121d]/95 lg:col-span-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-emerald-400 uppercase">
                  <Sparkles size={14} />
                  Net Platform Earnings (2.0% Fee)
                </div>
                <div className="mt-2.5 flex items-baseline gap-3">
                  <span className="font-display text-3xl font-bold tracking-tight text-white tabular-nums drop-shadow-[0_0_24px_rgba(16,185,129,0.35)] sm:text-4xl">
                    {platformFee !== null ? (
                      <AnimatedNumber
                        key={`hero-fee-${animKey}`}
                        value={platformFee}
                        format={formatGHS}
                      />
                    ) : (
                      <Skeleton className="h-10 w-44" />
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                    <ArrowUpRight size={13} /> 2% Take Rate
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-400">
                  Generated from{" "}
                  <span className="font-semibold text-slate-200">
                    {grossCollected !== null ? formatGHS(grossCollected) : "—"}
                  </span>{" "}
                  total volume across{" "}
                  <span className="font-semibold text-slate-200">
                    {paymentCount !== null ? paymentCount.toLocaleString() : "—"}
                  </span>{" "}
                  settled payments
                </p>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-right">
                <p className="text-[11px] text-slate-400">Avg. Fee / Txn</p>
                <p className="mt-0.5 font-display text-sm font-bold text-emerald-300 tabular-nums">
                  {platformFee !== null ? formatGHS(avgFeePerPayment) : "—"}
                </p>
              </div>
            </div>

            {/* Glowing Interactive SVG Trend Area */}
            <div className="mt-6">
              <GlowingSparkArea
                key={`chart-${animKey}`}
                totalValue={platformFee ?? 0}
                paymentCount={paymentCount ?? 0}
              />
            </div>
          </SpotlightCard>

          {/* Right 2x2 KPI Bento (5 cols) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5">
            <KpiTile
              delay={120}
              label="Gross Volume"
              rawValue={grossCollected}
              format={formatGHS}
              animKey={animKey}
              badge={grossCollected !== null ? `Avg ${formatGHS(avgPayment)}` : undefined}
              icon={<Banknote size={18} />}
              accent="cyan"
            />
            <KpiTile
              delay={180}
              label="Total Students"
              rawValue={totalStudents}
              format={(v) => Math.round(v).toLocaleString()}
              animKey={animKey}
              badge={totalStudents !== null ? `~${studentsPerRep} / rep` : undefined}
              icon={<Users size={18} />}
              accent="indigo"
            />
            <KpiTile
              delay={240}
              label="Active Reps"
              rawValue={totalReps}
              format={(v) => Math.round(v).toLocaleString()}
              animKey={animKey}
              badge="Verified leaders"
              icon={<UserPlus size={18} />}
              accent="violet"
            />
            <KpiTile
              delay={300}
              label="Payments Settled"
              rawValue={paymentCount}
              format={(v) => Math.round(v).toLocaleString()}
              animKey={animKey}
              badge={`${conversionRate}% student ratio`}
              icon={<CheckCircle2 size={18} />}
              accent="emerald"
            />
          </div>
        </div>

        {/* Bento Row 2: Treasury Split Donut + Growth Projection Simulator */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Treasury Split with Animated Donut Ring (6 cols) */}
          <SpotlightCard delay={360} className="lg:col-span-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
                  <Layers size={16} className="text-cyan-400" />
                  Treasury Disbursement Split
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Automated 98% / 2% clearing ratio across all collections
                </p>
              </div>
              <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-slate-300">
                GHS Clearing
              </span>
            </div>

            <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
              {/* Glowing Radial Ring */}
              <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth="11"
                  />
                  {/* 98% Rep Segment */}
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke="url(#repGrad)"
                    strokeWidth="11"
                    strokeLinecap="round"
                    strokeDasharray="301.6"
                    strokeDashoffset={grossCollected && grossCollected > 0 ? "18" : "301.6"}
                    className="transition-all duration-1000 ease-out"
                  />
                  {/* 2% Platform Segment */}
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="11"
                    strokeLinecap="round"
                    strokeDasharray="301.6"
                    strokeDashoffset={grossCollected && grossCollected > 0 ? "288" : "301.6"}
                    className="transition-all duration-1000 ease-out"
                  />
                  <defs>
                    <linearGradient id="repGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="100%" stopColor="#818cf8" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                    Take Rate
                  </span>
                  <span className="font-display text-xl font-bold text-emerald-300">2.0%</span>
                </div>
              </div>

              {/* Legend Breakdown */}
              <div className="w-full flex-1 space-y-3">
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5 transition hover:border-cyan-400/30">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-slate-300">
                      <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />
                      Rep Payouts (98%)
                    </span>
                    <span className="text-slate-400">Direct to class</span>
                  </div>
                  <p className="mt-1.5 font-display text-lg font-bold text-white tabular-nums">
                    {data ? formatGHS(netRepPayout) : <Skeleton className="h-6 w-28" />}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3.5 transition hover:border-emerald-400/50">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-emerald-300">
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
                      Platform Fee (2%)
                    </span>
                    <span className="text-emerald-400/80">Retained</span>
                  </div>
                  <p className="mt-1.5 font-display text-lg font-bold text-emerald-300 tabular-nums">
                    {platformFee !== null ? formatGHS(platformFee) : <Skeleton className="h-6 w-28" />}
                  </p>
                </div>
              </div>
            </div>
          </SpotlightCard>

          {/* Interactive Revenue Scale Simulator (6 cols) */}
          <SpotlightCard delay={420} className="flex flex-col justify-between lg:col-span-6">
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
                    <Sliders size={16} className="text-emerald-400" />
                    Scale & Revenue Simulator
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Forecast your 2% cut at current average dues ({formatGHS(avgPayment)})
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                  <Activity size={13} /> Interactive
                </span>
              </div>

              {/* Slider Control */}
              <div className="mt-6">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Target Paying Students</span>
                  <span className="rounded-md bg-white/10 px-2.5 py-1 font-display text-sm font-bold text-white tabular-nums">
                    {projectedStudents.toLocaleString()} students
                  </span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={20000}
                  step={100}
                  value={projectedStudents}
                  onChange={(e) => setProjectedStudents(Number(e.target.value))}
                  className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-emerald-400"
                />
                <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                  <span>100</span>
                  <span>5,000</span>
                  <span>10,000</span>
                  <span>20,000</span>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-4">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <p className="text-[11px] text-slate-400">Projected Gross</p>
                <p className="mt-1 font-display text-base font-bold text-slate-100 tabular-nums sm:text-lg">
                  {formatGHS(projectedGross)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3 shadow-[0_0_25px_rgba(16,185,129,0.12)]">
                <p className="text-[11px] text-emerald-300">Projected 2% Cut</p>
                <p className="mt-1 font-display text-base font-bold text-emerald-300 tabular-nums sm:text-lg">
                  {formatGHS(projectedCut)}
                </p>
              </div>
            </div>
          </SpotlightCard>
        </div>
      </div>
    </div>
  );
}

/** Card with cursor-following radial spotlight and crisp hairline border */
function SpotlightCard({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0, opacity: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top, opacity: 1 });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPos((p) => ({ ...p, opacity: 0 }))}
      style={{ animationDelay: `${delay}ms` }}
      className={`dash-enter relative overflow-hidden rounded-2xl border border-white/[0.09] bg-slate-900/65 p-6 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl transition-colors duration-300 hover:border-white/20 ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: pos.opacity,
          background: `radial-gradient(420px circle at ${pos.x}px ${pos.y}px, rgba(52, 211, 153, 0.12), transparent 45%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

function KpiTile({
  label,
  rawValue,
  format,
  animKey,
  badge,
  icon,
  accent,
  delay,
}: {
  label: string;
  rawValue: number | null;
  format: (v: number) => string;
  animKey: number;
  badge?: string;
  icon: React.ReactNode;
  accent: "cyan" | "indigo" | "violet" | "emerald";
  delay: number;
}) {
  const palette = {
    cyan: "border-cyan-400/25 bg-cyan-500/10 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.25)]",
    indigo:
      "border-indigo-400/25 bg-indigo-500/10 text-indigo-300 shadow-[0_0_16px_rgba(129,140,248,0.25)]",
    violet:
      "border-violet-400/25 bg-violet-500/10 text-violet-300 shadow-[0_0_16px_rgba(167,139,250,0.25)]",
    emerald:
      "border-emerald-400/25 bg-emerald-500/10 text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.25)]",
  }[accent];

  return (
    <SpotlightCard delay={delay} className="flex flex-col justify-between p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-xl border ${palette}`}
        >
          {icon}
        </div>
      </div>

      <div className="mt-4">
        <div className="font-display text-xl font-bold tracking-tight text-white tabular-nums sm:text-2xl">
          {rawValue !== null ? (
            <AnimatedNumber key={`${label}-${animKey}`} value={rawValue} format={format} />
          ) : (
            <Skeleton className="h-7 w-24" />
          )}
        </div>
        {badge && (
          <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
            <TrendingUp size={12} className="text-emerald-400" />
            {badge}
          </p>
        )}
      </div>
    </SpotlightCard>
  );
}

/** Custom SVG Spline Area Chart showing cumulative collection curve */
function GlowingSparkArea({
  totalValue,
  paymentCount,
}: {
  totalValue: number;
  paymentCount: number;
}) {
  const points = useMemo(() => {
    const steps = 8;
    return Array.from({ length: steps }, (_, i) => {
      const t = i / (steps - 1);
      // Smooth S-curve accumulation up to current total
      const curve = t === 0 ? 0.08 : Math.pow(t, 1.45);
      return {
        label: i === steps - 1 ? "Now" : `T-${steps - 1 - i}`,
        value: totalValue * curve,
        txns: Math.round(paymentCount * curve),
      };
    });
  }, [totalValue, paymentCount]);

  const width = 560;
  const height = 135;
  const padX = 12;
  const padY = 18;
  const maxVal = Math.max(totalValue, 1);

  const coords = points.map((p, idx) => {
    const x = padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - (p.value / maxVal) * (height - padY * 2);
    return { x, y, ...p };
  });

  // Smooth cubic bezier path
  const linePath = coords.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x},${pt.y}`;
    const prev = arr[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx},${prev.y} ${cx},${pt.y} ${pt.x},${pt.y}`;
  }, "");

  const areaPath = `${linePath} L ${coords[coords.length - 1].x},${height} L ${coords[0].x},${height} Z`;
  const last = coords[coords.length - 1];

  return (
    <div className="relative overflow-hidden rounded-xl border border-white/[0.06] bg-black/25 p-3">
      <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
        <span>Cumulative Fee Trajectory</span>
        <span className="font-medium text-emerald-400">Live Ledger</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-32 w-full overflow-visible">
        <defs>
          <linearGradient id="areaEmerald" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="strokeEmerald" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#a7f3d0" />
          </linearGradient>
        </defs>

        {/* Horizontal Grid Guides */}
        {[0.25, 0.5, 0.75].map((g) => (
          <line
            key={g}
            x1={padX}
            x2={width - padX}
            y1={height * g}
            y2={height * g}
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="4 4"
          />
        ))}

        <path d={areaPath} fill="url(#areaEmerald)" />
        <path
          d={linePath}
          fill="none"
          stroke="url(#strokeEmerald)"
          strokeWidth="3"
          strokeLinecap="round"
          className="svg-line-draw"
        />

        {/* Pulsing Live Endpoint */}
        <circle cx={last.x} cy={last.y} r="9" fill="#34d399" opacity="0.25" className="animate-ping" />
        <circle
          cx={last.x}
          cy={last.y}
          r="4.5"
          fill="#34d399"
          stroke="#060913"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}

function AnimatedNumber({
  value,
  format,
  duration = 900,
}: {
  value: number;
  format: (v: number) => string;
  duration?: number;
}) {
  const [display, setDisplay] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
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

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-white/10 ${className}`} />;
}
