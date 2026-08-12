import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { buildPagination } from '@launchflow/shared';

import {
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  OrderStatus,
  Prisma,
  UserRole,
} from '../generated/prisma/client';
import { OrganizationsService } from '../organizations/organizations.service';
import { PrismaService } from '../prisma/prisma.service';
import { QueuesService } from '../queues/queues.service';
import { RedisCacheService } from '../redis/redis-cache.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { InvoiceSort, QueryInvoicesDto } from './dto/query-invoices.dto';

import { SubscriptionLimitService } from '../subscriptions/subscription-limit.service';

const INVOICE_INCLUDE = {
  items: true,
  customer: { select: { id: true, name: true, email: true } },
  order: { select: { id: true, number: true, status: true } },
  payments: { select: { id: true, amount: true, status: true, paidAt: true } },
} satisfies Prisma.InvoiceInclude;

const LIST_CACHE_TTL_SECONDS = 30;

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
    private readonly cache: RedisCacheService,
    private readonly queues: QueuesService,
    private readonly subscriptionLimits: SubscriptionLimitService,
  ) {}

  async create(tenantId: string, userId: string, dto: CreateInvoiceDto) {
    await this.requireManage(tenantId, userId);
    await this.subscriptionLimits.assertCanCreateInvoice(tenantId);

    const order = await this.prisma.order.findFirst({
      where: { id: dto.orderId, tenantId },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    if (order.status === OrderStatus.CANCELLED) {
      throw new BadRequestException('Cannot invoice a cancelled order');
    }
    const existing = await this.prisma.invoice.findFirst({
      where: { orderId: order.id },
    });
    if (existing) {
      throw new BadRequestException('Order already has an invoice');
    }

    const issuedAt = dto.issuedAt ?? new Date();

    return this.prisma
      .$transaction(async (tx) => {
        const number = await this.nextInvoiceNumber(tx, tenantId);
        const invoice = await tx.invoice.create({
          data: {
            tenantId,
            number,
            customerId: order.customerId,
            orderId: order.id,
            subtotal: order.subtotal,
            tax: order.tax,
            total: order.total,
            dueDate: dto.dueDate,
            issuedAt,
            items: {
              create: order.items.map((item) => ({
                tenantId,
                description: item.productName,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                amount: item.lineTotal,
              })),
            },
          },
          include: INVOICE_INCLUDE,
        });

        return { invoice: this.toPublic(invoice) };
      })
      .then(async (result) => {
        await this.cache.invalidateTenant(tenantId);
        return result;
      })
      .then(async (result) => {
        const invoice = result.invoice;
        await this.queues.enqueueInvoice({
          invoiceId: invoice.id,
          tenantId,
          number: invoice.number,
          customerName: invoice.customer.name,
          customerEmail: invoice.customer.email,
          issuedAt: invoice.issuedAt ? invoice.issuedAt.toISOString() : null,
          dueDate: invoice.dueDate ? invoice.dueDate.toISOString() : null,
          items: invoice.items.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            amount: item.amount,
          })),
          subtotal: invoice.subtotal,
          tax: invoice.tax,
          total: invoice.total,
        });
        return result;
      });
  }

  async list(tenantId: string, query: QueryInvoicesDto) {
    const cacheKey = this.cache.key(
      tenantId,
      'invoices',
      JSON.stringify(query),
    );
    return this.cache.getOrSet(cacheKey, LIST_CACHE_TTL_SECONDS, async () => {
      const where: Prisma.InvoiceWhereInput = { tenantId };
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
      const [invoices, total] = await this.prisma.$transaction([
        this.prisma.invoice.findMany({
          where,
          orderBy: invoiceOrderBy(query.sort),
          skip,
          take: query.limit,
          include: INVOICE_INCLUDE,
        }),
        this.prisma.invoice.count({ where }),
      ]);

      return buildPagination(
        invoices.map((invoice) => this.toPublic(invoice)),
        total,
        query.page,
        query.limit,
      );
    });
  }

  async findOne(tenantId: string, invoiceId: string) {
    const invoice = await this.getOwned(tenantId, invoiceId);
    return { invoice: this.toPublic(invoice) };
  }

  async updateStatus(
    tenantId: string,
    userId: string,
    invoiceId: string,
    status: InvoiceStatus,
  ) {
    await this.requireManage(tenantId, userId);
    const invoice = await this.getOwned(tenantId, invoiceId);

    if (invoice.status === status) {
      return { invoice: this.toPublic(invoice) };
    }

    const paidAt =
      status === InvoiceStatus.PAID
        ? (invoice.paidAt ?? new Date())
        : invoice.status === InvoiceStatus.PAID
          ? null
          : invoice.paidAt;

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.invoice.update({
        where: { id: invoice.id },
        data: { status, paidAt },
        include: INVOICE_INCLUDE,
      });

      if (
        status === InvoiceStatus.PAID &&
        result.order.status !== OrderStatus.CANCELLED
      ) {
        await tx.order.update({
          where: { id: result.order.id },
          data: { status: OrderStatus.COMPLETED },
        });
      }

      return result;
    });

    await this.cache.invalidateTenant(tenantId);
    return { invoice: this.toPublic(updated) };
  }

  async remove(tenantId: string, userId: string, invoiceId: string) {
    await this.requireManage(tenantId, userId);
    const invoice = await this.getOwned(tenantId, invoiceId);

    if (invoice.status === InvoiceStatus.PAID) {
      throw new BadRequestException('Cannot delete a paid invoice');
    }
    if (invoice.payments.length > 0) {
      throw new BadRequestException(
        'Cannot delete an invoice that has payments',
      );
    }

    await this.prisma.invoice.delete({ where: { id: invoice.id } });
    await this.cache.invalidateTenant(tenantId);
    return { deleted: true };
  }

  private async nextInvoiceNumber(
    tx: Prisma.TransactionClient,
    tenantId: string,
  ): Promise<string> {
    const count = await tx.invoice.count({ where: { tenantId } });
    return `INV-${String(count + 1).padStart(6, '0')}`;
  }

  private async requireManage(tenantId: string, userId: string): Promise<void> {
    await this.organizations.requireRole(tenantId, userId, [
      UserRole.OWNER,
      UserRole.MANAGER,
    ]);
  }

  private async getOwned(
    tenantId: string,
    invoiceId: string,
  ): Promise<Prisma.InvoiceGetPayload<{ include: typeof INVOICE_INCLUDE }>> {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId },
      include: INVOICE_INCLUDE,
    });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }
    return invoice;
  }

  private toPublic(
    invoice: Prisma.InvoiceGetPayload<{ include: typeof INVOICE_INCLUDE }>,
  ) {
    return {
      id: invoice.id,
      number: invoice.number,
      status: invoice.status,
      subtotal: invoice.subtotal.toNumber(),
      tax: invoice.tax.toNumber(),
      total: invoice.total.toNumber(),
      dueDate: invoice.dueDate,
      issuedAt: invoice.issuedAt,
      paidAt: invoice.paidAt,
      customerId: invoice.customerId,
      customer: invoice.customer,
      order: invoice.order,
      items: invoice.items.map((item) => ({
        id: item.id,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toNumber(),
        amount: item.amount.toNumber(),
      })),
      payments: invoice.payments.map((payment) => ({
        id: payment.id,
        amount: payment.amount.toNumber(),
        status: payment.status,
        paidAt: payment.paidAt,
      })),
      createdAt: invoice.createdAt,
      updatedAt: invoice.updatedAt,
    };
  }
}

function invoiceOrderBy(
  sort: InvoiceSort,
): Prisma.InvoiceOrderByWithRelationInput {
  switch (sort) {
    case InvoiceSort.OLDEST:
      return { createdAt: 'asc' };
    case InvoiceSort.TOTAL_ASC:
      return { total: 'asc' };
    case InvoiceSort.TOTAL_DESC:
      return { total: 'desc' };
    default:
      return { createdAt: 'desc' };
  }
}

export type { Invoice, InvoiceItem };
