"use server";

import { getDashboardOverviewRequest } from "./api";

export async function loadDashboardOverviewAction() {
  return getDashboardOverviewRequest();
}
