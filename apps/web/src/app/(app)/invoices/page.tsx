"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FileText, Printer, Trash2, FileSpreadsheet, Plus, ChevronLeft, ChevronRight } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { printInvoiceSlip } from "@/components/slips/print";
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
const ITEMS_PER_PAGE = 8;

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export default function InvoicesPage() {
  const router = useRouter();
  const [pageData, setPageData] = useState<InvoicePage | null | undefined>(undefined);
  const [currentPage, setCurrentPage] = useState(1);
  const [notice, setNotice] = useState<Notice>();
  const [canManage, setCanManage] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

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
        <p className="text-sm text-muted-foreground">Loading invoices...</p>
      </main>
    );
  }

  if (pageData === null) {
    return null;
  }

  const totalPages = Math.ceil(pageData.data.length / ITEMS_PER_PAGE) || 1;
  const paginatedInvoices = pageData.data.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3.5">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-extrabold tracking-tight">
            Invoices & Billing Statements
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
            Generate client billing statements, track due dates, and manage payment statuses
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {canManage && (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="indigo" size="sm" className="font-semibold gap-1.5 text-xs">
                  <Plus className="h-4 w-4" /> Generate Invoice
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Generate Invoice</DialogTitle>
                  <DialogDescription>Select an order and set payment due date</DialogDescription>
                </DialogHeader>
                <CreateInvoiceForm
                  onCreated={async () => {
                    const res = await runMutation(async () => ({ ok: true }), "Invoice created successfully");
                    if (res.ok) setDialogOpen(false);
                    return res;
                  }}
                />
              </DialogContent>
            </Dialog>
          )}

          <Badge variant="indigo" className="text-xs px-3 py-1 font-semibold">
            {pageData.meta.total} Total Invoices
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

      {/* Main Invoice Table Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-indigo-500" />
            Invoice Registry
          </CardTitle>
          <CardDescription>Live record of customer billing statements and fulfillment status</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {paginatedInvoices.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              No invoices generated yet. Click &quot;Generate Invoice&quot; above to create your first statement.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-[260px] text-xs font-bold uppercase tracking-wider">Invoice # / Customer</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Linked Order & Due Date</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Amount</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                    <TableHead className="text-right text-xs font-bold uppercase tracking-wider">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedInvoices.map((invoice) => (
                    <InvoiceTableRow
                      key={invoice.id}
                      invoice={invoice}
                      canManage={canManage}
                      orgName={orgName}
                      onChangeStatus={(id, status) =>
                        runMutation(
                          () => updateInvoiceStatusAction(id, status),
                          `Invoice marked ${statusLabel(status)}`,
                        )
                      }
                      onDelete={(id) =>
                        runMutation(() => deleteInvoiceAction(id), "Invoice deleted successfully")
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
                Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, pageData.data.length)} of {pageData.data.length} invoices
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

function CreateInvoiceForm({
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
    <form onSubmit={onSubmit} className="flex flex-col gap-4 mt-2">
      <div className="flex flex-col gap-2">
        <span className="font-heading text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Select Order
        </span>
        <Select value={orderId} onValueChange={setOrderId}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select an active order" />
          </SelectTrigger>
          <SelectContent>
            {orders.map((order) => (
              <SelectItem key={order.id} value={order.id}>
                {order.number} &middot; {order.customer.name} ({formatPrice(order.total)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-[11px] text-muted-foreground">
          Only orders without an existing invoice statement are listed.
        </span>
      </div>

      <TextField
        name="invoice-due-date"
        label="Payment Due Date"
        type="date"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
      />

      <Button type="submit" variant="indigo" disabled={pending} className="w-full font-semibold mt-2">
        <FileText className="h-4 w-4 mr-1" />
        {pending ? "Generating Invoice..." : "Generate Invoice Statement"}
      </Button>
      {error ? (
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : null}
    </form>
  );
}

function InvoiceTableRow({
  invoice,
  canManage,
  orgName,
  onChangeStatus,
  onDelete,
}: {
  invoice: Invoice;
  canManage: boolean;
  orgName: string;
  onChangeStatus: (id: string, status: InvoiceStatus) => Promise<InvoiceActionResult>;
  onDelete: (id: string) => Promise<InvoiceActionResult>;
}) {
  const [pendingId, setPendingId] = useState<string | undefined>();

  return (
    <TableRow className="hover:bg-muted/30 transition-colors">
      <TableCell className="py-3">
        <div>
          <span className="font-heading text-sm font-bold text-foreground block">
            {invoice.number}
          </span>
          <span className="text-xs text-muted-foreground">{invoice.customer.name}</span>
        </div>
      </TableCell>
      <TableCell className="py-3 text-xs text-muted-foreground">
        <div>
          <span className="font-medium text-foreground">Order: {invoice.order.number}</span>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {invoice.dueDate
              ? `Due ${new Date(invoice.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
              : "No due date set"}
          </p>
        </div>
      </TableCell>
      <TableCell className="py-3 font-heading font-extrabold text-sm text-foreground">
        {formatPrice(invoice.total)}
      </TableCell>
      <TableCell className="py-3">
        <StatusBadge status={invoice.status} />
      </TableCell>
      <TableCell className="text-right py-3">
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => printInvoiceSlip(invoice, orgName)}
            className="gap-1 text-xs"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </Button>

          {canManage && (
            <>
              <Select
                value={invoice.status}
                disabled={pendingId === invoice.id}
                onValueChange={(status) => {
                  setPendingId(invoice.id);
                  void onChangeStatus(invoice.id, status as InvoiceStatus);
                  setPendingId(undefined);
                }}
              >
                <SelectTrigger className="h-7 px-2 text-xs w-28" aria-label="Invoice status">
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
                variant="ghost"
                size="icon-sm"
                disabled={pendingId === invoice.id}
                onClick={() => {
                  setPendingId(invoice.id);
                  void onDelete(invoice.id);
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

function StatusBadge({ status }: { status: InvoiceStatus }) {
  const variants: Record<InvoiceStatus, "amber" | "indigo" | "emerald" | "destructive" | "outline"> = {
    DRAFT: "amber",
    SENT: "indigo",
    PAID: "emerald",
    OVERDUE: "destructive",
    CANCELLED: "outline",
  };

  return (
    <Badge variant={variants[status]}>
      {statusLabel(status)}
    </Badge>
  );
}
