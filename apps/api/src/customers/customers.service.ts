import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { buildPagination } from '@launchflow/shared';

import { Customer, Prisma, UserRole } from '../generated/prisma/client';
import { OrganizationsService } from '../organizations/organizations.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisCacheService } from '../redis/redis-cache.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { CustomerSort, QueryCustomersDto } from './dto/query-customers.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

const LIST_CACHE_TTL_SECONDS = 30;

import { SubscriptionLimitService } from '../subscriptions/subscription-limit.service';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
    private readonly cache: RedisCacheService,
    private readonly subscriptionLimits: SubscriptionLimitService,
  ) {}

  async create(tenantId: string, userId: string, dto: CreateCustomerDto) {
    await this.requireManage(tenantId, userId);
    await this.subscriptionLimits.assertCanCreateCustomer(tenantId, 1);

    const customer = await this.prisma.customer.create({
      data: {
        tenantId,
        name: dto.name,
        email: dto.email,
        phone: dto.phone,
        address: dto.address,
        notes: dto.notes,
      },
    });

    await this.cache.invalidateTenant(tenantId);
    return { customer: this.toPublic(customer) };
  }

  async bulkCreate(
    tenantId: string,
    userId: string,
    items: CreateCustomerDto[],
  ) {
    await this.requireManage(tenantId, userId);
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException(
        'No customer items provided for bulk creation',
      );
    }
    await this.subscriptionLimits.assertCanCreateCustomer(
      tenantId,
      items.length,
    );

    const created = await this.prisma.$transaction(
      items.map((dto) =>
        this.prisma.customer.create({
          data: {
            tenantId,
            name: dto.name,
            email: dto.email,
            phone: dto.phone,
            address: dto.address,
            notes: dto.notes,
          },
        }),
      ),
    );

    await this.cache.invalidateTenant(tenantId);
    return {
      count: created.length,
      customers: created.map((c) => this.toPublic(c)),
    };
  }

  async list(tenantId: string, query: QueryCustomersDto) {
    const cacheKey = this.cache.key(
      tenantId,
      'customers',
      JSON.stringify(query),
    );
    return this.cache.getOrSet(cacheKey, LIST_CACHE_TTL_SECONDS, async () => {
      const where: Prisma.CustomerWhereInput = { tenantId };
      if (query.search) {
        where.OR = [
          { name: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      const skip = (query.page - 1) * query.limit;
      const [customers, total] = await this.prisma.$transaction([
        this.prisma.customer.findMany({
          where,
          orderBy: customerOrderBy(query.sort),
          skip,
          take: query.limit,
        }),
        this.prisma.customer.count({ where }),
      ]);

      return buildPagination(
        customers.map((customer) => this.toPublic(customer)),
        total,
        query.page,
        query.limit,
      );
    });
  }

  async findOne(tenantId: string, customerId: string) {
    const customer = await this.getOwned(tenantId, customerId);
    return { customer: this.toPublic(customer) };
  }

  async update(
    tenantId: string,
    userId: string,
    customerId: string,
    dto: UpdateCustomerDto,
  ) {
    await this.requireManage(tenantId, userId);
    const customer = await this.getOwned(tenantId, customerId);

    const data: Prisma.CustomerUncheckedUpdateInput = {};
    if (dto.name !== undefined) {
      data.name = dto.name;
    }
    if ('email' in dto) {
      data.email = dto.email ?? null;
    }
    if ('phone' in dto) {
      data.phone = dto.phone ?? null;
    }
    if ('address' in dto) {
      data.address = dto.address ?? null;
    }
    if ('notes' in dto) {
      data.notes = dto.notes ?? null;
    }

    const updated = await this.prisma.customer.update({
      where: { id: customer.id },
      data,
    });

    await this.cache.invalidateTenant(tenantId);
    return { customer: this.toPublic(updated) };
  }

  async remove(tenantId: string, userId: string, customerId: string) {
    await this.requireManage(tenantId, userId);
    const customer = await this.getOwned(tenantId, customerId);

    await this.prisma.customer.delete({ where: { id: customer.id } });
    await this.cache.invalidateTenant(tenantId);
    return { deleted: true };
  }

  private async requireManage(tenantId: string, userId: string): Promise<void> {
    await this.organizations.requireRole(tenantId, userId, [
      UserRole.OWNER,
      UserRole.MANAGER,
    ]);
  }

  private async getOwned(
    tenantId: string,
    customerId: string,
  ): Promise<Customer> {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, tenantId },
    });
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }
    return customer;
  }

  private toPublic(customer: Customer) {
    return {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      address: customer.address,
      notes: customer.notes,
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
    };
  }
}

function customerOrderBy(
  sort: CustomerSort,
): Prisma.CustomerOrderByWithRelationInput {
  switch (sort) {
    case CustomerSort.OLDEST:
      return { createdAt: 'asc' };
    case CustomerSort.NAME:
      return { name: 'asc' };
    case CustomerSort.EMAIL:
      return { email: 'asc' };
    default:
      return { createdAt: 'desc' };
  }
}
