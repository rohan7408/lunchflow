"use server";

import { contactDeveloperRequest, getTenantUsageRequest } from "./api";

export async function getTenantUsageAction() {
  return getTenantUsageRequest();
}

export async function contactDeveloperAction(requestedPlan = "PREMIUM", message?: string) {
  return contactDeveloperRequest(requestedPlan, message);
}
