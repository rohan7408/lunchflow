import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';

import { PrismaService } from '../src/prisma/prisma.service';
import { UserRole } from '../src/generated/prisma/client';
import { AppModule } from './../src/app.module';

interface Session {
  accessToken: string;
  refreshToken: string;
}

interface Organization {
  organization: { id: string; name: string; slug: string };
  membership: { role: string };
}

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  lowStockThreshold: number;
  isActive: boolean;
  categoryId: string | null;
}

interface ProductResponse {
  product: Product;
}

interface PaginatedProducts {
  data: Product[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

describe('Products (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await prisma.orderItem.deleteMany();
    await prisma.invoiceItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.invoice.deleteMany();
    await prisma.product.deleteMany();
    await prisma.productCategory.deleteMany();
    await prisma.invitation.deleteMany();
    await prisma.organizationMember.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.user.deleteMany();
  });

  function server() {
    return app.getHttpServer();
  }

  async function registerUser(email: string): Promise<Session> {
    const res = await request(server())
      .post('/api/v1/auth/register')
      .send({ email, name: email.split('@')[0], password: 'password123' })
      .expect(201);
    return res.body as Session;
  }

  async function login(email: string): Promise<Session> {
    const res = await request(server())
      .post('/api/v1/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);
    return res.body as Session;
  }

  async function createOrg(
    session: Session,
    name: string,
  ): Promise<Organization> {
    const res = await request(server())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .send({ name })
      .expect(201);
    return res.body as Organization;
  }

  async function ownerInOrg(
    email: string,
    orgName: string,
  ): Promise<{ session: Session; org: Organization }> {
    const registered = await registerUser(email);
    const org = await createOrg(registered, orgName);
    const session = await login(email);
    return { session, org };
  }

  async function makeMember(
    email: string,
    orgId: string,
    role: UserRole,
  ): Promise<Session> {
    await registerUser(email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.organizationMember.create({
      data: { organizationId: orgId, userId: user.id, role, status: 'ACTIVE' },
    });
    return login(email);
  }

  async function createProduct(
    session: Session,
    body: Record<string, unknown>,
  ): Promise<Product> {
    const res = await request(server())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .send(body)
      .expect(201);
    return (res.body as ProductResponse).product;
  }

  function authHeader(session: Session) {
    return `Bearer ${session.accessToken}`;
  }

  describe('CRUD as owner', () => {
    it('creates, lists, reads, updates, and deletes a product', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');

      const created = await createProduct(owner, {
        name: 'Burger',
        description: 'Classic beef burger',
        price: 9.99,
        stock: 10,
      });

      expect(created.id).toBeDefined();
      expect(created.name).toBe('Burger');
      expect(created.description).toBe('Classic beef burger');
      expect(created.price).toBe(9.99);
      expect(created.stock).toBe(10);
      expect(created.lowStockThreshold).toBe(5);
      expect(created.isActive).toBe(true);

      const listed = await request(server())
        .get('/api/v1/products')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const listedBody = listed.body as PaginatedProducts;
      expect(listedBody.data).toHaveLength(1);
      expect(listedBody.data[0].id).toBe(created.id);
      expect(listedBody.meta.total).toBe(1);

      const one = await request(server())
        .get(`/api/v1/products/${created.id}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((one.body as ProductResponse).product.id).toBe(created.id);

      const updated = await request(server())
        .patch(`/api/v1/products/${created.id}`)
        .set('Authorization', authHeader(owner))
        .send({ price: 8.5, stock: 3, description: 'Cheese burger' })
        .expect(200);
      const updatedProduct = (updated.body as ProductResponse).product;
      expect(updatedProduct.price).toBe(8.5);
      expect(updatedProduct.stock).toBe(3);
      expect(updatedProduct.description).toBe('Cheese burger');

      await request(server())
        .delete(`/api/v1/products/${created.id}`)
        .set('Authorization', authHeader(owner))
        .expect(204);

      await request(server())
        .get(`/api/v1/products/${created.id}`)
        .set('Authorization', authHeader(owner))
        .expect(404);
    });

    it('rejects invalid payloads with 400', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');

      await request(server())
        .post('/api/v1/products')
        .set('Authorization', authHeader(owner))
        .send({ name: '', price: 5, stock: 1 })
        .expect(400);

      await request(server())
        .post('/api/v1/products')
        .set('Authorization', authHeader(owner))
        .send({ name: 'Soup', price: -1, stock: 1 })
        .expect(400);

      await request(server())
        .post('/api/v1/products')
        .set('Authorization', authHeader(owner))
        .send({ name: 'Soup', price: 5, stock: 1, hacker: true })
        .expect(400);
    });
  });

  describe('tenant isolation', () => {
    it('keeps products scoped to the owning organization', async () => {
      const { session: a, org: orgA } = await ownerInOrg(
        'a@example.com',
        'Org A',
      );
      const { session: b } = await ownerInOrg('b@example.com', 'Org B');

      const created = await createProduct(a, {
        name: 'Secret Item',
        price: 1.0,
        stock: 1,
      });

      const listedB = await request(server())
        .get('/api/v1/products')
        .set('Authorization', authHeader(b))
        .expect(200);
      expect((listedB.body as PaginatedProducts).data).toHaveLength(0);

      await request(server())
        .get(`/api/v1/products/${created.id}`)
        .set('Authorization', authHeader(b))
        .expect(404);

      await request(server())
        .patch(`/api/v1/products/${created.id}`)
        .set('Authorization', authHeader(b))
        .send({ name: 'Hijacked' })
        .expect(404);

      await request(server())
        .delete(`/api/v1/products/${created.id}`)
        .set('Authorization', authHeader(b))
        .expect(404);

      const stillThere = await request(server())
        .get(`/api/v1/products/${created.id}`)
        .set('Authorization', authHeader(a))
        .expect(200);
      expect((stillThere.body as ProductResponse).product.name).toBe(
        'Secret Item',
      );
      expect(orgA.organization.id).toBeDefined();
    });
  });

  describe('role gating', () => {
    it('allows managers to write, but only staff/owners to read', async () => {
      const { org } = await ownerInOrg('owner@example.com', 'Acme');

      const manager = await makeMember(
        'manager@example.com',
        org.organization.id,
        UserRole.MANAGER,
      );
      const staff = await makeMember(
        'staff@example.com',
        org.organization.id,
        UserRole.EMPLOYEE,
      );

      const byManager = await createProduct(manager, {
        name: 'Salad',
        price: 6.0,
        stock: 5,
      });

      await request(server())
        .get(`/api/v1/products/${byManager.id}`)
        .set('Authorization', authHeader(staff))
        .expect(200);

      await request(server())
        .get('/api/v1/products')
        .set('Authorization', authHeader(staff))
        .expect(200);

      await request(server())
        .post('/api/v1/products')
        .set('Authorization', authHeader(staff))
        .send({ name: 'Sushi', price: 12, stock: 2 })
        .expect(403);

      await request(server())
        .patch(`/api/v1/products/${byManager.id}`)
        .set('Authorization', authHeader(staff))
        .send({ price: 0.5 })
        .expect(403);

      await request(server())
        .delete(`/api/v1/products/${byManager.id}`)
        .set('Authorization', authHeader(staff))
        .expect(403);
    });
  });

  describe('pagination, filtering, and sorting', () => {
    it('paginates results and reports meta', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');

      for (let i = 0; i < 25; i += 1) {
        await createProduct(owner, {
          name: `Item ${i}`,
          price: i + 1,
          stock: 1,
        });
      }

      const res = await request(server())
        .get('/api/v1/products?page=1&limit=10')
        .set('Authorization', authHeader(owner))
        .expect(200);

      const body = res.body as PaginatedProducts;
      expect(body.data).toHaveLength(10);
      expect(body.meta).toEqual({
        page: 1,
        limit: 10,
        total: 25,
        totalPages: 3,
      });

      const pageTwo = await request(server())
        .get('/api/v1/products?page=2&limit=10')
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((pageTwo.body as PaginatedProducts).data).toHaveLength(10);
    });

    it('searches by name', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      await createProduct(owner, { name: 'Cheese Burger', price: 9, stock: 1 });
      await createProduct(owner, {
        name: 'Cheese Sandwich',
        price: 7,
        stock: 1,
      });
      await createProduct(owner, { name: 'Soup', price: 5, stock: 1 });

      const res = await request(server())
        .get('/api/v1/products?search=cheese')
        .set('Authorization', authHeader(owner))
        .expect(200);

      const body = res.body as PaginatedProducts;
      expect(body.meta.total).toBe(2);
      expect(body.data.map((p) => p.name).sort()).toEqual([
        'Cheese Burger',
        'Cheese Sandwich',
      ]);
    });

    it('filters by category and sorts by price', async () => {
      const { session: owner, org } = await ownerInOrg(
        'owner@example.com',
        'Acme',
      );

      const category = await prisma.productCategory.create({
        data: { tenantId: org.organization.id, name: 'Drinks' },
      });
      await createProduct(owner, {
        name: 'Cola',
        price: 2,
        stock: 5,
        categoryId: category.id,
      });
      await createProduct(owner, {
        name: 'Water',
        price: 1,
        stock: 5,
        categoryId: category.id,
      });
      await createProduct(owner, { name: 'Bread', price: 3, stock: 5 });

      const filtered = await request(server())
        .get(`/api/v1/products?categoryId=${category.id}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      const filteredBody = filtered.body as PaginatedProducts;
      expect(filteredBody.meta.total).toBe(2);

      const sorted = await request(server())
        .get('/api/v1/products?sort=price_asc')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const sortedBody = sorted.body as PaginatedProducts;
      expect(sortedBody.data.map((p) => p.price)).toEqual([1, 2, 3]);
    });
  });

  describe('tenant requirement', () => {
    it('rejects product access without an active tenant', async () => {
      const session = await registerUser('lone@example.com');

      await request(server())
        .get('/api/v1/products')
        .set('Authorization', authHeader(session))
        .expect(403);

      await request(server())
        .post('/api/v1/products')
        .set('Authorization', authHeader(session))
        .send({ name: 'X', price: 1, stock: 1 })
        .expect(403);
    });

    it('rejects a category that belongs to another organization', async () => {
      const { org: orgA } = await ownerInOrg('a@example.com', 'Org A');
      const { session: b } = await ownerInOrg('b@example.com', 'Org B');

      const foreignCategory = await prisma.productCategory.create({
        data: { tenantId: orgA.organization.id, name: 'Foreign' },
      });

      await request(server())
        .post('/api/v1/products')
        .set('Authorization', authHeader(b))
        .send({
          name: 'Cola',
          price: 2,
          stock: 1,
          categoryId: foreignCategory.id,
        })
        .expect(400);
    });
  });
});
