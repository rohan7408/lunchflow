"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
      <main className="flex min-h-svh items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </main>
    );
  }

  if (pageData === null) {
    return null;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        <span className="text-sm text-muted-foreground">
          {pageData.meta.total} total
        </span>
      </div>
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

      <div className="grid items-start gap-6 lg:grid-cols-5">
        {canWrite ? (
          <div className="lg:col-span-2">
            <CreateProductCard
              onCreate={(input) =>
                runMutation(
                  () => createProductAction(input),
                  "Product created",
                )
              }
            />
          </div>
        ) : null}

        <Card className="bg-gradient-to-b from-card to-secondary/40 lg:col-span-3 dark:to-secondary/30">
          <CardHeader>
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Product list
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pageData.data.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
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
          </CardContent>
        </Card>
      </div>
    </div>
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
    <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
      <CardHeader>
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Add a product
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <TextField
                name="product-name"
                label="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Cheese Burger"
                required
              />
            </div>
            <div className="w-full sm:w-32">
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
            <div className="w-full sm:w-32">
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
          <Button
            type="submit"
            disabled={pending}
            className="self-end"
          >
            <Plus />
            {pending ? "Saving..." : "Add product"}
          </Button>
          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : null}
        </form>
      </CardContent>
    </Card>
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
    <ul className="divide-y divide-border">
      {products.map((product) => (
        <li key={product.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">{product.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {formatPrice(product.price)} &middot; {product.stock} in stock
              {product.description ? ` &middot; ${product.description}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Badge
              variant={product.isActive ? "default" : "outline"}
              className={
                product.isActive
                  ? "bg-green-100 text-green-700 hover:bg-green-100 dark:bg-green-950 dark:text-green-300"
                  : ""
              }
            >
              {product.isActive ? "Active" : "Inactive"}
            </Badge>
            {canDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={pendingId === product.id}
                onClick={() => {
                  setPendingId(product.id);
                  void onDelete(product.id);
                  setPendingId(undefined);
                }}
              >
                <Trash2 />
                Delete
              </Button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
