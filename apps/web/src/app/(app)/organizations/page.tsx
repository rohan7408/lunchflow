"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRightLeft, Building2, Plus, CheckCircle2 } from "lucide-react";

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
        <p className="text-sm text-muted-foreground">Loading workspaces...</p>
      </main>
    );
  }

  if (orgs === null) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3.5">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-extrabold tracking-tight">
            Organizations & Workspaces
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
            Manage your company workspaces, team members, and permissions
          </p>
        </div>
        <Button asChild variant="indigo" className="font-semibold">
          <Link href="/organizations/new">
            <Plus className="h-4 w-4 mr-1" />
            Create Workspace
          </Link>
        </Button>
      </div>

      {orgs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-12 text-center">
            <Building2 className="h-12 w-12 text-indigo-500/50 mb-2" />
            <h3 className="font-heading text-lg font-bold">No Workspaces Found</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              You don&apos;t belong to any organization yet. Create your first workspace to start managing orders and lunch slips.
            </p>
            <Button asChild variant="indigo" className="mt-4">
              <Link href="/organizations/new">
                <Plus className="h-4 w-4 mr-1" />
                Create your first organization
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {orgs.map(({ organization, role }) => {
            const isActive = organization.id === activeOrgId;
            return (
              <div
                key={organization.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-border bg-card/60 shadow-xs hover:border-indigo-500/30 transition-all"
              >
                <Link
                  href={`/organizations/${organization.id}`}
                  className="min-w-0 flex items-center gap-3 group"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-emerald-500 text-white font-bold font-heading text-lg shadow-sm">
                    {organization.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-heading text-base font-bold text-foreground group-hover:text-primary transition-colors">
                      {organization.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      slug: {organization.slug}
                    </p>
                  </div>
                </Link>

                <div className="flex flex-wrap items-center gap-3">
                  <Badge variant="indigo" className="text-xs font-semibold">
                    {roleLabel(role)}
                  </Badge>

                  {isActive ? (
                    <Badge variant="emerald" className="text-xs px-3 py-1 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Active Workspace
                    </Badge>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={switching === organization.id}
                      onClick={() => void makeActive(organization.id)}
                      className="gap-1.5 text-xs"
                    >
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                      {switching === organization.id
                        ? "Switching..."
                        : "Make Active"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
