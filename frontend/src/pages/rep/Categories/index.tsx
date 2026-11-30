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
} from "../../../features/payments/api";
import { formatGHS } from "../../../lib/currency";
import type { Category } from "../../../types";

export default function RepCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function refresh() {
    const data = await listCategories();
    setCategories(data);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function create() {
    setError(null);
    setCreating(true);
    try {
      await createCategory({ name: name.trim(), amount });
      setName("");
      setAmount("");
      await refresh();
    } catch (e: any) {
      const d = e?.response?.data;
      setError(
        d?.name?.[0] ??
          d?.amount?.[0] ??
          d?.detail ??
          "Failed to create category."
      );
    } finally {
      setCreating(false);
    }
  }

  async function remove(id: string, label: string) {
    if (
      !confirm(
        `Delete "${label}"?\n\nStudents won't see it anymore. Existing payments are preserved.`
      )
    ) {
      return;
    }
    setDeletingId(id);
    setError(null);
    try {
      await deactivateCategory(id);
      await refresh();
    } catch (e: any) {
      setError(e?.response?.data?.detail ?? "Failed to delete category.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="page-title">Categories</h1>
        <p className="page-subtitle">
          What students can pay for. They appear on their dashboard instantly.
        </p>
      </div>

      <Card>
        <h2 className="mb-4 font-display text-lg font-semibold text-neutral-900">
          Add a category
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
          <Button
            onClick={create}
            disabled={!name.trim() || !amount.trim() || creating}
          >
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
        {error && (
          <div className="mt-3 rounded-lg border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-danger">
            {error}
          </div>
        )}
      </Card>

      <Card className="overflow-hidden p-0">
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <Loader2 size={20} className="animate-spin text-neutral-400" />
          </div>
        ) : categories.length === 0 ? (
          <EmptyState
            icon={<CreditCard size={22} />}
            title="No categories yet"
            description="Create your first category above — for example, Slides or Handouts."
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
                  <th className="table-cell text-right font-semibold text-neutral-600">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {categories.map((c) => {
                  const isBusy = deletingId === c.id;
                  return (
                    <tr key={c.id} className="table-row">
                      <td className="table-cell font-medium text-neutral-900">
                        {c.name}
                      </td>
                      <td className="table-cell font-semibold text-brand-700">
                        {formatGHS(c.amount)}
                      </td>
                      <td className="table-cell text-right">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => remove(c.id, c.name)}
                          disabled={isBusy}
                        >
                          {isBusy ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                          <span className="hidden sm:inline">
                            {isBusy ? "Deleting…" : "Delete"}
                          </span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
} 