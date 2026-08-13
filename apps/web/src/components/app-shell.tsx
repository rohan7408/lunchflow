"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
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
  ShieldCheck,
  X,
} from "lucide-react";

import { UpgradeModal } from "@/components/subscriptions/upgrade-modal";
import { NotificationsPopover } from "@/components/notifications/notifications-popover";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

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
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border select-none">
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Zap className="h-4 w-4" />
          </div>
          <span className="font-heading text-sm font-bold tracking-tight">
            LaunchFlow
          </span>
        </Link>
        <button
          onClick={closeDrawer}
          className="md:hidden text-muted-foreground hover:text-foreground p-1"
          aria-label="Close drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Current Organization */}
      {orgName ? (
        <div className="mx-3 mt-3 rounded-lg border border-sidebar-border bg-sidebar-accent/40 p-2.5">
          <div className="flex items-center justify-between">
            <p className="truncate text-xs font-semibold text-sidebar-foreground">
              {orgName}
            </p>
            <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
              Active
            </span>
          </div>
        </div>
      ) : null}

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-3 py-3">
        <p className="px-2.5 pb-2 text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
          Workspace
        </p>
        <ul className="flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={closeDrawer}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                    active
                      ? "bg-sidebar-accent text-sidebar-foreground font-semibold"
                      : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  }`}
                >
                  <span className={active ? "text-primary" : "text-muted-foreground"}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}

          {user?.isPlatformAdmin && (
            <li className="mt-2 pt-2 border-t border-sidebar-border/60">
              <Link
                href="/admin"
                onClick={closeDrawer}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-primary hover:bg-sidebar-accent/50 transition-colors"
              >
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span>Admin Console</span>
              </Link>
            </li>
          )}
        </ul>
      </nav>

      {/* User & Upgrade Footer */}
      {user ? (
        <div className="border-t border-sidebar-border p-3 flex flex-col gap-2.5">
          <div className="rounded-lg border border-sidebar-border bg-sidebar-accent/30 p-2 flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">Free Plan</span>
            <UpgradeModal triggerLabel="Upgrade" triggerVariant="outline" />
          </div>

          <div className="flex items-center gap-2.5 px-1 py-0.5">
            <Avatar className="h-7 w-7">
              <AvatarFallback className="bg-primary text-primary-foreground font-semibold text-xs">
                {user.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-sidebar-foreground">
                {user.name}
              </p>
              <p className="truncate text-[10px] text-muted-foreground">
                {user.email}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => void logoutAction()}
              title="Log out"
              className="h-7 w-7 text-muted-foreground hover:text-destructive"
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="pt-1 border-t border-sidebar-border/60">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              className="w-full justify-start gap-2 h-7 text-xs text-muted-foreground hover:text-foreground"
            >
              {mounted && theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" /> Light Mode
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" /> Dark Mode
                </>
              )}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="min-h-svh bg-background flex flex-col md:flex-row font-sans">
      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background px-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="h-8 w-8"
          >
            <Menu className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-primary" />
            <span className="font-heading text-sm font-bold">LaunchFlow</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <NotificationsPopover />
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            className="h-8 w-8 text-muted-foreground"
          >
            {mounted && theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {open && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={closeDrawer}
          />
          <div className="relative flex w-64 max-w-xs flex-1 flex-col bg-sidebar">
            {sidebar}
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-64 shrink-0 h-svh sticky top-0 z-30">
        {sidebar}
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="hidden md:flex h-14 items-center justify-end border-b border-border px-6 bg-background">
          <NotificationsPopover />
        </header>

        <main className="flex-1 p-4 sm:p-6 w-full max-w-[1600px] mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
