import "server-only";

import { authedRequestDetailed } from "../auth/api-client";
import type { OrderStatus } from "./schemas";

export interface OrderItem {
  id: string;
  productId: string | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  notes: string | null;
  customerId: string;
  customer: { id: string; name: string; email: string | null };
  createdById: string;
  createdBy: { id: string; name: string };
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderPage {
  data: Order[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function listOrdersRequest(query?: string) {
  const result = await authedRequestDetailed<OrderPage>(
    `/orders${query ? `?${query}` : ""}`,
    { method: "GET" },
  );
  if (!result.ok) {
    return null;
  }
  return result.data;
}

export async function createOrderRequest(input: {
  customerId: string;
  items: { productId: string; quantity: number }[];
  discount?: number;
  taxRate?: number;
  notes?: string;
}) {
  return authedRequestDetailed<{ order: Order }>("/orders", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateOrderStatusRequest(
  id: string,
  status: OrderStatus,
) {
  return authedRequestDetailed<{ order: Order }>(`/orders/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function deleteOrderRequest(id: string) {
  const result = await authedRequestDetailed<unknown>(`/orders/${id}`, {
    method: "DELETE",
  });
  if (result.ok || result.status === 204) {
    return { ok: true as const };
  }
  return result;
}
