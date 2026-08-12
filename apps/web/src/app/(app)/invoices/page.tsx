"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FileText, Printer, Trash2 } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { printInvoiceSlip } from "@/components/slips/print";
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
import {
  createInvoiceAction,
  deleteInvoiceAction,
  loadInvoicesAction,
  updateInvoiceStatusAction,
  type InvoiceActionResult,
} from "@/lib/invoices/actions";
import type { Invoice, InvoicePage } from "@/lib/invoices/api";
import {
  invoiceStatuses,
  statusLabel,
  type InvoiceStatus,
} from "@/lib/invoices/schemas";
import { loadOrdersAction } from "@/lib/orders/actions";
import type { Order } from "@/lib/orders/api";

type Notice = { type: "error" | "success"; text: string } | undefined;

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export default function InvoicesPage() {
  const router = useRouter();
  const [pageData, setPageData] = useState<InvoicePage | null | undefined>(
    undefined,
  );
  const [notice, setNotice] = useState<Notice>();
  const [canManage, setCanManage] = useState(false);
  const [orgName, setOrgName] = useState("");

  useEffect(() => {
    let active = true;
    void loadInvoicesAction().then((result) => {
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
    const result = await loadInvoicesAction();
    if (result === null) {
      router.replace("/login");
      return;
    }
    setPageData(result);
  }, [router]);

  const runMutation = async (
    action: () => Promise<InvoiceActionResult>,
    success: string,
  ): Promise<InvoiceActionResult> => {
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
        <h1 className="text-2xl font-semibold tracking-tight">Invoices</h1>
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
        {canManage ? (
          <div className="lg:col-span-2">
            <CreateInvoiceCard
              onCreated={() =>
                runMutation(async () => ({ ok: true }), "Invoice created")
              }
            />
          </div>
        ) : null}

        <Card className="bg-gradient-to-b from-card to-secondary/40 lg:col-span-3 dark:to-secondary/30">
          <CardHeader>
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Invoice list
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pageData.data.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No invoices yet.
              </p>
            ) : (
              <InvoiceList
                invoices={pageData.data}
                canManage={canManage}
                orgName={orgName}
                onChangeStatus={(id, status) =>
                  runMutation(
                    () => updateInvoiceStatusAction(id, status),
                    `Invoice marked ${statusLabel(status)}`,
                  )
                }
                onDelete={(id) =>
                  runMutation(() => deleteInvoiceAction(id), "Invoice deleted")
                }
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function CreateInvoiceCard({
  onCreated,
}: {
  onCreated: () => Promise<InvoiceActionResult>;
}) {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderId, setOrderId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    void loadOrdersAction().then((result) => {
      if (!active) return;
      if (result === null) {
        router.replace("/login");
        return;
      }
      setOrders(result.data.filter((order) => order.status !== "CANCELLED"));
    });
    return () => {
      active = false;
    };
  }, [router]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const result = await createInvoiceAction({ orderId, dueDate });
    if (result.ok) {
      setOrderId("");
      setDueDate("");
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
          New invoice
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-foreground">
              Order
            </span>
            <Select value={orderId} onValueChange={setOrderId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select an order" />
              </SelectTrigger>
              <SelectContent>
                {orders.map((order) => (
                  <SelectItem key={order.id} value={order.id}>
                    {order.number} &middot; {order.customer.name} (
                    {formatPrice(order.total)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">
              Only orders that don&apos;t have an invoice yet can be selected.
            </span>
          </div>
          <TextField
            name="invoice-due-date"
            label="Due date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <Button type="submit" disabled={pending} className="self-end">
            <FileText />
            {pending ? "Creating..." : "Create invoice"}
          </Button>
          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}

function InvoiceList({
  invoices,
  canManage,
  orgName,
  onChangeStatus,
  onDelete,
}: {
  invoices: Invoice[];
  canManage: boolean;
  orgName: string;
  onChangeStatus: (id: string, status: InvoiceStatus) => Promise<InvoiceActionResult>;
  onDelete: (id: string) => Promise<InvoiceActionResult>;
}) {
  const [pendingId, setPendingId] = useState<string | undefined>();

  return (
    <ul className="divide-y divide-border">
      {invoices.map((invoice) => (
        <li
          key={invoice.id}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium">{invoice.number} &middot; {invoice.customer.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              Order {invoice.order.number}
              {invoice.dueDate
                ? ` &middot; due ${new Date(invoice.dueDate).toLocaleDateString()}`
                : ""}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="font-medium">{formatPrice(invoice.total)}</span>
            <StatusBadge status={invoice.status} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => printInvoiceSlip(invoice, orgName)}
            >
              <Printer />
              Print
            </Button>
            {canManage ? (
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={invoice.status}
                  disabled={pendingId === invoice.id}
                  onValueChange={(status) => {
                    setPendingId(invoice.id);
                    void onChangeStatus(invoice.id, status as InvoiceStatus);
                    setPendingId(undefined);
                  }}
                >
                  <SelectTrigger className="h-7 px-2 text-xs" aria-label="Invoice status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {invoiceStatuses.map((status) => (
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
                  disabled={pendingId === invoice.id}
                  onClick={() => {
                    setPendingId(invoice.id);
                    void onDelete(invoice.id);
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

function StatusBadge({ status }: { status: InvoiceStatus }) {
  const colors: Record<InvoiceStatus, string> = {
    DRAFT: "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400",
    SENT: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300",
    PAID: "border-green-300 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300",
    OVERDUE: "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300",
    CANCELLED: "border-zinc-300 text-zinc-500 dark:border-zinc-700 dark:text-zinc-500",
  };
  return (
    <Badge variant="outline" className={colors[status]}>
      {statusLabel(status)}
    </Badge>
  );
}
