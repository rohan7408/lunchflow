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

interface Payment {
  id: string;
  invoiceId: string;
  amount: number;
  status: string;
  provider: string | null;
  providerRef: string | null;
  paidAt: string | null;
  invoice: { id: string; number: string; status: string; total: number };
}

interface PaymentResponse {
  payment: Payment;
}

interface PaginatedPayments {
  data: Payment[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

describe('Payments (e2e)', () => {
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
  ): Promise<{ id: string; name: string; price: number; stock: number }> {
    const res = await request(server())
      .post('/api/v1/products')
      .set('Authorization', authHeader(session))
      .send({ name, price, stock })
      .expect(201);
    return (res.body as { product: { id: string; price: number } }).product as {
      id: string;
      name: string;
      price: number;
      stock: number;
    };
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
  ): Promise<{ id: string; number: string; status: string }> {
    const res = await request(server())
      .post('/api/v1/orders')
      .set('Authorization', authHeader(session))
      .send(body)
      .expect(201);
    return (
      res.body as { order: { id: string; number: string; status: string } }
    ).order;
  }

  async function createInvoice(
    session: Session,
    orderId: string,
  ): Promise<{ id: string; number: string; status: string; total: number }> {
    const res = await request(server())
      .post('/api/v1/invoices')
      .set('Authorization', authHeader(session))
      .send({ orderId })
      .expect(201);
    return (
      res.body as {
        invoice: { id: string; number: string; status: string; total: number };
      }
    ).invoice;
  }

  async function createPayment(
    session: Session,
    body: Record<string, unknown>,
  ): Promise<Payment> {
    const res = await request(server())
      .post('/api/v1/payments')
      .set('Authorization', authHeader(session))
      .send(body)
      .expect(201);
    return (res.body as PaymentResponse).payment;
  }

  function authHeader(session: Session) {
    return `Bearer ${session.accessToken}`;
  }

  async function setupInvoicedOrder(
    session: Session,
    price: number,
  ): Promise<{ invoice: { id: string; number: string; total: number } }> {
    const product = await createProduct(session, 'Burger', price, 100);
    const customer = await createCustomer(session, 'Alice');
    const order = await createOrder(session, {
      customerId: customer.id,
      items: [{ productId: product.id, quantity: 1 }],
    });
    const invoice = await createInvoice(session, order.id);
    return { invoice };
  }

  describe('creating payments', () => {
    it('records a payment against an invoice with PENDING status', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const { invoice } = await setupInvoicedOrder(owner, 10);

      const payment = await createPayment(owner, {
        invoiceId: invoice.id,
        amount: 10,
        provider: 'stripe',
        providerRef: 'ch_123',
      });

      expect(payment.status).toBe('PENDING');
      expect(payment.amount).toBe(10);
      expect(payment.provider).toBe('stripe');
      expect(payment.providerRef).toBe('ch_123');
      expect(payment.invoice.id).toBe(invoice.id);
      expect(payment.invoice.number).toBe(invoice.number);
      expect(payment.paidAt).toBeNull();
    });

    it('rejects a payment for a cancelled invoice', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const { invoice } = await setupInvoicedOrder(owner, 10);
      await request(server())
        .patch(`/api/v1/invoices/${invoice.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'CANCELLED' })
        .expect(200);

      await request(server())
        .post('/api/v1/payments')
        .set('Authorization', authHeader(owner))
        .send({ invoiceId: invoice.id, amount: 10 })
        .expect(400);
    });

    it('rejects a payment that exceeds the invoice total', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const { invoice } = await setupInvoicedOrder(owner, 10);

      await request(server())
        .post('/api/v1/payments')
        .set('Authorization', authHeader(owner))
        .send({ invoiceId: invoice.id, amount: 10.01 })
        .expect(400);
    });

    it('rejects unknown and foreign invoices', async () => {
      const { session: a } = await ownerInOrg('a@example.com', 'Org A');
      const { session: b } = await ownerInOrg('b@example.com', 'Org B');
      const { invoice } = await setupInvoicedOrder(a, 10);

      await request(server())
        .post('/api/v1/payments')
        .set('Authorization', authHeader(a))
        .send({ invoiceId: '00000000-0000-0000-0000-000000000000', amount: 1 })
        .expect(404);

      await request(server())
        .post('/api/v1/payments')
        .set('Authorization', authHeader(b))
        .send({ invoiceId: invoice.id, amount: 1 })
        .expect(404);
    });
  });

  describe('reading payments', () => {
    it('lists and fetches a single payment', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const { invoice } = await setupInvoicedOrder(owner, 10);
      const payment = await createPayment(owner, {
        invoiceId: invoice.id,
        amount: 5,
      });

      const listed = await request(server())
        .get('/api/v1/payments')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const listedBody = listed.body as PaginatedPayments;
      expect(listedBody.data).toHaveLength(1);
      expect(listedBody.data[0].id).toBe(payment.id);
      expect(listedBody.data[0].invoice.number).toBe(invoice.number);

      const one = await request(server())
        .get(`/api/v1/payments/${payment.id}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((one.body as PaymentResponse).payment.amount).toBe(5);
    });

    it('filters by invoice, status, and searches by providerRef or invoice number', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const { invoice } = await setupInvoicedOrder(owner, 10);
      const first = await createPayment(owner, {
        invoiceId: invoice.id,
        amount: 5,
        providerRef: 'ch_ref_one',
      });
      const second = await createPayment(owner, {
        invoiceId: invoice.id,
        amount: 5,
        providerRef: 'ch_ref_two',
      });

      const byInvoice = await request(server())
        .get(`/api/v1/payments?invoiceId=${invoice.id}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byInvoice.body as PaginatedPayments).meta.total).toBe(2);

      const byRef = await request(server())
        .get('/api/v1/payments?search=ref_one')
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byRef.body as PaginatedPayments).meta.total).toBe(1);
      expect((byRef.body as PaginatedPayments).data[0].id).toBe(first.id);

      const byInvoiceNumber = await request(server())
        .get(`/api/v1/payments?search=${invoice.number}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byInvoiceNumber.body as PaginatedPayments).meta.total).toBe(2);

      await request(server())
        .patch(`/api/v1/payments/${first.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'SUCCEEDED' })
        .expect(200);

      const byStatus = await request(server())
        .get('/api/v1/payments?status=SUCCEEDED')
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byStatus.body as PaginatedPayments).meta.total).toBe(1);
      expect((byStatus.body as PaginatedPayments).data[0].id).toBe(first.id);

      expect(second.id).toBeDefined();
    });

    it('paginates and sorts by amount', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const product = await createProduct(owner, 'Burger', 100, 100);
      const customer = await createCustomer(owner, 'Bob');
      for (let i = 0; i < 5; i += 1) {
        const order = await createOrder(owner, {
          customerId: customer.id,
          items: [{ productId: product.id, quantity: 1 }],
        });
        const invoice = await createInvoice(owner, order.id);
        await createPayment(owner, { invoiceId: invoice.id, amount: 1 });
      }
      for (let i = 0; i < 5; i += 1) {
        const order = await createOrder(owner, {
          customerId: customer.id,
          items: [{ productId: product.id, quantity: 1 }],
        });
        const invoice = await createInvoice(owner, order.id);
        await createPayment(owner, { invoiceId: invoice.id, amount: 10 });
      }

      const pageTwo = await request(server())
        .get('/api/v1/payments?page=2&limit=5')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const pageTwoBody = pageTwo.body as PaginatedPayments;
      expect(pageTwoBody.data).toHaveLength(5);
      expect(pageTwoBody.meta.total).toBe(10);
      expect(pageTwoBody.meta.totalPages).toBe(2);

      const byAmount = await request(server())
        .get('/api/v1/payments?sort=amount_asc&limit=100')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const byAmountBody = byAmount.body as PaginatedPayments;
      expect(byAmountBody.data.slice(0, 5).every((p) => p.amount === 1)).toBe(
        true,
      );
      expect(byAmountBody.data.slice(5).every((p) => p.amount === 10)).toBe(
        true,
      );
    });
  });

  describe('status transitions', () => {
    it('marks the invoice PAID when a payment succeeds', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const { invoice } = await setupInvoicedOrder(owner, 10);
      const payment = await createPayment(owner, {
        invoiceId: invoice.id,
        amount: 10,
      });

      const succeeded = await request(server())
        .patch(`/api/v1/payments/${payment.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'SUCCEEDED' })
        .expect(200);
      const paid = (succeeded.body as PaymentResponse).payment;
      expect(paid.status).toBe('SUCCEEDED');
      expect(paid.paidAt).toBeDefined();
      expect(paid.invoice.status).toBe('PAID');
    });

    it('reverts the invoice to SENT when the only payment is refunded', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const { invoice } = await setupInvoicedOrder(owner, 10);
      const payment = await createPayment(owner, {
        invoiceId: invoice.id,
        amount: 10,
      });
      await request(server())
        .patch(`/api/v1/payments/${payment.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'SUCCEEDED' })
        .expect(200);

      const refunded = await request(server())
        .patch(`/api/v1/payments/${payment.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'REFUNDED' })
        .expect(200);
      const refundedBody = (refunded.body as PaymentResponse).payment;
      expect(refundedBody.status).toBe('REFUNDED');
      expect(refundedBody.paidAt).toBeNull();
      expect(refundedBody.invoice.status).toBe('SENT');
    });

    it('rejects succeeding payments that together exceed the invoice total', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const { invoice } = await setupInvoicedOrder(owner, 10);
      const first = await createPayment(owner, {
        invoiceId: invoice.id,
        amount: 6,
      });
      const second = await createPayment(owner, {
        invoiceId: invoice.id,
        amount: 6,
      });

      await request(server())
        .patch(`/api/v1/payments/${first.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'SUCCEEDED' })
        .expect(200);

      await request(server())
        .patch(`/api/v1/payments/${second.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'SUCCEEDED' })
        .expect(400);
    });

    it('rejects an unknown status value', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const { invoice } = await setupInvoicedOrder(owner, 10);
      const payment = await createPayment(owner, {
        invoiceId: invoice.id,
        amount: 5,
      });

      await request(server())
        .patch(`/api/v1/payments/${payment.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'NOPE' })
        .expect(400);
    });
  });

  describe('deleting payments', () => {
    it('deletes a pending payment', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const { invoice } = await setupInvoicedOrder(owner, 10);
      const payment = await createPayment(owner, {
        invoiceId: invoice.id,
        amount: 5,
      });

      await request(server())
        .delete(`/api/v1/payments/${payment.id}`)
        .set('Authorization', authHeader(owner))
        .expect(204);

      await request(server())
        .get(`/api/v1/payments/${payment.id}`)
        .set('Authorization', authHeader(owner))
        .expect(404);
    });

    it('blocks deleting a successful payment', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const { invoice } = await setupInvoicedOrder(owner, 10);
      const payment = await createPayment(owner, {
        invoiceId: invoice.id,
        amount: 10,
      });
      await request(server())
        .patch(`/api/v1/payments/${payment.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'SUCCEEDED' })
        .expect(200);

      await request(server())
        .delete(`/api/v1/payments/${payment.id}`)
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

      const { invoice } = await setupInvoicedOrder(manager, 10);

      await request(server())
        .get('/api/v1/payments')
        .set('Authorization', authHeader(staff))
        .expect(200);

      await request(server())
        .post('/api/v1/payments')
        .set('Authorization', authHeader(staff))
        .send({ invoiceId: invoice.id, amount: 5 })
        .expect(403);

      const payment = await createPayment(manager, {
        invoiceId: invoice.id,
        amount: 5,
      });

      await request(server())
        .patch(`/api/v1/payments/${payment.id}/status`)
        .set('Authorization', authHeader(staff))
        .send({ status: 'SUCCEEDED' })
        .expect(403);

      await request(server())
        .delete(`/api/v1/payments/${payment.id}`)
        .set('Authorization', authHeader(staff))
        .expect(403);

      await request(server())
        .patch(`/api/v1/payments/${payment.id}/status`)
        .set('Authorization', authHeader(manager))
        .send({ status: 'FAILED' })
        .expect(200);
    });
  });

  describe('tenant isolation', () => {
    it('keeps payments scoped to the owning organization', async () => {
      const { session: a } = await ownerInOrg('a@example.com', 'Org A');
      const { session: b } = await ownerInOrg('b@example.com', 'Org B');

      const { invoice } = await setupInvoicedOrder(a, 10);
      const payment = await createPayment(a, {
        invoiceId: invoice.id,
        amount: 5,
      });

      const listedB = await request(server())
        .get('/api/v1/payments')
        .set('Authorization', authHeader(b))
        .expect(200);
      expect((listedB.body as PaginatedPayments).data).toHaveLength(0);

      await request(server())
        .get(`/api/v1/payments/${payment.id}`)
        .set('Authorization', authHeader(b))
        .expect(404);

      await request(server())
        .patch(`/api/v1/payments/${payment.id}/status`)
        .set('Authorization', authHeader(b))
        .send({ status: 'SUCCEEDED' })
        .expect(404);

      await request(server())
        .delete(`/api/v1/payments/${payment.id}`)
        .set('Authorization', authHeader(b))
        .expect(404);

      const stillThere = await request(server())
        .get(`/api/v1/payments/${payment.id}`)
        .set('Authorization', authHeader(a))
        .expect(200);
      expect((stillThere.body as PaymentResponse).payment.amount).toBe(5);
    });
  });

  describe('tenant requirement', () => {
    it('rejects payment access without an active tenant', async () => {
      const session = await registerUser('lone@example.com');

      await request(server())
        .get('/api/v1/payments')
        .set('Authorization', authHeader(session))
        .expect(403);

      await request(server())
        .post('/api/v1/payments')
        .set('Authorization', authHeader(session))
        .send({
          invoiceId: '00000000-0000-0000-0000-000000000000',
          amount: 1,
        })
        .expect(403);
    });
  });
});
