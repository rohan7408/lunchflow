"use server";

import {
  createInvoiceRequest,
  deleteInvoiceRequest,
  listInvoicesRequest,
  updateInvoiceStatusRequest,
} from "./api";
import {
  createInvoiceSchema,
  type CreateInvoiceInput,
  type InvoiceStatus,
} from "./schemas";

export type InvoiceActionResult = { error?: string; ok?: boolean };

function firstError(error: { issues?: { message: string }[] }): string {
  return error.issues?.[0]?.message ?? "Please check the form and try again.";
}

export async function createInvoiceAction(
  input: CreateInvoiceInput,
): Promise<InvoiceActionResult> {
  const parsed = createInvoiceSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }
  const result = await createInvoiceRequest(parsed.data);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function updateInvoiceStatusAction(
  id: string,
  status: InvoiceStatus,
): Promise<InvoiceActionResult> {
  const result = await updateInvoiceStatusRequest(id, status);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function deleteInvoiceAction(
  id: string,
): Promise<InvoiceActionResult> {
  const result = await deleteInvoiceRequest(id);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function loadInvoicesAction(query?: string) {
  return listInvoicesRequest(query);
}
