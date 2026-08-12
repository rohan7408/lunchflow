"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRightLeft, Building2, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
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
      <main className="flex min-h-svh items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </main>
    );
  }

  if (orgs === null) {
    return null;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Organizations
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Workspaces you belong to
          </p>
        </div>
        <Button asChild>
          <Link href="/organizations/new">
            <Plus />
            Create organization
          </Link>
        </Button>
      </div>

      {orgs.length === 0 ? (
        <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <Building2 className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              You don&apos;t belong to any organization yet.
            </p>
            <Button asChild>
              <Link href="/organizations/new">
                <Plus />
                Create your first organization
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {orgs.map(({ organization, role }) => {
            const isActive = organization.id === activeOrgId;
            return (
              <li
                key={organization.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-border bg-gradient-to-b from-card to-secondary/40 px-6 py-4 shadow-sm transition hover:shadow dark:to-secondary/30"
              >
                <Link
                  href={`/organizations/${organization.id}`}
                  className="min-w-0"
                >
                  <p className="font-medium">{organization.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {organization.slug}
                  </p>
                </Link>
                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  <Badge variant="outline">{roleLabel(role)}</Badge>
                  {isActive ? (
                    <Badge className="bg-green-100 text-green-700 hover:bg-green-100 dark:bg-green-950 dark:text-green-300">
                      Active
                    </Badge>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={switching === organization.id}
                      onClick={() => void makeActive(organization.id)}
                    >
                      <ArrowRightLeft />
                      {switching === organization.id
                        ? "Switching..."
                        : "Make active"}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
