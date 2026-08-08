"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { TextField } from "@/components/auth/text-field";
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
              Invoices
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

        {canManage ? (
          <CreateInvoiceCard
            onCreated={() =>
              runMutation(async () => ({ ok: true }), "Invoice created")
            }
          />
        ) : null}

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Invoice list
          </h2>
          {pageData.data.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No invoices yet.
            </p>
          ) : (
            <InvoiceList
              invoices={pageData.data}
              canManage={canManage}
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
        </section>
      </div>
    </main>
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
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        New invoice
      </h2>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Order
          </span>
          <select
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10"
          >
            <option value="">Select an order</option>
            {orders.map((order) => (
              <option key={order.id} value={order.id}>
                {order.number} &middot; {order.customer.name} (
                {formatPrice(order.total)})
              </option>
            ))}
          </select>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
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
        <button
          type="submit"
          disabled={pending}
          className="self-end rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Creating..." : "Create invoice"}
        </button>
        {error ? (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : null}
      </form>
    </section>
  );
}

function InvoiceList({
  invoices,
  canManage,
  onChangeStatus,
  onDelete,
}: {
  invoices: Invoice[];
  canManage: boolean;
  onChangeStatus: (id: string, status: InvoiceStatus) => Promise<InvoiceActionResult>;
  onDelete: (id: string) => Promise<InvoiceActionResult>;
}) {
  const [pendingId, setPendingId] = useState<string | undefined>();

  return (
    <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
      {invoices.map((invoice) => (
        <li key={invoice.id} className="flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
              {invoice.number} &middot; {invoice.customer.name}
            </p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              Order {invoice.order.number}
              {invoice.dueDate
                ? ` &middot; due ${new Date(invoice.dueDate).toLocaleDateString()}`
                : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="font-medium text-zinc-900 dark:text-zinc-50">
              {formatPrice(invoice.total)}
            </span>
            <StatusBadge status={invoice.status} />
            {canManage ? (
              <div className="flex items-center gap-2">
                <select
                  value={invoice.status}
                  disabled={pendingId === invoice.id}
                  onChange={(e) => {
                    setPendingId(invoice.id);
                    void onChangeStatus(
                      invoice.id,
                      e.target.value as InvoiceStatus,
                    );
                    setPendingId(undefined);
                  }}
                  className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  {invoiceStatuses.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={pendingId === invoice.id}
                  onClick={() => {
                    setPendingId(invoice.id);
                    void onDelete(invoice.id);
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

function StatusBadge({ status }: { status: InvoiceStatus }) {
  const colors: Record<InvoiceStatus, string> = {
    DRAFT: "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400",
    SENT: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300",
    PAID: "border-green-300 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300",
    OVERDUE: "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300",
    CANCELLED: "border-zinc-300 text-zinc-500 dark:border-zinc-700 dark:text-zinc-500",
  };
  return (
    <span
      className={`rounded-full border px-3 py-1 text-xs font-medium ${colors[status]}`}
    >
      {statusLabel(status)}
    </span>
  );
}
