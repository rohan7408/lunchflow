"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getMeAction, getTenantContextAction } from "@/lib/auth/actions";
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
      <main className="flex min-h-svh items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </main>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome, {user.name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {orgName ?? user.email}
          </p>
        </div>
      </div>

      {overview ? (
        <OverviewContent overview={overview} />
      ) : (
        <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
          <CardContent className="p-6 text-sm text-muted-foreground">
            Loading analytics...
          </CardContent>
        </Card>
      )}
    </div>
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

      <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
        <CardHeader>
          <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Revenue &mdash; last 14 days
          </CardTitle>
        </CardHeader>
        <CardContent>
          <RevenueChart days={overview.revenueByDay} />
        </CardContent>
      </Card>

      <section className="grid gap-6 lg:grid-cols-2">
        <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
          <CardHeader>
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Top products
            </CardTitle>
          </CardHeader>
          <CardContent>
            {overview.topProducts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No products sold yet.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {overview.topProducts.map((product) => (
                  <li
                    key={product.productId ?? product.productName}
                    className="flex flex-wrap items-center justify-between gap-4 py-3"
                  >
                    <span className="min-w-0 truncate text-sm font-medium">
                      {product.productName}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {product.quantity} sold &middot;{" "}
                      <span className="font-medium text-foreground">
                        {formatPrice(product.revenue)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
          <CardHeader>
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Recent orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            {overview.recentOrders.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No orders yet.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {overview.recentOrders.map((order) => (
                  <li
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {order.number} &middot; {order.customer.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <OrderBadge status={order.status} />
                      <span className="text-sm font-medium">
                        {formatPrice(order.total)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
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
    <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
      <CardContent className="p-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
        {sub ? (
          <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
        ) : null}
      </CardContent>
    </Card>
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
                  ? "bg-gradient-to-t from-zinc-700 to-zinc-500 dark:from-zinc-300 dark:to-zinc-100"
                  : "bg-muted"
              }`}
              style={{ height: `${height}px` }}
            />
            <span className="text-[10px] text-muted-foreground/70">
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
    <Badge variant="outline" className={colors[status] ?? colors.CANCELLED}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </Badge>
  );
}
