"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { getTenantContextAction, switchTenantAction } from "@/lib/auth/actions";
import { loadOrganizationsAction } from "@/lib/organizations/actions";
import type { OrgListItem } from "@/lib/organizations/api";
import { roleLabel } from "@/lib/organizations/schemas";

export default function OrganizationsPage() {
  const router = useRouter();
  const [orgs, setOrgs] = useState<OrgListItem[] | null | undefined>(undefined);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [switching, setSwitching] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadOrganizationsAction().then((result) => {
      if (!active) return;
      if (result === null) {
        router.replace("/login");
        return;
      }
      setOrgs(result);
    });
    void getTenantContextAction().then((ctx) => {
      if (!active) return;
      setActiveOrgId(ctx?.organization.id ?? null);
    });
    return () => {
      active = false;
    };
  }, [router]);

  async function makeActive(orgId: string) {
    setSwitching(orgId);
    await switchTenantAction(orgId);
    const ctx = await getTenantContextAction();
    setActiveOrgId(ctx?.organization.id ?? null);
    setSwitching(null);
  }

  if (orgs === undefined) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading...</p>
      </main>
    );
  }

  if (orgs === null) {
    return null;
  }

  return (
    <main className="min-h-svh bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link
            href="/organizations"
            className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50"
          >
            LaunchFlow
          </Link>
          <div className="flex items-center gap-6">
            <Link
              href="/payments"
              className="text-sm font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Payments
            </Link>
            <Link
              href="/invoices"
              className="text-sm font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Invoices
            </Link>
            <Link
              href="/orders"
              className="text-sm font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Orders
            </Link>
            <Link
              href="/customers"
              className="text-sm font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Customers
            </Link>
            <Link
              href="/products"
              className="text-sm font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Products
            </Link>
            <Link
              href="/dashboard"
              className="text-sm font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Organizations
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Workspaces you belong to
            </p>
          </div>
          <Link
            href="/organizations/new"
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            Create organization
          </Link>
        </div>

        {orgs.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              You don&apos;t belong to any organization yet.
            </p>
            <Link
              href="/organizations/new"
              className="mt-4 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              Create your first organization
            </Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {orgs.map(({ organization, role }) => {
              const isActive = organization.id === activeOrgId;
              return (
                <li
                  key={organization.id}
                  className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white px-6 py-4 shadow-sm transition hover:border-zinc-300 hover:shadow dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
                >
                  <Link
                    href={`/organizations/${organization.id}`}
                    className="min-w-0"
                  >
                    <p className="font-medium text-zinc-900 dark:text-zinc-50">
                      {organization.name}
                    </p>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      {organization.slug}
                    </p>
                  </Link>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="rounded-full border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                      {roleLabel(role)}
                    </span>
                    {isActive ? (
                      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800 dark:bg-green-900 dark:text-green-300">
                        Active
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={switching === organization.id}
                        onClick={() => void makeActive(organization.id)}
                        className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 transition hover:border-zinc-900 hover:text-zinc-900 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-100 dark:hover:text-zinc-50"
                      >
                        {switching === organization.id
                          ? "Switching..."
                          : "Make active"}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
