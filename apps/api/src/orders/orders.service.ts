import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  buildPagination,
  calculateTax,
  calculateTotal,
  NOTIFICATION_JOBS,
  roundToCents,
} from '@launchflow/shared';

import {
  Order,
  OrderItem,
  OrderStatus,
  Prisma,
  UserRole,
} from '../generated/prisma/client';
import { OrganizationsService } from '../organizations/organizations.service';
import { PrismaService } from '../prisma/prisma.service';
import { QueuesService } from '../queues/queues.service';
import { RedisCacheService } from '../redis/redis-cache.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderSort, QueryOrdersDto } from './dto/query-orders.dto';

import { SubscriptionLimitService } from '../subscriptions/subscription-limit.service';

const ORDER_INCLUDE = {
  items: true,
  customer: { select: { id: true, name: true, email: true } },
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.OrderInclude;

const LIST_CACHE_TTL_SECONDS = 30;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
    private readonly cache: RedisCacheService,
    private readonly queues: QueuesService,
    private readonly subscriptionLimits: SubscriptionLimitService,
  ) {}

  async create(tenantId: string, userId: string, dto: CreateOrderDto) {
    await this.organizations.requireMember(tenantId, userId);
    await this.subscriptionLimits.assertCanCreateOrder(tenantId);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const result = await this.createOnce(tenantId, userId, dto);
        await this.cache.invalidateTenant(tenantId);
        await this.notifyOrderCreated(tenantId, result.order);
        return result;
      } catch (error) {
        if (!isUniqueNumberError(error) || attempt === 2) {
          throw error;
        }
      }
    }
    throw new BadRequestException('Could not create the order');
  }

  private async notifyOrderCreated(
    tenantId: string,
    order: ReturnType<OrdersService['toPublic']>,
  ): Promise<void> {
    await this.queues.enqueueNotification(NOTIFICATION_JOBS.orderCreated, {
      tenantId,
      type: NOTIFICATION_JOBS.orderCreated,
      title: 'New order',
      body: `Order ${order.number} (${order.customer.name}) for ${order.total} was created.`,
      metadata: {
        orderId: order.id,
        number: order.number,
        total: order.total,
        customerId: order.customerId,
      },
    });
  }

  private async createOnce(
    tenantId: string,
    userId: string,
    dto: CreateOrderDto,
  ) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, tenantId },
    });
    if (!customer) {
      throw new BadRequestException(
        'Customer does not exist in this organization',
      );
    }

    const productIds = dto.items.map((item) => item.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds }, tenantId },
    });
    const productById = new Map(
      products.map((product) => [product.id, product]),
    );
    if (products.length !== new Set(productIds).size) {
      throw new BadRequestException(
        'One or more products do not exist in this organization',
      );
    }
    for (const product of products) {
      if (!product.isActive) {
        throw new BadRequestException(
          `Product "${product.name}" is not available`,
        );
      }
    }

    const discount = roundToCents(dto.discount ?? 0);
    const subtotal = roundToCents(
      dto.items.reduce((sum, item) => {
        const product = productById.get(item.productId);
        const unitPrice = product ? product.price.toNumber() : 0;
        return sum + unitPrice * item.quantity;
      }, 0),
    );
    const tax = calculateTax(subtotal, (dto.taxRate ?? 0) / 100);
    const total = calculateTotal(subtotal, tax, discount);

    return this.prisma.$transaction(async (tx) => {
      for (const item of dto.items) {
        const product = productById.get(item.productId);
        const decremented = await tx.product.updateMany({
          where: {
            id: item.productId,
            tenantId,
            isActive: true,
            stock: { gte: item.quantity },
          },
          data: { stock: { decrement: item.quantity } },
        });
        if (decremented.count !== 1) {
          throw new BadRequestException(
            `Insufficient stock for "${product?.name ?? 'product'}"`,
          );
        }
      }

      const number = await this.nextOrderNumber(tx, tenantId);

      const order = await tx.order.create({
        data: {
          tenantId,
          number,
          customerId: dto.customerId,
          status: OrderStatus.PENDING,
          subtotal,
          tax,
          discount,
          total,
          notes: dto.notes,
          createdById: userId,
          items: {
            create: dto.items.map((item) => {
              const product = productById.get(item.productId);
              const unitPrice = product ? product.price.toNumber() : 0;
              return {
                tenantId,
                productId: item.productId,
                productName: product?.name ?? 'Unknown',
                quantity: item.quantity,
                unitPrice,
                lineTotal: roundToCents(unitPrice * item.quantity),
              };
            }),
          },
        },
        include: ORDER_INCLUDE,
      });

      return { order: this.toPublic(order) };
    });
  }

  async list(tenantId: string, query: QueryOrdersDto) {
    const cacheKey = this.cache.key(tenantId, 'orders', JSON.stringify(query));
    return this.cache.getOrSet(cacheKey, LIST_CACHE_TTL_SECONDS, async () => {
      const where: Prisma.OrderWhereInput = { tenantId };
      if (query.status) {
        where.status = query.status;
      }
      if (query.customerId) {
        where.customerId = query.customerId;
      }
      if (query.search) {
        where.OR = [
          { number: { contains: query.search, mode: 'insensitive' } },
          {
            customer: { name: { contains: query.search, mode: 'insensitive' } },
          },
        ];
      }

      const skip = (query.page - 1) * query.limit;
      const [orders, total] = await this.prisma.$transaction([
        this.prisma.order.findMany({
          where,
          orderBy: orderOrderBy(query.sort),
          skip,
          take: query.limit,
          include: ORDER_INCLUDE,
        }),
        this.prisma.order.count({ where }),
      ]);

      return buildPagination(
        orders.map((order) => this.toPublic(order)),
        total,
        query.page,
        query.limit,
      );
    });
  }

  async findOne(tenantId: string, orderId: string) {
    const order = await this.getOwned(tenantId, orderId);
    return { order: this.toPublic(order) };
  }

  async updateStatus(
    tenantId: string,
    userId: string,
    orderId: string,
    status: OrderStatus,
  ) {
    await this.requireManage(tenantId, userId);
    const order = await this.getOwned(tenantId, orderId);

    if (order.status === status) {
      return { order: this.toPublic(order) };
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (status === OrderStatus.CANCELLED) {
        await this.adjustStock(tx, order.items, +1);
      } else if (order.status === OrderStatus.CANCELLED) {
        await this.adjustStock(tx, order.items, -1);
      }

      return tx.order.update({
        where: { id: order.id },
        data: { status },
        include: ORDER_INCLUDE,
      });
    });

    await this.cache.invalidateTenant(tenantId);
    return { order: this.toPublic(updated) };
  }

  async remove(tenantId: string, userId: string, orderId: string) {
    await this.requireManage(tenantId, userId);
    const order = await this.getOwned(tenantId, orderId);

    await this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: { orderId: order.id },
      });
      if (invoice) {
        throw new BadRequestException(
          'Order cannot be deleted because it has an invoice',
        );
      }
      if (order.status !== OrderStatus.CANCELLED) {
        await this.adjustStock(tx, order.items, +1);
      }
      await tx.order.delete({ where: { id: order.id } });
    });

    await this.cache.invalidateTenant(tenantId);
    return { deleted: true };
  }

  private async nextOrderNumber(
    tx: Prisma.TransactionClient,
    tenantId: string,
  ): Promise<string> {
    const count = await tx.order.count({ where: { tenantId } });
    return `LF-${String(count + 1).padStart(6, '0')}`;
  }

  private async adjustStock(
    tx: Prisma.TransactionClient,
    items: OrderItem[],
    delta: -1 | 1,
  ): Promise<void> {
    for (const item of items) {
      if (!item.productId) {
        continue;
      }
      if (delta === 1) {
        await tx.product.updateMany({
          where: { id: item.productId, tenantId: item.tenantId },
          data: { stock: { increment: item.quantity } },
        });
      } else {
        const result = await tx.product.updateMany({
          where: {
            id: item.productId,
            tenantId: item.tenantId,
            stock: { gte: item.quantity },
          },
          data: { stock: { decrement: item.quantity } },
        });
        if (result.count !== 1) {
          throw new BadRequestException(
            `Insufficient stock to confirm "${item.productName}"`,
          );
        }
      }
    }
  }

  private async requireManage(tenantId: string, userId: string): Promise<void> {
    await this.organizations.requireRole(tenantId, userId, [
      UserRole.OWNER,
      UserRole.MANAGER,
    ]);
  }

  private async getOwned(
    tenantId: string,
    orderId: string,
  ): Promise<Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, tenantId },
      include: ORDER_INCLUDE,
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return order;
  }

  private toPublic(
    order: Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>,
  ) {
    return {
      id: order.id,
      number: order.number,
      status: order.status,
      subtotal: order.subtotal.toNumber(),
      tax: order.tax.toNumber(),
      discount: order.discount.toNumber(),
      total: order.total.toNumber(),
      notes: order.notes,
      customerId: order.customerId,
      customer: order.customer,
      createdById: order.createdById,
      createdBy: order.createdBy,
      items: order.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toNumber(),
        lineTotal: item.lineTotal.toNumber(),
      })),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }
}

function orderOrderBy(sort: OrderSort): Prisma.OrderOrderByWithRelationInput {
  switch (sort) {
    case OrderSort.OLDEST:
      return { createdAt: 'asc' };
    case OrderSort.TOTAL_ASC:
      return { total: 'asc' };
    case OrderSort.TOTAL_DESC:
      return { total: 'desc' };
    default:
      return { createdAt: 'desc' };
  }
}

function isUniqueNumberError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

export type { Order };
