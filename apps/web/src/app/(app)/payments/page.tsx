"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Banknote, Printer, Trash2, CreditCard, Plus, ChevronLeft, ChevronRight } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { printPaymentSlip } from "@/components/slips/print";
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
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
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
const ITEMS_PER_PAGE = 8;

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export default function PaymentsPage() {
  const router = useRouter();
  const [pageData, setPageData] = useState<PaymentPage | null | undefined>(undefined);
  const [currentPage, setCurrentPage] = useState(1);
  const [notice, setNotice] = useState<Notice>();
  const [canManage, setCanManage] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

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
        <p className="text-sm text-muted-foreground">Loading payments...</p>
      </main>
    );
  }

  if (pageData === null) {
    return null;
  }

  const totalPages = Math.ceil(pageData.data.length / ITEMS_PER_PAGE) || 1;
  const paginatedPayments = pageData.data.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3.5">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-extrabold tracking-tight">
            Payments & Transactions
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            Record customer payments, verify transaction proofs, and generate payment receipts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {canManage && (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="indigo" size="sm" className="font-semibold gap-1.5 text-xs">
                  <Plus className="h-4 w-4" /> Record Payment
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Record Payment</DialogTitle>
                  <DialogDescription>Log a received payment against an invoice</DialogDescription>
                </DialogHeader>
                <CreatePaymentForm
                  onCreated={async () => {
                    const res = await runMutation(async () => ({ ok: true }), "Payment recorded successfully");
                    if (res.ok) setDialogOpen(false);
                    return res;
                  }}
                />
              </DialogContent>
            </Dialog>
          )}

          <Badge variant="indigo" className="text-xs px-3 py-1 font-semibold">
            {pageData.meta.total} Total Transactions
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

      {/* Main Payment Table Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-indigo-500" />
            Payment History
          </CardTitle>
          <CardDescription>Live log of received customer payments and transaction receipts</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {paginatedPayments.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              No payments recorded yet. Click &quot;Record Payment&quot; above to log your first transaction.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-[200px] text-xs font-bold uppercase tracking-wider">Amount Paid</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Invoice Reference</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Method & Ref</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                    <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedPayments.map((payment) => (
                    <PaymentTableRow
                      key={payment.id}
                      payment={payment}
                      canManage={canManage}
                      orgName={orgName}
                      onChangeStatus={(id, status) =>
                        runMutation(
                          () => updatePaymentStatusAction(id, status),
                          `Payment marked ${statusLabel(status)}`,
                        )
                      }
                      onDelete={(id) =>
                        runMutation(() => deletePaymentAction(id), "Payment deleted successfully")
                      }
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Pagination Footer */}
          {pageData.data.length > ITEMS_PER_PAGE && (
            <div className="flex items-center justify-between border-t border-border px-6 py-4">
              <span className="text-xs text-muted-foreground">
                Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, pageData.data.length)} of {pageData.data.length} transactions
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

function CreatePaymentForm({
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
    <form onSubmit={onSubmit} className="flex flex-col gap-4 mt-2">
      <div className="flex flex-col gap-2">
        <span className="font-heading text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Select Invoice
        </span>
        <Select value={invoiceId} onValueChange={setInvoiceId}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select an invoice" />
          </SelectTrigger>
          <SelectContent>
            {invoices.map((invoice) => (
              <SelectItem key={invoice.id} value={invoice.id}>
                {invoice.number} &middot; {invoice.customer.name} ({formatPrice(invoice.total)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <TextField
        name="payment-amount"
        label="Payment Amount ($)"
        type="number"
        step="0.01"
        min="0.01"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="0.00"
        required
      />

      <div className="flex gap-4">
        <div className="w-1/2">
          <TextField
            name="payment-provider"
            label="Provider / Method"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            placeholder="e.g. Stripe, Cash, Wire"
          />
        </div>
        <div className="w-1/2">
          <TextField
            name="payment-provider-ref"
            label="Reference / Check #"
            value={providerRef}
            onChange={(e) => setProviderRef(e.target.value)}
            placeholder="e.g. ch_3M0129"
          />
        </div>
      </div>

      <Button type="submit" variant="indigo" disabled={pending} className="w-full font-semibold mt-2">
        <Banknote className="h-4 w-4 mr-1" />
        {pending ? "Recording Payment..." : "Record Payment"}
      </Button>
      {error ? (
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : null}
    </form>
  );
}

function PaymentTableRow({
  payment,
  canManage,
  orgName,
  onChangeStatus,
  onDelete,
}: {
  payment: Payment;
  canManage: boolean;
  orgName: string;
  onChangeStatus: (id: string, status: PaymentStatus) => Promise<PaymentActionResult>;
  onDelete: (id: string) => Promise<PaymentActionResult>;
}) {
  const [pendingId, setPendingId] = useState<string | undefined>();

  return (
    <TableRow className="hover:bg-muted/30 transition-colors">
      <TableCell className="py-3 font-heading font-extrabold text-sm text-foreground">
        {formatPrice(payment.amount)}
      </TableCell>
      <TableCell className="py-3 text-xs">
        <span className="font-bold text-foreground">Invoice {payment.invoice.number}</span>
      </TableCell>
      <TableCell className="py-3 text-xs text-muted-foreground">
        <div>
          <span>{payment.provider ?? "Manual Payment"}</span>
          {payment.providerRef && (
            <p className="text-[11px] text-muted-foreground/80 mt-0.5">Ref: {payment.providerRef}</p>
          )}
        </div>
      </TableCell>
      <TableCell className="py-3">
        <StatusBadge status={payment.status} />
      </TableCell>
      <TableCell className="text-right py-3">
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => printPaymentSlip(payment, orgName)}
            className="gap-1 text-xs"
          >
            <Printer className="h-3.5 w-3.5" /> Receipt
          </Button>

          {canManage && (
            <>
              <Select
                value={payment.status}
                disabled={pendingId === payment.id}
                onValueChange={(status) => {
                  setPendingId(payment.id);
                  void onChangeStatus(payment.id, status as PaymentStatus);
                  setPendingId(undefined);
                }}
              >
                <SelectTrigger className="h-7 px-2 text-xs w-28" aria-label="Payment status">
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
                variant="ghost"
                size="icon-sm"
                disabled={pendingId === payment.id}
                onClick={() => {
                  setPendingId(payment.id);
                  void onDelete(payment.id);
                  setPendingId(undefined);
                }}
                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

function StatusBadge({ status }: { status: PaymentStatus }) {
  const variants: Record<PaymentStatus, "emerald" | "amber" | "destructive" | "outline"> = {
    SUCCEEDED: "emerald",
    PENDING: "amber",
    FAILED: "destructive",
    REFUNDED: "outline",
  };

  return (
    <Badge variant={variants[status]}>
      {statusLabel(status)}
    </Badge>
  );
}
