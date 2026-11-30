import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Loader2,
  Plus,
  Smartphone,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { Input } from "../../../components/ui/Input";
import { Button } from "../../../components/ui/Button";
import { EmptyState } from "../../../components/shared/EmptyState";
import {
  createRep,
  createRepSubaccount,
  deactivateRep,
  listReps,
} from "../../../features/payments/api";
import type { CourseRep, SettlementType } from "../../../types";

const MOMO_NETWORKS = [
  { code: "MTN", label: "MTN MoMo" },
  { code: "VOD", label: "Telecel / Vodafone Cash" },
  { code: "ATL", label: "AirtelTigo Money" },
];

export default function RepsPage() {
  const [reps, setReps] = useState<CourseRep[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [settlementType, setSettlementType] = useState<SettlementType>("momo");
  const [settlementBank, setSettlementBank] = useState("MTN");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [createdPassword, setCreatedPassword] = useState<{
    username: string;
    password: string;
  } | null>(null);
  const [creating, setCreating] = useState(false);
  const [busySubaccount, setBusySubaccount] = useState<string | null>(null);

  async function refresh() {
    const data = await listReps();
    setReps(data);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  function resetForm() {
    setUsername("");
    setFullName("");
    setDisplayName("");
    setEmail("");
    setSettlementType("momo");
    setSettlementBank("MTN");
    setAccountNumber("");
    setAccountName("");
    setError(null);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await createRep({
        username: username.trim(),
        full_name: fullName.trim(),
        display_name: displayName.trim(),
        email: email.trim() || undefined,
        settlement_type: settlementType,
        settlement_bank: settlementBank.trim(),
        account_number: accountNumber.trim(),
        account_name: accountName.trim() || undefined,
      });
      setCreatedPassword({
        username: res.rep.username,
        password: res.generated_password ?? "",
      });
      resetForm();
      setShowForm(false);
      await refresh();
    } catch (err: any) {
      const data = err?.response?.data;
      const firstError =
        data?.detail ??
        (typeof data === "object" && data
          ? Object.values(data)[0]
          : "Failed to create rep.");
      setError(
        Array.isArray(firstError)
          ? String(firstError[0])
          : String(firstError)
      );
    } finally {
      setCreating(false);
    }
  }

  async function createSubaccount(repId: string) {
    setBusySubaccount(repId);
    try {
      await createRepSubaccount(repId);
      await refresh();
    } catch (err: any) {
      alert(
        err?.response?.data?.detail ??
          "Paystack rejected the subaccount. Check server logs."
      );
    } finally {
      setBusySubaccount(null);
    }
  }

  async function deactivate(repId: string) {
    if (!confirm("Deactivate this rep? Their categories stop routing payments to them.")) return;
    await deactivateRep(repId);
    await refresh();
  }

  function copyPassword() {
    if (createdPassword) {
      navigator.clipboard.writeText(createdPassword.password);
    }
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="page-title">Course Reps</h1>
          <p className="page-subtitle">
            Reps receive payments via their own Paystack subaccounts.
              
          </p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? (
            <>
              <X size={16} />
              Cancel
            </>
          ) : (
            <>
              <UserPlus size={16} />
              Add rep
            </>
          )}
        </Button>
      </div>

      {createdPassword && (
        <Card className="border-success/30 bg-success/5">
          <div className="flex items-start gap-3">
            <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-success" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-success">Rep created</p>
              <p className="mt-1 text-sm text-neutral-600">
                Share these credentials with the rep. The password is shown only
                once.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-white p-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-neutral-500">Username</p>
                  <p className="font-mono font-semibold">{createdPassword.username}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">Password</p>
                  <div className="flex items-center gap-2">
                    <p className="font-mono font-semibold">
                      {createdPassword.password}
                    </p>
                    <button
                      onClick={copyPassword}
                      className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                      aria-label="Copy password"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setCreatedPassword(null)}
                className="mt-3 text-xs font-medium text-neutral-500 hover:text-neutral-700"
              >
                Dismiss
              </button>
            </div>
          </div>
        </Card>
      )}

      {showForm && (
        <Card>
          <h2 className="mb-4 font-display text-lg font-semibold text-neutral-900">
            Create a rep
          </h2>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="field-label">Username</label>
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="rep-ama"
                  required
                />
              </div>
              <div>
                <label className="field-label">Full name</label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ama Owusu"
                  required
                />
              </div>
              <div>
                <label className="field-label">Display name (shown to students)</label>
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Rep Ama"
                  required
                />
              </div>
              <div>
                <label className="field-label">Email (optional)</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ama@example.com"
                />
              </div>
            </div>

            <div className="border-t border-neutral-200 pt-4">
              <p className="mb-3 text-sm font-medium text-neutral-700">
                Settlement destination
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="field-label">Method</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSettlementType("momo");
                        setSettlementBank("MTN");
                      }}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                        settlementType === "momo"
                          ? "border-brand-500 bg-brand-50 text-brand-700"
                          : "border-neutral-200 text-neutral-600 hover:bg-neutral-50"
                      }`}
                    >
                      <Smartphone size={14} />
                      Mobile money
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSettlementType("bank");
                        setSettlementBank("");
                      }}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                        settlementType === "bank"
                          ? "border-brand-500 bg-brand-50 text-brand-700"
                          : "border-neutral-200 text-neutral-600 hover:bg-neutral-50"
                      }`}
                    >
                      Bank
                    </button>
                  </div>
                </div>

                <div>
                  <label className="field-label">
                    {settlementType === "momo" ? "Network" : "Bank code"}
                  </label>
                  {settlementType === "momo" ? (
                    <select
                      value={settlementBank}
                      onChange={(e) => setSettlementBank(e.target.value)}
                      className="h-11 w-full rounded-lg border border-neutral-200 bg-white px-3.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
                    >
                      {MOMO_NETWORKS.map((n) => (
                        <option key={n.code} value={n.code}>
                          {n.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      value={settlementBank}
                      onChange={(e) => setSettlementBank(e.target.value.toUpperCase())}
                      placeholder="e.g. GCB, ECO"
                      required
                    />
                  )}
                </div>

                <div>
                  <label className="field-label">
                    {settlementType === "momo" ? "MoMo number" : "Account number"}
                  </label>
                  <Input
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder={
                      settlementType === "momo" ? "0244000001" : "1234567890"
                    }
                    required
                  />
                </div>

                <div>
                  <label className="field-label">Account name (optional)</label>
                  <Input
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="Ama Owusu"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-lg border border-danger/20 bg-danger/5 px-3.5 py-3 text-sm text-danger">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Creating…
                  </>
                ) : (
                  <>
                    <Plus size={16} />
                    Create rep
                  </>
                )}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <Loader2 size={20} className="animate-spin text-neutral-400" />
          </div>
        ) : reps.length === 0 ? (
          <EmptyState
            icon={<UserPlus size={22} />}
            title="No reps yet"
            description="Add your first rep to start routing payments to their subaccount."
            action={
              <Button onClick={() => setShowForm(true)}>
                <Plus size={16} />
                Add rep
              </Button>
            }
          />
        ) : (
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className="w-full text-sm">
              <thead className="table-head">
                <tr>
                  <th className="table-cell text-left font-semibold text-neutral-600">
                    Rep
                  </th>
                  <th className="table-cell text-left font-semibold text-neutral-600">
                    Settlement
                  </th>
                  <th className="table-cell text-left font-semibold text-neutral-600">
                    Subaccount
                  </th>
                  <th className="table-cell text-left font-semibold text-neutral-600">
                    Categories
                  </th>
                  <th className="table-cell text-right font-semibold text-neutral-600">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {reps.map((rep) => {
                  const isBusy = busySubaccount === rep.id;
                  return (
                    <tr key={rep.id} className="table-row">
                      <td className="table-cell whitespace-nowrap">
                        <p className="font-medium text-neutral-900">
                          {rep.display_name}
                        </p>
                        <p className="font-mono text-xs text-neutral-500">
                          {rep.username}
                        </p>
                      </td>
                      <td className="table-cell whitespace-nowrap text-neutral-600">
                        <p className="capitalize">
                          {rep.settlement_type === "momo"
                            ? `${rep.settlement_bank} MoMo`
                            : rep.settlement_bank}
                        </p>
                        <p className="font-mono text-xs text-neutral-500">
                          {rep.account_number}
                        </p>
                      </td>
                      <td className="table-cell whitespace-nowrap">
                        {rep.paystack_subaccount_code ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-semibold text-success">
                            <CheckCircle2 size={12} />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-pending/10 px-2.5 py-0.5 text-xs font-semibold text-pending">
                            Not created
                          </span>
                        )}
                      </td>
                      <td className="table-cell text-neutral-600">
                        {rep.categories_count}
                      </td>
                      <td className="table-cell text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!rep.paystack_subaccount_code && (
                            <Button
                              size="sm"
                              onClick={() => createSubaccount(rep.id)}
                              disabled={isBusy}
                            >
                              {isBusy ? (
                                <>
                                  <Loader2 size={14} className="animate-spin" />
                                  Creating…
                                </>
                              ) : (
                                "Create subaccount"
                              )}
                            </Button>
                          )}
                          {rep.is_active && (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => deactivate(rep.id)}
                            >
                              <Trash2 size={14} />
                            </Button>
                          )}
                        </div>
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