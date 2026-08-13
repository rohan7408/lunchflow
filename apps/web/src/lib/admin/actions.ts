"use server";

import {
  createTenantRequest,
  createUserRequest,
  deleteTenantRequest,
  deleteUserRequest,
  getAdminStatsRequest,
  getAdminTenantsRequest,
  getAdminUsersRequest,
  updateTenantPlanRequest,
  updateTenantRequest,
  updateUserRequest,
} from "./api";

export async function loadAdminStatsAction() {
  return getAdminStatsRequest();
}

export async function loadAdminTenantsAction() {
  return getAdminTenantsRequest();
}

export async function createTenantAction(input: {
  name: string;
  slug?: string;
  plan?: string;
  ownerId?: string;
}) {
  return createTenantRequest(input);
}

export async function updateTenantAction(
  tenantId: string,
  input: { name?: string; slug?: string; plan?: string; isActive?: boolean },
) {
  return updateTenantRequest(tenantId, input);
}

export async function deleteTenantAction(tenantId: string) {
  return deleteTenantRequest(tenantId);
}

export async function updateTenantPlanAction(tenantId: string, plan: "FREE" | "PREMIUM") {
  return updateTenantPlanRequest(tenantId, plan);
}

export async function loadAdminUsersAction() {
  return getAdminUsersRequest();
}

export async function createUserAction(input: {
  name: string;
  email: string;
  password?: string;
  isPlatformAdmin?: boolean;
  isEmailVerified?: boolean;
}) {
  return createUserRequest(input);
}

export async function updateUserAction(
  userId: string,
  input: {
    name?: string;
    email?: string;
    isPlatformAdmin?: boolean;
    isEmailVerified?: boolean;
  },
) {
  return updateUserRequest(userId, input);
}

export async function deleteUserAction(userId: string) {
  return deleteUserRequest(userId);
}
