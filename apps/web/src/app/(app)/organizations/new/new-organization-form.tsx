"use client";

import { useState } from "react";
import { Building2 } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { Button } from "@/components/ui/button";
import {
  createOrganizationAction,
  type OrgActionResult,
} from "@/lib/organizations/actions";
import type { CreateOrganizationInput } from "@/lib/organizations/schemas";

export function NewOrganizationForm() {
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);

    const formData = new FormData(event.currentTarget);
    const input: CreateOrganizationInput = {
      name: String(formData.get("name") ?? ""),
      slug: String(formData.get("slug") ?? ""),
    };

    const result = await createOrganizationAction(input);
    if ((result as OrgActionResult | undefined)?.error) {
      setError((result as OrgActionResult).error);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <TextField
        name="name"
        label="Organization name"
        placeholder="Acme Cafe"
        autoComplete="organization"
        required
      />
      <TextField
        name="slug"
        label="Slug (optional)"
        placeholder="acme-cafe"
        autoComplete="off"
      />

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        <Building2 />
        {pending ? "Creating..." : "Create organization"}
      </Button>
    </form>
  );
}
