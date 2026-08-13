"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { loginAction, type ActionResult } from "@/lib/auth/actions";
import type { LoginInput } from "@/lib/auth/schemas";
import { getNextParam } from "@/lib/auth/use-next-param";
import { TextField } from "@/components/auth/text-field";

export function LoginForm() {
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);

    const formData = new FormData(event.currentTarget);
    const input: LoginInput = {
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    };

    const result = await loginAction(input, getNextParam());
    if ((result as ActionResult | undefined)?.error) {
      const err = (result as ActionResult).error;
      setError(err);
      toast.error(err || "Authentication failed");
      setPending(false);
    } else {
      toast.success("Signed in successfully! Redirecting...");
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <TextField
        name="email"
        label="Email address"
        type="email"
        placeholder="name@company.com"
        autoComplete="email"
        required
      />
      <TextField
        name="password"
        label="Password"
        type="password"
        placeholder="••••••••"
        autoComplete="current-password"
        required
      />

      <div className="flex items-center justify-end -mt-1">
        <Link
          href="/forgot-password"
          className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
        >
          Forgot password?
        </Link>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300 backdrop-blur-sm"
        >
          {error}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 py-3 px-4 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 hover:from-emerald-400 hover:to-emerald-300 transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Signing in...</span>
          </>
        ) : (
          <>
            <span>Sign in to Workspace</span>
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
    </form>
  );
}
