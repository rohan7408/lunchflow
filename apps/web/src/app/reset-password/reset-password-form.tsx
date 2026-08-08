"use client";

import { useState } from "react";

import { resetPasswordAction, type ActionResult } from "@/lib/auth/actions";
import type { ResetPasswordInput } from "@/lib/auth/schemas";
import { TextField } from "@/components/auth/text-field";

export function ResetPasswordForm({ token }: { token: string }) {
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);

    const formData = new FormData(event.currentTarget);
    const input: ResetPasswordInput = {
      password: String(formData.get("password") ?? ""),
    };

    const result = await resetPasswordAction(token, input);
    if ((result as ActionResult | undefined)?.error) {
      setError((result as ActionResult).error);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <TextField
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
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
        {pending ? "Resetting..." : "Reset password"}
      </button>
    </form>
  );
}
