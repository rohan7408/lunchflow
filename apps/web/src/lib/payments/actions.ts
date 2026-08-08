"use server";

import {
  createPaymentRequest,
  deletePaymentRequest,
  listPaymentsRequest,
  updatePaymentStatusRequest,
} from "./api";
import {
  createPaymentSchema,
  type CreatePaymentInput,
  type PaymentStatus,
} from "./schemas";

export type PaymentActionResult = { error?: string; ok?: boolean };

function firstError(error: { issues?: { message: string }[] }): string {
  return error.issues?.[0]?.message ?? "Please check the form and try again.";
}

export async function createPaymentAction(
  input: CreatePaymentInput,
): Promise<PaymentActionResult> {
  const parsed = createPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }
  const result = await createPaymentRequest(parsed.data);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function updatePaymentStatusAction(
  id: string,
  status: PaymentStatus,
): Promise<PaymentActionResult> {
  const result = await updatePaymentStatusRequest(id, status);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function deletePaymentAction(
  id: string,
): Promise<PaymentActionResult> {
  const result = await deletePaymentRequest(id);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function loadPaymentsAction(query?: string) {
  return listPaymentsRequest(query);
}
