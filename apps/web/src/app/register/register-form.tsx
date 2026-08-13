"use client";

import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { registerAction, type ActionResult } from "@/lib/auth/actions";
import type { RegisterInput } from "@/lib/auth/schemas";
import { getNextParam } from "@/lib/auth/use-next-param";
import { TextField } from "@/components/auth/text-field";

export function RegisterForm() {
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);

    const formData = new FormData(event.currentTarget);
    const input: RegisterInput = {
      email: String(formData.get("email") ?? ""),
      name: String(formData.get("name") ?? ""),
      password: String(formData.get("password") ?? ""),
    };

    const result = await registerAction(input, getNextParam());
    if ((result as ActionResult | undefined)?.error) {
      const err = (result as ActionResult).error;
      setError(err);
      toast.error(err || "Account creation failed");
      setPending(false);
    } else {
      toast.success("Account created successfully! Setting up your workspace...");
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <TextField
        name="name"
        label="Full name"
        autoComplete="name"
        placeholder="Jane Doe"
        required
      />
      <TextField
        name="email"
        label="Work email"
        type="email"
        placeholder="name@company.com"
        autoComplete="email"
        required
      />
      <TextField
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        required
      />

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
            <span>Creating account...</span>
          </>
        ) : (
          <>
            <span>Create Workspace Account</span>
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
    </form>
  );
}
