"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { TextField } from "@/components/auth/text-field";
import { getTenantContextAction } from "@/lib/auth/actions";
import {
  createProductAction,
  deleteProductAction,
  loadProductsAction,
  type ProductActionResult,
} from "@/lib/products/actions";
import type { Product, ProductPage } from "@/lib/products/api";

type Notice = { type: "error" | "success"; text: string } | undefined;

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export default function ProductsPage() {
  const router = useRouter();
  const [pageData, setPageData] = useState<ProductPage | null | undefined>(
    undefined,
  );
  const [notice, setNotice] = useState<Notice>();
  const [canWrite, setCanWrite] = useState(false);

  useEffect(() => {
    let active = true;
    void loadProductsAction().then((result) => {
      if (!active) return;
      if (result === null) {
        router.replace("/login");
        return;
      }
      setPageData(result);
    });
    void getTenantContextAction().then((ctx) => {
      if (!active) return;
      setCanWrite(ctx?.role === "OWNER" || ctx?.role === "MANAGER");
    });
    return () => {
      active = false;
    };
  }, [router]);

  const reload = useCallback(async () => {
    const result = await loadProductsAction();
    if (result === null) {
      router.replace("/login");
      return;
    }
    setPageData(result);
  }, [router]);

  const runMutation = async (
    action: () => Promise<ProductActionResult>,
    success: string,
  ): Promise<ProductActionResult> => {
    const result = await action();
    if (result.ok) {
      setNotice({ type: "success", text: success });
      await reload();
    } else {
      setNotice({ type: "error", text: result.error ?? "Something went wrong" });
    }
    return result;
  };

  if (pageData === undefined) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading...</p>
      </main>
    );
  }

  if (pageData === null) {
    return null;
  }

  return (
    <main className="min-h-svh bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/organizations"
              className="text-sm font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              &larr; Organizations
            </Link>
            <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              Products
            </span>
          </div>
          <span className="text-sm text-zinc-500 dark:text-zinc-400">
            {pageData.meta.total} total
          </span>
        </div>
      </header>

      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-10">
        {notice ? (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              notice.type === "success"
                ? "border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300"
                : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
            }`}
          >
            {notice.text}
          </div>
        ) : null}

        {canWrite ? (
          <CreateProductCard
            onCreate={(input) =>
              runMutation(
                () => createProductAction(input),
                "Product created",
              )
            }
          />
        ) : null}

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Product list
          </h2>
          {pageData.data.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No products yet.
            </p>
          ) : (
            <ProductList
              products={pageData.data}
              canDelete={canWrite}
              onDelete={(id) =>
                runMutation(() => deleteProductAction(id), "Product deleted")
              }
            />
          )}
        </section>
      </div>
    </main>
  );
}

function CreateProductCard({
  onCreate,
}: {
  onCreate: (input: { name: string; description?: string; price: number; stock: number }) => Promise<ProductActionResult>;
  }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const result = await onCreate({
      name,
      description,
      price: Number(price),
      stock: Number(stock),
    });
    if (result.ok) {
      setName("");
      setDescription("");
      setPrice("");
      setStock("");
    } else {
      setError(result.error);
    }
    setPending(false);
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        Add a product
      </h2>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex gap-4">
          <div className="flex-1">
            <TextField
              name="product-name"
              label="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Cheese Burger"
              required
            />
          </div>
          <div className="w-32">
            <TextField
              name="product-price"
              label="Price"
              type="number"
              step="0.01"
              min="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="9.99"
              required
            />
          </div>
          <div className="w-32">
            <TextField
              name="product-stock"
              label="Stock"
              type="number"
              step="1"
              min="0"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              placeholder="10"
              required
            />
          </div>
        </div>
        <TextField
          name="product-description"
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional details"
        />
        <button
          type="submit"
          disabled={pending}
          className="self-end rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Saving..." : "Add product"}
        </button>
        {error ? (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : null}
      </form>
    </section>
  );
}

function ProductList({
  products,
  canDelete,
  onDelete,
}: {
  products: Product[];
  canDelete: boolean;
  onDelete: (id: string) => Promise<ProductActionResult>;
}) {
  const [pendingId, setPendingId] = useState<string | undefined>();

  return (
    <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
      {products.map((product) => (
        <li key={product.id} className="flex items-center justify-between py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
              {product.name}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {formatPrice(product.price)} &middot; {product.stock} in stock
              {product.description ? ` &middot; ${product.description}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                product.isActive
                  ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300"
                  : "border-zinc-300 text-zinc-500 dark:border-zinc-700 dark:text-zinc-400"
              }`}
            >
              {product.isActive ? "Active" : "Inactive"}
            </span>
            {canDelete ? (
              <button
                type="button"
                disabled={pendingId === product.id}
                onClick={() => {
                  setPendingId(product.id);
                  void onDelete(product.id);
                  setPendingId(undefined);
                }}
                className="rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
              >
                Delete
              </button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
