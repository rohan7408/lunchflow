"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { getMeAction, getTenantContextAction, logoutAction } from "@/lib/auth/actions";
import type { ApiUser } from "@/lib/auth/api-client";
import { loadDashboardOverviewAction } from "@/lib/dashboard/actions";
import type { DashboardOverview } from "@/lib/dashboard/api";

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<ApiUser | null>(null);
  const [orgName, setOrgName] = useState<string | null>(null);
  const [overview, setOverview] = useState<DashboardOverview | null | undefined>(
    undefined,
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void getMeAction().then((result) => {
      if (!active) return;
      if (!result) {
        router.replace("/login");
        return;
      }
      setUser(result);
      setLoading(false);
    });
    void getTenantContextAction().then((ctx) => {
      if (!active) return;
      setOrgName(ctx?.organization.name ?? null);
    });
    void loadDashboardOverviewAction().then((result) => {
      if (!active) return;
      setOverview(result);
    });
    return () => {
      active = false;
    };
  }, [router]);

  if (loading) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading...</p>
      </main>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <main className="min-h-svh bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link
            href="/dashboard"
            className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50"
          >
            LaunchFlow
          </Link>
          <div className="flex items-center gap-6">
            <NavLink href="/payments">Payments</NavLink>
            <NavLink href="/invoices">Invoices</NavLink>
            <NavLink href="/orders">Orders</NavLink>
            <NavLink href="/customers">Customers</NavLink>
            <NavLink href="/products">Products</NavLink>
            <NavLink href="/organizations">Organizations</NavLink>
            <button
              type="button"
              onClick={() => void logoutAction()}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 transition hover:border-zinc-900 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-100 dark:hover:text-zinc-50"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Welcome, {user.name}
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {orgName ?? user.email}
            </p>
          </div>
        </div>

        {overview ? (
          <OverviewContent overview={overview} />
        ) : (
          <p className="rounded-2xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            Loading analytics...
          </p>
        )}
      </div>
    </main>
  );
}

function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="text-sm font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
    >
      {children}
    </Link>
  );
}

function OverviewContent({ overview }: { overview: DashboardOverview }) {
  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Total revenue"
          value={formatPrice(overview.revenue.total)}
          sub={`${formatPrice(overview.revenue.thisMonth)} this month`}
        />
        <StatCard
          label="Open invoices"
          value={String(overview.invoices.openCount)}
          sub={`${formatPrice(overview.invoices.outstanding)} outstanding`}
        />
        <StatCard label="Total orders" value={String(overview.orders.total)} />
        <StatCard
          label="Active orders"
          value={String(
            overview.orders.byStatus.PENDING +
              overview.orders.byStatus.CONFIRMED +
              overview.orders.byStatus.PROCESSING,
          )}
          sub="pending / confirmed / processing"
        />
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Revenue &mdash; last 14 days
        </h2>
        <RevenueChart days={overview.revenueByDay} />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Top products
          </h2>
          {overview.topProducts.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No products sold yet.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {overview.topProducts.map((product) => (
                <li
                  key={product.productId ?? product.productName}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <span className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                    {product.productName}
                  </span>
                  <span className="text-sm text-zinc-500 dark:text-zinc-400">
                    {product.quantity} sold &middot;{" "}
                    <span className="font-medium text-zinc-900 dark:text-zinc-50">
                      {formatPrice(product.revenue)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Recent orders
          </h2>
          {overview.recentOrders.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No orders yet.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {overview.recentOrders.map((order) => (
                <li
                  key={order.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                      {order.number} &middot; {order.customer.name}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <OrderBadge status={order.status} />
                    <span className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                      {formatPrice(order.total)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        {label}
      </p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
        {value}
      </p>
      {sub ? (
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{sub}</p>
      ) : null}
    </div>
  );
}

function RevenueChart({
  days,
}: {
  days: { date: string; total: number }[];
}) {
  const max = Math.max(...days.map((day) => day.total), 1);
  return (
    <div className="flex items-end gap-1.5">
      {days.map((day) => {
        const height = Math.max((day.total / max) * 96, day.total > 0 ? 4 : 2);
        return (
          <div
            key={day.date}
            className="flex flex-1 flex-col items-center gap-1"
            title={`${day.date}: ${formatPrice(day.total)}`}
          >
            <div
              className={`w-full rounded-t ${
                day.total > 0
                  ? "bg-zinc-900 dark:bg-zinc-100"
                  : "bg-zinc-200 dark:bg-zinc-800"
              }`}
              style={{ height: `${height}px` }}
            />
            <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
              {day.date.slice(8)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function OrderBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    PENDING: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300",
    CONFIRMED: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300",
    PROCESSING: "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-300",
    COMPLETED: "border-green-300 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300",
    CANCELLED: "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400",
  };
  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${colors[status] ?? colors.CANCELLED}`}
    >
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}
