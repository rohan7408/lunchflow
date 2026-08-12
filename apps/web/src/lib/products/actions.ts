"use server";

import { createProductSchema, type CreateProductInput } from "./schemas";
import {
  createProductRequest,
  deleteProductRequest,
  listProductsRequest,
  bulkCreateProductsRequest,
} from "./api";

export type ProductActionResult = { error?: string; ok?: boolean };

function firstError(error: { issues?: { message: string }[] }): string {
  return error.issues?.[0]?.message ?? "Please check the form and try again.";
}

export async function createProductAction(
  input: CreateProductInput,
): Promise<ProductActionResult> {
  const parsed = createProductSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  const result = await createProductRequest(parsed.data);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function deleteProductAction(
  id: string,
): Promise<ProductActionResult> {
  const result = await deleteProductRequest(id);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true };
}

export async function loadProductsAction(query?: string) {
  return listProductsRequest(query);
}

export async function bulkCreateProductsAction(items: {
  name: string;
  description?: string;
  price: number;
  stock: number;
}[]): Promise<ProductActionResult & { count?: number }> {
  const result = await bulkCreateProductsRequest(items);
  if (!result.ok) {
    return { error: result.error };
  }
  return { ok: true, count: result.data.count };
}
