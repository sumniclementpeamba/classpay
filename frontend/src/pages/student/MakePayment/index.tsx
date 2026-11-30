import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { StatusPill } from "../../../components/ui/StatusPill";
import {
  initiatePayment,
  listCategories,
  listMyPayments,
  verifyPayment,
} from "../../../features/payments/api";
import { formatGHS } from "../../../lib/currency";
import type { Category, Payment } from "../../../types";

type Message = { tone: "success" | "info" | "error"; text: string };

export default function MakePaymentPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [message, setMessage] = useState<Message | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();

  async function refresh() {
    const [c, p] = await Promise.all([listCategories(), listMyPayments()]);
    setCategories(c);
    setPayments(p);
  }

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  // Handle redirect fallback (?reference=…&trxref=…)
  useEffect(() => {
    const ref = searchParams.get("reference") ?? searchParams.get("trxref");
    if (!ref) return;
    const payment = payments.find((p) => p.paystack_reference === ref);
    if (!payment) return;
    verifyPayment(payment.id).then((r) => {
      setMessage({
        tone: r.status === "paid" ? "success" : "info",
        text:
          r.status === "paid"
            ? "Payment confirmed. A receipt has been issued."
            : "Payment not confirmed yet. Please refresh in a moment.",
      });
      refresh();
    });
  }, [payments, searchParams]);

  function statusFor(catId: string) {
    return payments.find((x) => x.category === catId)?.status ?? "unpaid";
  }

  async function pay(categoryId: string) {
    setMessage(null);
    setPayingId(categoryId);
    try {
      const res = await initiatePayment(categoryId);

      // No Paystack config → manual verification path
      if (!res.paystack_configured || !res.access_code) {
        setMessage({
          tone: "info",
          text: "Online payments aren't set up yet. Ask your course rep to verify your payment manually.",
        });
        await refresh();
        return;
      }

      // Dynamically import to keep the initial bundle lean
      const PaystackPop = (await import("@paystack/inline-js")).default;
      const popup = new PaystackPop();

      popup.resumeTransaction(res.access_code, {
        onSuccess: async () => {
          try {
            const v = await verifyPayment(res.payment.id);
            setMessage({
              tone: v.status === "paid" ? "success" : "info",
              text:
                v.status === "paid"
                  ? "Payment confirmed! Receipt issued."
                  : "Payment received — confirmation pending. Please refresh shortly.",
            });
            await refresh();
          } catch {
            setMessage({
              tone: "info",
              text: "Payment received. Please refresh to see updated status.",
            });
            await refresh();
          }
        },
        onCancel: () => {
          setMessage({ tone: "info", text: "Payment cancelled." });
        },
      });
    } catch (e: any) {
      setMessage({
        tone: "error",
        text: e?.response?.data?.detail ?? "Something went wrong. Please try again.",
      });
    } finally {
      setPayingId(null);
    }
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="page-title">Make a payment</h1>
        <p className="page-subtitle">Choose what you're paying for.</p>
      </div>

      {message && (
        <Card
          className={
            message.tone === "success"
              ? "border-success/30 bg-success/5"
              : message.tone === "error"
              ? "border-danger/30 bg-danger/5"
              : ""
          }
        >
          <div className="flex items-start gap-3">
            {message.tone === "success" && (
              <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-success" />
            )}
            {message.tone === "error" && (
              <AlertCircle size={20} className="mt-0.5 shrink-0 text-danger" />
            )}
            <p
              className={`text-sm leading-relaxed ${
                message.tone === "success"
                  ? "text-success"
                  : message.tone === "error"
                  ? "text-danger"
                  : "text-neutral-700"
              }`}
            >
              {message.text}
            </p>
          </div>
        </Card>
      )}

      {loading ? (
        <Card>
          <p className="text-neutral-500">Loading…</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
          {categories.map((c) => {
            const st = statusFor(c.id);
            const isBusy = payingId === c.id;
            return (
              <Card key={c.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-semibold text-neutral-900 truncate">
                      {c.name}
                    </h2>
                    <p className="mt-1 text-2xl font-bold text-brand-700">
                      {formatGHS(c.amount)}
                    </p>
                  </div>
                  <StatusPill status={st} />
                </div>
                {st !== "paid" && (
                  <Button
                    className="mt-5 w-full sm:w-auto"
                    onClick={() => pay(c.id)}
                    disabled={isBusy || !!payingId}
                  >
                    {isBusy ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Opening…
                      </>
                    ) : (
                      <>
                        {st === "pending" ? "Retry payment" : "Pay now"}
                        <ArrowRight size={16} />
                      </>
                    )}
                  </Button>
                )}
              </Card>
            );
          })}
          {categories.length === 0 && (
            <Card>
              <p className="text-neutral-500">No categories yet.</p>
            </Card>
          )}
        </div>
      )}
    </div>
  );
} 