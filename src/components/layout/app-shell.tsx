"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  PackagePlus,
  Plus,
  Receipt,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  Warehouse,
  Wheat,
  X,
} from "lucide-react";
import { SIDEBAR_NAV_ITEMS, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/actions/auth";

const ICON_MAP: Record<NavItem["icon"], React.ComponentType<{ className?: string }>> = {
  "layout-dashboard": LayoutDashboard,
  "shopping-cart": ShoppingCart,
  users: Users,
  "book-open": BookOpen,
  wallet: Wallet,
  warehouse: Warehouse,
  "package-plus": PackagePlus,
  truck: Truck,
  receipt: Receipt,
  "bar-chart-3": BarChart3,
  settings: Settings,
};

interface AppShellProps {
  children: React.ReactNode;
  userEmail?: string | null;
}

export function AppShell({
  children,
  userEmail,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeItem =
    SIDEBAR_NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    ) ?? SIDEBAR_NAV_ITEMS[0];

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
      {SIDEBAR_NAV_ITEMS.map((item) => {
        const Icon = ICON_MAP[item.icon];
        const isActive =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0",
                isActive ? "text-emerald-700" : "text-slate-400"
              )}
            />
            <span className="truncate">{item.title}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-white">
        <div className="flex h-16 items-center gap-3 border-b border-border px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white shadow-xs">
            <Wheat className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              Fazal Sattar &amp; Sons
            </p>
            <p className="truncate text-xs text-muted-foreground">
              Rice Business Ledger
            </p>
          </div>
        </div>

        {renderNavLinks()}

        <div className="border-t border-border p-3">
          <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">Unit Standard</p>
            <p>1 Bori (Bag) = 20 KG</p>
          </div>
          {userEmail && (
            <div className="mt-2 flex items-center justify-between gap-2 px-1">
              <span className="truncate text-xs text-muted-foreground" title={userEmail}>
                {userEmail}
              </span>
              <form action={signOutAction}>
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-slate-600 hover:text-red-600"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </Button>
              </form>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
                  <Wheat className="h-4 w-4" />
                </div>
                <span className="text-sm font-bold text-slate-900">
                  Fazal Sattar &amp; Sons
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            {renderNavLinks(() => setMobileOpen(false))}
            {userEmail && (
              <div className="border-t border-border p-3">
                <form action={signOutAction}>
                  <Button
                    type="submit"
                    variant="outline"
                    className="w-full justify-start text-red-600"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout ({userEmail})
                  </Button>
                </form>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lg:hidden shrink-0"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold text-slate-900">
                {activeItem.title}
              </h1>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {activeItem.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
              <Link href="/payments?new=1">
                <Wallet className="h-4 w-4" />
                Record Payment
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/sales?new=1">
                <Plus className="h-4 w-4" />
                New Sale
              </Link>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 print:p-0">{children}</main>
      </div>
    </div>
  );
}
