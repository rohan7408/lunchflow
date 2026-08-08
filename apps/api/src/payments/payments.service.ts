import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { buildPagination, roundToCents } from '@launchflow/shared';

import {
  InvoiceStatus,
  Payment,
  PaymentStatus,
  Prisma,
  UserRole,
} from '../generated/prisma/client';
import { OrganizationsService } from '../organizations/organizations.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisCacheService } from '../redis/redis-cache.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentSort, QueryPaymentsDto } from './dto/query-payments.dto';

const PAYMENT_INCLUDE = {
  invoice: { select: { id: true, number: true, status: true, total: true } },
} satisfies Prisma.PaymentInclude;

const LIST_CACHE_TTL_SECONDS = 30;

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
    private readonly cache: RedisCacheService,
  ) {}

  async create(tenantId: string, userId: string, dto: CreatePaymentDto) {
    await this.requireManage(tenantId, userId);

    const invoice = await this.prisma.invoice.findFirst({
      where: { id: dto.invoiceId, tenantId },
    });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }
    if (invoice.status === InvoiceStatus.CANCELLED) {
      throw new BadRequestException(
        'Cannot record a payment for a cancelled invoice',
      );
    }
    await this.assertNotOverpaid(invoice.id, dto.amount);

    const payment = await this.prisma.payment.create({
      data: {
        tenantId,
        invoiceId: invoice.id,
        amount: dto.amount,
        provider: dto.provider,
        providerRef: dto.providerRef,
      },
      include: PAYMENT_INCLUDE,
    });

    await this.cache.invalidateTenant(tenantId);
    return { payment: this.toPublic(payment) };
  }

  async list(tenantId: string, query: QueryPaymentsDto) {
    const cacheKey = this.cache.key(
      tenantId,
      'payments',
      JSON.stringify(query),
    );
    return this.cache.getOrSet(cacheKey, LIST_CACHE_TTL_SECONDS, async () => {
      const where: Prisma.PaymentWhereInput = { tenantId };
      if (query.invoiceId) {
        where.invoiceId = query.invoiceId;
      }
      if (query.status) {
        where.status = query.status;
      }
      if (query.search) {
        where.OR = [
          { providerRef: { contains: query.search, mode: 'insensitive' } },
          {
            invoice: {
              number: { contains: query.search, mode: 'insensitive' },
            },
          },
        ];
      }

      const skip = (query.page - 1) * query.limit;
      const [payments, total] = await this.prisma.$transaction([
        this.prisma.payment.findMany({
          where,
          orderBy: paymentOrderBy(query.sort),
          skip,
          take: query.limit,
          include: PAYMENT_INCLUDE,
        }),
        this.prisma.payment.count({ where }),
      ]);

      return buildPagination(
        payments.map((payment) => this.toPublic(payment)),
        total,
        query.page,
        query.limit,
      );
    });
  }

  async findOne(tenantId: string, paymentId: string) {
    const payment = await this.getOwned(tenantId, paymentId);
    return { payment: this.toPublic(payment) };
  }

  async updateStatus(
    tenantId: string,
    userId: string,
    paymentId: string,
    status: PaymentStatus,
  ) {
    await this.requireManage(tenantId, userId);
    const payment = await this.getOwned(tenantId, paymentId);

    if (payment.status === status) {
      return { payment: this.toPublic(payment) };
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (status === PaymentStatus.SUCCEEDED) {
        await this.succeed(tx, payment);
      } else if (payment.status === PaymentStatus.SUCCEEDED) {
        await this.revert(tx, payment, status);
      } else {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status, paidAt: null },
        });
      }
      return tx.payment.findUniqueOrThrow({
        where: { id: payment.id },
        include: PAYMENT_INCLUDE,
      });
    });

    await this.cache.invalidateTenant(tenantId);
    return { payment: this.toPublic(updated) };
  }

  async remove(tenantId: string, userId: string, paymentId: string) {
    await this.requireManage(tenantId, userId);
    const payment = await this.getOwned(tenantId, paymentId);

    if (payment.status === PaymentStatus.SUCCEEDED) {
      throw new BadRequestException(
        'Cannot delete a successful payment; refund it instead',
      );
    }

    await this.prisma.payment.delete({ where: { id: payment.id } });
    await this.cache.invalidateTenant(tenantId);
    return { deleted: true };
  }

  private async succeed(
    tx: Prisma.TransactionClient,
    payment: Prisma.PaymentGetPayload<{ include: typeof PAYMENT_INCLUDE }>,
  ): Promise<void> {
    const invoice = await tx.invoice.findUniqueOrThrow({
      where: { id: payment.invoiceId },
    });
    const otherPaid = await this.succeededSum(tx, invoice.id, payment.id);
    if (
      roundToCents(otherPaid + payment.amount.toNumber()) >
      invoice.total.toNumber()
    ) {
      throw new BadRequestException('Payments exceed the invoice total');
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.SUCCEEDED,
        paidAt: payment.paidAt ?? new Date(),
      },
    });

    if (
      invoice.status !== InvoiceStatus.PAID &&
      invoice.status !== InvoiceStatus.CANCELLED
    ) {
      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          status: InvoiceStatus.PAID,
          paidAt: invoice.paidAt ?? new Date(),
        },
      });
    }
  }

  private async revert(
    tx: Prisma.TransactionClient,
    payment: Prisma.PaymentGetPayload<{ include: typeof PAYMENT_INCLUDE }>,
    status: PaymentStatus,
  ): Promise<void> {
    await tx.payment.update({
      where: { id: payment.id },
      data: { status, paidAt: null },
    });

    const remaining = await tx.payment.count({
      where: {
        tenantId: payment.tenantId,
        invoiceId: payment.invoiceId,
        status: PaymentStatus.SUCCEEDED,
      },
    });
    if (remaining === 0) {
      await tx.invoice.updateMany({
        where: { id: payment.invoiceId, status: InvoiceStatus.PAID },
        data: { status: InvoiceStatus.SENT, paidAt: null },
      });
    }
  }

  private async assertNotOverpaid(
    invoiceId: string,
    amount: number,
  ): Promise<void> {
    const invoice = await this.prisma.invoice.findUniqueOrThrow({
      where: { id: invoiceId },
    });
    const paid = await this.succeededSum(this.prisma, invoiceId);
    if (roundToCents(paid + amount) > invoice.total.toNumber()) {
      throw new BadRequestException('Payments exceed the invoice total');
    }
  }

  private async succeededSum(
    db: Pick<PrismaService, 'payment'> | Prisma.TransactionClient,
    invoiceId: string,
    excludePaymentId?: string,
  ): Promise<number> {
    const result = await db.payment.aggregate({
      where: {
        invoiceId,
        status: PaymentStatus.SUCCEEDED,
        ...(excludePaymentId ? { id: { not: excludePaymentId } } : {}),
      },
      _sum: { amount: true },
    });
    return result._sum.amount?.toNumber() ?? 0;
  }

  private async requireManage(tenantId: string, userId: string): Promise<void> {
    await this.organizations.requireRole(tenantId, userId, [
      UserRole.OWNER,
      UserRole.MANAGER,
    ]);
  }

  private async getOwned(
    tenantId: string,
    paymentId: string,
  ): Promise<Prisma.PaymentGetPayload<{ include: typeof PAYMENT_INCLUDE }>> {
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, tenantId },
      include: PAYMENT_INCLUDE,
    });
    if (!payment) {
      throw new NotFoundException('Payment not found');
    }
    return payment;
  }

  private toPublic(
    payment: Prisma.PaymentGetPayload<{ include: typeof PAYMENT_INCLUDE }>,
  ) {
    return {
      id: payment.id,
      invoiceId: payment.invoiceId,
      amount: payment.amount.toNumber(),
      status: payment.status,
      provider: payment.provider,
      providerRef: payment.providerRef,
      paidAt: payment.paidAt,
      invoice: payment.invoice,
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
    };
  }
}

function paymentOrderBy(
  sort: PaymentSort,
): Prisma.PaymentOrderByWithRelationInput {
  switch (sort) {
    case PaymentSort.OLDEST:
      return { createdAt: 'asc' };
    case PaymentSort.AMOUNT_ASC:
      return { amount: 'asc' };
    case PaymentSort.AMOUNT_DESC:
      return { amount: 'desc' };
    default:
      return { createdAt: 'desc' };
  }
}

export type { Payment };
