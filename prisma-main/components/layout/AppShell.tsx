"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  ListFilter,
  Inbox,
  Clock,
  CheckCircle2,
  XCircle,
  PackageCheck,
  Plus,
  Menu,
  X,
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  matchStatus?: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "All Requests", href: "/requests", icon: ListFilter },
  { label: "Open", href: "/requests?status=OPEN", matchStatus: "OPEN", icon: Inbox },
  {
    label: "In Review",
    href: "/requests?status=IN_REVIEW",
    matchStatus: "IN_REVIEW",
    icon: Clock,
  },
  {
    label: "Approved",
    href: "/requests?status=APPROVED",
    matchStatus: "APPROVED",
    icon: CheckCircle2,
  },
  {
    label: "Rejected",
    href: "/requests?status=REJECTED",
    matchStatus: "REJECTED",
    icon: XCircle,
  },
  {
    label: "Completed",
    href: "/requests?status=COMPLETED",
    matchStatus: "COMPLETED",
    icon: PackageCheck,
  },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentStatus = searchParams.get("status");

  return (
    <nav aria-label="Primary" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : item.matchStatus
              ? pathname === "/requests" && currentStatus === item.matchStatus
              : pathname === "/requests" && !currentStatus;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-surface">
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight text-foreground"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-xs font-bold text-accent-foreground">
              RD
            </span>
            <span>ReturnDesk</span>
          </Link>
        </div>
        <div className="flex flex-1 flex-col justify-between p-4">
          <Suspense fallback={null}>
            <NavLinks />
          </Suspense>
          <div className="rounded-lg border border-border bg-surface-muted p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Operations Workspace</p>
            <p className="mt-0.5">PostgreSQL + Prisma</p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col border-r border-border bg-surface">
            <div className="flex h-16 items-center justify-between border-b border-border px-5">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 font-semibold tracking-tight text-foreground"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-xs font-bold text-accent-foreground">
                  RD
                </span>
                <span>ReturnDesk</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <Suspense fallback={null}>
                <NavLinks onNavigate={() => setMobileOpen(false)} />
              </Suspense>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-2 text-muted-foreground hover:bg-surface-muted hover:text-foreground lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-muted-foreground lg:hidden">
              ReturnDesk
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/requests/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              <span>New Return</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
