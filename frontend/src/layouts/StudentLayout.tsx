import { NavLink, Outlet } from "react-router-dom";
import {
  CreditCard,
  History,
  LayoutDashboard,
  LogOut,
  Receipt,
} from "lucide-react";
import { useUser } from "../hooks/useUser";
import { Logo } from "../components/ui/Logo";
import { cn } from "../lib/utils";

const links = [
  { to: "/student/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/student/make-payment", label: "Pay", icon: CreditCard },
  { to: "/student/payments", label: "History", icon: History },
  { to: "/student/receipts", label: "Receipts", icon: Receipt },
];

export function StudentLayout() {
  const { user, logout } = useUser();

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Logo size={30} variant="mark" />
          <div className="hidden min-w-0 flex-1 px-4 text-center sm:block">
            <p className="truncate text-sm font-medium text-neutral-900">
              {user?.full_name}
            </p>
            <p className="truncate font-mono text-[11px] text-neutral-500">
              {user?.username}
            </p>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100"
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>

        {/* Tabs — horizontal scroll on small screens */}
        <nav className="mx-auto max-w-5xl overflow-x-auto px-2 pb-2 sm:px-4">
          <div className="flex min-w-max gap-1">
            {links.map((l) => {
              const Icon = l.icon;
              return (
                <NavLink
                  key={l.to}
                  to={l.to}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition",
                      isActive
                        ? "bg-brand-50 text-brand-700"
                        : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                    )
                  }
                >
                  <Icon size={14} />
                  {l.label}
                </NavLink>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
} 