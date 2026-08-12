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
} from "lucide-react";

import { Button } from "@/components/ui/button";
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

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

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
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-5">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-zinc-700 to-zinc-900 text-white shadow-sm dark:from-zinc-200 dark:to-zinc-400 dark:text-zinc-900">
          <Zap className="h-4 w-4" />
        </span>
        <span className="text-base font-bold tracking-tight text-sidebar-foreground">
          LaunchFlow
        </span>
      </div>

      {orgName ? (
        <div className="border-b border-sidebar-border px-5 py-3">
          <p className="truncate text-sm font-medium text-sidebar-foreground">
            {orgName}
          </p>
          <p className="text-xs text-sidebar-foreground/60">
            Current workspace
          </p>
        </div>
      ) : null}

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={closeDrawer}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-gradient-to-r from-zinc-800 to-zinc-600 text-white shadow-sm dark:from-zinc-100 dark:to-zinc-300 dark:text-zinc-900"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {user ? (
        <div className="border-t border-sidebar-border p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-zinc-500 to-zinc-700 text-sm font-semibold text-white dark:from-zinc-300 dark:to-zinc-500 dark:text-zinc-900">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-sidebar-foreground">
                {user.name}
              </p>
              <p className="truncate text-xs text-sidebar-foreground/60">
                {user.email}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={toggleTheme}
              className="w-full justify-start"
            >
              {theme === "dark" ? <Sun /> : <Moon />}
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void logoutAction()}
              className="w-full justify-start text-destructive hover:text-destructive"
            >
              <LogOut />
              Sign out
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="min-h-svh bg-background">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background px-4 md:hidden">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Open menu"
          onClick={() => setOpen(true)}
        >
          <Menu className="h-5 w-5" />
        </Button>
        <span className="text-base font-bold tracking-tight">
          LaunchFlow
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          onClick={toggleTheme}
        >
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </Button>
      </header>

      {open ? (
        <div
          aria-hidden="true"
          onClick={closeDrawer}
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform border-r bg-gradient-to-b from-card to-secondary/40 transition-transform duration-200 md:translate-x-0 dark:from-card dark:to-secondary/30 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebar}
      </aside>

      <main className="md:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
