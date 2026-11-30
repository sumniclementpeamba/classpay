import type { PaymentStatus } from "../../types";

const styles: Record<PaymentStatus, string> = {
  paid: "bg-success/10 text-success ring-1 ring-inset ring-success/20",
  pending: "bg-pending/10 text-pending ring-1 ring-inset ring-pending/20",
  failed: "bg-danger/10 text-danger ring-1 ring-inset ring-danger/20",
  unpaid: "bg-neutral-100 text-neutral-500 ring-1 ring-inset ring-neutral-200",
};

export function StatusPill({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${styles[status]}`}
    >
      {status}
    </span>
  );
} 