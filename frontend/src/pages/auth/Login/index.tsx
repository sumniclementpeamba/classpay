import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Hash,
  Loader2,
  Lock,
  ShieldCheck,
  User as UserIcon,
  X,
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
      <div className="animate-fade-in rounded-2xl border border-white/10 bg-white p-6 shadow-2xl sm:p-8">
        {/* Brand */}
        <div className="mb-6 flex flex-col items-center text-center sm:mb-8">
          <Logo variant="mark" size={48} />
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-neutral-900">
            Welcome to ClassPay
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500">
            {mode === "student"
              ? "Enter your index number to continue."
              : "Administrator and course rep sign-in."}
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {mode === "student" ? (
            <div>
              <label className="field-label" htmlFor="index">
                Index number
              </label>
              <Input
                id="index"
                icon={<Hash size={16} />}
                value={indexNumber}
                onChange={(e) => setIndexNumber(e.target.value.toUpperCase())}
                placeholder="UEB0000026"
                autoFocus
                autoComplete="off"
                required
                className="font-mono tracking-wider"
              />
              <p className="field-hint">
                Not registered? Contact your course representative to be added
                to the class list.
              </p>
            </div>
          ) : (
            <>
              <div>
                <label className="field-label" htmlFor="username">
                  Username
                </label>
                <Input
                  id="username"
                  icon={<UserIcon size={16} />}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoFocus
                  required
                  autoComplete="username"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="password">
                  Password
                </label>
                <Input
                  id="password"
                  icon={<Lock size={16} />}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>
            </>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-danger/20 bg-danger/5 px-3.5 py-3 text-sm text-danger animate-fade-in">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Signing in…
              </>
            ) : (
              <>
                Continue
                <ArrowRight size={16} />
              </>
            )}
          </Button>
        </form>

        {/* Mode toggle */}
        <div className="mt-6 border-t border-neutral-200 pt-5 text-center">
          {mode === "student" ? (
            <button
              type="button"
              onClick={() => switchMode("staff")}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 transition hover:text-brand-600"
            >
              <ShieldCheck size={13} />
              Administrator or Rep? Sign in here
            </button>
          ) : (
            <button
              type="button"
              onClick={() => switchMode("student")}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 transition hover:text-brand-600"
            >
              <X size={13} />
              Not staff? Return to student sign-in
            </button>
          )}
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-white/50">
        © {new Date().getFullYear()} ClassPay · NexKraft Technologies GH
      </p>
    </AuthLayout>
  );
} 
