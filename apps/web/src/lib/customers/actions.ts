"use server";

import {
  createCustomerRequest,
  deleteCustomerRequest,
  listCustomersRequest,
  bulkCreateCustomersRequest,
} from "./api";
import { createCustomerSchema, type CreateCustomerInput } from "./schemas";

export type CustomerActionResult = { error?: string; ok?: boolean };

function firstError(error: { issues?: { message: string }[] }): string {
  return error.issues?.[0]?.message ?? "Please check the form and try again.";
}

export async function createCustomerAction(
  input: CreateCustomerInput,
): Promise<CustomerActionResult> {
  const parsed = createCustomerSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  const result = await createCustomerRequest(parsed.data);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function deleteCustomerAction(
  id: string,
): Promise<CustomerActionResult> {
  const result = await deleteCustomerRequest(id);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function loadCustomersAction(query?: string) {
  return listCustomersRequest(query);
}

export async function bulkCreateCustomersAction(items: {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
}[]): Promise<CustomerActionResult & { count?: number }> {
  const result = await bulkCreateCustomersRequest(items);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true, count: result.data.count };
}
