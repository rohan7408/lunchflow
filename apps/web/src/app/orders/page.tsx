"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { TextField } from "@/components/auth/text-field";
import { getTenantContextAction } from "@/lib/auth/actions";
import { loadCustomersAction } from "@/lib/customers/actions";
import type { Customer } from "@/lib/customers/api";
import {
  createOrderAction,
  deleteOrderAction,
  loadOrdersAction,
  updateOrderStatusAction,
  type OrderActionResult,
} from "@/lib/orders/actions";
import type { Order, OrderPage } from "@/lib/orders/api";
import {
  orderStatuses,
  statusLabel,
  type OrderStatus,
} from "@/lib/orders/schemas";
import { loadProductsAction } from "@/lib/products/actions";
import type { Product } from "@/lib/products/api";

type Notice = { type: "error" | "success"; text: string } | undefined;

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export default function OrdersPage() {
  const router = useRouter();
  const [pageData, setPageData] = useState<OrderPage | null | undefined>(
    undefined,
  );
  const [notice, setNotice] = useState<Notice>();
  const [canManage, setCanManage] = useState(false);

  useEffect(() => {
    let active = true;
    void loadOrdersAction().then((result) => {
      if (!active) return;
      if (result === null) {
        router.replace("/login");
        return;
      }
      setPageData(result);
    });
    void getTenantContextAction().then((ctx) => {
      if (!active) return;
      setCanManage(ctx?.role === "OWNER" || ctx?.role === "MANAGER");
    });
    return () => {
      active = false;
    };
  }, [router]);

  const reload = useCallback(async () => {
    const result = await loadOrdersAction();
    if (result === null) {
      router.replace("/login");
      return;
    }
    setPageData(result);
  }, [router]);

  const runMutation = async (
    action: () => Promise<OrderActionResult>,
    success: string,
  ): Promise<OrderActionResult> => {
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
              Orders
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

        <CreateOrderCard
          onCreated={() =>
            runMutation(async () => ({ ok: true }), "Order created")
          }
        />

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Order list
          </h2>
          {pageData.data.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No orders yet.
            </p>
          ) : (
            <OrderList
              orders={pageData.data}
              canManage={canManage}
              onChangeStatus={(id, status) =>
                runMutation(
                  () => updateOrderStatusAction(id, status),
                  `Order marked ${statusLabel(status)}`,
                )
              }
              onDelete={(id) =>
                runMutation(() => deleteOrderAction(id), "Order deleted")
              }
            />
          )}
        </section>
      </div>
    </main>
  );
}

function CreateOrderCard({
  onCreated,
}: {
  onCreated: () => Promise<OrderActionResult>;
}) {
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [lines, setLines] = useState<{ productId: string; quantity: string }[]>([
    { productId: "", quantity: "1" },
  ]);
  const [discount, setDiscount] = useState("");
  const [taxRate, setTaxRate] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([loadCustomersAction(), loadProductsAction()]).then(
      ([customerResult, productResult]) => {
        if (!active) return;
        if (customerResult === null || productResult === null) {
          router.replace("/login");
          return;
        }
        setCustomers(customerResult.data);
        setProducts(productResult.data);
      },
    );
    return () => {
      active = false;
    };
  }, [router]);

  function updateLine(index: number, patch: Partial<{ productId: string; quantity: string }>) {
    setLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, ...patch } : line)),
    );
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const result = await createOrderAction({
      customerId,
      items: lines.map((line) => ({
        productId: line.productId,
        quantity: Number(line.quantity),
      })),
      discount: discount === "" ? undefined : Number(discount),
      taxRate: taxRate === "" ? undefined : Number(taxRate),
      notes,
    });
    if (result.ok) {
      setCustomerId("");
      setLines([{ productId: "", quantity: "1" }]);
      setDiscount("");
      setTaxRate("");
      setNotes("");
      await onCreated();
    } else {
      setError(result.error);
    }
    setPending(false);
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        New order
      </h2>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Customer
          </span>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10"
          >
            <option value="">Select a customer</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
                {customer.email ? ` (${customer.email})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-3">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Items
          </span>
          {lines.map((line, index) => (
            <div key={index} className="flex items-center gap-3">
              <select
                value={line.productId}
                onChange={(e) => updateLine(index, { productId: e.target.value })}
                className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10"
              >
                <option value="">Select a product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} ({formatPrice(product.price)})
                  </option>
                ))}
              </select>
              <div className="w-28">
                <TextField
                  name={`quantity-${index}`}
                  label="Qty"
                  type="number"
                  step="1"
                  min="1"
                  value={line.quantity}
                  onChange={(e) => updateLine(index, { quantity: e.target.value })}
                  required
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  setLines((prev) => prev.filter((_, i) => i !== index))
                }
                disabled={lines.length === 1}
                className="mt-6 rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-500 transition hover:border-red-300 hover:text-red-600 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-400"
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setLines((prev) => [...prev, { productId: "", quantity: "1" }])}
            className="self-start rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:border-zinc-900 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-100 dark:hover:text-zinc-50"
          >
            Add item
          </button>
        </div>

        <div className="flex gap-4">
          <div className="w-40">
            <TextField
              name="order-discount"
              label="Discount ($)"
              type="number"
              step="0.01"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div className="w-40">
            <TextField
              name="order-tax-rate"
              label="Tax rate (%)"
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
              placeholder="0"
            />
          </div>
        </div>
        <TextField
          name="order-notes"
          label="Notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional details"
        />
        <button
          type="submit"
          disabled={pending}
          className="self-end rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Creating..." : "Create order"}
        </button>
        {error ? (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : null}
      </form>
    </section>
  );
}

function OrderList({
  orders,
  canManage,
  onChangeStatus,
  onDelete,
}: {
  orders: Order[];
  canManage: boolean;
  onChangeStatus: (id: string, status: OrderStatus) => Promise<OrderActionResult>;
  onDelete: (id: string) => Promise<OrderActionResult>;
}) {
  const [pendingId, setPendingId] = useState<string | undefined>();

  return (
    <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
      {orders.map((order) => (
        <li key={order.id} className="flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
              {order.number} &middot; {order.customer.name}
            </p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {order.items.length} item{order.items.length === 1 ? "" : "s"}
              {order.notes ? ` &middot; ${order.notes}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="font-medium text-zinc-900 dark:text-zinc-50">
              {formatPrice(order.total)}
            </span>
            <StatusBadge status={order.status} />
            {canManage ? (
              <div className="flex items-center gap-2">
                <select
                  value={order.status}
                  disabled={pendingId === order.id}
                  onChange={(e) => {
                    setPendingId(order.id);
                    void onChangeStatus(order.id, e.target.value as OrderStatus);
                    setPendingId(undefined);
                  }}
                  className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  {orderStatuses.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={pendingId === order.id}
                  onClick={() => {
                    setPendingId(order.id);
                    void onDelete(order.id);
                    setPendingId(undefined);
                  }}
                  className="rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
                >
                  Delete
                </button>
              </div>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const colors: Record<OrderStatus, string> = {
    PENDING: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300",
    CONFIRMED: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300",
    PROCESSING: "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-300",
    COMPLETED: "border-green-300 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300",
    CANCELLED: "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400",
  };
  return (
    <span
      className={`rounded-full border px-3 py-1 text-xs font-medium ${colors[status]}`}
    >
      {statusLabel(status)}
    </span>
  );
}
