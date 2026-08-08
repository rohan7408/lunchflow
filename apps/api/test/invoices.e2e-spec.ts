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
  price: number;
  stock: number;
}

interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

interface Invoice {
  id: string;
  number: string;
  status: string;
  subtotal: number;
  tax: number;
  total: number;
  dueDate: string | null;
  issuedAt: string | null;
  paidAt: string | null;
  customerId: string;
  customer: { id: string; name: string; email: string | null };
  order: { id: string; number: string; status: string };
  items: InvoiceItem[];
  payments: {
    id: string;
    amount: number;
    status: string;
    paidAt: string | null;
  }[];
}

interface InvoiceResponse {
  invoice: Invoice;
}

interface PaginatedInvoices {
  data: Invoice[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

interface Order {
  id: string;
  number: string;
  status: string;
}

describe('Invoices (e2e)', () => {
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
    name: string,
    price: number,
    stock: number,
  ): Promise<Product> {
    const res = await request(server())
      .post('/api/v1/products')
      .set('Authorization', authHeader(session))
      .send({ name, price, stock })
      .expect(201);
    return (res.body as { product: Product }).product;
  }

  async function createCustomer(
    session: Session,
    name: string,
  ): Promise<{ id: string; name: string }> {
    const res = await request(server())
      .post('/api/v1/customers')
      .set('Authorization', authHeader(session))
      .send({ name })
      .expect(201);
    return (res.body as { customer: { id: string; name: string } }).customer;
  }

  async function createOrder(
    session: Session,
    body: Record<string, unknown>,
  ): Promise<Order> {
    const res = await request(server())
      .post('/api/v1/orders')
      .set('Authorization', authHeader(session))
      .send(body)
      .expect(201);
    return (res.body as { order: Order }).order;
  }

  async function createInvoice(
    session: Session,
    body: Record<string, unknown>,
  ): Promise<Invoice> {
    const res = await request(server())
      .post('/api/v1/invoices')
      .set('Authorization', authHeader(session))
      .send(body)
      .expect(201);
    return (res.body as InvoiceResponse).invoice;
  }

  function authHeader(session: Session) {
    return `Bearer ${session.accessToken}`;
  }

  describe('creating invoices', () => {
    it('creates an invoice from an order with line items and copied money', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 9.99, 10);
      const fries = await createProduct(owner, 'Fries', 3.5, 20);
      const customer = await createCustomer(owner, 'Alice Doe');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [
          { productId: burger.id, quantity: 2 },
          { productId: fries.id, quantity: 1 },
        ],
        taxRate: 8,
        discount: 2,
      });

      const invoice = await createInvoice(owner, {
        orderId: order.id,
        dueDate: '2026-09-01T00:00:00.000Z',
      });

      expect(invoice.number).toBe('INV-000001');
      expect(invoice.status).toBe('DRAFT');
      expect(invoice.subtotal).toBe(23.48);
      expect(invoice.tax).toBe(1.88);
      expect(invoice.total).toBe(23.36);
      expect(invoice.customer.id).toBe(customer.id);
      expect(invoice.order.id).toBe(order.id);
      expect(invoice.issuedAt).toBeDefined();
      expect(invoice.dueDate).toBe('2026-09-01T00:00:00.000Z');

      expect(invoice.items).toHaveLength(2);
      expect(invoice.items).toContainEqual(
        expect.objectContaining({
          description: 'Burger',
          quantity: 2,
          unitPrice: 9.99,
          amount: 19.98,
        }),
      );
      expect(invoice.items).toContainEqual(
        expect.objectContaining({
          description: 'Fries',
          quantity: 1,
          unitPrice: 3.5,
          amount: 3.5,
        }),
      );
    });

    it('rejects invoicing a cancelled order', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Bob');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      await request(server())
        .patch(`/api/v1/orders/${order.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'CANCELLED' })
        .expect(200);

      await request(server())
        .post('/api/v1/invoices')
        .set('Authorization', authHeader(owner))
        .send({ orderId: order.id })
        .expect(400);
    });

    it('rejects invoicing an order twice', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Carol');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });

      await createInvoice(owner, { orderId: order.id });

      await request(server())
        .post('/api/v1/invoices')
        .set('Authorization', authHeader(owner))
        .send({ orderId: order.id })
        .expect(400);
    });

    it('rejects unknown and foreign orders', async () => {
      const { session: a } = await ownerInOrg('a@example.com', 'Org A');
      const { session: b } = await ownerInOrg('b@example.com', 'Org B');
      const burger = await createProduct(a, 'Burger', 5, 10);
      const customer = await createCustomer(a, 'Dave');
      const order = await createOrder(a, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });

      await request(server())
        .post('/api/v1/invoices')
        .set('Authorization', authHeader(a))
        .send({ orderId: '00000000-0000-0000-0000-000000000000' })
        .expect(404);

      await request(server())
        .post('/api/v1/invoices')
        .set('Authorization', authHeader(b))
        .send({ orderId: order.id })
        .expect(404);
    });
  });

  describe('reading invoices', () => {
    it('lists and fetches a single invoice', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Eve');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      const invoice = await createInvoice(owner, { orderId: order.id });

      const listed = await request(server())
        .get('/api/v1/invoices')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const listedBody = listed.body as PaginatedInvoices;
      expect(listedBody.data).toHaveLength(1);
      expect(listedBody.data[0].id).toBe(invoice.id);
      expect(listedBody.data[0].customer.name).toBe('Eve');
      expect(listedBody.data[0].order.number).toBe(order.number);
      expect(listedBody.data[0].items).toHaveLength(1);

      const one = await request(server())
        .get(`/api/v1/invoices/${invoice.id}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((one.body as InvoiceResponse).invoice.payments).toHaveLength(0);
    });

    it('filters by status, customer, and searches by number or customer name', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 100);
      const alice = await createCustomer(owner, 'Alice Smith');
      const bob = await createCustomer(owner, 'Bob Jones');

      const firstOrder = await createOrder(owner, {
        customerId: alice.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      const secondOrder = await createOrder(owner, {
        customerId: bob.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      const first = await createInvoice(owner, { orderId: firstOrder.id });
      const second = await createInvoice(owner, { orderId: secondOrder.id });

      await request(server())
        .patch(`/api/v1/invoices/${first.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'SENT' })
        .expect(200);

      const byStatus = await request(server())
        .get('/api/v1/invoices?status=SENT')
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byStatus.body as PaginatedInvoices).meta.total).toBe(1);
      expect((byStatus.body as PaginatedInvoices).data[0].id).toBe(first.id);

      const byCustomer = await request(server())
        .get(`/api/v1/invoices?customerId=${alice.id}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byCustomer.body as PaginatedInvoices).meta.total).toBe(1);

      const byNumber = await request(server())
        .get(`/api/v1/invoices?search=${second.number}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byNumber.body as PaginatedInvoices).meta.total).toBe(1);
      expect((byNumber.body as PaginatedInvoices).data[0].id).toBe(second.id);

      const byName = await request(server())
        .get('/api/v1/invoices?search=smith')
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byName.body as PaginatedInvoices).meta.total).toBe(1);
    });

    it('paginates and sorts by total', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const cheap = await createProduct(owner, 'Cheap', 1, 100);
      const pricey = await createProduct(owner, 'Pricey', 10, 100);
      const customer = await createCustomer(owner, 'Frank');

      for (let i = 0; i < 5; i += 1) {
        const order = await createOrder(owner, {
          customerId: customer.id,
          items: [{ productId: cheap.id, quantity: 1 }],
        });
        await createInvoice(owner, { orderId: order.id });
      }
      for (let i = 0; i < 5; i += 1) {
        const order = await createOrder(owner, {
          customerId: customer.id,
          items: [{ productId: pricey.id, quantity: 1 }],
        });
        await createInvoice(owner, { orderId: order.id });
      }

      const pageTwo = await request(server())
        .get('/api/v1/invoices?page=2&limit=5')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const pageTwoBody = pageTwo.body as PaginatedInvoices;
      expect(pageTwoBody.data).toHaveLength(5);
      expect(pageTwoBody.meta.total).toBe(10);
      expect(pageTwoBody.meta.totalPages).toBe(2);

      const byTotal = await request(server())
        .get('/api/v1/invoices?sort=total_asc&limit=100')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const byTotalBody = byTotal.body as PaginatedInvoices;
      expect(byTotalBody.data.slice(0, 5).every((i) => i.total === 1)).toBe(
        true,
      );
      expect(byTotalBody.data.slice(5).every((i) => i.total === 10)).toBe(true);
    });
  });

  describe('status transitions', () => {
    it('marks paid, sets paidAt, and completes the linked order', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Grace');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      const invoice = await createInvoice(owner, { orderId: order.id });

      const paid = await request(server())
        .patch(`/api/v1/invoices/${invoice.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'PAID' })
        .expect(200);
      const paidInvoice = (paid.body as InvoiceResponse).invoice;
      expect(paidInvoice.status).toBe('PAID');
      expect(paidInvoice.paidAt).toBeDefined();

      const fetchedOrder = await request(server())
        .get(`/api/v1/orders/${order.id}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect(
        (fetchedOrder.body as { order: { status: string } }).order.status,
      ).toBe('COMPLETED');

      const reverted = await request(server())
        .patch(`/api/v1/invoices/${invoice.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'SENT' })
        .expect(200);
      const revertedInvoice = (reverted.body as InvoiceResponse).invoice;
      expect(revertedInvoice.status).toBe('SENT');
      expect(revertedInvoice.paidAt).toBeNull();
    });

    it('rejects an unknown status value', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Heidi');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      const invoice = await createInvoice(owner, { orderId: order.id });

      await request(server())
        .patch(`/api/v1/invoices/${invoice.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'NOPE' })
        .expect(400);
    });
  });

  describe('deleting invoices', () => {
    it('deletes a draft invoice', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Ivan');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      const invoice = await createInvoice(owner, { orderId: order.id });

      await request(server())
        .delete(`/api/v1/invoices/${invoice.id}`)
        .set('Authorization', authHeader(owner))
        .expect(204);

      await request(server())
        .get(`/api/v1/invoices/${invoice.id}`)
        .set('Authorization', authHeader(owner))
        .expect(404);
    });

    it('blocks deleting a paid invoice', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Judy');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      const invoice = await createInvoice(owner, { orderId: order.id });
      await request(server())
        .patch(`/api/v1/invoices/${invoice.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'PAID' })
        .expect(200);

      await request(server())
        .delete(`/api/v1/invoices/${invoice.id}`)
        .set('Authorization', authHeader(owner))
        .expect(400);
    });

    it('blocks deleting an invoice with payments', async () => {
      const { session: owner, org } = await ownerInOrg(
        'owner@example.com',
        'Acme',
      );
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Kevin');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      const invoice = await createInvoice(owner, { orderId: order.id });
      await prisma.payment.create({
        data: {
          tenantId: org.organization.id,
          invoiceId: invoice.id,
          amount: 5,
        },
      });

      await request(server())
        .delete(`/api/v1/invoices/${invoice.id}`)
        .set('Authorization', authHeader(owner))
        .expect(400);
    });
  });

  describe('role gating', () => {
    it('lets employees read, but only owners/managers create, change status, or delete', async () => {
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

      const burger = await createProduct(manager, 'Burger', 5, 10);
      const customer = await createCustomer(manager, 'Laura');
      const order = await createOrder(staff, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });

      await request(server())
        .get('/api/v1/invoices')
        .set('Authorization', authHeader(staff))
        .expect(200);

      await request(server())
        .post('/api/v1/invoices')
        .set('Authorization', authHeader(staff))
        .send({ orderId: order.id })
        .expect(403);

      const invoice = await createInvoice(manager, { orderId: order.id });

      await request(server())
        .patch(`/api/v1/invoices/${invoice.id}/status`)
        .set('Authorization', authHeader(staff))
        .send({ status: 'PAID' })
        .expect(403);

      await request(server())
        .delete(`/api/v1/invoices/${invoice.id}`)
        .set('Authorization', authHeader(staff))
        .expect(403);

      await request(server())
        .patch(`/api/v1/invoices/${invoice.id}/status`)
        .set('Authorization', authHeader(manager))
        .send({ status: 'SENT' })
        .expect(200);
    });
  });

  describe('tenant isolation', () => {
    it('keeps invoices scoped to the owning organization', async () => {
      const { session: a } = await ownerInOrg('a@example.com', 'Org A');
      const { session: b } = await ownerInOrg('b@example.com', 'Org B');

      const burger = await createProduct(a, 'Burger', 5, 10);
      const customer = await createCustomer(a, 'Mia');
      const order = await createOrder(a, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      const invoice = await createInvoice(a, { orderId: order.id });

      const listedB = await request(server())
        .get('/api/v1/invoices')
        .set('Authorization', authHeader(b))
        .expect(200);
      expect((listedB.body as PaginatedInvoices).data).toHaveLength(0);

      await request(server())
        .get(`/api/v1/invoices/${invoice.id}`)
        .set('Authorization', authHeader(b))
        .expect(404);

      await request(server())
        .patch(`/api/v1/invoices/${invoice.id}/status`)
        .set('Authorization', authHeader(b))
        .send({ status: 'PAID' })
        .expect(404);

      await request(server())
        .delete(`/api/v1/invoices/${invoice.id}`)
        .set('Authorization', authHeader(b))
        .expect(404);

      const stillThere = await request(server())
        .get(`/api/v1/invoices/${invoice.id}`)
        .set('Authorization', authHeader(a))
        .expect(200);
      expect((stillThere.body as InvoiceResponse).invoice.number).toBe(
        'INV-000001',
      );
    });
  });

  describe('tenant requirement', () => {
    it('rejects invoice access without an active tenant', async () => {
      const session = await registerUser('lone@example.com');

      await request(server())
        .get('/api/v1/invoices')
        .set('Authorization', authHeader(session))
        .expect(403);

      await request(server())
        .post('/api/v1/invoices')
        .set('Authorization', authHeader(session))
        .send({ orderId: '00000000-0000-0000-0000-000000000000' })
        .expect(403);
    });
  });
});
