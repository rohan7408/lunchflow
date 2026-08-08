"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { loadOrganizationsAction } from "@/lib/organizations/actions";
import type { OrgListItem } from "@/lib/organizations/api";
import { roleLabel } from "@/lib/organizations/schemas";

export default function OrganizationsPage() {
  const router = useRouter();
  const [orgs, setOrgs] = useState<OrgListItem[] | null | undefined>(undefined);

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
    return () => {
      active = false;
    };
  }, [router]);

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
          <Link
            href="/dashboard"
            className="text-sm font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Dashboard
          </Link>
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
            {orgs.map(({ organization, role }) => (
              <li key={organization.id}>
                <Link
                  href={`/organizations/${organization.id}`}
                  className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white px-6 py-4 shadow-sm transition hover:border-zinc-300 hover:shadow dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
                >
                  <div>
                    <p className="font-medium text-zinc-900 dark:text-zinc-50">
                      {organization.name}
                    </p>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      {organization.slug}
                    </p>
                  </div>
                  <span className="rounded-full border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                    {roleLabel(role)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
