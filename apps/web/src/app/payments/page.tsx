"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { TextField } from "@/components/auth/text-field";
import { getTenantContextAction } from "@/lib/auth/actions";
import { loadInvoicesAction } from "@/lib/invoices/actions";
import type { Invoice } from "@/lib/invoices/api";
import {
  createPaymentAction,
  deletePaymentAction,
  loadPaymentsAction,
  updatePaymentStatusAction,
  type PaymentActionResult,
} from "@/lib/payments/actions";
import type { Payment, PaymentPage } from "@/lib/payments/api";
import {
  paymentStatuses,
  statusLabel,
  type PaymentStatus,
} from "@/lib/payments/schemas";

type Notice = { type: "error" | "success"; text: string } | undefined;

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export default function PaymentsPage() {
  const router = useRouter();
  const [pageData, setPageData] = useState<PaymentPage | null | undefined>(
    undefined,
  );
  const [notice, setNotice] = useState<Notice>();
  const [canManage, setCanManage] = useState(false);

  useEffect(() => {
    let active = true;
    void loadPaymentsAction().then((result) => {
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
    const result = await loadPaymentsAction();
    if (result === null) {
      router.replace("/login");
      return;
    }
    setPageData(result);
  }, [router]);

  const runMutation = async (
    action: () => Promise<PaymentActionResult>,
    success: string,
  ): Promise<PaymentActionResult> => {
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
              Payments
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
          <CreatePaymentCard
            onCreated={() =>
              runMutation(async () => ({ ok: true }), "Payment recorded")
            }
          />
        ) : null}

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Payment list
          </h2>
          {pageData.data.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No payments yet.
            </p>
          ) : (
            <PaymentList
              payments={pageData.data}
              canManage={canManage}
              onChangeStatus={(id, status) =>
                runMutation(
                  () => updatePaymentStatusAction(id, status),
                  `Payment marked ${statusLabel(status)}`,
                )
              }
              onDelete={(id) =>
                runMutation(() => deletePaymentAction(id), "Payment deleted")
              }
            />
          )}
        </section>
      </div>
    </main>
  );
}

function CreatePaymentCard({
  onCreated,
}: {
  onCreated: () => Promise<PaymentActionResult>;
}) {
  const router = useRouter();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [provider, setProvider] = useState("");
  const [providerRef, setProviderRef] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    void loadInvoicesAction().then((result) => {
      if (!active) return;
      if (result === null) {
        router.replace("/login");
        return;
      }
      setInvoices(
        result.data.filter((invoice) => invoice.status !== "CANCELLED"),
      );
    });
    return () => {
      active = false;
    };
  }, [router]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const result = await createPaymentAction({
      invoiceId,
      amount: Number(amount),
      provider,
      providerRef,
    });
    if (result.ok) {
      setInvoiceId("");
      setAmount("");
      setProvider("");
      setProviderRef("");
      await onCreated();
    } else {
      setError(result.error);
    }
    setPending(false);
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        Record payment
      </h2>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Invoice
          </span>
          <select
            value={invoiceId}
            onChange={(e) => setInvoiceId(e.target.value)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10"
          >
            <option value="">Select an invoice</option>
            {invoices.map((invoice) => (
              <option key={invoice.id} value={invoice.id}>
                {invoice.number} &middot; {invoice.customer.name} (
                {formatPrice(invoice.total)})
              </option>
            ))}
          </select>
        </div>
        <TextField
          name="payment-amount"
          label="Amount ($)"
          type="number"
          step="0.01"
          min="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />
        <div className="flex gap-4">
          <div className="flex-1">
            <TextField
              name="payment-provider"
              label="Provider"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder="e.g. stripe"
            />
          </div>
          <div className="flex-1">
            <TextField
              name="payment-provider-ref"
              label="Provider reference"
              value={providerRef}
              onChange={(e) => setProviderRef(e.target.value)}
              placeholder="e.g. ch_123"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={pending}
          className="self-end rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Recording..." : "Record payment"}
        </button>
        {error ? (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : null}
      </form>
    </section>
  );
}

function PaymentList({
  payments,
  canManage,
  onChangeStatus,
  onDelete,
}: {
  payments: Payment[];
  canManage: boolean;
  onChangeStatus: (id: string, status: PaymentStatus) => Promise<PaymentActionResult>;
  onDelete: (id: string) => Promise<PaymentActionResult>;
}) {
  const [pendingId, setPendingId] = useState<string | undefined>();

  return (
    <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
      {payments.map((payment) => (
        <li key={payment.id} className="flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
              {formatPrice(payment.amount)} &middot; {payment.invoice.number}
            </p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {payment.provider ?? "Manual"}
              {payment.providerRef ? ` &middot; ${payment.providerRef}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <StatusBadge status={payment.status} />
            {canManage ? (
              <div className="flex items-center gap-2">
                <select
                  value={payment.status}
                  disabled={pendingId === payment.id}
                  onChange={(e) => {
                    setPendingId(payment.id);
                    void onChangeStatus(
                      payment.id,
                      e.target.value as PaymentStatus,
                    );
                    setPendingId(undefined);
                  }}
                  className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  {paymentStatuses.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={pendingId === payment.id}
                  onClick={() => {
                    setPendingId(payment.id);
                    void onDelete(payment.id);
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

function StatusBadge({ status }: { status: PaymentStatus }) {
  const colors: Record<PaymentStatus, string> = {
    PENDING: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300",
    SUCCEEDED: "border-green-300 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300",
    FAILED: "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300",
    REFUNDED: "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400",
  };
  return (
    <span
      className={`rounded-full border px-3 py-1 text-xs font-medium ${colors[status]}`}
    >
      {statusLabel(status)}
    </span>
  );
}
