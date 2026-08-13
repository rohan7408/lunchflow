"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Plus, Printer, ShoppingCart, Trash2, ShoppingBag, ChevronLeft, ChevronRight } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { printOrderSlip } from "@/components/slips/print";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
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
const ITEMS_PER_PAGE = 8;

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export default function OrdersPage() {
  const router = useRouter();
  const [pageData, setPageData] = useState<OrderPage | null | undefined>(undefined);
  const [currentPage, setCurrentPage] = useState(1);
  const [notice, setNotice] = useState<Notice>();
  const [canManage, setCanManage] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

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
        <p className="text-sm text-muted-foreground">Loading orders...</p>
      </main>
    );
  }

  if (pageData === null) {
    return null;
  }

  const totalPages = Math.ceil(pageData.data.length / ITEMS_PER_PAGE) || 1;
  const paginatedOrders = pageData.data.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3.5">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-extrabold tracking-tight">
            Orders & Allowance Slips
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
            Manage customer transactions, generate lunch slips, and update fulfillment states
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="indigo" size="sm" className="font-semibold gap-1.5 text-xs">
                <Plus className="h-4 w-4" /> Create New Order
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle>Create New Order</DialogTitle>
                <DialogDescription>Select customer, add products, and generate slip</DialogDescription>
              </DialogHeader>
              <CreateOrderForm
                onCreated={async () => {
                  const res = await runMutation(async () => ({ ok: true }), "Order created successfully");
                  if (res.ok) setDialogOpen(false);
                  return res;
                }}
              />
            </DialogContent>
          </Dialog>

          <Badge variant="indigo" className="text-xs px-3 py-1 font-semibold">
            {pageData.meta.total} Total Orders
          </Badge>
        </div>
      </div>

      {notice ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium transition-all ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/80 dark:bg-emerald-950 dark:text-emerald-300"
              : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/80 dark:bg-rose-950 dark:text-rose-300"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {/* Main Order List Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-indigo-500" />
            Order Registry
          </CardTitle>
          <CardDescription>Live record of customer orders and fulfillment statuses</CardDescription>
        </CardHeader>
        <CardContent>
          {paginatedOrders.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              No orders registered yet. Click &quot;Create New Order&quot; above to get started.
            </p>
          ) : (
            <OrderList
              orders={paginatedOrders}
              canManage={canManage}
              orgName={orgName}
              onChangeStatus={(id, status) =>
                runMutation(
                  () => updateOrderStatusAction(id, status),
                  `Order marked ${statusLabel(status)}`,
                )
              }
              onDelete={(id) =>
                runMutation(() => deleteOrderAction(id), "Order deleted successfully")
              }
            />
          )}

          {/* Pagination Footer */}
          {pageData.data.length > ITEMS_PER_PAGE && (
            <div className="flex items-center justify-between border-t border-border pt-4 mt-4">
              <span className="text-xs text-muted-foreground">
                Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, pageData.data.length)} of {pageData.data.length} orders
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="xs"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="gap-1 text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Previous
                </Button>
                <span className="text-xs font-semibold px-2">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="gap-1 text-xs"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CreateOrderForm({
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
    <form onSubmit={onSubmit} className="flex flex-col gap-4 mt-2">
      <div className="flex flex-col gap-2">
        <span className="font-heading text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
        <span className="font-heading text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Order Items
        </span>
        {lines.map((line, index) => (
          <div
            key={index}
            className="flex flex-col gap-2 rounded-xl border border-border/80 bg-muted/20 p-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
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
            </div>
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
              variant="ghost"
              size="sm"
              disabled={lines.length === 1}
              onClick={() =>
                setLines((prev) => prev.filter((_, i) => i !== index))
              }
              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400"
            >
              <Trash2 className="h-4 w-4" />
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
          className="self-start gap-1"
        >
          <Plus className="h-4 w-4" />
          Add line item
        </Button>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="w-full sm:w-1/2">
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
        <div className="w-full sm:w-1/2">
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
        label="Notes / Slip Info"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Special lunch instructions or references"
      />
      <Button type="submit" variant="indigo" disabled={pending} className="w-full font-semibold">
        <ShoppingCart className="h-4 w-4 mr-1" />
        {pending ? "Processing..." : "Create Order & Slip"}
      </Button>
      {error ? (
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : null}
    </form>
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
    <div className="flex flex-col gap-3">
      {orders.map((order) => (
        <div
          key={order.id}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-card/60 shadow-xs hover:border-indigo-500/30 transition-all"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-heading text-base font-bold text-foreground">
                {order.number}
              </span>
              <span className="text-sm text-muted-foreground">&middot; {order.customer.name}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {order.items.length} item{order.items.length === 1 ? "" : "s"}
              {order.notes ? ` &middot; ${order.notes}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-heading text-base font-extrabold text-foreground">
              {formatPrice(order.total)}
            </span>

            <StatusBadge status={order.status} />

            <Button
              type="button"
              variant="emerald"
              size="sm"
              onClick={() => printOrderSlip(order, orgName)}
              className="gap-1 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              Slip
            </Button>

            {canManage ? (
              <div className="flex items-center gap-2">
                <Select
                  value={order.status}
                  disabled={pendingId === order.id}
                  onValueChange={(status) => {
                    setPendingId(order.id);
                    void onChangeStatus(order.id, status as OrderStatus);
                    setPendingId(undefined);
                  }}
                >
                  <SelectTrigger className="h-8 px-2.5 text-xs w-32" aria-label="Order status">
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
                  variant="ghost"
                  size="icon-sm"
                  disabled={pendingId === order.id}
                  onClick={() => {
                    setPendingId(order.id);
                    void onDelete(order.id);
                    setPendingId(undefined);
                  }}
                  className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const variants: Record<OrderStatus, "amber" | "indigo" | "sky" | "emerald" | "destructive"> = {
    PENDING: "amber",
    CONFIRMED: "indigo",
    PROCESSING: "sky",
    COMPLETED: "emerald",
    CANCELLED: "destructive",
  };

  return (
    <Badge variant={variants[status]}>
      {statusLabel(status)}
    </Badge>
  );
}
