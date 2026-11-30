import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  CheckCircle2,
  X,
} from "lucide-react";
import { useUser } from "../hooks/useUser";
import { Logo } from "../components/ui/Logo";
import { cn } from "../lib/utils";

const links = [
  { to: "/rep/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/rep/categories", label: "Categories", icon: CreditCard },
  { to: "/rep/paid", label: "Paid Students", icon: CheckCircle2 },
  { to: "/rep/receipts", label: "Receipts", icon: Receipt },
];

export function RepLayout() {
  const { user, logout } = useUser();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-neutral-50">
      {open && (
        <div
          className="fixed inset-0 z-30 bg-neutral-900/50 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-neutral-200 bg-white transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <Logo size={34} />
          <button
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 lg:hidden"
          >
            <X size={18} />
          </button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {links.map((l) => {
            const Icon = l.icon;
            return (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition",
                    isActive
                      ? "bg-brand-50 text-brand-700"
                      : "text-neutral-600 hover:bg-neutral-100"
                  )
                }
              >
                <Icon size={16} />
                {l.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="border-t border-neutral-200 p-3">
          <div className="mb-2 px-3 py-1">
            <p className="truncate text-sm font-medium text-neutral-900">
              {user?.full_name || user?.username}
            </p>
            <p className="text-xs text-neutral-500">Course Rep</p>
          </div>
          <button
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100"
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>
      <div className="lg:ml-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <button
            onClick={() => setOpen(true)}
            className="rounded-lg p-1.5 text-neutral-700 hover:bg-neutral-100"
          >
            <Menu size={20} />
          </button>
          <Logo size={28} variant="mark" />
          <button
            onClick={logout}
            className="rounded-lg p-1.5 text-neutral-700 hover:bg-neutral-100"
          >
            <LogOut size={18} />
          </button>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}