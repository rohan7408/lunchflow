import "server-only";

import { authedRequestDetailed } from "../auth/api-client";

export interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  lowStockThreshold: number;
  isActive: boolean;
  categoryId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductPage {
  data: Product[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function listProductsRequest(query?: string) {
  const result = await authedRequestDetailed<ProductPage>(
    `/products${query ? `?${query}` : ""}`,
    { method: "GET" },
  );
  if (!result.ok) {
    return null;
  }
  return result.data;
}

export async function createProductRequest(input: {
  name: string;
  description?: string;
  price: number;
  stock: number;
}) {
  return authedRequestDetailed<{ product: Product }>("/products", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function deleteProductRequest(id: string) {
  const result = await authedRequestDetailed<unknown>(`/products/${id}`, {
    method: "DELETE",
  });
  if (result.ok || result.status === 204) {
    return { ok: true as const };
  }
  return result;
}

export async function bulkCreateProductsRequest(items: {
  name: string;
  description?: string;
  price: number;
  stock: number;
}[]) {
  return authedRequestDetailed<{ count: number; products: Product[] }>("/products/bulk", {
    method: "POST",
    body: JSON.stringify(items),
  });
}
