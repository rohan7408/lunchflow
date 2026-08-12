import "server-only";
import { authedRequestDetailed } from "../auth/api-client";

export interface TenantUsage {
  plan: string;
  limits: {
    products: number | null;
    customers: number | null;
    orders: number | null;
    invoices: number | null;
  };
  usage: {
    products: number;
    customers: number;
    orders: number;
    invoices: number;
  };
}

export async function getTenantUsageRequest() {
  const res = await authedRequestDetailed<TenantUsage>("/subscriptions/usage", {
    method: "GET",
  });
  if (!res.ok) return null;
  return res.data;
}

export async function contactDeveloperRequest(requestedPlan: string, message?: string) {
  const res = await authedRequestDetailed<{ ok: boolean; message: string }>(
    "/subscriptions/contact-developer",
    {
      method: "POST",
      body: JSON.stringify({ requestedPlan, message }),
    },
  );
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, message: res.data.message };
}
