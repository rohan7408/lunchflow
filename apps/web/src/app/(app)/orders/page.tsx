"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Plus, Printer, ShoppingCart, Trash2 } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { printOrderSlip } from "@/components/slips/print";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  const [orgName, setOrgName] = useState("");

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
      if (ctx) setOrgName(ctx.organization.name);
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
        <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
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
        <div className="lg:col-span-2">
          <CreateOrderCard
            onCreated={() =>
              runMutation(async () => ({ ok: true }), "Order created")
            }
          />
        </div>

        <Card className="bg-gradient-to-b from-card to-secondary/40 lg:col-span-3 dark:to-secondary/30">
          <CardHeader>
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Order list
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pageData.data.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No orders yet.
              </p>
            ) : (
              <OrderList
                orders={pageData.data}
                canManage={canManage}
                orgName={orgName}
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
          </CardContent>
        </Card>
      </div>
    </div>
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
    <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
      <CardHeader>
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          New order
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-foreground">
              Customer
            </span>
            <Select value={customerId} onValueChange={setCustomerId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a customer" />
              </SelectTrigger>
              <SelectContent>
                {customers.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {customer.name}
                    {customer.email ? ` (${customer.email})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-3">
            <span className="text-sm font-medium text-foreground">
              Items
            </span>
            {lines.map((line, index) => (
              <div
                key={index}
                className="flex flex-col gap-2 sm:flex-row sm:items-end"
              >
                <Select
                  value={line.productId}
                  onValueChange={(value) => updateLine(index, { productId: value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select a product" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name} ({formatPrice(product.price)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="w-full sm:w-24">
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
                <Button
                  type="button"
                  variant="outline"
                  disabled={lines.length === 1}
                  onClick={() =>
                    setLines((prev) => prev.filter((_, i) => i !== index))
                  }
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 />
                  Remove
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setLines((prev) => [...prev, { productId: "", quantity: "1" }])
              }
              className="self-start"
            >
              <Plus />
              Add item
            </Button>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="w-full sm:w-40">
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
            <div className="w-full sm:w-40">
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
          <Button type="submit" disabled={pending} className="self-end">
            <ShoppingCart />
            {pending ? "Creating..." : "Create order"}
          </Button>
          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}

function OrderList({
  orders,
  canManage,
  orgName,
  onChangeStatus,
  onDelete,
}: {
  orders: Order[];
  canManage: boolean;
  orgName: string;
  onChangeStatus: (id: string, status: OrderStatus) => Promise<OrderActionResult>;
  onDelete: (id: string) => Promise<OrderActionResult>;
}) {
  const [pendingId, setPendingId] = useState<string | undefined>();

  return (
    <ul className="divide-y divide-border">
      {orders.map((order) => (
        <li
          key={order.id}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium">{order.number} &middot; {order.customer.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {order.items.length} item{order.items.length === 1 ? "" : "s"}
              {order.notes ? ` &middot; ${order.notes}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="font-medium">{formatPrice(order.total)}</span>
            <StatusBadge status={order.status} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => printOrderSlip(order, orgName)}
            >
              <Printer />
              Print
            </Button>
            {canManage ? (
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={order.status}
                  disabled={pendingId === order.id}
                  onValueChange={(status) => {
                    setPendingId(order.id);
                    void onChangeStatus(order.id, status as OrderStatus);
                    setPendingId(undefined);
                  }}
                >
                  <SelectTrigger className="h-7 px-2 text-xs" aria-label="Order status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {orderStatuses.map((status) => (
                      <SelectItem key={status} value={status}>
                        {statusLabel(status)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={pendingId === order.id}
                  onClick={() => {
                    setPendingId(order.id);
                    void onDelete(order.id);
                    setPendingId(undefined);
                  }}
                >
                  <Trash2 />
                  Delete
                </Button>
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
    <Badge variant="outline" className={colors[status]}>
      {statusLabel(status)}
    </Badge>
  );
}
