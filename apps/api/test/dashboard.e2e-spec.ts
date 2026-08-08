import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';

import { PrismaService } from '../src/prisma/prisma.service';
import { AppModule } from './../src/app.module';

interface Session {
  accessToken: string;
  refreshToken: string;
}

interface Organization {
  organization: { id: string; name: string; slug: string };
  membership: { role: string };
}

interface Overview {
  revenue: { total: number; thisMonth: number };
  invoices: { openCount: number; outstanding: number };
  orders: { total: number; byStatus: Record<string, number> };
  topProducts: {
    productId: string | null;
    productName: string;
    quantity: number;
    revenue: number;
  }[];
  recentOrders: {
    id: string;
    number: string;
    status: string;
    total: number;
    customer: { id: string; name: string };
  }[];
  revenueByDay: { date: string; total: number }[];
}

describe('Dashboard (e2e)', () => {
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
    await prisma.payment.deleteMany();
    await prisma.invoiceItem.deleteMany();
    await prisma.invoice.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.customer.deleteMany();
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
      .set('Authorization', authHeader(session))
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

  async function createProduct(
    session: Session,
    name: string,
    price: number,
    stock: number,
  ): Promise<{ id: string }> {
    const res = await request(server())
      .post('/api/v1/products')
      .set('Authorization', authHeader(session))
      .send({ name, price, stock })
      .expect(201);
    return (res.body as { product: { id: string } }).product;
  }

  async function createCustomer(
    session: Session,
    name: string,
  ): Promise<{ id: string }> {
    const res = await request(server())
      .post('/api/v1/customers')
      .set('Authorization', authHeader(session))
      .send({ name })
      .expect(201);
    return (res.body as { customer: { id: string } }).customer;
  }

  async function createOrder(
    session: Session,
    body: Record<string, unknown>,
  ): Promise<{ id: string; number: string }> {
    const res = await request(server())
      .post('/api/v1/orders')
      .set('Authorization', authHeader(session))
      .send(body)
      .expect(201);
    return (res.body as { order: { id: string; number: string } }).order;
  }

  async function createInvoice(
    session: Session,
    orderId: string,
  ): Promise<{ id: string }> {
    const res = await request(server())
      .post('/api/v1/invoices')
      .set('Authorization', authHeader(session))
      .send({ orderId })
      .expect(201);
    return (res.body as { invoice: { id: string } }).invoice;
  }

  async function recordPayment(
    session: Session,
    invoiceId: string,
    amount: number,
  ): Promise<{ id: string }> {
    const res = await request(server())
      .post('/api/v1/payments')
      .set('Authorization', authHeader(session))
      .send({ invoiceId, amount })
      .expect(201);
    return (res.body as { payment: { id: string } }).payment;
  }

  function authHeader(session: Session) {
    return `Bearer ${session.accessToken}`;
  }

  async function getOverview(session: Session): Promise<Overview> {
    const res = await request(server())
      .get('/api/v1/dashboard/overview')
      .set('Authorization', authHeader(session))
      .expect(200);
    return res.body as Overview;
  }

  describe('empty tenant', () => {
    it('returns zeroed metrics and an empty recent history', async () => {
      const { session } = await ownerInOrg('owner@example.com', 'Acme');
      const overview = await getOverview(session);

      expect(overview.revenue).toEqual({ total: 0, thisMonth: 0 });
      expect(overview.invoices).toEqual({ openCount: 0, outstanding: 0 });
      expect(overview.orders.total).toBe(0);
      expect(overview.orders.byStatus).toEqual({
        PENDING: 0,
        CONFIRMED: 0,
        PROCESSING: 0,
        COMPLETED: 0,
        CANCELLED: 0,
      });
      expect(overview.topProducts).toEqual([]);
      expect(overview.recentOrders).toEqual([]);
      expect(overview.revenueByDay).toHaveLength(14);
      expect(overview.revenueByDay.every((day) => day.total === 0)).toBe(true);
    });
  });

  describe('revenue', () => {
    it('sums succeeded payments and ignores pending ones', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const product = await createProduct(owner, 'Burger', 10, 100);
      const customer = await createCustomer(owner, 'Alice');

      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: product.id, quantity: 1 }],
      });
      const invoice = await createInvoice(owner, order.id);

      const succeeded = await recordPayment(owner, invoice.id, 6);
      await recordPayment(owner, invoice.id, 4);
      await request(server())
        .patch(`/api/v1/payments/${succeeded.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'SUCCEEDED' })
        .expect(200);

      const overview = await getOverview(owner);
      expect(overview.revenue.total).toBe(6);
      expect(overview.revenue.thisMonth).toBe(6);

      const lastDay = overview.revenueByDay[13];
      expect(lastDay.date).toBe(todayKey());
      expect(lastDay.total).toBe(6);
    });
  });

  describe('open invoices', () => {
    it('counts SENT and OVERDUE invoices and sums their totals', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const product = await createProduct(owner, 'Burger', 10, 100);
      const customer = await createCustomer(owner, 'Bob');

      const sentOrder = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: product.id, quantity: 1 }],
      });
      const sentInvoice = await createInvoice(owner, sentOrder.id);
      await request(server())
        .patch(`/api/v1/invoices/${sentInvoice.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'SENT' })
        .expect(200);

      const overdueOrder = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: product.id, quantity: 2 }],
      });
      const overdueInvoice = await createInvoice(owner, overdueOrder.id);
      await request(server())
        .patch(`/api/v1/invoices/${overdueInvoice.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'OVERDUE' })
        .expect(200);

      const draftOrder = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: product.id, quantity: 3 }],
      });
      await createInvoice(owner, draftOrder.id);

      const overview = await getOverview(owner);
      expect(overview.invoices.openCount).toBe(2);
      expect(overview.invoices.outstanding).toBe(30);
    });
  });

  describe('orders', () => {
    it('counts orders by status', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const product = await createProduct(owner, 'Burger', 5, 100);
      const customer = await createCustomer(owner, 'Carol');

      const first = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: product.id, quantity: 1 }],
      });
      const second = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: product.id, quantity: 1 }],
      });
      await request(server())
        .patch(`/api/v1/orders/${first.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'CONFIRMED' })
        .expect(200);
      await request(server())
        .patch(`/api/v1/orders/${second.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'CANCELLED' })
        .expect(200);

      const overview = await getOverview(owner);
      expect(overview.orders.total).toBe(2);
      expect(overview.orders.byStatus).toEqual({
        PENDING: 0,
        CONFIRMED: 1,
        PROCESSING: 0,
        COMPLETED: 0,
        CANCELLED: 1,
      });
    });
  });

  describe('top products', () => {
    it('ranks products by quantity sold, excluding cancelled orders', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 500);
      const fries = await createProduct(owner, 'Fries', 3, 500);
      const customer = await createCustomer(owner, 'Dave');

      await createOrder(owner, {
        customerId: customer.id,
        items: [
          { productId: burger.id, quantity: 5 },
          { productId: fries.id, quantity: 2 },
        ],
      });
      const cancelled = await createOrder(owner, {
        customerId: customer.id,
        items: [
          { productId: burger.id, quantity: 100 },
          { productId: fries.id, quantity: 100 },
        ],
      });
      await request(server())
        .patch(`/api/v1/orders/${cancelled.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'CANCELLED' })
        .expect(200);

      const overview = await getOverview(owner);
      expect(overview.topProducts).toHaveLength(2);
      expect(overview.topProducts[0]).toMatchObject({
        productName: 'Burger',
        quantity: 5,
        revenue: 25,
      });
      expect(overview.topProducts[1]).toMatchObject({
        productName: 'Fries',
        quantity: 2,
        revenue: 6,
      });
    });
  });

  describe('recent orders', () => {
    it('returns the five latest orders with customer names', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const product = await createProduct(owner, 'Burger', 5, 100);
      const customer = await createCustomer(owner, 'Eve');

      const orders: string[] = [];
      for (let i = 0; i < 6; i += 1) {
        const order = await createOrder(owner, {
          customerId: customer.id,
          items: [{ productId: product.id, quantity: 1 }],
        });
        orders.push(order.id);
      }

      const overview = await getOverview(owner);
      expect(overview.recentOrders).toHaveLength(5);
      expect(overview.recentOrders[0].id).toBe(orders[5]);
      expect(overview.recentOrders[4].id).toBe(orders[1]);
      expect(
        overview.recentOrders.every((o) => o.customer.name === 'Eve'),
      ).toBe(true);
    });
  });

  describe('tenant isolation', () => {
    it('scopes metrics to the owning organization', async () => {
      const { session: a } = await ownerInOrg('a@example.com', 'Org A');
      const { session: b } = await ownerInOrg('b@example.com', 'Org B');

      const product = await createProduct(a, 'Burger', 10, 100);
      const customer = await createCustomer(a, 'Frank');
      const order = await createOrder(a, {
        customerId: customer.id,
        items: [{ productId: product.id, quantity: 1 }],
      });
      const invoice = await createInvoice(a, order.id);
      const payment = await recordPayment(a, invoice.id, 10);
      await request(server())
        .patch(`/api/v1/payments/${payment.id}/status`)
        .set('Authorization', authHeader(a))
        .send({ status: 'SUCCEEDED' })
        .expect(200);

      const overviewA = await getOverview(a);
      expect(overviewA.revenue.total).toBe(10);
      expect(overviewA.orders.total).toBe(1);

      const overviewB = await getOverview(b);
      expect(overviewB.revenue.total).toBe(0);
      expect(overviewB.orders.total).toBe(0);
      expect(overviewB.recentOrders).toEqual([]);
    });
  });

  describe('tenant requirement', () => {
    it('rejects dashboard access without an active tenant', async () => {
      const session = await registerUser('lone@example.com');

      await request(server())
        .get('/api/v1/dashboard/overview')
        .set('Authorization', authHeader(session))
        .expect(403);
    });
  });
});

function todayKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
