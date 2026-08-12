import { Injectable } from '@nestjs/common';
import { roundToCents } from '@launchflow/shared';

import {
  InvoiceStatus,
  OrderStatus,
  PaymentStatus,
  Prisma,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisCacheService } from '../redis/redis-cache.service';

const OVERVIEW_CACHE_TTL_SECONDS = 60;

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: RedisCacheService,
  ) {}

  async overview(tenantId: string) {
    const cacheKey = this.cache.key(tenantId, 'dashboard', 'overview');
    return this.cache.getOrSet(cacheKey, OVERVIEW_CACHE_TTL_SECONDS, async () =>
      this.computeOverview(tenantId),
    );
  }

  private async computeOverview(tenantId: string) {
    const monthStart = startOfMonth(new Date());
    const since = startOfDay(addDays(new Date(), -13));

    const [
      revenueAgg,
      thisMonthAgg,
      invoiceGroups,
      orderGroups,
      topProductGroups,
      recentOrders,
      recentPayments,
    ] = await this.prisma.$transaction([
      this.prisma.payment.aggregate({
        where: { tenantId, status: PaymentStatus.SUCCEEDED },
        _sum: { amount: true },
      }),
      this.prisma.payment.aggregate({
        where: {
          tenantId,
          status: PaymentStatus.SUCCEEDED,
          paidAt: { gte: monthStart },
        },
        _sum: { amount: true },
      }),
      this.prisma.invoice.groupBy({
        by: ['status'],
        where: {
          tenantId,
          status: { in: [InvoiceStatus.SENT, InvoiceStatus.OVERDUE] },
        },
        orderBy: { status: 'asc' },
        _count: { _all: true },
        _sum: { total: true },
      }),
      this.prisma.order.groupBy({
        by: ['status'],
        where: { tenantId },
        orderBy: { status: 'asc' },
        _count: { _all: true },
      }),
      this.prisma.orderItem.groupBy({
        by: ['productId', 'productName'],
        where: { tenantId, order: { status: { not: OrderStatus.CANCELLED } } },
        _sum: { quantity: true, lineTotal: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5,
      }),
      this.prisma.order.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          number: true,
          status: true,
          total: true,
          createdAt: true,
          customer: { select: { id: true, name: true } },
        },
      }),
      this.prisma.payment.findMany({
        where: {
          tenantId,
          status: PaymentStatus.SUCCEEDED,
          createdAt: { gte: since },
        },
        select: { amount: true, createdAt: true, paidAt: true },
      }),
    ]);

    const typedInvoiceGroups = invoiceGroups as {
      status: InvoiceStatus;
      _count: { _all: number };
      _sum: { total: Prisma.Decimal | null };
    }[];
    const typedOrderGroups = orderGroups as {
      status: OrderStatus;
      _count: { _all: number };
    }[];
    const typedTopProductGroups = topProductGroups as {
      productId: string | null;
      productName: string;
      _sum: { quantity: number | null; lineTotal: Prisma.Decimal | null };
    }[];

    const byStatus: Record<string, number> = {};
    for (const status of Object.values(OrderStatus)) {
      byStatus[status] = 0;
    }
    for (const group of typedOrderGroups) {
      byStatus[group.status] = group._count._all;
    }

    const openCount = typedInvoiceGroups.reduce(
      (sum, group) => sum + group._count._all,
      0,
    );
    const outstanding = roundToCents(
      typedInvoiceGroups.reduce(
        (sum, group) => sum + (group._sum.total?.toNumber() ?? 0),
        0,
      ),
    );

    return {
      revenue: {
        total: revenueAgg._sum.amount?.toNumber() ?? 0,
        thisMonth: thisMonthAgg._sum.amount?.toNumber() ?? 0,
      },
      invoices: { openCount, outstanding },
      orders: {
        total: typedOrderGroups.reduce(
          (sum, group) => sum + group._count._all,
          0,
        ),
        byStatus,
      },
      topProducts: typedTopProductGroups.map((group) => ({
        productId: group.productId,
        productName: group.productName,
        quantity: group._sum.quantity ?? 0,
        revenue: roundToCents(group._sum.lineTotal?.toNumber() ?? 0),
      })),
      recentOrders: recentOrders.map((order) => ({
        id: order.id,
        number: order.number,
        status: order.status,
        total: order.total.toNumber(),
        createdAt: order.createdAt,
        customer: order.customer,
      })),
      revenueByDay: buildDailySeries(recentPayments),
    };
  }
}

function buildDailySeries(
  payments: { amount: Prisma.Decimal; createdAt: Date; paidAt: Date | null }[],
): { date: string; total: number }[] {
  const totals = new Map<string, number>();
  for (const payment of payments) {
    const key = toDateKey(payment.paidAt ?? payment.createdAt);
    totals.set(
      key,
      roundToCents((totals.get(key) ?? 0) + payment.amount.toNumber()),
    );
  }

  const series: { date: string; total: number }[] = [];
  const today = startOfDay(new Date());
  for (let i = 13; i >= 0; i -= 1) {
    const day = addDays(today, -i);
    const key = toDateKey(day);
    series.push({ date: key, total: totals.get(key) ?? 0 });
  }
  return series;
}

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}
