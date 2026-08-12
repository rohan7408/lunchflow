"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Banknote, Printer, Trash2 } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { printPaymentSlip } from "@/components/slips/print";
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
  const [orgName, setOrgName] = useState("");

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
      if (ctx) setOrgName(ctx.organization.name);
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
        <h1 className="text-2xl font-semibold tracking-tight">Payments</h1>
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
            <CreatePaymentCard
              onCreated={() =>
                runMutation(async () => ({ ok: true }), "Payment recorded")
              }
            />
          </div>
        ) : null}

        <Card className="bg-gradient-to-b from-card to-secondary/40 lg:col-span-3 dark:to-secondary/30">
          <CardHeader>
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Payment list
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pageData.data.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No payments yet.
              </p>
            ) : (
              <PaymentList
                payments={pageData.data}
                canManage={canManage}
                orgName={orgName}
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
          </CardContent>
        </Card>
      </div>
    </div>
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
    <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
      <CardHeader>
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Record payment
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-foreground">
              Invoice
            </span>
            <Select value={invoiceId} onValueChange={setInvoiceId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select an invoice" />
              </SelectTrigger>
              <SelectContent>
                {invoices.map((invoice) => (
                  <SelectItem key={invoice.id} value={invoice.id}>
                    {invoice.number} &middot; {invoice.customer.name} (
                    {formatPrice(invoice.total)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <TextField
                name="payment-provider"
                label="Provider"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder="e.g. stripe"
              />
            </div>
            <div className="min-w-0 flex-1">
              <TextField
                name="payment-provider-ref"
                label="Provider reference"
                value={providerRef}
                onChange={(e) => setProviderRef(e.target.value)}
                placeholder="e.g. ch_123"
              />
            </div>
          </div>
          <Button type="submit" disabled={pending} className="self-end">
            <Banknote />
            {pending ? "Recording..." : "Record payment"}
          </Button>
          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}

function PaymentList({
  payments,
  canManage,
  orgName,
  onChangeStatus,
  onDelete,
}: {
  payments: Payment[];
  canManage: boolean;
  orgName: string;
  onChangeStatus: (id: string, status: PaymentStatus) => Promise<PaymentActionResult>;
  onDelete: (id: string) => Promise<PaymentActionResult>;
}) {
  const [pendingId, setPendingId] = useState<string | undefined>();

  return (
    <ul className="divide-y divide-border">
      {payments.map((payment) => (
        <li
          key={payment.id}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium">
              {formatPrice(payment.amount)} &middot; {payment.invoice.number}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {payment.provider ?? "Manual"}
              {payment.providerRef ? ` &middot; ${payment.providerRef}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <StatusBadge status={payment.status} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => printPaymentSlip(payment, orgName)}
            >
              <Printer />
              Print
            </Button>
            {canManage ? (
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={payment.status}
                  disabled={pendingId === payment.id}
                  onValueChange={(status) => {
                    setPendingId(payment.id);
                    void onChangeStatus(payment.id, status as PaymentStatus);
                    setPendingId(undefined);
                  }}
                >
                  <SelectTrigger className="h-7 px-2 text-xs" aria-label="Payment status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {paymentStatuses.map((status) => (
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
                  disabled={pendingId === payment.id}
                  onClick={() => {
                    setPendingId(payment.id);
                    void onDelete(payment.id);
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

function StatusBadge({ status }: { status: PaymentStatus }) {
  const colors: Record<PaymentStatus, string> = {
    PENDING: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300",
    SUCCEEDED: "border-green-300 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300",
    FAILED: "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300",
    REFUNDED: "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400",
  };
  return (
    <Badge variant="outline" className={colors[status]}>
      {statusLabel(status)}
    </Badge>
  );
}
