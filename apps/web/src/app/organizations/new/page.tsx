import type { Metadata } from "next";
import Link from "next/link";

import { NewOrganizationForm } from "./new-organization-form";

export const metadata: Metadata = {
  title: "Create organization | LaunchFlow",
};

export default function NewOrganizationPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-zinc-50 px-4 py-12 dark:bg-zinc-950">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-1 text-center">
          <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            LaunchFlow
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Create your organization
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            You&apos;ll become the owner
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <NewOrganizationForm />
        </div>
        <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
          <Link
            href="/organizations"
            className="font-medium text-zinc-900 hover:underline dark:text-zinc-50"
          >
            Back to organizations
          </Link>
        </p>
      </div>
    </main>
  );
}
