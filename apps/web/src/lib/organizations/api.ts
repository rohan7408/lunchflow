import "server-only";

import { authedRequestDetailed } from "../auth/api-client";
import type { InviteRole, OrgRole } from "./schemas";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationMembership {
  id: string;
  organizationId: string;
  userId: string;
  role: OrgRole;
  status: "ACTIVE" | "PENDING";
  createdAt: string;
}

export interface OrganizationMember {
  id: string;
  userId: string;
  role: OrgRole;
  status: "ACTIVE" | "PENDING";
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    isEmailVerified: boolean;
  };
}

export interface Invitation {
  id: string;
  email: string;
  role: OrgRole;
  status: "PENDING" | "ACCEPTED" | "REVOKED";
  createdAt: string;
  expiresAt: string;
}

export interface OrgListItem {
  organization: Organization;
  role: OrgRole;
  status: "ACTIVE" | "PENDING";
}

export interface OrganizationDetail {
  organization: Organization;
  membership: OrganizationMembership;
}

export async function createOrganizationRequest(input: {
  name: string;
  slug?: string;
}): Promise<
  | { ok: true; organization: Organization }
  | { ok: false; error: string; status: number }
> {
  const result = await authedRequestDetailed<{ organization: Organization }>(
    "/organizations",
    { method: "POST", body: JSON.stringify(input) },
  );
  if (!result.ok) {
    return result;
  }
  return { ok: true, organization: result.data.organization };
}

export async function listOrganizationsRequest() {
  const result = await authedRequestDetailed<OrgListItem[]>("/organizations", {
    method: "GET",
  });
  if (!result.ok) {
    return null;
  }
  return result.data;
}

export async function getOrganizationRequest(id: string) {
  const result = await authedRequestDetailed<OrganizationDetail>(
    `/organizations/${id}`,
    { method: "GET" },
  );
  if (!result.ok) {
    return null;
  }
  return result.data;
}

export async function updateOrganizationRequest(
  id: string,
  input: { name: string; slug: string },
) {
  return authedRequestDetailed<{ organization: Organization }>(
    `/organizations/${id}`,
    { method: "PATCH", body: JSON.stringify(input) },
  );
}

export async function listMembersRequest(id: string) {
  const result = await authedRequestDetailed<OrganizationMember[]>(
    `/organizations/${id}/members`,
    { method: "GET" },
  );
  if (!result.ok) {
    return null;
  }
  return result.data;
}

export async function listInvitationsRequest(id: string) {
  const result = await authedRequestDetailed<Invitation[]>(
    `/organizations/${id}/invitations`,
    { method: "GET" },
  );
  if (!result.ok) {
    return null;
  }
  return result.data;
}

export async function inviteMemberRequest(
  id: string,
  input: { email: string; role: InviteRole },
) {
  return authedRequestDetailed<{ invitation: Invitation }>(
    `/organizations/${id}/invitations`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export async function updateMemberRoleRequest(
  id: string,
  memberUserId: string,
  role: InviteRole,
) {
  return authedRequestDetailed<{ member: { role: OrgRole } }>(
    `/organizations/${id}/members/${memberUserId}`,
    { method: "PATCH", body: JSON.stringify({ role }) },
  );
}

export async function removeMemberRequest(id: string, memberUserId: string) {
  const result = await authedRequestDetailed<unknown>(
    `/organizations/${id}/members/${memberUserId}`,
    { method: "DELETE" },
  );
  if (result.ok || result.status === 204) {
    return { ok: true as const };
  }
  return result;
}

export async function acceptInvitationRequest(token: string) {
  return authedRequestDetailed<{
    organization: Organization;
    membership: OrganizationMembership;
  }>("/invitations/accept", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}
