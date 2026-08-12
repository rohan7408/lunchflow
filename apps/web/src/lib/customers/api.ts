import "server-only";

import { authedRequestDetailed } from "../auth/api-client";

export interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPage {
  data: Customer[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function listCustomersRequest(query?: string) {
  const result = await authedRequestDetailed<CustomerPage>(
    `/customers${query ? `?${query}` : ""}`,
    { method: "GET" },
  );
  if (!result.ok) {
    return null;
  }
  return result.data;
}

export async function createCustomerRequest(input: {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
}) {
  return authedRequestDetailed<{ customer: Customer }>("/customers", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function deleteCustomerRequest(id: string) {
  const result = await authedRequestDetailed<unknown>(`/customers/${id}`, {
    method: "DELETE",
  });
  if (result.ok || result.status === 204) {
    return { ok: true as const };
  }
  return result;
}

export async function bulkCreateCustomersRequest(items: {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
}[]) {
  return authedRequestDetailed<{ count: number; customers: Customer[] }>("/customers/bulk", {
    method: "POST",
    body: JSON.stringify(items),
  });
}
