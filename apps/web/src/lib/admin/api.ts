import "server-only";
import { authedRequestDetailed } from "../auth/api-client";

export interface PlatformStats {
  users: number;
  organizations: number;
  premiumOrganizations: number;
  freeOrganizations: number;
  products: number;
  orders: number;
  invoices: number;
  grossRevenue: number;
}

export interface AdminTenant {
  id: string;
  name: string;
  slug: string;
  plan: string;
  isActive: boolean;
  createdAt: string;
  owner: { id: string; name: string; email: string } | null;
  counts: {
    members: number;
    products: number;
    customers: number;
    orders: number;
    invoices: number;
  };
  limits: {
    products: number | string;
    customers: number | string;
    orders: number | string;
    invoices: number | string;
  };
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  isEmailVerified: boolean;
  isPlatformAdmin: boolean;
  createdAt: string;
  memberships: {
    role: string;
    organization: { id: string; name: string; plan: string };
  }[];
}

export async function getAdminStatsRequest() {
  const res = await authedRequestDetailed<PlatformStats>("/admin/stats", { method: "GET" });
  if (!res.ok) return null;
  return res.data;
}

export async function getAdminTenantsRequest() {
  const res = await authedRequestDetailed<AdminTenant[]>("/admin/tenants", { method: "GET" });
  if (!res.ok) return null;
  return res.data;
}

export async function getAdminUsersRequest() {
  const res = await authedRequestDetailed<AdminUser[]>("/admin/users", { method: "GET" });
  if (!res.ok) return null;
  return res.data;
}

export async function updateTenantPlanRequest(tenantId: string, plan: "FREE" | "PREMIUM") {
  const res = await authedRequestDetailed<{ ok: boolean; plan: string }>(
    `/admin/tenants/${tenantId}/plan`,
    {
      method: "PATCH",
      body: JSON.stringify({ plan }),
    },
  );
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, data: res.data };
}
