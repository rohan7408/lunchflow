import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getPlatformStats() {
    const [
      totalUsers,
      totalOrganizations,
      totalProducts,
      totalOrders,
      totalInvoices,
      totalPaymentsAgg,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.organization.count(),
      this.prisma.product.count(),
      this.prisma.order.count(),
      this.prisma.invoice.count(),
      this.prisma.payment.aggregate({
        where: { status: 'SUCCEEDED' },
        _sum: { amount: true },
      }),
    ]);

    const premiumOrgs = await this.prisma.organization.count({
      where: { plan: 'PREMIUM' },
    });

    return {
      users: totalUsers,
      organizations: totalOrganizations,
      premiumOrganizations: premiumOrgs,
      freeOrganizations: totalOrganizations - premiumOrgs,
      products: totalProducts,
      orders: totalOrders,
      invoices: totalInvoices,
      grossRevenue: totalPaymentsAgg._sum.amount?.toNumber() ?? 0,
    };
  }

  async getAllTenants() {
    const orgs = await this.prisma.organization.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        members: {
          where: { role: 'OWNER', status: 'ACTIVE' },
          include: { user: { select: { id: true, name: true, email: true } } },
        },
        _count: {
          select: {
            products: true,
            customers: true,
            orders: true,
            invoices: true,
            members: true,
          },
        },
      },
    });

    return orgs.map((org) => {
      const owner = org.members[0]?.user ?? null;
      const isFree = org.plan !== 'PREMIUM';

      return {
        id: org.id,
        name: org.name,
        slug: org.slug,
        plan: org.plan,
        isActive: org.isActive,
        createdAt: org.createdAt,
        owner,
        counts: {
          members: org._count.members,
          products: org._count.products,
          customers: org._count.customers,
          orders: org._count.orders,
          invoices: org._count.invoices,
        },
        limits: {
          products: isFree ? 20 : 'Unlimited',
          customers: isFree ? 20 : 'Unlimited',
          orders: isFree ? 20 : 'Unlimited',
          invoices: isFree ? 20 : 'Unlimited',
        },
      };
    });
  }

  async getAllUsers() {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        isEmailVerified: true,
        isPlatformAdmin: true,
        createdAt: true,
        memberships: {
          select: {
            role: true,
            organization: { select: { id: true, name: true, plan: true } },
          },
        },
      },
    });

    return users;
  }

  async updateTenantPlan(tenantId: string, plan: 'FREE' | 'PREMIUM') {
    const org = await this.prisma.organization.findUnique({
      where: { id: tenantId },
    });
    if (!org) {
      throw new NotFoundException('Organization tenant not found');
    }

    const updated = await this.prisma.organization.update({
      where: { id: tenantId },
      data: { plan },
    });

    // Also update/upsert Subscription record
    await this.prisma.subscription
      .upsert({
        where: { id: tenantId },
        update: { plan },
        create: { tenantId: updated.id, plan, status: 'ACTIVE' },
      })
      .catch(() => {
        // ignore subscription table conflict if tenantId index differs
      });

    return { ok: true, id: updated.id, name: updated.name, plan: updated.plan };
  }
}
