import { cn } from "../../lib/utils";

interface LogoProps {
  size?: number;
  variant?: "mark" | "full";
  tone?: "light" | "dark";
  className?: string;
}

export function Logo({
  size = 36,
  variant = "full",
  tone = "dark",
  className,
}: LogoProps) {
  const mark = (
    <div
      className="relative flex shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white shadow-brand-glow"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 40 40" width={size * 0.65} height={size * 0.65} fill="none">
        <path
          d="M28 12a14 14 0 1 0 0 16"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="28" cy="20" r="2.4" fill="currentColor" />
      </svg>
    </div>
  );

  if (variant === "mark") {
    return <div className={className}>{mark}</div>;
  }

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {mark}
      <div className="leading-tight">
        <p
          className={cn(
            "font-display text-base font-bold",
            tone === "light" ? "text-white" : "text-neutral-900"
          )}
        >
          ClassPay
        </p>
        <p
          className={cn(
            "text-[10px] font-medium uppercase tracking-[0.12em]",
            tone === "light" ? "text-white/60" : "text-neutral-500"
          )}
        >
          Payments, simplified
        </p>
      </div>
    </div>
  );
} 