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

export async function createTenantRequest(input: {
  name: string;
  slug?: string;
  plan?: string;
  ownerId?: string;
}) {
  const res = await authedRequestDetailed<AdminTenant>("/admin/tenants", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, data: res.data };
}

export async function updateTenantRequest(
  tenantId: string,
  input: { name?: string; slug?: string; plan?: string; isActive?: boolean },
) {
  const res = await authedRequestDetailed<AdminTenant>(`/admin/tenants/${tenantId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, data: res.data };
}

export async function deleteTenantRequest(tenantId: string) {
  const res = await authedRequestDetailed<{ ok: boolean; message: string }>(
    `/admin/tenants/${tenantId}`,
    { method: "DELETE" },
  );
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, message: res.data.message };
}

export async function updateTenantPlanRequest(tenantId: string, plan: "FREE" | "PREMIUM") {
  return updateTenantRequest(tenantId, { plan });
}

export async function getAdminUsersRequest() {
  const res = await authedRequestDetailed<AdminUser[]>("/admin/users", { method: "GET" });
  if (!res.ok) return null;
  return res.data;
}

export async function createUserRequest(input: {
  name: string;
  email: string;
  password?: string;
  isPlatformAdmin?: boolean;
  isEmailVerified?: boolean;
}) {
  const res = await authedRequestDetailed<AdminUser>("/admin/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, data: res.data };
}

export async function updateUserRequest(
  userId: string,
  input: {
    name?: string;
    email?: string;
    isPlatformAdmin?: boolean;
    isEmailVerified?: boolean;
  },
) {
  const res = await authedRequestDetailed<AdminUser>(`/admin/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, data: res.data };
}

export async function deleteUserRequest(userId: string) {
  const res = await authedRequestDetailed<{ ok: boolean; message: string }>(
    `/admin/users/${userId}`,
    { method: "DELETE" },
  );
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, message: res.data.message };
}
