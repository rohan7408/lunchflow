"use server";

import { redirect } from "next/navigation";

import { switchTenantAction } from "../auth/actions";
import {
  acceptInvitationRequest,
  createOrganizationRequest,
  getOrganizationRequest,
  inviteMemberRequest,
  listInvitationsRequest,
  listMembersRequest,
  listOrganizationsRequest,
  removeMemberRequest,
  updateMemberRoleRequest,
  updateOrganizationRequest,
} from "./api";
import {
  createOrganizationSchema,
  inviteMemberSchema,
  updateOrganizationSchema,
  type CreateOrganizationInput,
  type InviteMemberInput,
  type InviteRole,
  type UpdateOrganizationInput,
} from "./schemas";

export type OrgActionResult = { error?: string; ok?: boolean };

function firstError(error: { issues?: { message: string }[] }): string {
  return error.issues?.[0]?.message ?? "Please check the form and try again.";
}

function errorText(result: { ok: false; error: string; status: number }): string {
  if (result.status === 403) {
    return "You don't have permission to do that.";
  }
  return result.error;
}

export async function createOrganizationAction(
  input: CreateOrganizationInput,
): Promise<OrgActionResult> {
  const parsed = createOrganizationSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  const result = await createOrganizationRequest(parsed.data);
  if (!result.ok) {
    return { error: errorText(result) };
  }

  await switchTenantAction(result.organization.id);
  redirect(`/organizations/${result.organization.id}`);
}

export async function updateOrganizationAction(
  id: string,
  input: UpdateOrganizationInput,
): Promise<OrgActionResult> {
  const parsed = updateOrganizationSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  const result = await updateOrganizationRequest(id, parsed.data);
  if (!result.ok) {
    return { error: errorText(result) };
  }
  return { ok: true };
}

export async function inviteMemberAction(
  id: string,
  input: InviteMemberInput,
): Promise<OrgActionResult> {
  const parsed = inviteMemberSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  const result = await inviteMemberRequest(id, parsed.data);
  if (!result.ok) {
    return { error: errorText(result) };
  }
  return { ok: true };
}

export async function updateMemberRoleAction(
  id: string,
  memberUserId: string,
  role: InviteRole,
): Promise<OrgActionResult> {
  const result = await updateMemberRoleRequest(id, memberUserId, role);
  if (!result.ok) {
    return { error: errorText(result) };
  }
  return { ok: true };
}

export async function removeMemberAction(
  id: string,
  memberUserId: string,
): Promise<OrgActionResult> {
  const result = await removeMemberRequest(id, memberUserId);
  if (!result.ok) {
    return { error: errorText(result) };
  }
  return { ok: true };
}

export async function acceptInvitationAction(
  token: string,
): Promise<OrgActionResult & { orgId?: string }> {
  const result = await acceptInvitationRequest(token);
  if (!result.ok) {
    return { error: errorText(result) };
  }

  await switchTenantAction(result.data.organization.id);
  redirect(`/organizations/${result.data.organization.id}`);
}

export async function loadOrganizationAction(id: string) {
  const [detail, members, invitations] = await Promise.all([
    getOrganizationRequest(id),
    listMembersRequest(id),
    listInvitationsRequest(id),
  ]);
  if (!detail || !members) {
    return null;
  }
  return {
    organization: detail.organization,
    membership: detail.membership,
    members,
    invitations: invitations ?? [],
  };
}

export async function loadOrganizationsAction() {
  return listOrganizationsRequest();
}
