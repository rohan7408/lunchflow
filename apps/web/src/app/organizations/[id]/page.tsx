"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { TextField } from "@/components/auth/text-field";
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
      <main className="flex min-h-svh items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading...</p>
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
    <main className="min-h-svh bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/organizations"
              className="text-sm font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              &larr; Organizations
            </Link>
            <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              {organization.name}
            </span>
          </div>
          <span className="rounded-full border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
            {roleLabel(role)}
          </span>
        </div>
      </header>

      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-10">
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
    </main>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        {title}
      </h2>
      {children}
    </section>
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
    <Card title="Organization settings">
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
          <button
            type="submit"
            disabled={pending}
            className="self-end rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            {pending ? "Saving..." : "Save changes"}
          </button>
        ) : (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Only the owner can edit organization settings.
          </p>
        )}
      </form>
    </Card>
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
    <Card title="Invite member">
      <form onSubmit={onSubmit} className="flex items-start gap-3">
        <div className="flex-1">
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
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Role</span>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as InviteRole)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10"
          >
            {inviteRoles.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={pending}
          className="mt-6 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Sending..." : "Invite"}
        </button>
      </form>
      {error ? (
        <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </Card>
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
    <Card title="Members">
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {members.map((member) => {
          const canAct = manageable && member.userId !== myUserId && member.role !== "OWNER";
          return (
            <li key={member.id} className="flex items-center justify-between py-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-200 text-sm font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {member.user.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                    {member.user.name}
                    {member.userId === myUserId ? (
                      <span className="ml-2 text-xs text-zinc-400">(you)</span>
                    ) : null}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {member.user.email}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {canAct ? (
                  <>
                    <select
                      value={member.role}
                      disabled={pending === member.userId}
                      onChange={(e) => {
                        setPending(member.userId);
                        void onChangeRole(member.userId, e.target.value as InviteRole);
                        setPending(undefined);
                      }}
                      className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                    >
                      <option value="MANAGER">Manager</option>
                      <option value="EMPLOYEE">Employee</option>
                    </select>
                    <button
                      type="button"
                      disabled={pending === member.userId}
                      onClick={() => {
                        setPending(member.userId);
                        void onRemove(member.userId);
                        setPending(undefined);
                      }}
                      className="rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      Remove
                    </button>
                  </>
                ) : (
                  <span className="rounded-full border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                    {roleLabel(member.role)}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function InvitationsCard({ invitations }: { invitations: Invitation[] }) {
  return (
    <Card title="Invitations">
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {invitations.map((invitation) => (
          <li key={invitation.id} className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                {invitation.email}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {roleLabel(invitation.role)} &middot; invited {formatDate(invitation.createdAt)}
              </p>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                invitation.status === "PENDING"
                  ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
                  : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
              }`}
            >
              {invitation.status === "PENDING"
                ? `Pending (expires ${formatDate(invitation.expiresAt)})`
                : invitation.status.charAt(0) + invitation.status.slice(1).toLowerCase()}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
