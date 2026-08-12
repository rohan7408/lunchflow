"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Building2,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  ShoppingCart,
  Sun,
  Users,
  Zap,
  Sparkles,
  ChevronRight,
  ShieldAlert,
  X,
} from "lucide-react";

import { UpgradeModal } from "@/components/subscriptions/upgrade-modal";
import { NotificationsPopover } from "@/components/notifications/notifications-popover";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { getMeAction, getTenantContextAction, logoutAction } from "@/lib/auth/actions";
import type { ApiUser } from "@/lib/auth/api-client";

const THEME_KEY = "launchflow-theme";

type Theme = "light" | "dark";

function getInitialTheme(): Theme {
  if (typeof window === "undefined") {
    return "light";
  }
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "light" || stored === "dark") {
    return stored;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

type NavItem = {
  href: string;
  label: string;
  icon: React.ReactNode;
};

const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    href: "/products",
    label: "Products",
    icon: <Package className="h-4 w-4" />,
  },
  {
    href: "/customers",
    label: "Customers",
    icon: <Users className="h-4 w-4" />,
  },
  {
    href: "/orders",
    label: "Orders",
    icon: <ShoppingCart className="h-4 w-4" />,
  },
  {
    href: "/invoices",
    label: "Invoices",
    icon: <FileText className="h-4 w-4" />,
  },
  {
    href: "/payments",
    label: "Payments",
    icon: <CreditCard className="h-4 w-4" />,
  },
  {
    href: "/organizations",
    label: "Organizations",
    icon: <Building2 className="h-4 w-4" />,
  },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname.startsWith(href);
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<ApiUser | null>(null);
  const [orgName, setOrgName] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem(THEME_KEY, theme);
  }, [theme, mounted]);

  function toggleTheme() {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }

  useEffect(() => {
    let active = true;
    void getMeAction().then((result) => {
      if (!active) return;
      if (!result) {
        router.replace("/login");
        return;
      }
      setUser(result);
    });
    void getTenantContextAction().then((ctx) => {
      if (!active) return;
      setOrgName(ctx?.organization.name ?? null);
    });
    return () => {
      active = false;
    };
  }, [router]);

  function closeDrawer() {
    setOpen(false);
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-5">
        <Link href="/dashboard" className="flex items-center gap-3 group">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-emerald-500 text-white shadow-md shadow-indigo-500/20 transition-transform group-hover:scale-105">
            <Zap className="h-5 w-5 fill-white/20 text-white" />
          </span>
          <div className="flex flex-col">
            <span className="font-heading text-lg font-bold tracking-tight text-sidebar-foreground">
              LaunchFlow
            </span>
            <span className="text-[10px] font-semibold tracking-wider text-emerald-600 dark:text-emerald-400 uppercase">
              Pro Suite
            </span>
          </div>
        </Link>
        <button
          onClick={closeDrawer}
          className="md:hidden text-sidebar-foreground/60 hover:text-sidebar-foreground p-1"
          aria-label="Close drawer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Organization Badge */}
      {orgName ? (
        <div className="mx-3 mt-3 rounded-xl border border-sidebar-border bg-sidebar-accent/50 p-3 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="truncate text-xs font-semibold text-sidebar-foreground">
              {orgName}
            </p>
            <Badge variant="emerald" className="text-[10px] px-1.5 py-0">
              Active
            </Badge>
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground flex items-center gap-1">
            <span className="size-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
            Workspace Connected
          </p>
        </div>
      ) : null}

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
          Navigation
        </p>
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={closeDrawer}
                  aria-current={active ? "page" : undefined}
                  className={`group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                    active
                      ? "bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md shadow-indigo-500/20 font-semibold dark:from-indigo-500 dark:to-indigo-600"
                      : "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`transition-colors ${active ? "text-white" : "text-muted-foreground group-hover:text-primary"}`}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </div>
                  {active && (
                    <ChevronRight className="h-4 w-4 text-white/80" />
                  )}
                </Link>
              </li>
            );
          })}

          {user?.isPlatformAdmin && (
            <li className="mt-2 pt-2 border-t border-sidebar-border">
              <Link
                href="/admin"
                onClick={closeDrawer}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/20 transition-all border border-indigo-500/30"
              >
                <ShieldAlert className="h-4 w-4 text-indigo-400" />
                <span>Super Admin Console</span>
              </Link>
            </li>
          )}
        </ul>
      </nav>

      {/* Upgrade Banner & User Footer Profile */}
      {user ? (
        <div className="border-t border-sidebar-border p-4 bg-sidebar flex flex-col gap-3">
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                FREE Package (20 Limits)
              </span>
            </div>
            <UpgradeModal triggerLabel="Contact Developer / Upgrade" triggerVariant="emerald" />
          </div>

          <div className="flex items-center gap-3">
            <Avatar className="h-9 w-9 border-2 border-indigo-500/30">
              <AvatarFallback className="bg-gradient-to-br from-indigo-600 to-emerald-500 text-white font-bold text-xs">
                {user.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-sidebar-foreground">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {user.email}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              className="w-full justify-center text-xs"
            >
              {mounted && theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" /> Light
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-indigo-600" /> Dark
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void logoutAction()}
              className="w-full justify-center text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <LogOut className="h-3.5 w-3.5" /> Exit
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="min-h-svh bg-background font-sans">
      {/* Mobile Top Navigation Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur-md md:hidden">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Open menu"
          onClick={() => setOpen(true)}
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-emerald-500 text-white shadow-xs">
            <Zap className="h-4 w-4" />
          </span>
          <span className="font-heading text-base font-bold tracking-tight">
            LaunchFlow
          </span>
        </div>

        <div className="flex items-center gap-1">
          <NotificationsPopover />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={mounted && theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={toggleTheme}
          >
            {mounted && theme === "dark" ? (
              <Sun className="h-5 w-5 text-amber-400" />
            ) : (
              <Moon className="h-5 w-5 text-indigo-600" />
            )}
          </Button>
        </div>
      </header>

      {/* Mobile Backdrop */}
      {open ? (
        <div
          aria-hidden="true"
          onClick={closeDrawer}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden transition-opacity"
        />
      ) : null}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform border-r border-sidebar-border bg-sidebar transition-transform duration-200 ease-in-out md:translate-x-0 ${
          open ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        {sidebar}
      </aside>

      {/* Main Page Body */}
      <main className="md:pl-64">
        {/* Desktop Header */}
        <header className="hidden md:flex h-16 items-center justify-between border-b border-border/60 bg-background/80 px-8 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {orgName ? `Workspace: ${orgName}` : "LaunchFlow Platform"}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <NotificationsPopover />
          </div>
        </header>
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
