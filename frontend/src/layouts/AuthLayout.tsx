import type { ReactNode } from "react";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-brand-950">
      {/* Radial glow top-left */}
      <div className="pointer-events-none absolute -top-48 -left-48 h-[640px] w-[640px] rounded-full bg-brand-500 opacity-25 blur-[140px]" />

      {/* Radial glow bottom-right */}
      <div className="pointer-events-none absolute -bottom-48 -right-48 h-[640px] w-[640px] rounded-full bg-brand-400 opacity-15 blur-[140px]" />

      {/* Faint grid */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" />

      {/* Content */}
      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
} 