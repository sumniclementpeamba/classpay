import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, UserRound } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { StatusPill } from "../../../components/ui/StatusPill";
import { listCategories, listMyPayments } from "../../../features/payments/api";
import { getStoredStudent, getStoredUser } from "../../../lib/auth";
import { formatGHS } from "../../../lib/currency";
import type { Category, Payment, StudentProfile, User } from "../../../types";

const genderLabel: Record<string, string> = {
  male: "Male",
  female: "Female",
  other: "Other",
};

export default function StudentDashboard() {
  const user = getStoredUser<User>();
  const [profile, setProfile] = useState<StudentProfile | null>(() =>
    getStoredStudent()
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  useEffect(() => {
    if (!profile) {
      import("../../../api/client").then(({ api }) =>
        api
          .get("/students/me/")
          .then((r) => setProfile(r.data))
          .catch(() => {})
      );
    }
  }, [profile]);

  useEffect(() => {
    Promise.all([listCategories(), listMyPayments()]).then(([c, p]) => {
      setCategories(c);
      setPayments(p);
    });
  }, []);

  function statusFor(catId: string) {
    return payments.find((x) => x.category === catId)?.status ?? "unpaid";
  }

  const firstName = (profile?.full_name ?? user?.full_name ?? "").split(" ")[0];
  const gender = profile?.gender ?? "";
  const indexNumber = profile?.index_number ?? user?.username ?? "";

  return (
    <div className="space-y-6 sm:space-y-8">
      <Card className="bg-gradient-to-br from-brand-600 to-brand-800 text-white shadow-brand-glow">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-white/70">Welcome back,</p>
            <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {firstName || "Student"}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-full bg-white/15 px-3 py-1 font-mono text-xs tracking-wider backdrop-blur">
                {indexNumber}
              </span>
              {gender && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs backdrop-blur">
                  <UserRound size={12} />
                  {genderLabel[gender] ?? gender}
                </span>
              )}
            </div>
          </div>
          <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 backdrop-blur sm:flex">
            <UserRound size={24} className="text-white/90" />
          </div>
        </div>
      </Card>

      <div>
        <h2 className="mb-4 font-display text-lg font-bold tracking-tight text-neutral-900 sm:text-xl">
          Your payments
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
          {categories.map((c) => {
            const st = statusFor(c.id);
            return (
              <Card key={c.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold text-neutral-900 truncate">
                      {c.name}
                    </h3>
                    <p className="mt-1 text-2xl font-bold text-brand-700">
                      {formatGHS(c.amount)}
                    </p>
                  </div>
                  <StatusPill status={st} />
                </div>
                {st !== "paid" && (
                  <Link
                    to="/student/make-payment"
                    className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-brand-600/20 transition hover:bg-brand-700 sm:w-auto"
                  >
                    {st === "pending" ? "Complete payment" : "Pay now"}
                    <ArrowRight size={14} />
                  </Link>
                )}
              </Card>
            );
          })}
          {categories.length === 0 && (
            <Card>
              <p className="text-neutral-500">
                No payment items yet. Your course rep will set them up.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
} 