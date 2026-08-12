"use server";

import {
  getAdminStatsRequest,
  getAdminTenantsRequest,
  getAdminUsersRequest,
  updateTenantPlanRequest,
} from "./api";

export async function loadAdminStatsAction() {
  return getAdminStatsRequest();
}

export async function loadAdminTenantsAction() {
  return getAdminTenantsRequest();
}

export async function loadAdminUsersAction() {
  return getAdminUsersRequest();
}

export async function updateTenantPlanAction(tenantId: string, plan: "FREE" | "PREMIUM") {
  return updateTenantPlanRequest(tenantId, plan);
}
