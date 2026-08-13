"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Search, Users, Mail, Phone, MapPin, ChevronLeft, ChevronRight } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { BulkUploadModal } from "@/components/ui/bulk-upload-modal";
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
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { getTenantContextAction } from "@/lib/auth/actions";
import {
  createCustomerAction,
  deleteCustomerAction,
  loadCustomersAction,
  bulkCreateCustomersAction,
  type CustomerActionResult,
} from "@/lib/customers/actions";
import type { Customer, CustomerPage } from "@/lib/customers/api";

type Notice = { type: "error" | "success"; text: string } | undefined;
const ITEMS_PER_PAGE = 8;

export default function CustomersPage() {
  const router = useRouter();
  const [pageData, setPageData] = useState<CustomerPage | null | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [notice, setNotice] = useState<Notice>();
  const [canWrite, setCanWrite] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void loadCustomersAction().then((result) => {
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
    const result = await loadCustomersAction();
    if (result === null) {
      router.replace("/login");
      return;
    }
    setPageData(result);
  }, [router]);

  const runMutation = async (
    action: () => Promise<CustomerActionResult>,
    success: string,
  ): Promise<CustomerActionResult> => {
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
        <p className="text-sm text-muted-foreground">Loading customers...</p>
      </main>
    );
  }

  if (pageData === null) {
    return null;
  }

  const filteredCustomers = pageData.data.filter((customer) =>
    customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (customer.email && customer.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (customer.phone && customer.phone.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const totalPages = Math.ceil(filteredCustomers.length / ITEMS_PER_PAGE) || 1;
  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3.5">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-extrabold tracking-tight">
            Customer Directory
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
            Manage corporate and individual customer accounts, contact details, and records
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {canWrite && (
            <>
              <BulkUploadModal<{ name: string; email?: string; phone?: string; address?: string; notes?: string }>
                title="Bulk Import Customers"
                templateFileName="customers_import_template.csv"
                templateHeaders={["Name", "Email", "Phone", "Address", "Notes"]}
                sampleRows={[
                  ["Acme Corporation", "contact@acme.com", "+1-555-0100", "100 Tech Blvd, Suite 400", "Corporate lunch account"],
                  ["Globex Industries", "info@globex.com", "+1-555-0200", "500 Innovation Way", "Weekly catering account"],
                ]}
                parseRow={(row, getVal) => {
                  const name = getVal(row, "Name", "name", "customer", "company");
                  if (!name) return null;
                  return {
                    name,
                    email: getVal(row, "Email", "email", "emailaddress") || undefined,
                    phone: getVal(row, "Phone", "phone", "phonenumber") || undefined,
                    address: getVal(row, "Address", "address") || undefined,
                    notes: getVal(row, "Notes", "notes", "details") || undefined,
                  };
                }}
                onImport={async (items) => {
                  const res = await bulkCreateCustomersAction(items);
                  if (res.ok) await reload();
                  return res;
                }}
                buttonLabel="Bulk Upload CSV"
              />

              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="indigo" size="sm" className="font-semibold gap-1.5 text-xs">
                    <Plus className="h-4 w-4" /> Add Customer
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Customer</DialogTitle>
                    <DialogDescription>Enter corporate or individual customer details</DialogDescription>
                  </DialogHeader>
                  <CreateCustomerForm
                    onCreate={async (input) => {
                      const res = await runMutation(
                        () => createCustomerAction(input),
                        "Customer account created",
                      );
                      if (res.ok) setDialogOpen(false);
                      return res;
                    }}
                  />
                </DialogContent>
              </Dialog>
            </>
          )}
          <Badge variant="indigo" className="text-xs px-3 py-1 font-semibold">
            {pageData.meta.total} Registered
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

      {/* Main Table Card */}
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-indigo-500" />
              Customer Registry
            </CardTitle>
            <CardDescription>Directory of registered clients and contact info</CardDescription>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, phone..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9 h-9 text-xs"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {paginatedCustomers.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              {searchQuery ? "No customers match your search query." : "No customer accounts registered yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-[300px] text-xs font-bold uppercase tracking-wider">Customer / Company</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Contact Info</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Address / Notes</TableHead>
                    {canWrite && <TableHead className="text-right text-xs font-bold uppercase tracking-wider w-[80px]">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedCustomers.map((customer) => (
                    <CustomerTableRow
                      key={customer.id}
                      customer={customer}
                      canDelete={canWrite}
                      onDelete={(id) =>
                        runMutation(() => deleteCustomerAction(id), "Customer account removed")
                      }
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Pagination Footer */}
          {filteredCustomers.length > ITEMS_PER_PAGE && (
            <div className="flex items-center justify-between border-t border-border px-6 py-4">
              <span className="text-xs text-muted-foreground">
                Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredCustomers.length)} of {filteredCustomers.length} records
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

function CreateCustomerForm({
  onCreate,
}: {
  onCreate: (input: {
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    notes?: string;
  }) => Promise<CustomerActionResult>;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const result = await onCreate({
      name,
      email,
      phone,
      address,
      notes,
    });
    if (!result.ok) {
      setError(result.error);
    }
    setPending(false);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 mt-2">
      <TextField
        name="customer-name"
        label="Full Name / Company Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Acme Corporation"
        required
      />
      <div className="flex gap-4">
        <div className="w-1/2">
          <TextField
            name="customer-email"
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="contact@acme.com"
          />
        </div>
        <div className="w-1/2">
          <TextField
            name="customer-phone"
            label="Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 (555) 019-2834"
          />
        </div>
      </div>
      <TextField
        name="customer-address"
        label="Delivery / Business Address"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        placeholder="100 Tech Parkway, Suite 400"
      />
      <TextField
        name="customer-notes"
        label="Notes / Special Instructions"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Special lunch delivery preferences"
      />
      <Button type="submit" variant="indigo" disabled={pending} className="w-full font-semibold mt-2">
        <Plus className="h-4 w-4 mr-1" />
        {pending ? "Creating Account..." : "Create Customer"}
      </Button>
      {error ? (
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : null}
    </form>
  );
}

function CustomerTableRow({
  customer,
  canDelete,
  onDelete,
}: {
  customer: Customer;
  canDelete: boolean;
  onDelete: (id: string) => Promise<CustomerActionResult>;
}) {
  const [pending, setPending] = useState(false);

  return (
    <TableRow className="hover:bg-muted/30 transition-colors">
      <TableCell className="py-3">
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9 border border-indigo-500/20">
            <AvatarFallback className="bg-gradient-to-br from-indigo-600 to-emerald-500 text-white font-bold text-xs">
              {customer.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="font-heading text-sm font-bold text-foreground">
            {customer.name}
          </span>
        </div>
      </TableCell>
      <TableCell className="py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {customer.email && (
            <span className="flex items-center gap-1 text-muted-foreground">
              <Mail className="h-3 w-3 text-indigo-500" />
              {customer.email}
            </span>
          )}
          {customer.phone && (
            <span className="flex items-center gap-1 text-muted-foreground">
              <Phone className="h-3 w-3 text-emerald-500" />
              {customer.phone}
            </span>
          )}
          {!customer.email && !customer.phone && (
            <span className="text-muted-foreground/60 italic">No contact info</span>
          )}
        </div>
      </TableCell>
      <TableCell className="py-3">
        <div className="text-xs text-muted-foreground max-w-xs truncate">
          {customer.address ? (
            <span className="flex items-center gap-1">
              <MapPin className="h-3 w-3 text-amber-500 shrink-0" />
              {customer.address}
            </span>
          ) : (
            customer.notes || "-"
          )}
        </div>
      </TableCell>
      {canDelete && (
        <TableCell className="text-right py-3">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={pending}
            onClick={() => {
              setPending(true);
              void onDelete(customer.id);
              setPending(false);
            }}
            className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </TableCell>
      )}
    </TableRow>
  );
}
