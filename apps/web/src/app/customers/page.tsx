"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { TextField } from "@/components/auth/text-field";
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
              Customers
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

        {canWrite ? (
          <CreateCustomerCard
            onCreate={(input) =>
              runMutation(() => createCustomerAction(input), "Customer added")
            }
          />
        ) : null}

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Customer list
          </h2>
          {pageData.data.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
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
        </section>
      </div>
    </main>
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
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        Add a customer
      </h2>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex gap-4">
          <div className="flex-1">
            <TextField
              name="customer-name"
              label="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alice Doe"
              required
            />
          </div>
          <div className="flex-1">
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
        <button
          type="submit"
          disabled={pending}
          className="self-end rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Saving..." : "Add customer"}
        </button>
        {error ? (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : null}
      </form>
    </section>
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
    <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
      {customers.map((customer) => (
        <li key={customer.id} className="flex items-center justify-between py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-sm font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {customer.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                {customer.name}
              </p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                {[customer.email, customer.phone].filter(Boolean).join(" · ") ||
                  "No contact info"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {customer.address ? (
              <span className="hidden truncate text-xs text-zinc-500 sm:inline dark:text-zinc-400">
                {customer.address}
              </span>
            ) : null}
            {canDelete ? (
              <button
                type="button"
                disabled={pendingId === customer.id}
                onClick={() => {
                  setPendingId(customer.id);
                  void onDelete(customer.id);
                  setPendingId(undefined);
                }}
                className="rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
              >
                Delete
              </button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
