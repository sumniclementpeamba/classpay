import { useEffect, useState } from "react";
import { Card } from "../../../components/ui/Card";
import { listAllReceipts } from "../../../features/receipts/api";
import type { Receipt } from "../../../types";
import { formatGHS } from "../../../lib/currency";
import { formatDate } from "../../../lib/utils";

export default function AdminReceiptsPage() {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  useEffect(() => {
    listAllReceipts().then(setReceipts);
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-neutral-900">
          Receipts
        </h1>
        <p className="mt-1 text-neutral-500">{receipts.length} issued</p>
      </div>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="table-head">
              <tr>
                <th className="table-cell text-left font-semibold text-neutral-600">Receipt #</th>
                <th className="table-cell text-left font-semibold text-neutral-600">Student</th>
                <th className="table-cell text-left font-semibold text-neutral-600">Category</th>
                <th className="table-cell text-left font-semibold text-neutral-600">Amount</th>
                <th className="table-cell text-left font-semibold text-neutral-600">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {receipts.map((r) => (
                <tr key={r.id} className="table-row">
                  <td className="table-cell font-mono text-neutral-700">{r.receipt_number}</td>
                  <td className="table-cell">
                    <div className="font-medium">{r.student_name}</div>
                    <div className="font-mono text-xs text-neutral-500">{r.student_index}</div>
                  </td>
                  <td className="table-cell">{r.category_name}</td>
                  <td className="table-cell font-semibold text-success">{formatGHS(r.amount)}</td>
                  <td className="table-cell text-neutral-600">{formatDate(r.paid_at)}</td>
                </tr>
              ))}
              {receipts.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-neutral-500">
                    No receipts yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
} 