import { useEffect, useState } from "react";
import { CreditCard, Loader2, Plus, Trash2 } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { Input } from "../../../components/ui/Input";
import { Button } from "../../../components/ui/Button";
import { EmptyState } from "../../../components/shared/EmptyState";
import {
  createCategory,
  deactivateCategory,
  listCategories,
  listReps,
} from "../../../features/payments/api";
import { formatGHS } from "../../../lib/currency";
import type { Category, CourseRep } from "../../../types";

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [reps, setReps] = useState<CourseRep[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [assignedRep, setAssignedRep] = useState<string>("");

  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  async function refresh() {
    const [c, r] = await Promise.all([listCategories(), listReps()]);
    setCategories(c);
    setReps(r.filter((rep) => rep.is_active && rep.paystack_subaccount_code));
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function create() {
    setError(null);
    setCreating(true);
    try {
      await createCategory({
        name: name.trim(),
        amount,
        assigned_rep: assignedRep || null,
      });
      setName("");
      setAmount("");
      setAssignedRep("");
      await refresh();
    } catch (e: any) {
      const data = e?.response?.data;
      setError(
        data?.amount?.[0] ??
          data?.name?.[0] ??
          data?.detail ??
          "Failed to create category."
      );
    } finally {
      setCreating(false);
    }
  }

  async function deactivate(id: string) {
    if (!confirm("Deactivate this category? Students won't see it anymore.")) return;
    await deactivateCategory(id);
    await refresh();
  }

  const canCreate =
    name.trim().length > 0 && amount.trim().length > 0 && !creating;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="page-title">Payment Categories</h1>
        <p className="page-subtitle">
          Items students can pay for. Assign each to a rep to route payments
          to their subaccount, or leave unassigned to keep it on the platform.
        </p>
      </div>

      <Card>
        <h2 className="mb-4 font-display text-lg font-semibold text-neutral-900">
          Add a category
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            placeholder="Name (e.g. Slides)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            placeholder="Amount (GHS)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
          />
          <select
            value={assignedRep}
            onChange={(e) => setAssignedRep(e.target.value)}
            className="h-11 w-full rounded-lg border border-neutral-200 bg-white px-3.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
          >
            <option value="">Platform (no rep)</option>
            {reps.map((rep) => (
              <option key={rep.id} value={rep.id}>
                {rep.display_name}
              </option>
            ))}
          </select>
          <Button onClick={create} disabled={!canCreate}>
            {creating ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Creating…
              </>
            ) : (
              <>
                <Plus size={16} />
                Create
              </>
            )}
          </Button>
        </div>
        {reps.length === 0 && (
          <p className="mt-3 text-xs text-neutral-500">
            No reps with active subaccounts yet. Create a rep first under
            <strong> Course Reps</strong> to enable assignment.
          </p>
        )}
        {error && (
          <div className="mt-3 rounded-lg border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-danger">
            {error}
          </div>
        )}
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="border-b border-neutral-200 px-4 py-3 sm:px-6 sm:py-4">
          <h2 className="font-display text-lg font-semibold text-neutral-900">
            Existing categories
          </h2>
          <p className="text-xs text-neutral-500">
            {categories.filter((c) => c.is_active).length} active,{" "}
            {categories.filter((c) => !c.is_active).length} inactive
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center p-12">
            <Loader2 size={20} className="animate-spin text-neutral-400" />
          </div>
        ) : categories.length === 0 ? (
          <EmptyState
            icon={<CreditCard size={22} />}
            title="No categories yet"
            description="Add your first category above — for example, Slides or Handouts."
          />
        ) : (
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className="w-full text-sm">
              <thead className="table-head">
                <tr>
                  <th className="table-cell text-left font-semibold text-neutral-600">
                    Name
                  </th>
                  <th className="table-cell text-left font-semibold text-neutral-600">
                    Amount
                  </th>
                  <th className="table-cell text-left font-semibold text-neutral-600">
                    Receiver
                  </th>
                  <th className="table-cell text-left font-semibold text-neutral-600">
                    Status
                  </th>
                  <th className="table-cell text-right font-semibold text-neutral-600">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {categories.map((c) => (
                  <tr key={c.id} className="table-row">
                    <td className="table-cell whitespace-nowrap font-medium text-neutral-900">
                      {c.name}
                    </td>
                    <td className="table-cell whitespace-nowrap font-semibold text-brand-700">
                      {formatGHS(c.amount)}
                    </td>
                    <td className="table-cell whitespace-nowrap">
                      {c.assigned_rep_name ? (
                        <span className="text-neutral-900">
                          {c.assigned_rep_name}
                        </span>
                      ) : (
                        <span className="text-neutral-500">Platform</span>
                      )}
                    </td>
                    <td className="table-cell whitespace-nowrap">
                      <span
                        className={
                          c.is_active
                            ? "inline-flex items-center rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-semibold text-success"
                            : "inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-neutral-500"
                        }
                      >
                        {c.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="table-cell whitespace-nowrap text-right">
                      {c.is_active && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => deactivate(c.id)}
                        >
                          <Trash2 size={14} />
                          <span className="hidden sm:inline">Deactivate</span>
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
} 