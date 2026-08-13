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
  Zap,
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Plus,
  Edit2,
  Trash2,
  Search,
  UserX,
  ShieldCheck,
  Activity,
  ArrowUpRight,
  Server,
  Key,
  ChevronRight,
} from "lucide-react";

import AdminShell, { AdminTab } from "@/components/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TextField } from "@/components/auth/text-field";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { getMeAction } from "@/lib/auth/actions";
import {
  createTenantAction,
  createUserAction,
  deleteTenantAction,
  deleteUserAction,
  loadAdminStatsAction,
  loadAdminTenantsAction,
  loadAdminUsersAction,
  updateTenantAction,
  updateTenantPlanAction,
  updateUserAction,
} from "@/lib/admin/actions";
import type { AdminTenant, AdminUser, PlatformStats } from "@/lib/admin/api";
import type { ApiUser } from "@/lib/auth/api-client";

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export default function AdminSuperPortalPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<ApiUser | null>(null);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [tenants, setTenants] = useState<AdminTenant[] | null>(null);
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDenied, setIsDenied] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");

  // Filters & Search
  const [tenantSearch, setTenantSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");

  // Modals state
  const [isCreateTenantOpen, setIsCreateTenantOpen] = useState(false);
  const [newTenantName, setNewTenantName] = useState("");
  const [newTenantSlug, setNewTenantSlug] = useState("");
  const [newTenantPlan, setNewTenantPlan] = useState("FREE");
  const [newTenantOwnerId, setNewTenantOwnerId] = useState("");

  const [editingTenant, setEditingTenant] = useState<AdminTenant | null>(null);
  const [editTenantName, setEditTenantName] = useState("");
  const [editTenantPlan, setEditTenantPlan] = useState("FREE");

  const [isCreateUserOpen, setIsCreateUserOpen] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserIsAdmin, setNewUserIsAdmin] = useState(false);

  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editUserName, setEditUserName] = useState("");
  const [editUserEmail, setEditUserEmail] = useState("");
  const [editUserIsAdmin, setEditUserIsAdmin] = useState(false);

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
      setCurrentUser(me);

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

  // Handlers for Tenants
  async function handleCreateTenant(e: React.FormEvent) {
    e.preventDefault();
    if (!newTenantName.trim()) return;
    setUpdatingId("create-tenant");
    await createTenantAction({
      name: newTenantName.trim(),
      slug: newTenantSlug.trim() || undefined,
      plan: newTenantPlan,
      ownerId: newTenantOwnerId || undefined,
    });
    setIsCreateTenantOpen(false);
    setNewTenantName("");
    setNewTenantSlug("");
    setNewTenantOwnerId("");
    await reloadData();
    setUpdatingId(null);
  }

  async function handleUpdateTenant(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTenant) return;
    setUpdatingId(editingTenant.id);
    await updateTenantAction(editingTenant.id, {
      name: editTenantName,
      plan: editTenantPlan,
    });
    setEditingTenant(null);
    await reloadData();
    setUpdatingId(null);
  }

  async function handleDeleteTenant(tenantId: string) {
    if (!confirm("Deactivate this organization?")) return;
    setUpdatingId(tenantId);
    await deleteTenantAction(tenantId);
    await reloadData();
    setUpdatingId(null);
  }

  // Handlers for Users
  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) return;
    setUpdatingId("create-user");
    await createUserAction({
      name: newUserName.trim(),
      email: newUserEmail.trim(),
      password: newUserPassword.trim() || undefined,
      isPlatformAdmin: newUserIsAdmin,
      isEmailVerified: true,
    });
    setIsCreateUserOpen(false);
    setNewUserName("");
    setNewUserEmail("");
    setNewUserPassword("");
    setNewUserIsAdmin(false);
    await reloadData();
    setUpdatingId(null);
  }

  async function handleUpdateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setUpdatingId(editingUser.id);
    await updateUserAction(editingUser.id, {
      name: editUserName,
      email: editUserEmail,
      isPlatformAdmin: editUserIsAdmin,
    });
    setEditingUser(null);
    await reloadData();
    setUpdatingId(null);
  }

  async function handleDeleteUser(userId: string) {
    if (!confirm("Delete this user account?")) return;
    setUpdatingId(userId);
    await deleteUserAction(userId);
    await reloadData();
    setUpdatingId(null);
  }

  // Filtered Lists
  const filteredTenants = tenants?.filter(
    (t) =>
      t.name.toLowerCase().includes(tenantSearch.toLowerCase()) ||
      t.slug.toLowerCase().includes(tenantSearch.toLowerCase()) ||
      (t.owner?.email ?? "").toLowerCase().includes(tenantSearch.toLowerCase()),
  );

  const filteredUsers = users?.filter(
    (u) =>
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()),
  );

  if (loading) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-background">
        <div className="flex items-center gap-2.5 text-xs text-muted-foreground font-medium">
          <RefreshCw className="h-4 w-4 animate-spin text-primary" />
          Loading admin console...
        </div>
      </main>
    );
  }

  if (isDenied) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center bg-background p-6">
        <Card className="max-w-md text-center">
          <CardContent className="pt-6 flex flex-col items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-heading text-lg font-bold">Access Restricted</h2>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                You need platform admin permissions to view this section.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="gap-2 text-xs mt-2 w-full">
              <Link href="/dashboard">
                <ArrowLeft className="h-4 w-4" /> Return to Workspace
              </Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <AdminShell
      user={currentUser}
      stats={stats}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={reloadData}
      isRefreshing={loading}
    >
      <div className="flex flex-col gap-6">
        {/* Page Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">
              {activeTab === "overview" && "Platform Overview"}
              {activeTab === "tenants" && "Organizations"}
              {activeTab === "users" && "User Directory"}
              {activeTab === "system" && "System & Infrastructure"}
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {activeTab === "overview" && "Platform-wide activity, revenue metrics, and accounts."}
              {activeTab === "tenants" && "Manage organization accounts, subscription tiers, and limits."}
              {activeTab === "users" && "Manage registered users, email statuses, and admin access."}
              {activeTab === "system" && "Database metrics, system health, and security controls."}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="default"
              size="sm"
              onClick={() => setIsCreateTenantOpen(true)}
              className="gap-1.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" /> New Organization
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsCreateUserOpen(true)}
              className="gap-1.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" /> Add User
            </Button>
          </div>
        </div>

        {/* OVERVIEW TAB CONTENT */}
        {activeTab === "overview" && (
          <div className="flex flex-col gap-6">
            {/* Overview Stat Cards */}
            {stats && (
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="text-xs font-medium uppercase tracking-wider">
                        Users
                      </span>
                      <Users className="h-4 w-4" />
                    </div>
                    <p className="font-heading text-2xl font-bold tracking-tight mt-2">{stats.users}</p>
                    <div className="flex items-center justify-between mt-2 text-xs">
                      <span className="text-muted-foreground">Accounts</span>
                      <button
                        onClick={() => setActiveTab("users")}
                        className="text-primary font-medium hover:underline text-[11px] flex items-center gap-0.5"
                      >
                        Manage <ChevronRight className="h-3 w-3" />
                      </button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="text-xs font-medium uppercase tracking-wider">
                        Organizations
                      </span>
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div className="flex items-baseline gap-2 mt-2">
                      <p className="font-heading text-2xl font-bold tracking-tight">{stats.organizations}</p>
                      <span className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded">
                        {stats.premiumOrganizations} Premium
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-2 text-xs">
                      <span className="text-muted-foreground">{stats.freeOrganizations} Free</span>
                      <button
                        onClick={() => setActiveTab("tenants")}
                        className="text-primary font-medium hover:underline text-[11px] flex items-center gap-0.5"
                      >
                        Manage <ChevronRight className="h-3 w-3" />
                      </button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="text-xs font-medium uppercase tracking-wider">
                        Orders
                      </span>
                      <ShoppingBag className="h-4 w-4" />
                    </div>
                    <p className="font-heading text-2xl font-bold tracking-tight mt-2">{stats.orders}</p>
                    <div className="flex items-center justify-between mt-2 text-xs">
                      <span className="text-muted-foreground">{stats.products} products</span>
                      <span className="text-muted-foreground">{stats.invoices} invoices</span>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="text-xs font-medium uppercase tracking-wider">
                        Revenue
                      </span>
                      <DollarSign className="h-4 w-4" />
                    </div>
                    <p className="font-heading text-2xl font-bold tracking-tight mt-2 text-foreground">
                      {formatPrice(stats.grossRevenue)}
                    </p>
                    <div className="flex items-center justify-between mt-2 text-xs">
                      <span className="text-muted-foreground">Total processed</span>
                      <button
                        onClick={() => setActiveTab("system")}
                        className="text-primary font-medium hover:underline text-[11px] flex items-center gap-0.5"
                      >
                        Telemetry <ChevronRight className="h-3 w-3" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              </section>
            )}

            {/* Quick Preview Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Organizations */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between py-3.5 px-5">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" /> Recent Organizations
                  </CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab("tenants")}
                    className="text-xs text-primary hover:underline h-7 px-2 font-medium"
                  >
                    View All ({tenants?.length ?? 0})
                  </Button>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y divide-border/60">
                    {tenants?.slice(0, 5).map((t) => (
                      <div key={t.id} className="p-3 px-5 flex items-center justify-between hover:bg-muted/30 transition-colors">
                        <div>
                          <p className="text-xs font-semibold text-foreground">{t.name}</p>
                          <p className="text-[11px] text-muted-foreground">Owner: {t.owner?.name ?? "Unassigned"}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                            t.plan === "PREMIUM"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold"
                              : "bg-muted text-muted-foreground"
                          }`}>
                            {t.plan}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => {
                              setActiveTab("tenants");
                              setEditingTenant(t);
                              setEditTenantName(t.name);
                              setEditTenantPlan(t.plan);
                            }}
                          >
                            <Edit2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Recent Accounts */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between py-3.5 px-5">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" /> Registered Accounts
                  </CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab("users")}
                    className="text-xs text-primary hover:underline h-7 px-2 font-medium"
                  >
                    View All ({users?.length ?? 0})
                  </Button>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y divide-border/60">
                    {users?.slice(0, 5).map((u) => (
                      <div key={u.id} className="p-3 px-5 flex items-center justify-between hover:bg-muted/30 transition-colors">
                        <div>
                          <p className="text-xs font-semibold text-foreground">{u.name}</p>
                          <p className="text-[11px] text-muted-foreground">{u.email}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {u.isPlatformAdmin ? (
                            <span className="text-[10px] font-semibold bg-primary/10 text-primary px-1.5 py-0.5 rounded">Admin</span>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">User</span>
                          )}
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => {
                              setActiveTab("users");
                              setEditingUser(u);
                              setEditUserName(u.name);
                              setEditUserEmail(u.email);
                              setEditUserIsAdmin(u.isPlatformAdmin);
                            }}
                          >
                            <Edit2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* TENANTS TAB CONTENT */}
        {activeTab === "tenants" && (
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
              <div>
                <CardTitle className="text-base font-bold">Organizations</CardTitle>
                <CardDescription>
                  Manage tenant accounts, subscription tiers, and feature access
                </CardDescription>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative w-48 sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search organizations..."
                    value={tenantSearch}
                    onChange={(e) => setTenantSearch(e.target.value)}
                    className="pl-8 h-8 text-xs bg-card"
                  />
                </div>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => setIsCreateTenantOpen(true)}
                  className="gap-1.5 text-xs font-semibold shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" /> New Organization
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {filteredTenants && filteredTenants.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40">
                        <TableHead className="text-xs font-semibold">Organization & Owner</TableHead>
                        <TableHead className="text-xs font-semibold">Plan</TableHead>
                        <TableHead className="text-xs font-semibold">Resource Usage</TableHead>
                        <TableHead className="text-xs font-semibold">Status</TableHead>
                        <TableHead className="text-right text-xs font-semibold">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTenants.map((tenant) => {
                        const isFree = tenant.plan !== "PREMIUM";

                        return (
                          <TableRow key={tenant.id} className="hover:bg-muted/30 transition-colors">
                            <TableCell className="py-3">
                              <div>
                                <span className="text-xs font-bold text-foreground block">
                                  {tenant.name}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  {tenant.slug} &middot; Owner: {tenant.owner?.name ?? "Unassigned"}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="py-3">
                              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                                isFree ? "bg-muted text-muted-foreground" : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              }`}>
                                {tenant.plan}
                              </span>
                            </TableCell>
                            <TableCell className="py-3 text-xs">
                              <div className="flex gap-2 text-[11px] text-muted-foreground">
                                <span>Products: {tenant.counts.products}</span>
                                <span>Customers: {tenant.counts.customers}</span>
                                <span>Orders: {tenant.counts.orders}</span>
                              </div>
                            </TableCell>
                            <TableCell className="py-3">
                              {tenant.isActive ? (
                                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Active</span>
                              ) : (
                                <span className="text-[10px] font-semibold text-muted-foreground">Disabled</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  variant="outline"
                                  size="xs"
                                  disabled={updatingId === tenant.id}
                                  onClick={async () => {
                                    setUpdatingId(tenant.id);
                                    const targetPlan = isFree ? "PREMIUM" : "FREE";
                                    await updateTenantPlanAction(tenant.id, targetPlan);
                                    await reloadData();
                                    setUpdatingId(null);
                                  }}
                                  className="text-xs font-medium"
                                >
                                  {isFree ? "Upgrade to Premium" : "Downgrade to Free"}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => {
                                    setEditingTenant(tenant);
                                    setEditTenantName(tenant.name);
                                    setEditTenantPlan(tenant.plan);
                                  }}
                                  title="Edit Organization"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => handleDeleteTenant(tenant.id)}
                                  className="hover:text-destructive"
                                  title="Deactivate"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  No matching organizations found.
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* USERS TAB CONTENT */}
        {activeTab === "users" && (
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
              <div>
                <CardTitle className="text-base font-bold">User Directory</CardTitle>
                <CardDescription>
                  View and manage platform user accounts and permissions
                </CardDescription>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative w-48 sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search users..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="pl-8 h-8 text-xs bg-card"
                  />
                </div>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => setIsCreateUserOpen(true)}
                  className="gap-1.5 text-xs font-semibold shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" /> Add User
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {filteredUsers && filteredUsers.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40">
                        <TableHead className="text-xs font-semibold">User Account</TableHead>
                        <TableHead className="text-xs font-semibold">Verification</TableHead>
                        <TableHead className="text-xs font-semibold">Role</TableHead>
                        <TableHead className="text-xs font-semibold">Organizations</TableHead>
                        <TableHead className="text-right text-xs font-semibold">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((u) => (
                        <TableRow key={u.id} className="hover:bg-muted/30 transition-colors">
                          <TableCell className="py-3">
                            <div>
                              <span className="text-xs font-bold text-foreground block">
                                {u.name}
                              </span>
                              <span className="text-[11px] text-muted-foreground">{u.email}</span>
                            </div>
                          </TableCell>
                          <TableCell className="py-3">
                            {u.isEmailVerified ? (
                              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Verified</span>
                            ) : (
                              <span className="text-[10px] text-amber-600 dark:text-amber-400">Unverified</span>
                            )}
                          </TableCell>
                          <TableCell className="py-3">
                            {u.isPlatformAdmin ? (
                              <span className="text-[10px] font-semibold bg-primary/10 text-primary px-1.5 py-0.5 rounded">Platform Admin</span>
                            ) : (
                              <span className="text-[10px] text-muted-foreground">Standard User</span>
                            )}
                          </TableCell>
                          <TableCell className="py-3 text-xs text-muted-foreground">
                            {u.memberships.length === 0 ? (
                              "None"
                            ) : (
                              <div className="flex flex-wrap gap-1 text-[10px]">
                                {u.memberships.map((m) => (
                                  <span key={m.organization.id} className="bg-muted px-1.5 py-0.5 rounded">
                                    {m.organization.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="xs"
                                disabled={updatingId === u.id}
                                onClick={async () => {
                                  setUpdatingId(u.id);
                                  await updateUserAction(u.id, { isPlatformAdmin: !u.isPlatformAdmin });
                                  await reloadData();
                                  setUpdatingId(null);
                                }}
                                className="text-xs font-medium"
                              >
                                {u.isPlatformAdmin ? "Remove Admin" : "Make Admin"}
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => {
                                  setEditingUser(u);
                                  setEditUserName(u.name);
                                  setEditUserEmail(u.email);
                                  setEditUserIsAdmin(u.isPlatformAdmin);
                                }}
                                title="Edit User"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => handleDeleteUser(u.id)}
                                className="hover:text-destructive"
                                title="Delete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  No matching user accounts found.
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* SYSTEM TAB CONTENT */}
        {activeTab === "system" && (
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Infrastructure Health
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs font-medium">
                  <div className="flex justify-between">
                    <span>API Gateway</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Operational</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Database Connection</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Healthy</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cache Store</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Operational</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Plan Tiers
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs font-medium mb-1">
                      <span>Premium Plans</span>
                      <span>{stats?.premiumOrganizations ?? 0}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{
                          width: stats?.organizations
                            ? `${((stats.premiumOrganizations / stats.organizations) * 100).toFixed(0)}%`
                            : "0%",
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium mb-1">
                      <span>Free Tier Plans</span>
                      <span>{stats?.freeOrganizations ?? 0}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-muted-foreground/40 rounded-full"
                        style={{
                          width: stats?.organizations
                            ? `${((stats.freeOrganizations / stats.organizations) * 100).toFixed(0)}%`
                            : "0%",
                        }}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Security Policy
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Platform admin APIs are enforced at the NestJS layer via <code className="bg-muted px-1 py-0.5 rounded text-[11px]">PlatformAdminGuard</code>.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>

      {/* CREATE TENANT MODAL */}
      <Dialog open={isCreateTenantOpen} onOpenChange={setIsCreateTenantOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-base font-bold">New Organization</DialogTitle>
            <DialogDescription>Create a new tenant organization workspace</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateTenant} className="flex flex-col gap-4 mt-2">
            <TextField
              label="Organization Name"
              value={newTenantName}
              onChange={(e) => setNewTenantName(e.target.value)}
              placeholder="e.g. Acorn Catering"
              required
            />
            <TextField
              label="Slug Identifier (Optional)"
              value={newTenantSlug}
              onChange={(e) => setNewTenantSlug(e.target.value)}
              placeholder="acorn-catering"
            />
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase">Subscription Plan</label>
              <select
                value={newTenantPlan}
                onChange={(e) => setNewTenantPlan(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="FREE">Free Tier</option>
                <option value="PREMIUM">Premium Plan</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase">Assign Owner (Optional)</label>
              <select
                value={newTenantOwnerId}
                onChange={(e) => setNewTenantOwnerId(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">No owner assigned</option>
                {users?.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" variant="default" className="w-full font-semibold mt-2">
              Create Organization
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT TENANT MODAL */}
      <Dialog open={!!editingTenant} onOpenChange={(open) => !open && setEditingTenant(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-base font-bold">Edit Organization</DialogTitle>
            <DialogDescription>Update organization details and plan tier</DialogDescription>
          </DialogHeader>
          {editingTenant && (
            <form onSubmit={handleUpdateTenant} className="flex flex-col gap-4 mt-2">
              <TextField
                label="Organization Name"
                value={editTenantName}
                onChange={(e) => setEditTenantName(e.target.value)}
                required
              />
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground uppercase">Subscription Plan</label>
                <select
                  value={editTenantPlan}
                  onChange={(e) => setEditTenantPlan(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background p-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="FREE">Free Tier</option>
                  <option value="PREMIUM">Premium Plan</option>
                </select>
              </div>
              <Button type="submit" variant="default" className="w-full font-semibold mt-2">
                Save Changes
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* CREATE USER MODAL */}
      <Dialog open={isCreateUserOpen} onOpenChange={setIsCreateUserOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-base font-bold">Add User Account</DialogTitle>
            <DialogDescription>Register a new user account directly</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateUser} className="flex flex-col gap-4 mt-2">
            <TextField
              label="Full Name"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              placeholder="Full Name"
              required
            />
            <TextField
              label="Email Address"
              type="email"
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              placeholder="user@example.com"
              required
            />
            <TextField
              label="Password (Default: Password123!)"
              type="password"
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              placeholder="••••••••"
            />
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={newUserIsAdmin}
                onChange={(e) => setNewUserIsAdmin(e.target.checked)}
                className="rounded border-border text-primary focus:ring-primary h-4 w-4"
              />
              Grant Platform Admin Access
            </label>
            <Button type="submit" variant="default" className="w-full font-semibold mt-2">
              Create User Account
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT USER MODAL */}
      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-base font-bold">Edit User Account</DialogTitle>
            <DialogDescription>Update user details and admin permissions</DialogDescription>
          </DialogHeader>
          {editingUser && (
            <form onSubmit={handleUpdateUser} className="flex flex-col gap-4 mt-2">
              <TextField
                label="Full Name"
                value={editUserName}
                onChange={(e) => setEditUserName(e.target.value)}
                required
              />
              <TextField
                label="Email Address"
                type="email"
                value={editUserEmail}
                onChange={(e) => setEditUserEmail(e.target.value)}
                required
              />
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={editUserIsAdmin}
                  onChange={(e) => setEditUserIsAdmin(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                />
                Platform Admin Access
              </label>
              <Button type="submit" variant="default" className="w-full font-semibold mt-2">
                Save Changes
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
