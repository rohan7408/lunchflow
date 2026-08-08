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

interface OrderItem {
  id: string;
  productId: string | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface Order {
  id: string;
  number: string;
  status: string;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  notes: string | null;
  customerId: string;
  customer: { id: string; name: string; email: string | null };
  items: OrderItem[];
}

interface OrderResponse {
  order: Order;
}

interface PaginatedOrders {
  data: Order[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

describe('Orders (e2e)', () => {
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
    await prisma.payment.deleteMany();
    await prisma.invoiceItem.deleteMany();
    await prisma.invoice.deleteMany();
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
    return (res.body as OrderResponse).order;
  }

  function authHeader(session: Session) {
    return `Bearer ${session.accessToken}`;
  }

  async function productStock(productId: string): Promise<number> {
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: productId },
    });
    return product.stock;
  }

  describe('creating orders', () => {
    it('creates an order with computed totals and snapshots, and decrements stock', async () => {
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
        notes: 'Extra crispy fries',
      });

      expect(order.number).toBe('LF-000001');
      expect(order.status).toBe('PENDING');
      expect(order.subtotal).toBe(23.48);
      expect(order.tax).toBe(1.88);
      expect(order.discount).toBe(2);
      expect(order.total).toBe(23.36);
      expect(order.notes).toBe('Extra crispy fries');
      expect(order.customer.id).toBe(customer.id);

      expect(order.items).toHaveLength(2);
      const burgerLine = order.items.find(
        (item) => item.productName === 'Burger',
      );
      expect(burgerLine).toMatchObject({
        productId: burger.id,
        quantity: 2,
        unitPrice: 9.99,
        lineTotal: 19.98,
      });

      expect(await productStock(burger.id)).toBe(8);
      expect(await productStock(fries.id)).toBe(19);
    });

    it('rejects an order with insufficient stock and leaves stock unchanged', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 2);
      const customer = await createCustomer(owner, 'Bob');

      await request(server())
        .post('/api/v1/orders')
        .set('Authorization', authHeader(owner))
        .send({
          customerId: customer.id,
          items: [{ productId: burger.id, quantity: 3 }],
        })
        .expect(400);

      expect(await productStock(burger.id)).toBe(2);
    });

    it('rejects items from another organization and unknown customers', async () => {
      const { session: a } = await ownerInOrg('a@example.com', 'Org A');
      const { session: b, org: orgB } = await ownerInOrg(
        'b@example.com',
        'Org B',
      );
      const foreignBurger = await createProduct(a, 'Foreign Burger', 5, 5);
      const customerB = await createCustomer(b, 'Bob B');

      await request(server())
        .post('/api/v1/orders')
        .set('Authorization', authHeader(b))
        .send({
          customerId: customerB.id,
          items: [{ productId: foreignBurger.id, quantity: 1 }],
        })
        .expect(400);

      const customerA = await createCustomer(a, 'Alice A');
      await request(server())
        .post('/api/v1/orders')
        .set('Authorization', authHeader(b))
        .send({
          customerId: customerA.id,
          items: [{ productId: foreignBurger.id, quantity: 1 }],
        })
        .expect(400);

      await request(server())
        .post('/api/v1/orders')
        .set('Authorization', authHeader(b))
        .send({
          customerId: '00000000-0000-0000-0000-000000000000',
          items: [{ productId: foreignBurger.id, quantity: 1 }],
        })
        .expect(400);

      expect(orgB.organization.id).toBeDefined();
    });

    it('sequences order numbers per tenant', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 100);
      const customer = await createCustomer(owner, 'Carol');

      const first = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      const second = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });

      expect(first.number).toBe('LF-000001');
      expect(second.number).toBe('LF-000002');
    });
  });

  describe('reading orders', () => {
    it('lists and fetches a single order', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Dave');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });

      const listed = await request(server())
        .get('/api/v1/orders')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const listedBody = listed.body as PaginatedOrders;
      expect(listedBody.data).toHaveLength(1);
      expect(listedBody.data[0].id).toBe(order.id);
      expect(listedBody.data[0].customer.name).toBe('Dave');
      expect(listedBody.data[0].items).toHaveLength(1);

      const one = await request(server())
        .get(`/api/v1/orders/${order.id}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((one.body as OrderResponse).order.items).toHaveLength(1);
    });

    it('filters by status, customer, and searches by number or customer name', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 100);
      const alice = await createCustomer(owner, 'Alice Smith');
      const bob = await createCustomer(owner, 'Bob Jones');

      const first = await createOrder(owner, {
        customerId: alice.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      const second = await createOrder(owner, {
        customerId: bob.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });

      await request(server())
        .patch(`/api/v1/orders/${first.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'CONFIRMED' })
        .expect(200);

      const byStatus = await request(server())
        .get('/api/v1/orders?status=CONFIRMED')
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byStatus.body as PaginatedOrders).meta.total).toBe(1);
      expect((byStatus.body as PaginatedOrders).data[0].id).toBe(first.id);

      const byCustomer = await request(server())
        .get(`/api/v1/orders?customerId=${alice.id}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byCustomer.body as PaginatedOrders).meta.total).toBe(1);

      const byNumber = await request(server())
        .get(`/api/v1/orders?search=${second.number}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byNumber.body as PaginatedOrders).meta.total).toBe(1);
      expect((byNumber.body as PaginatedOrders).data[0].id).toBe(second.id);

      const byName = await request(server())
        .get('/api/v1/orders?search=smith')
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((byName.body as PaginatedOrders).meta.total).toBe(1);
    });

    it('paginates and sorts by total', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const cheap = await createProduct(owner, 'Cheap', 1, 100);
      const pricey = await createProduct(owner, 'Pricey', 10, 100);
      const customer = await createCustomer(owner, 'Eve');

      for (let i = 0; i < 5; i += 1) {
        await createOrder(owner, {
          customerId: customer.id,
          items: [{ productId: cheap.id, quantity: 1 }],
        });
      }
      for (let i = 0; i < 5; i += 1) {
        await createOrder(owner, {
          customerId: customer.id,
          items: [{ productId: pricey.id, quantity: 1 }],
        });
      }

      const pageTwo = await request(server())
        .get('/api/v1/orders?page=2&limit=5')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const pageTwoBody = pageTwo.body as PaginatedOrders;
      expect(pageTwoBody.data).toHaveLength(5);
      expect(pageTwoBody.meta.total).toBe(10);
      expect(pageTwoBody.meta.totalPages).toBe(2);

      const byTotal = await request(server())
        .get('/api/v1/orders?sort=total_asc&limit=100')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const byTotalBody = byTotal.body as PaginatedOrders;
      expect(byTotalBody.data.slice(0, 5).every((o) => o.total === 1)).toBe(
        true,
      );
      expect(byTotalBody.data.slice(5).every((o) => o.total === 10)).toBe(true);
    });
  });

  describe('status transitions and stock', () => {
    it('restores stock on cancel and decrements again when confirmed', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Frank');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 2 }],
      });
      expect(await productStock(burger.id)).toBe(8);

      const cancelled = await request(server())
        .patch(`/api/v1/orders/${order.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'CANCELLED' })
        .expect(200);
      expect((cancelled.body as OrderResponse).order.status).toBe('CANCELLED');
      expect(await productStock(burger.id)).toBe(10);

      const confirmed = await request(server())
        .patch(`/api/v1/orders/${order.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'CONFIRMED' })
        .expect(200);
      expect((confirmed.body as OrderResponse).order.status).toBe('CONFIRMED');
      expect(await productStock(burger.id)).toBe(8);
    });

    it('rejects an unknown status value', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Grace');
      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });

      await request(server())
        .patch(`/api/v1/orders/${order.id}/status`)
        .set('Authorization', authHeader(owner))
        .send({ status: 'NOPE' })
        .expect(400);
    });
  });

  describe('deleting orders', () => {
    it('deletes an order, restores stock, and blocks deletion when invoiced', async () => {
      const { session: owner, org } = await ownerInOrg(
        'owner@example.com',
        'Acme',
      );
      const burger = await createProduct(owner, 'Burger', 5, 10);
      const customer = await createCustomer(owner, 'Heidi');

      const order = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 3 }],
      });
      expect(await productStock(burger.id)).toBe(7);

      await request(server())
        .delete(`/api/v1/orders/${order.id}`)
        .set('Authorization', authHeader(owner))
        .expect(204);
      expect(await productStock(burger.id)).toBe(10);

      await request(server())
        .get(`/api/v1/orders/${order.id}`)
        .set('Authorization', authHeader(owner))
        .expect(404);

      const invoiced = await createOrder(owner, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });
      await prisma.invoice.create({
        data: {
          tenantId: org.organization.id,
          number: 'INV-0001',
          customerId: customer.id,
          orderId: invoiced.id,
          subtotal: 5,
          total: 5,
        },
      });

      await request(server())
        .delete(`/api/v1/orders/${invoiced.id}`)
        .set('Authorization', authHeader(owner))
        .expect(400);
    });
  });

  describe('role gating', () => {
    it('lets employees create and read, but only owners/managers change status or delete', async () => {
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
      const customer = await createCustomer(manager, 'Ivy');

      const byStaff = await createOrder(staff, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });

      await request(server())
        .get(`/api/v1/orders/${byStaff.id}`)
        .set('Authorization', authHeader(staff))
        .expect(200);

      await request(server())
        .patch(`/api/v1/orders/${byStaff.id}/status`)
        .set('Authorization', authHeader(staff))
        .send({ status: 'CANCELLED' })
        .expect(403);

      await request(server())
        .delete(`/api/v1/orders/${byStaff.id}`)
        .set('Authorization', authHeader(staff))
        .expect(403);

      await request(server())
        .patch(`/api/v1/orders/${byStaff.id}/status`)
        .set('Authorization', authHeader(manager))
        .send({ status: 'CANCELLED' })
        .expect(200);
    });
  });

  describe('tenant isolation', () => {
    it('keeps orders scoped to the owning organization', async () => {
      const { session: a } = await ownerInOrg('a@example.com', 'Org A');
      const { session: b } = await ownerInOrg('b@example.com', 'Org B');

      const burger = await createProduct(a, 'Burger', 5, 10);
      const customer = await createCustomer(a, 'Jill');
      const order = await createOrder(a, {
        customerId: customer.id,
        items: [{ productId: burger.id, quantity: 1 }],
      });

      const listedB = await request(server())
        .get('/api/v1/orders')
        .set('Authorization', authHeader(b))
        .expect(200);
      expect((listedB.body as PaginatedOrders).data).toHaveLength(0);

      await request(server())
        .get(`/api/v1/orders/${order.id}`)
        .set('Authorization', authHeader(b))
        .expect(404);

      await request(server())
        .patch(`/api/v1/orders/${order.id}/status`)
        .set('Authorization', authHeader(b))
        .send({ status: 'CANCELLED' })
        .expect(404);

      await request(server())
        .delete(`/api/v1/orders/${order.id}`)
        .set('Authorization', authHeader(b))
        .expect(404);

      const stillThere = await request(server())
        .get(`/api/v1/orders/${order.id}`)
        .set('Authorization', authHeader(a))
        .expect(200);
      expect((stillThere.body as OrderResponse).order.number).toBe('LF-000001');
    });
  });

  describe('tenant requirement', () => {
    it('rejects order access without an active tenant', async () => {
      const session = await registerUser('lone@example.com');

      await request(server())
        .get('/api/v1/orders')
        .set('Authorization', authHeader(session))
        .expect(403);

      await request(server())
        .post('/api/v1/orders')
        .set('Authorization', authHeader(session))
        .send({
          customerId: '00000000-0000-0000-0000-000000000000',
          items: [],
        })
        .expect(403);
    });
  });
});
