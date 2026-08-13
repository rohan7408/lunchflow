"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  DollarSign,
  FileSpreadsheet,
  ShoppingBag,
  Clock,
  Sparkles,
  Building2,
  Plus,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShadcnAreaChart } from "@/components/ui/chart-area";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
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

const emptyOverview: DashboardOverview = {
  revenue: { total: 0, thisMonth: 0 },
  invoices: { openCount: 0, outstanding: 0 },
  orders: {
    total: 0,
    byStatus: { PENDING: 0, CONFIRMED: 0, PROCESSING: 0, COMPLETED: 0, CANCELLED: 0 },
  },
  topProducts: [],
  recentOrders: [],
  revenueByDay: Array.from({ length: 14 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    return {
      date: d.toISOString().split("T")[0],
      total: 0,
    };
  }),
};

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
      <div className="flex flex-col gap-6">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const activeOverview = overview ?? (orgName ? emptyOverview : null);

  return (
    <div className="flex flex-col gap-5">
      {/* Header section */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-xl sm:text-2xl font-extrabold tracking-tight">
              Welcome back, {user.name}
            </h1>
            <Sparkles className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
            {orgName ? `Workspace: ${orgName}` : user.email}
          </p>
        </div>
        <Badge variant="indigo" className="text-xs px-2.5 py-0.5 font-semibold">
          Live Operational Dashboard
        </Badge>
      </div>

      {activeOverview ? (
        <OverviewContent overview={activeOverview} />
      ) : (
        <Card className="border-dashed border-2 p-8 text-center">
          <CardContent className="flex flex-col items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-500">
              <Building2 className="h-7 w-7" />
            </div>
            <div>
              <h2 className="font-heading text-lg font-bold text-foreground">
                No Active Workspace Connected
              </h2>
              <p className="mt-1 text-sm text-muted-foreground max-w-md">
                Create or select an organization workspace to start managing menu items, customer accounts, and daily lunch orders.
              </p>
            </div>
            <Button asChild variant="indigo" className="font-semibold gap-2 mt-2">
              <Link href="/organizations">
                <Plus className="h-4 w-4" /> Create or Switch Workspace
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function OverviewContent({ overview }: { overview: DashboardOverview }) {
  return (
    <div className="flex flex-col gap-5">
      {/* Metric Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Revenue"
          value={formatPrice(overview.revenue.total)}
          sub={`${formatPrice(overview.revenue.thisMonth)} this month`}
          icon={<DollarSign className="h-5 w-5 text-indigo-500" />}
          badgeText="+12.5%"
          badgeVariant="emerald"
        />
        <StatCard
          label="Open Invoices"
          value={String(overview.invoices.openCount)}
          sub={`${formatPrice(overview.invoices.outstanding)} outstanding`}
          icon={<FileSpreadsheet className="h-5 w-5 text-sky-500" />}
          badgeText="Pending"
          badgeVariant="amber"
        />
        <StatCard
          label="Total Orders"
          value={String(overview.orders.total)}
          sub="All historical orders"
          icon={<ShoppingBag className="h-5 w-5 text-emerald-500" />}
          badgeText="Cumulative"
          badgeVariant="indigo"
        />
        <StatCard
          label="Active Orders"
          value={String(
            overview.orders.byStatus.PENDING +
              overview.orders.byStatus.CONFIRMED +
              overview.orders.byStatus.PROCESSING,
          )}
          sub="Pending / Confirmed / Processing"
          icon={<TrendingUp className="h-5 w-5 text-amber-500" />}
          badgeText="In Progress"
          badgeVariant="sky"
        />
      </section>

      {/* Revenue Area Chart */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <CardTitle>Revenue Velocity & Gross Volume</CardTitle>
            <CardDescription className="mt-1">Daily sales performance over the last 14 days</CardDescription>
          </div>
          <Badge variant="indigo" className="font-semibold">14-Day Analytics</Badge>
        </CardHeader>
        <CardContent className="pt-4">
          <ShadcnAreaChart data={overview.revenueByDay} />
        </CardContent>
      </Card>

      {/* Top Products & Recent Orders Grid */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-indigo-500" />
              Top Performing Products
            </CardTitle>
            <CardDescription>Most popular items by sales quantity & revenue</CardDescription>
          </CardHeader>
          <CardContent>
            {overview.topProducts.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No products sold yet.
              </p>
            ) : (
              <div className="divide-y divide-border/60">
                {overview.topProducts.map((product) => (
                  <div
                    key={product.productId ?? product.productName}
                    className="flex items-center justify-between gap-4 py-3.5 transition-colors hover:bg-muted/30 px-2 rounded-lg"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold font-heading">
                        {product.productName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {product.quantity} items sold
                      </p>
                    </div>
                    <span className="font-heading text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      {formatPrice(product.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-500" />
              Recent Orders
            </CardTitle>
            <CardDescription>Latest customer transaction requests</CardDescription>
          </CardHeader>
          <CardContent>
            {overview.recentOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No orders registered yet.
              </p>
            ) : (
              <div className="divide-y divide-border/60">
                {overview.recentOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between gap-4 py-3.5 transition-colors hover:bg-muted/30 px-2 rounded-lg"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold font-heading">
                        {order.number} &middot; {order.customer.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(order.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <OrderBadge status={order.status} />
                      <span className="font-heading text-sm font-bold">
                        {formatPrice(order.total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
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
  icon,
  badgeText,
  badgeVariant = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  badgeText?: string;
  badgeVariant?: "default" | "indigo" | "emerald" | "amber" | "sky";
}) {
  return (
    <Card className="relative overflow-hidden transition-all duration-200 hover:shadow-md">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <span className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {label}
          </span>
          {icon ? (
            <div className="flex size-9 items-center justify-center rounded-xl bg-muted/70">
              {icon}
            </div>
          ) : null}
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <p className="font-heading text-2xl font-extrabold tracking-tight">{value}</p>
          {badgeText ? (
            <Badge variant={badgeVariant} className="text-[10px] px-1.5 py-0">
              {badgeText}
            </Badge>
          ) : null}
        </div>
        {sub ? (
          <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function OrderBadge({ status }: { status: string }) {
  const variants: Record<string, "amber" | "indigo" | "sky" | "emerald" | "destructive"> = {
    PENDING: "amber",
    CONFIRMED: "indigo",
    PROCESSING: "sky",
    COMPLETED: "emerald",
    CANCELLED: "destructive",
  };

  const variant = variants[status] ?? "secondary";
  return (
    <Badge variant={variant as "amber" | "indigo" | "sky" | "emerald" | "destructive" | "secondary"}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </Badge>
  );
}
