import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { verifyEmailRequest } from "@/lib/auth/api-client";

export const metadata: Metadata = {
  title: "Verify email | LaunchFlow",
};

export const dynamic = "force-dynamic";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  let status: "missing" | "success" | "error" = "missing";
  if (token) {
    try {
      await verifyEmailRequest(token);
      status = "success";
    } catch {
      status = "error";
    }
  }

  if (status === "success") {
    return (
      <AuthCard
        title="Email verified"
        footer={
          <Link
            href="/login"
            className="font-medium text-zinc-900 hover:underline dark:text-zinc-50"
          >
            Sign in to your account
          </Link>
        }
      >
        <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300">
          Your email has been verified. You can now sign in.
        </div>
      </AuthCard>
    );
  }

  if (status === "error") {
    return (
      <AuthCard
        title="Verification failed"
        footer={
          <Link
            href="/forgot-password"
            className="font-medium text-zinc-900 hover:underline dark:text-zinc-50"
          >
            Need help? Request a reset link
          </Link>
        }
      >
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          This verification link is invalid or has expired.
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Check your email"
      footer={
        <Link
          href="/login"
          className="font-medium text-zinc-900 hover:underline dark:text-zinc-50"
        >
          Back to sign in
        </Link>
      }
    >
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        We&apos;ve sent a verification link to your inbox. Open it to confirm
        your email address.
      </p>
    </AuthCard>
  );
}
