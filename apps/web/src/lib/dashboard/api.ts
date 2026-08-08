import "server-only";

import { authedRequestDetailed } from "../auth/api-client";

export interface DashboardOverview {
  revenue: { total: number; thisMonth: number };
  invoices: { openCount: number; outstanding: number };
  orders: { total: number; byStatus: Record<string, number> };
  topProducts: {
    productId: string | null;
    productName: string;
    quantity: number;
    revenue: number;
  }[];
  recentOrders: {
    id: string;
    number: string;
    status: string;
    total: number;
    createdAt: string;
    customer: { id: string; name: string };
  }[];
  revenueByDay: { date: string; total: number }[];
}

export async function getDashboardOverviewRequest() {
  const result = await authedRequestDetailed<DashboardOverview>(
    "/dashboard/overview",
    { method: "GET" },
  );
  if (!result.ok) {
    return null;
  }
  return result.data;
}
