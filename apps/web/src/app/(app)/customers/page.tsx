"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getTenantContextAction } from "@/lib/auth/actions";
import {
  createCustomerAction,
  deleteCustomerAction,
  loadCustomersAction,
  type CustomerActionResult,
} from "@/lib/customers/actions";
import type { Customer, CustomerPage } from "@/lib/customers/api";

type Notice = { type: "error" | "success"; text: string } | undefined;

export default function CustomersPage() {
  const router = useRouter();
  const [pageData, setPageData] = useState<CustomerPage | null | undefined>(
    undefined,
  );
  const [notice, setNotice] = useState<Notice>();
  const [canWrite, setCanWrite] = useState(false);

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
        <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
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
        {canWrite ? (
          <div className="lg:col-span-2">
            <CreateCustomerCard
              onCreate={(input) =>
                runMutation(
                  () => createCustomerAction(input),
                  "Customer added",
                )
              }
            />
          </div>
        ) : null}

        <Card className="bg-gradient-to-b from-card to-secondary/40 lg:col-span-3 dark:to-secondary/30">
          <CardHeader>
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Customer list
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pageData.data.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No customers yet.
              </p>
            ) : (
              <CustomerList
                customers={pageData.data}
                canDelete={canWrite}
                onDelete={(id) =>
                  runMutation(() => deleteCustomerAction(id), "Customer deleted")
                }
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function CreateCustomerCard({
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
    if (result.ok) {
      setName("");
      setEmail("");
      setPhone("");
      setAddress("");
      setNotes("");
    } else {
      setError(result.error);
    }
    setPending(false);
  }

  return (
    <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
      <CardHeader>
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Add a customer
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <TextField
                name="customer-name"
                label="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alice Doe"
                required
              />
            </div>
            <div className="min-w-0 flex-1">
              <TextField
                name="customer-email"
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alice@company.com"
              />
            </div>
          </div>
          <TextField
            name="customer-phone"
            label="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 555 0100"
          />
          <TextField
            name="customer-address"
            label="Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="123 Main St"
          />
          <TextField
            name="customer-notes"
            label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional details"
          />
          <Button type="submit" disabled={pending} className="self-end">
            <Plus />
            {pending ? "Saving..." : "Add customer"}
          </Button>
          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}

function CustomerList({
  customers,
  canDelete,
  onDelete,
}: {
  customers: Customer[];
  canDelete: boolean;
  onDelete: (id: string) => Promise<CustomerActionResult>;
}) {
  const [pendingId, setPendingId] = useState<string | undefined>();

  return (
    <ul className="divide-y divide-border">
      {customers.map((customer) => (
        <li key={customer.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-zinc-500 to-zinc-700 text-sm font-semibold text-white dark:from-zinc-300 dark:to-zinc-500 dark:text-zinc-900">
              {customer.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium">{customer.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {[customer.email, customer.phone].filter(Boolean).join(" · ") ||
                  "No contact info"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {customer.address ? (
              <span className="hidden truncate text-xs text-muted-foreground sm:inline">
                {customer.address}
              </span>
            ) : null}
            {canDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={pendingId === customer.id}
                onClick={() => {
                  setPendingId(customer.id);
                  void onDelete(customer.id);
                  setPendingId(undefined);
                }}
              >
                <Trash2 />
                Delete
              </Button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
