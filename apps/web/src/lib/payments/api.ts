import "server-only";

import { authedRequestDetailed } from "../auth/api-client";
import type { PaymentStatus } from "./schemas";

export interface Payment {
  id: string;
  invoiceId: string;
  amount: number;
  status: PaymentStatus;
  provider: string | null;
  providerRef: string | null;
  paidAt: string | null;
  invoice: { id: string; number: string; status: string; total: number };
  createdAt: string;
  updatedAt: string;
}

export interface PaymentPage {
  data: Payment[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function listPaymentsRequest(query?: string) {
  const result = await authedRequestDetailed<PaymentPage>(
    `/payments${query ? `?${query}` : ""}`,
    { method: "GET" },
  );
  if (!result.ok) {
    return null;
  }
  return result.data;
}

export async function createPaymentRequest(input: {
  invoiceId: string;
  amount: number;
  provider?: string;
  providerRef?: string;
}) {
  return authedRequestDetailed<{ payment: Payment }>("/payments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updatePaymentStatusRequest(
  id: string,
  status: PaymentStatus,
) {
  return authedRequestDetailed<{ payment: Payment }>(`/payments/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function deletePaymentRequest(id: string) {
  const result = await authedRequestDetailed<unknown>(`/payments/${id}`, {
    method: "DELETE",
  });
  if (result.ok || result.status === 204) {
    return { ok: true as const };
  }
  return result;
}
