import "server-only";

import { authedRequestDetailed } from "../auth/api-client";
import type { InvoiceStatus } from "./schemas";

export interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface InvoicePayment {
  id: string;
  amount: number;
  status: string;
  paidAt: string | null;
}

export interface Invoice {
  id: string;
  number: string;
  status: InvoiceStatus;
  subtotal: number;
  tax: number;
  total: number;
  dueDate: string | null;
  issuedAt: string | null;
  paidAt: string | null;
  customerId: string;
  customer: { id: string; name: string; email: string | null };
  order: { id: string; number: string; status: string };
  items: InvoiceItem[];
  payments: InvoicePayment[];
  createdAt: string;
  updatedAt: string;
}

export interface InvoicePage {
  data: Invoice[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function listInvoicesRequest(query?: string) {
  const result = await authedRequestDetailed<InvoicePage>(
    `/invoices${query ? `?${query}` : ""}`,
    { method: "GET" },
  );
  if (!result.ok) {
    return null;
  }
  return result.data;
}

export async function createInvoiceRequest(input: {
  orderId: string;
  dueDate?: string;
}) {
  return authedRequestDetailed<{ invoice: Invoice }>("/invoices", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateInvoiceStatusRequest(
  id: string,
  status: InvoiceStatus,
) {
  return authedRequestDetailed<{ invoice: Invoice }>(`/invoices/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function deleteInvoiceRequest(id: string) {
  const result = await authedRequestDetailed<unknown>(`/invoices/${id}`, {
    method: "DELETE",
  });
  if (result.ok || result.status === 204) {
    return { ok: true as const };
  }
  return result;
}
