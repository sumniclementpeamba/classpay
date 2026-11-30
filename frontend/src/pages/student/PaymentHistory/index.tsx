import { useEffect, useState } from "react";
import { Card } from "../../../components/ui/Card";
import { StatusPill } from "../../../components/ui/StatusPill";
import { listMyPayments } from "../../../features/payments/api";
import { formatGHS } from "../../../lib/currency";
import { formatDate } from "../../../lib/utils";
import type { Payment } from "../../../types";

export default function PaymentHistoryPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  useEffect(() => { listMyPayments().then(setPayments); }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-neutral-900">Payment history</h1>
        <p className="mt-1 text-neutral-500">All your transactions</p>
      </div>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50/50">
              <tr>
                <th className="px-6 py-3 text-left font-semibold text-neutral-600">Category</th>
                <th className="px-6 py-3 text-left font-semibold text-neutral-600">Amount</th>
                <th className="px-6 py-3 text-left font-semibold text-neutral-600">Status</th>
                <th className="px-6 py-3 text-left font-semibold text-neutral-600">Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-neutral-50">
                  <td className="px-6 py-3 font-medium">{p.category_name}</td>
                  <td className="px-6 py-3">{formatGHS(p.amount)}</td>
                  <td className="px-6 py-3"><StatusPill status={p.status} /></td>
                  <td className="px-6 py-3 text-neutral-600">{formatDate(p.paid_at)}</td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr><td colSpan={4} className="p-10 text-center text-neutral-500">No payments yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
} 