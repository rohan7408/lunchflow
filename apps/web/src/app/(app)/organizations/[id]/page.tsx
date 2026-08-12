"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Save, UserMinus, UserPlus } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  inviteMemberAction,
  loadOrganizationAction,
  removeMemberAction,
  updateMemberRoleAction,
  updateOrganizationAction,
  type OrgActionResult,
} from "@/lib/organizations/actions";
import type {
  Invitation,
  Organization,
  OrganizationMember,
} from "@/lib/organizations/api";
import {
  inviteRoles,
  roleLabel,
  type InviteMemberInput,
  type InviteRole,
  type OrgRole,
} from "@/lib/organizations/schemas";

type Notice = { type: "error" | "success"; text: string } | undefined;

type OrgData = NonNullable<Awaited<ReturnType<typeof loadOrganizationAction>>>;

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function OrganizationPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const [data, setData] = useState<OrgData | undefined>(undefined);
  const [notice, setNotice] = useState<Notice>();

  const reload = useCallback(() => {
    return loadOrganizationAction(id).then((result) => {
      if (!result) {
        router.replace("/organizations");
        return;
      }
      setData(result);
    });
  }, [id, router]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const runMutation = async (
    action: () => Promise<OrgActionResult>,
    success: string,
  ): Promise<OrgActionResult> => {
    const result = await action();
    if (result.ok) {
      setNotice({ type: "success", text: success });
      await reload();
    } else {
      setNotice({ type: "error", text: result.error ?? "Something went wrong" });
    }
    return result;
  };

  if (!data) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </main>
    );
  }

  const { organization, membership, members, invitations } = data;
  const role: OrgRole = membership.role;
  const canEditSettings = role === "OWNER";
  const canInvite = role === "OWNER" || role === "MANAGER";
  const canManageMembers = role === "OWNER";
  const myUserId = membership.userId;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div className="min-w-0">
          <Link
            href="/organizations"
            className="text-sm font-medium text-muted-foreground transition hover:text-foreground"
          >
            &larr; Organizations
          </Link>
          <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight">
            {organization.name}
          </h1>
        </div>
        <Badge variant="outline" className="shrink-0">
          {roleLabel(role)}
        </Badge>
      </div>
      {notice ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === "success"
              ? "border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <SettingsCard
          organization={organization}
          editable={canEditSettings}
          onSave={(input) =>
            runMutation(
              () => updateOrganizationAction(organization.id, input),
              "Organization updated",
            )
          }
        />

        {canInvite ? (
          <InviteCard
            onInvite={(input) =>
              runMutation(
                () => inviteMemberAction(organization.id, input),
                `Invitation sent to ${input.email}`,
              )
            }
          />
        ) : null}
      </div>

      <MembersCard
        members={members}
        myUserId={myUserId}
        manageable={canManageMembers}
        onChangeRole={(userId, role) =>
          runMutation(
            () => updateMemberRoleAction(organization.id, userId, role),
            "Member role updated",
          )
        }
        onRemove={(userId) =>
          runMutation(
            () => removeMemberAction(organization.id, userId),
            "Member removed",
          )
        }
      />

      {invitations.length > 0 ? <InvitationsCard invitations={invitations} /> : null}
    </div>
  );
}

function CardSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="bg-gradient-to-b from-card to-secondary/40 dark:to-secondary/30">
      <CardHeader>
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function SettingsCard({
  organization,
  editable,
  onSave,
}: {
  organization: Organization;
  editable: boolean;
  onSave: (input: { name: string; slug: string }) => Promise<OrgActionResult>;
}) {
  const [name, setName] = useState(organization.name);
  const [slug, setSlug] = useState(organization.slug);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const result = await onSave({ name, slug });
    if (result.ok) {
      setName(name.trim());
      setSlug(slug.trim());
    }
    setPending(false);
  }

  return (
    <CardSection title="Organization settings">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <TextField
          name="name"
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={!editable}
          required
        />
        <TextField
          name="slug"
          label="Slug"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          disabled={!editable}
        />
        {editable ? (
          <Button type="submit" disabled={pending} className="self-end">
            <Save />
            {pending ? "Saving..." : "Save changes"}
          </Button>
        ) : (
          <p className="text-xs text-muted-foreground">
            Only the owner can edit organization settings.
          </p>
        )}
      </form>
    </CardSection>
  );
}

function InviteCard({
  onInvite,
}: {
  onInvite: (input: InviteMemberInput) => Promise<OrgActionResult>;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("EMPLOYEE");
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const result = await onInvite({ email, role });
    if (result.ok) {
      setEmail("");
    } else {
      setError(result.error);
    }
    setPending(false);
  }

  return (
    <CardSection title="Invite member">
      <form
        onSubmit={onSubmit}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="min-w-0 flex-1">
          <TextField
            name="invite-email"
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@company.com"
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-foreground">Role</span>
          <Select value={role} onValueChange={(value) => setRole(value as InviteRole)}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {inviteRoles.map((r) => (
                <SelectItem key={r} value={r}>
                  {roleLabel(r)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={pending}>
          <UserPlus />
          {pending ? "Sending..." : "Invite"}
        </Button>
      </form>
      {error ? (
        <p className="mt-3 text-sm text-destructive">{error}</p>
      ) : null}
    </CardSection>
  );
}

function MembersCard({
  members,
  myUserId,
  manageable,
  onChangeRole,
  onRemove,
}: {
  members: OrganizationMember[];
  myUserId: string;
  manageable: boolean;
  onChangeRole: (userId: string, role: InviteRole) => Promise<OrgActionResult>;
  onRemove: (userId: string) => Promise<OrgActionResult>;
}) {
  const [pending, setPending] = useState<string | undefined>();

  return (
    <CardSection title="Members">
      <ul className="divide-y divide-border">
        {members.map((member) => {
          const canAct = manageable && member.userId !== myUserId && member.role !== "OWNER";
          return (
            <li
              key={member.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-zinc-500 to-zinc-700 text-sm font-semibold text-white dark:from-zinc-300 dark:to-zinc-500 dark:text-zinc-900">
                  {member.user.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {member.user.name}
                    {member.userId === myUserId ? (
                      <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {member.user.email}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {canAct ? (
                  <>
                    <Select
                      value={member.role}
                      disabled={pending === member.userId}
                      onValueChange={(value) => {
                        setPending(member.userId);
                        void onChangeRole(member.userId, value as InviteRole);
                        setPending(undefined);
                      }}
                    >
                      <SelectTrigger className="h-7 px-2 text-xs" aria-label="Member role">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MANAGER">Manager</SelectItem>
                        <SelectItem value="EMPLOYEE">Employee</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={pending === member.userId}
                      onClick={() => {
                        setPending(member.userId);
                        void onRemove(member.userId);
                        setPending(undefined);
                      }}
                    >
                      <UserMinus />
                      Remove
                    </Button>
                  </>
                ) : (
                  <Badge variant="outline">{roleLabel(member.role)}</Badge>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </CardSection>
  );
}

function InvitationsCard({ invitations }: { invitations: Invitation[] }) {
  return (
    <CardSection title="Invitations">
      <ul className="divide-y divide-border">
        {invitations.map((invitation) => (
          <li
            key={invitation.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {invitation.email}
              </p>
              <p className="text-xs text-muted-foreground">
                {roleLabel(invitation.role)} &middot; invited {formatDate(invitation.createdAt)}
              </p>
            </div>
            <Badge
              variant="outline"
              className={
                invitation.status === "PENDING"
                  ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
                  : ""
              }
            >
              {invitation.status === "PENDING"
                ? `Pending (expires ${formatDate(invitation.expiresAt)})`
                : invitation.status.charAt(0) + invitation.status.slice(1).toLowerCase()}
            </Badge>
          </li>
        ))}
      </ul>
    </CardSection>
  );
}
