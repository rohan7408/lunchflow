"use client";

import { useState } from "react";

import { forgotPasswordAction } from "@/lib/auth/actions";
import type { ForgotPasswordInput } from "@/lib/auth/schemas";
import { TextField } from "@/components/auth/text-field";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);

    const formData = new FormData(event.currentTarget);
    const input: ForgotPasswordInput = {
      email: String(formData.get("email") ?? ""),
    };

    const result = await forgotPasswordAction(input);
    if (result.error) {
      setError(result.error);
      setPending(false);
      return;
    }
    setSent(true);
    setPending(false);
  }

  if (sent) {
    return (
      <div
        role="status"
        className="flex flex-col items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-6 text-center dark:border-green-900 dark:bg-green-950"
      >
        <p className="text-sm font-medium text-green-800 dark:text-green-300">
          Check your inbox
        </p>
        <p className="text-sm text-green-700 dark:text-green-400">
          If an account exists for that email, we&apos;ve sent a password reset
          link (valid for 24 hours).
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <TextField
        name="email"
        label="Email"
        type="email"
        placeholder="you@company.com"
        autoComplete="email"
        required
      />

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
      >
        {pending ? "Sending..." : "Send reset link"}
      </button>
    </form>
  );
}
