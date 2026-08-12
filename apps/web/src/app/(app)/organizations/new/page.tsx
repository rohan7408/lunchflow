import type { Metadata } from "next";

import { Card, CardContent } from "@/components/ui/card";

import { NewOrganizationForm } from "./new-organization-form";

export const metadata: Metadata = {
  title: "Create organization | LaunchFlow",
};

export default function NewOrganizationPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Create your organization
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          You&apos;ll become the owner
        </p>
      </div>
      <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
        <CardContent className="p-6">
          <NewOrganizationForm />
        </CardContent>
      </Card>
    </div>
  );
}
