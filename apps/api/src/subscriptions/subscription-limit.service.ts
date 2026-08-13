import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const FREE_TIER_LIMITS = {
  MAX_ORGANIZATIONS_PER_USER: 1,
  MAX_PRODUCTS: 20,
  MAX_CUSTOMERS: 20,
  MAX_ORDERS: 20,
  MAX_INVOICES: 20,
};

@Injectable()
export class SubscriptionLimitService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check organization creation limit per user
   */
  async assertCanCreateOrganization(userId: string): Promise<void> {
    const ownedOrgsCount = await this.prisma.organizationMember.count({
      where: {
        userId,
        role: 'OWNER',
        status: 'ACTIVE',
      },
    });

    if (ownedOrgsCount >= FREE_TIER_LIMITS.MAX_ORGANIZATIONS_PER_USER) {
      // Check if user has any PREMIUM organization
      const members = await this.prisma.organizationMember.findMany({
        where: { userId, role: 'OWNER', status: 'ACTIVE' },
        include: { organization: true },
      });
      const hasPremium = members.some((m) => m.organization.plan === 'PREMIUM');

      if (!hasPremium) {
        throw new ForbiddenException(
          `FREE plan allows a maximum of ${FREE_TIER_LIMITS.MAX_ORGANIZATIONS_PER_USER} organization. Upgrade to PREMIUM to create unlimited workspaces.`,
        );
      }
    }
  }

  /**
   * Check product catalog limit for tenant
   */
  async assertCanCreateProduct(
    tenantId: string,
    countToAdd = 1,
  ): Promise<void> {
    const plan = await this.getTenantPlan(tenantId);
    if (plan === 'PREMIUM') return;

    const currentCount = await this.prisma.product.count({
      where: { tenantId, isActive: true },
    });

    if (currentCount + countToAdd > FREE_TIER_LIMITS.MAX_PRODUCTS) {
      throw new ForbiddenException(
        `FREE tier limit reached (${currentCount}/${FREE_TIER_LIMITS.MAX_PRODUCTS} products). Upgrade to PREMIUM for unlimited product catalog access.`,
      );
    }
  }

  /**
   * Check customer directory limit for tenant
   */
  async assertCanCreateCustomer(
    tenantId: string,
    countToAdd = 1,
  ): Promise<void> {
    const plan = await this.getTenantPlan(tenantId);
    if (plan === 'PREMIUM') return;

    const currentCount = await this.prisma.customer.count({
      where: { tenantId },
    });

    if (currentCount + countToAdd > FREE_TIER_LIMITS.MAX_CUSTOMERS) {
      throw new ForbiddenException(
        `FREE tier limit reached (${currentCount}/${FREE_TIER_LIMITS.MAX_CUSTOMERS} customers). Upgrade to PREMIUM for unlimited customer accounts.`,
      );
    }
  }

  /**
   * Check order registry limit for tenant
   */
  async assertCanCreateOrder(tenantId: string): Promise<void> {
    const plan = await this.getTenantPlan(tenantId);
    if (plan === 'PREMIUM') return;

    const currentCount = await this.prisma.order.count({
      where: { tenantId },
    });

    if (currentCount >= FREE_TIER_LIMITS.MAX_ORDERS) {
      throw new ForbiddenException(
        `FREE tier limit reached (${currentCount}/${FREE_TIER_LIMITS.MAX_ORDERS} orders). Upgrade to PREMIUM for unlimited order processing.`,
      );
    }
  }

  /**
   * Check invoice billing limit for tenant
   */
  async assertCanCreateInvoice(tenantId: string): Promise<void> {
    const plan = await this.getTenantPlan(tenantId);
    if (plan === 'PREMIUM') return;

    const currentCount = await this.prisma.invoice.count({
      where: { tenantId },
    });

    if (currentCount >= FREE_TIER_LIMITS.MAX_INVOICES) {
      throw new ForbiddenException(
        `FREE tier limit reached (${currentCount}/${FREE_TIER_LIMITS.MAX_INVOICES} billing records). Upgrade to PREMIUM for unlimited invoicing.`,
      );
    }
  }

  /**
   * Get usage metrics & limits for tenant UI display
   */
  async getTenantUsage(tenantId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, plan: true },
    });

    const [productsCount, customersCount, ordersCount, invoicesCount] =
      await Promise.all([
        this.prisma.product.count({ where: { tenantId } }),
        this.prisma.customer.count({ where: { tenantId } }),
        this.prisma.order.count({ where: { tenantId } }),
        this.prisma.invoice.count({ where: { tenantId } }),
      ]);

    const isFree = organization?.plan !== 'PREMIUM';

    return {
      plan: organization?.plan ?? 'FREE',
      limits: {
        products: isFree ? FREE_TIER_LIMITS.MAX_PRODUCTS : null,
        customers: isFree ? FREE_TIER_LIMITS.MAX_CUSTOMERS : null,
        orders: isFree ? FREE_TIER_LIMITS.MAX_ORDERS : null,
        invoices: isFree ? FREE_TIER_LIMITS.MAX_INVOICES : null,
      },
      usage: {
        products: productsCount,
        customers: customersCount,
        orders: ordersCount,
        invoices: invoicesCount,
      },
    };
  }

  private async getTenantPlan(tenantId: string): Promise<string> {
    const org = await this.prisma.organization.findUnique({
      where: { id: tenantId },
      select: { plan: true },
    });
    return org?.plan ?? 'FREE';
  }
}
