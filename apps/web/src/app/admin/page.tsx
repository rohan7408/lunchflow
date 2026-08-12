"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  Users,
  Building2,
  DollarSign,
  ShoppingBag,
  Sparkles,
  Zap,
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { getMeAction } from "@/lib/auth/actions";
import {
  loadAdminStatsAction,
  loadAdminTenantsAction,
  loadAdminUsersAction,
  updateTenantPlanAction,
} from "@/lib/admin/actions";
import type { AdminTenant, AdminUser, PlatformStats } from "@/lib/admin/api";

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export default function AdminSuperPortalPage() {
  const router = useRouter();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [tenants, setTenants] = useState<AdminTenant[] | null>(null);
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDenied, setIsDenied] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const reloadData = useCallback(async () => {
    setLoading(true);
    const [statsRes, tenantsRes, usersRes] = await Promise.all([
      loadAdminStatsAction(),
      loadAdminTenantsAction(),
      loadAdminUsersAction(),
    ]);

    if (!statsRes || !tenantsRes || !usersRes) {
      setIsDenied(true);
    } else {
      setStats(statsRes);
      setTenants(tenantsRes);
      setUsers(usersRes);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const me = await getMeAction();
      if (!active) return;
      if (!me) {
        router.replace("/login");
        return;
      }

      const [statsRes, tenantsRes, usersRes] = await Promise.all([
        loadAdminStatsAction(),
        loadAdminTenantsAction(),
        loadAdminUsersAction(),
      ]);

      if (!active) return;
      if (!statsRes || !tenantsRes || !usersRes) {
        setIsDenied(true);
      } else {
        setStats(statsRes);
        setTenants(tenantsRes);
        setUsers(usersRes);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [router]);

  if (loading) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-background">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <RefreshCw className="h-4 w-4 animate-spin text-indigo-500" />
          Verifying Super Admin Portal Authorization...
        </div>
      </main>
    );
  }

  if (isDenied) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center bg-background p-6">
        <Card className="max-w-md text-center border-rose-500/30">
          <CardContent className="pt-6 flex flex-col items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-heading text-xl font-bold">Portal Isolation Access Denied</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                This administrative monitoring console requires Platform Admin privileges (`isPlatformAdmin: true`).
              </p>
            </div>
            <Button asChild variant="outline" className="gap-2 text-xs font-semibold mt-2">
              <Link href="/dashboard">
                <ArrowLeft className="h-4 w-4" /> Return to Workspace Dashboard
              </Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <div className="min-h-svh bg-background p-6 lg:p-10 flex flex-col gap-8 max-w-7xl mx-auto">
      {/* Super Admin Navigation Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="indigo" className="text-[10px] px-2 py-0.5 font-bold uppercase tracking-wider">
              SUPER ADMIN PORTAL
            </Badge>
            <span className="text-xs text-muted-foreground">&middot; Portal Isolation Active</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-black tracking-tight mt-1">
            Platform Operations & Tenant Control
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Monitor users, tenant resource limits, subscription tiers, and system health
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs font-semibold">
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" /> Workspace Dashboard
            </Link>
          </Button>
          <Button variant="emerald" size="sm" onClick={() => reloadData()} className="gap-1.5 text-xs font-semibold">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Data
          </Button>
        </div>
      </div>

      {/* Overview Stat Cards */}
      {stats && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Total Users
                </span>
                <Users className="h-5 w-5 text-indigo-500" />
              </div>
              <p className="font-heading text-2xl font-extrabold tracking-tight mt-2">{stats.users}</p>
              <p className="text-xs text-muted-foreground mt-1">Registered platform accounts</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Workspaces
                </span>
                <Building2 className="h-5 w-5 text-sky-500" />
              </div>
              <div className="flex items-baseline gap-2 mt-2">
                <p className="font-heading text-2xl font-extrabold tracking-tight">{stats.organizations}</p>
                <Badge variant="emerald" className="text-[10px]">
                  {stats.premiumOrganizations} Premium
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{stats.freeOrganizations} Free tier tenants</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Total Orders
                </span>
                <ShoppingBag className="h-5 w-5 text-amber-500" />
              </div>
              <p className="font-heading text-2xl font-extrabold tracking-tight mt-2">{stats.orders}</p>
              <p className="text-xs text-muted-foreground mt-1">{stats.products} Catalog items created</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Gross Platform Revenue
                </span>
                <DollarSign className="h-5 w-5 text-emerald-500" />
              </div>
              <p className="font-heading text-2xl font-extrabold tracking-tight mt-2">
                {formatPrice(stats.grossRevenue)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{stats.invoices} Generated invoices</p>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Tenants & Plan Enforcement Control Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-indigo-500" />
            Tenant Organizations & Usage Limits
          </CardTitle>
          <CardDescription>
            Monitor resource counts (20 FREE limit) and manage tier plans
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {tenants && tenants.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Organization & Owner</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Current Plan</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Products Meter</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Customers Meter</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Orders Meter</TableHead>
                    <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Tier Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tenants.map((tenant) => {
                    const isFree = tenant.plan !== "PREMIUM";

                    return (
                      <TableRow key={tenant.id} className="hover:bg-muted/30 transition-colors">
                        <TableCell className="py-3">
                          <div>
                            <span className="font-heading text-sm font-bold text-foreground block">
                              {tenant.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              Owner: {tenant.owner?.name ?? "N/A"} ({tenant.owner?.email ?? "no email"})
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          {isFree ? (
                            <Badge variant="indigo" className="text-[10px]">
                              FREE TIER
                            </Badge>
                          ) : (
                            <Badge variant="emerald" className="text-[10px] font-bold flex items-center gap-1 w-fit">
                              <Zap className="h-3 w-3" /> PREMIUM
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="py-3 text-xs font-medium">
                          <span className={tenant.counts.products >= 20 && isFree ? "text-amber-500 font-bold" : "text-foreground"}>
                            {tenant.counts.products} / {tenant.limits.products}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 text-xs font-medium">
                          <span className={tenant.counts.customers >= 20 && isFree ? "text-amber-500 font-bold" : "text-foreground"}>
                            {tenant.counts.customers} / {tenant.limits.customers}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 text-xs font-medium">
                          <span className={tenant.counts.orders >= 20 && isFree ? "text-amber-500 font-bold" : "text-foreground"}>
                            {tenant.counts.orders} / {tenant.limits.orders}
                          </span>
                        </TableCell>
                        <TableCell className="text-right py-3">
                          <Button
                            variant={isFree ? "emerald" : "outline"}
                            size="xs"
                            disabled={updatingId === tenant.id}
                            onClick={async () => {
                              setUpdatingId(tenant.id);
                              const targetPlan = isFree ? "PREMIUM" : "FREE";
                              await updateTenantPlanAction(tenant.id, targetPlan);
                              await reloadData();
                              setUpdatingId(null);
                            }}
                            className="gap-1 text-xs font-semibold"
                          >
                            {isFree ? (
                              <>
                                <Zap className="h-3.5 w-3.5" /> Upgrade to PREMIUM
                              </>
                            ) : (
                              "Downgrade to FREE"
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">No tenant organizations found.</p>
          )}
        </CardContent>
      </Card>

      {/* Platform Users Monitoring Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-sky-500" />
            Registered Platform Accounts
          </CardTitle>
          <CardDescription>Directory of all registered user accounts and workspace memberships</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {users && users.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="text-xs font-bold uppercase tracking-wider">User Account</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Email Verification</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Platform Role</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Workspaces</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id} className="hover:bg-muted/30 transition-colors">
                      <TableCell className="py-3">
                        <div>
                          <span className="font-heading text-sm font-bold text-foreground block">
                            {u.name}
                          </span>
                          <span className="text-xs text-muted-foreground">{u.email}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        {u.isEmailVerified ? (
                          <Badge variant="emerald" className="text-[10px] gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Verified
                          </Badge>
                        ) : (
                          <Badge variant="amber" className="text-[10px] gap-1">
                            <XCircle className="h-3 w-3" /> Pending
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="py-3">
                        {u.isPlatformAdmin ? (
                          <Badge variant="indigo" className="text-[10px] font-bold flex items-center gap-1 w-fit">
                            <Sparkles className="h-3 w-3" /> SUPER ADMIN
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Standard User</span>
                        )}
                      </TableCell>
                      <TableCell className="py-3 text-xs text-muted-foreground">
                        {u.memberships.length === 0 ? (
                          "None"
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {u.memberships.map((m) => (
                              <Badge key={m.organization.id} variant="outline" className="text-[10px]">
                                {m.organization.name} ({m.role})
                              </Badge>
                            ))}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">No user accounts found.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
