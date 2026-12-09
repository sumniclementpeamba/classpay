import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  GraduationCap,
  Hash,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from "lucide-react";
import { AuthLayout } from "../../../layouts/AuthLayout";
import { Input } from "../../../components/ui/Input";
import { Button } from "../../../components/ui/Button";
import { Logo } from "../../../components/ui/Logo";
import { loginStaff, loginStudent } from "../../../features/auth/api";
import {
  getStoredUser,
  setStoredStudent,
  setStoredUser,
  setTokens,
} from "../../../lib/auth";
import type { User } from "../../../types";

type Mode = "student" | "staff";

export default function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("student");

  const [indexNumber, setIndexNumber] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const user = getStoredUser<User>();
    if (user) {
      navigate(
        user.role === "admin"
          ? "/admin/dashboard"
          : user.role === "rep"
          ? "/rep/dashboard"
          : "/student/dashboard",
        { replace: true }
      );
    }
  }, [navigate]);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === "student") {
        const data = await loginStudent(indexNumber.trim().toUpperCase());
        setTokens(data.access, data.refresh);
        setStoredUser(data.user);
        setStoredStudent(data.student ?? null);
        navigate("/student/dashboard");
      } else {
        const data = await loginStaff(username.trim(), password);
        setTokens(data.access, data.refresh);
        setStoredUser(data.user);
        setStoredStudent(null);
        navigate(
          data.user.role === "rep" ? "/rep/dashboard" : "/admin/dashboard"
        );
      }
    } catch (err: any) {
      const res = err?.response;
      if (res?.data?.code === "not_found" || res?.data?.code === "inactive") {
        setError(res.data.detail);
      } else if (res?.status === 401) {
        setError("Incorrect username or password.");
      } else if (res?.status === 403) {
        setError(res.data?.detail ?? "Access denied.");
      } else {
        setError(
          res?.data?.detail ?? "Something went wrong. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-white/95 p-6 shadow-[0_24px_70px_-15px_rgba(0,0,0,0.45)] backdrop-blur-xl animate-fade-in sm:p-8">
        {/* Subtle top accent bar */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-500 via-sky-400 to-emerald-400"
        />

        {/* Brand */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="relative flex items-center justify-center rounded-2xl bg-neutral-950 p-3 shadow-md ring-1 ring-black/5">
            <Logo variant="mark" size={44} />
          </div>

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-neutral-100/80 px-3 py-1 text-[11px] font-medium text-neutral-600">
            <Sparkles size={12} className="text-brand-600" />
            <span>ClassPay Portal</span>
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-neutral-900 sm:text-[26px]">
            Welcome to ClassPay
          </h1>
          <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-neutral-500">
            {mode === "student"
              ? "Enter your index number to continue."
              : "Administrator and course rep sign-in."}
          </p>
        </div>

        {/* Modern Segmented Mode Switcher */}
        <div
          role="tablist"
          aria-label="Sign-in mode"
          className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-neutral-200/90 bg-neutral-100/90 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "student"}
            onClick={() => switchMode("student")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all duration-200 ${
              mode === "student"
                ? "bg-white text-neutral-900 shadow-sm ring-1 ring-black/5"
                : "text-neutral-500 hover:text-neutral-800"
            }`}
          >
            <GraduationCap size={14} />
            Student
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "staff"}
            onClick={() => switchMode("staff")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all duration-200 ${
              mode === "staff"
                ? "bg-white text-neutral-900 shadow-sm ring-1 ring-black/5"
                : "text-neutral-500 hover:text-neutral-800"
            }`}
          >
            <ShieldCheck size={14} />
            Admin / Rep
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {mode === "student" ? (
            <div className="space-y-1.5 animate-fade-in">
              <label
                className="field-label text-xs font-semibold uppercase tracking-wider text-neutral-600"
                htmlFor="index"
              >
                Index number
              </label>
              <Input
                id="index"
                icon={<Hash size={16} className="text-neutral-400" />}
                value={indexNumber}
                onChange={(e) => setIndexNumber(e.target.value.toUpperCase())}
                placeholder="UEB0000026"
                autoFocus
                autoComplete="off"
                required
                className="font-mono text-sm tracking-widest uppercase transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15"
              />
              <p className="field-hint pt-1 text-xs leading-relaxed text-neutral-500">
                Not registered? Contact your course representative to be added
                to the class list.
              </p>
            </div>
          ) : (
            <div className="space-y-4 animate-fade-in">
              <div className="space-y-1.5">
                <label
                  className="field-label text-xs font-semibold uppercase tracking-wider text-neutral-600"
                  htmlFor="username"
                >
                  Username
                </label>
                <Input
                  id="username"
                  icon={<UserIcon size={16} className="text-neutral-400" />}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoFocus
                  required
                  autoComplete="username"
                  className="transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  className="field-label text-xs font-semibold uppercase tracking-wider text-neutral-600"
                  htmlFor="password"
                >
                  Password
                </label>
                <Input
                  id="password"
                  icon={<Lock size={16} className="text-neutral-400" />}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15"
                />
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger/5 px-3.5 py-3 text-sm text-danger shadow-sm animate-fade-in"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          <div className="pt-1">
            <Button
              type="submit"
              size="lg"
              className="group w-full rounded-xl font-semibold shadow-md shadow-brand-600/15 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Continue
                  <ArrowRight
                    size={16}
                    className="transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </>
              )}
            </Button>
          </div>
        </form>

        {/* Mode toggle */}
        <div className="mt-6 border-t border-neutral-200/80 pt-5 text-center">
          {mode === "student" ? (
            <button
              type="button"
              onClick={() => switchMode("staff")}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-neutral-500 transition hover:bg-neutral-100 hover:text-brand-600"
            >
              <ShieldCheck size={13} />
              Administrator or Rep? Sign in here
            </button>
          ) : (
            <button
              type="button"
              onClick={() => switchMode("student")}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-neutral-500 transition hover:bg-neutral-100 hover:text-brand-600"
            >
              <GraduationCap size={13} />
              Not staff? Return to student sign-in
            </button>
          )}
        </div>
      </div>

      <p className="mt-6 text-center text-xs tracking-wide text-white/55">
        © {new Date().getFullYear()} ClassPay · NexKraft Technologies GH
      </p>
    </AuthLayout>
  );
}
