"use server";

import {
  createOrderRequest,
  deleteOrderRequest,
  listOrdersRequest,
  updateOrderStatusRequest,
} from "./api";
import { createOrderSchema, type CreateOrderInput, type OrderStatus } from "./schemas";

export type OrderActionResult = { error?: string; ok?: boolean };

function firstError(error: { issues?: { message: string }[] }): string {
  return error.issues?.[0]?.message ?? "Please check the form and try again.";
}

export async function createOrderAction(
  input: CreateOrderInput,
): Promise<OrderActionResult> {
  const parsed = createOrderSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  const result = await createOrderRequest(parsed.data);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function updateOrderStatusAction(
  id: string,
  status: OrderStatus,
): Promise<OrderActionResult> {
  const result = await updateOrderStatusRequest(id, status);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function deleteOrderAction(
  id: string,
): Promise<OrderActionResult> {
  const result = await deleteOrderRequest(id);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function loadOrdersAction(query?: string) {
  return listOrdersRequest(query);
}
