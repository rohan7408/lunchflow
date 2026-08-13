import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { buildPagination, NOTIFICATION_JOBS } from '@launchflow/shared';

import { Product, Prisma, UserRole } from '../generated/prisma/client';
import { OrganizationsService } from '../organizations/organizations.service';
import { PrismaService } from '../prisma/prisma.service';
import { QueuesService } from '../queues/queues.service';
import { RedisCacheService } from '../redis/redis-cache.service';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductSort, QueryProductsDto } from './dto/query-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';

import { SubscriptionLimitService } from '../subscriptions/subscription-limit.service';

const LIST_CACHE_TTL_SECONDS = 30;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
    private readonly cache: RedisCacheService,
    private readonly queues: QueuesService,
    private readonly subscriptionLimits: SubscriptionLimitService,
  ) {}

  async create(tenantId: string, userId: string, dto: CreateProductDto) {
    await this.requireManage(tenantId, userId);
    await this.subscriptionLimits.assertCanCreateProduct(tenantId, 1);
    await this.validateCategory(tenantId, dto.categoryId);

    const product = await this.prisma.product.create({
      data: {
        tenantId,
        name: dto.name,
        description: dto.description,
        price: dto.price,
        stock: dto.stock,
        lowStockThreshold: dto.lowStockThreshold,
        categoryId: dto.categoryId,
        isActive: dto.isActive,
      },
    });

    await this.cache.invalidateTenant(tenantId);
    await this.notifyLowStock(tenantId, product);
    return { product: this.toPublic(product) };
  }

  async bulkCreate(
    tenantId: string,
    userId: string,
    items: CreateProductDto[],
  ) {
    await this.requireManage(tenantId, userId);
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException(
        'No product items provided for bulk creation',
      );
    }
    await this.subscriptionLimits.assertCanCreateProduct(
      tenantId,
      items.length,
    );

    const created = await this.prisma.$transaction(
      items.map((dto) =>
        this.prisma.product.create({
          data: {
            tenantId,
            name: dto.name,
            description: dto.description,
            price: dto.price,
            stock: dto.stock ?? 0,
            lowStockThreshold: dto.lowStockThreshold ?? 5,
          },
        }),
      ),
    );

    await this.cache.invalidateTenant(tenantId);
    return {
      count: created.length,
      products: created.map((p) => this.toPublic(p)),
    };
  }

  async list(tenantId: string, query: QueryProductsDto) {
    const cacheKey = this.cache.key(
      tenantId,
      'products',
      JSON.stringify(query),
    );
    return this.cache.getOrSet(cacheKey, LIST_CACHE_TTL_SECONDS, async () => {
      const where: Prisma.ProductWhereInput = { tenantId };
      if (query.search) {
        where.name = { contains: query.search, mode: 'insensitive' };
      }
      if (query.categoryId) {
        where.categoryId = query.categoryId;
      }

      const skip = (query.page - 1) * query.limit;
      const [products, total] = await this.prisma.$transaction([
        this.prisma.product.findMany({
          where,
          orderBy: productOrderBy(query.sort),
          skip,
          take: query.limit,
        }),
        this.prisma.product.count({ where }),
      ]);

      return buildPagination(
        products.map((product) => this.toPublic(product)),
        total,
        query.page,
        query.limit,
      );
    });
  }

  async findOne(tenantId: string, productId: string) {
    const product = await this.getOwned(tenantId, productId);
    return { product: this.toPublic(product) };
  }

  async update(
    tenantId: string,
    userId: string,
    productId: string,
    dto: UpdateProductDto,
  ) {
    await this.requireManage(tenantId, userId);
    const product = await this.getOwned(tenantId, productId);
    await this.validateCategory(tenantId, dto.categoryId);

    const data: Prisma.ProductUncheckedUpdateInput = {};
    if (dto.name !== undefined) {
      data.name = dto.name;
    }
    if (dto.description !== undefined) {
      data.description = dto.description;
    }
    if (dto.price !== undefined) {
      data.price = dto.price;
    }
    if (dto.stock !== undefined) {
      data.stock = dto.stock;
    }
    if (dto.lowStockThreshold !== undefined) {
      data.lowStockThreshold = dto.lowStockThreshold;
    }
    if ('categoryId' in dto) {
      data.categoryId = dto.categoryId ?? null;
    }
    if (dto.isActive !== undefined) {
      data.isActive = dto.isActive;
    }

    const updated = await this.prisma.product.update({
      where: { id: product.id },
      data,
    });

    await this.cache.invalidateTenant(tenantId);
    await this.notifyLowStock(tenantId, updated);
    return { product: this.toPublic(updated) };
  }

  async remove(tenantId: string, userId: string, productId: string) {
    await this.requireManage(tenantId, userId);
    const product = await this.getOwned(tenantId, productId);

    await this.prisma.product.delete({ where: { id: product.id } });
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
    productId: string,
  ): Promise<Product> {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, tenantId },
    });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  private async validateCategory(
    tenantId: string,
    categoryId?: string | null,
  ): Promise<void> {
    if (!categoryId) {
      return;
    }
    const category = await this.prisma.productCategory.findFirst({
      where: { id: categoryId, tenantId },
    });
    if (!category) {
      throw new BadRequestException(
        'Category does not exist in this organization',
      );
    }
  }

  private async notifyLowStock(
    tenantId: string,
    product: Product,
  ): Promise<void> {
    if (product.stock > product.lowStockThreshold) {
      return;
    }
    await this.queues.enqueueNotification(NOTIFICATION_JOBS.lowStock, {
      tenantId,
      type: NOTIFICATION_JOBS.lowStock,
      title: 'Low stock alert',
      body: `"${product.name}" is low on stock (${product.stock} left).`,
      metadata: {
        productId: product.id,
        stock: product.stock,
        lowStockThreshold: product.lowStockThreshold,
      },
    });
  }

  private toPublic(product: Product) {
    return {
      id: product.id,
      name: product.name,
      description: product.description,
      price: product.price.toNumber(),
      stock: product.stock,
      lowStockThreshold: product.lowStockThreshold,
      isActive: product.isActive,
      categoryId: product.categoryId,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }
}

function productOrderBy(
  sort: ProductSort,
): Prisma.ProductOrderByWithRelationInput {
  switch (sort) {
    case ProductSort.OLDEST:
      return { createdAt: 'asc' };
    case ProductSort.PRICE_ASC:
      return { price: 'asc' };
    case ProductSort.PRICE_DESC:
      return { price: 'desc' };
    case ProductSort.NAME:
      return { name: 'asc' };
    default:
      return { createdAt: 'desc' };
  }
}
