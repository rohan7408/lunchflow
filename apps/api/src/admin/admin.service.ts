import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from '../auth/password.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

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

  async createTenant(dto: {
    name: string;
    slug?: string;
    plan?: string;
    ownerId?: string;
  }) {
    let slug =
      dto.slug ||
      dto.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    const existing = await this.prisma.organization.findUnique({
      where: { slug },
    });
    if (existing) {
      slug = `${slug}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const org = await this.prisma.organization.create({
      data: {
        name: dto.name,
        slug,
        plan: dto.plan ?? 'FREE',
      },
    });

    if (dto.ownerId) {
      const user = await this.prisma.user.findUnique({
        where: { id: dto.ownerId },
      });
      if (user) {
        await this.prisma.organizationMember.create({
          data: {
            organizationId: org.id,
            userId: user.id,
            role: 'OWNER',
            status: 'ACTIVE',
          },
        });
      }
    }

    return org;
  }

  async updateTenant(
    tenantId: string,
    dto: { name?: string; slug?: string; plan?: string; isActive?: boolean },
  ) {
    const org = await this.prisma.organization.findUnique({
      where: { id: tenantId },
    });
    if (!org) {
      throw new NotFoundException('Tenant organization not found');
    }

    const updated = await this.prisma.organization.update({
      where: { id: tenantId },
      data: {
        name: dto.name ?? org.name,
        slug: dto.slug ?? org.slug,
        plan: dto.plan ?? org.plan,
        isActive: dto.isActive ?? org.isActive,
      },
    });

    return updated;
  }

  async updateTenantPlan(tenantId: string, plan: 'FREE' | 'PREMIUM') {
    return this.updateTenant(tenantId, { plan });
  }

  async deleteTenant(tenantId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: tenantId },
    });
    if (!org) {
      throw new NotFoundException('Tenant organization not found');
    }

    // Soft deactivate or delete
    await this.prisma.organization.update({
      where: { id: tenantId },
      data: { isActive: false },
    });

    return { ok: true, message: `Tenant ${org.name} deactivated successfully` };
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

  async createUser(dto: {
    name: string;
    email: string;
    password?: string;
    isPlatformAdmin?: boolean;
    isEmailVerified?: boolean;
  }) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (existing) {
      throw new ConflictException('User with this email already exists');
    }

    const passwordHash = await this.passwordService.hash(
      dto.password ?? 'Password123!',
    );

    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email.toLowerCase(),
        passwordHash,
        isPlatformAdmin: dto.isPlatformAdmin ?? false,
        isEmailVerified: dto.isEmailVerified ?? true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        isEmailVerified: true,
        isPlatformAdmin: true,
        createdAt: true,
      },
    });

    return user;
  }

  async updateUser(
    userId: string,
    dto: {
      name?: string;
      email?: string;
      isPlatformAdmin?: boolean;
      isEmailVerified?: boolean;
    },
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new NotFoundException('User account not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        name: dto.name ?? user.name,
        email: dto.email ? dto.email.toLowerCase() : user.email,
        isPlatformAdmin: dto.isPlatformAdmin ?? user.isPlatformAdmin,
        isEmailVerified: dto.isEmailVerified ?? user.isEmailVerified,
      },
      select: {
        id: true,
        name: true,
        email: true,
        isEmailVerified: true,
        isPlatformAdmin: true,
        createdAt: true,
      },
    });

    return updated;
  }

  async deleteUser(currentAdminId: string, targetUserId: string) {
    if (currentAdminId === targetUserId) {
      throw new BadRequestException(
        'You cannot delete your own Super Admin account.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });
    if (!user) {
      throw new NotFoundException('User account not found');
    }

    await this.prisma.organizationMember.deleteMany({
      where: { userId: targetUserId },
    });
    await this.prisma.user.delete({
      where: { id: targetUserId },
    });

    return { ok: true, message: `User ${user.email} deleted successfully` };
  }
}
