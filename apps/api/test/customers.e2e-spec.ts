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

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
}

interface CustomerResponse {
  customer: Customer;
}

interface PaginatedCustomers {
  data: Customer[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

describe('Customers (e2e)', () => {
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

  async function createCustomer(
    session: Session,
    body: Record<string, unknown>,
  ): Promise<Customer> {
    const res = await request(server())
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .send(body)
      .expect(201);
    return (res.body as CustomerResponse).customer;
  }

  function authHeader(session: Session) {
    return `Bearer ${session.accessToken}`;
  }

  describe('CRUD as owner', () => {
    it('creates, lists, reads, updates, and deletes a customer', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');

      const created = await createCustomer(owner, {
        name: 'Alice Doe',
        email: 'alice@example.com',
        phone: '+1 555 0100',
      });

      expect(created.id).toBeDefined();
      expect(created.name).toBe('Alice Doe');
      expect(created.email).toBe('alice@example.com');
      expect(created.phone).toBe('+1 555 0100');
      expect(created.address).toBeNull();
      expect(created.notes).toBeNull();

      const listed = await request(server())
        .get('/api/v1/customers')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const listedBody = listed.body as PaginatedCustomers;
      expect(listedBody.data).toHaveLength(1);
      expect(listedBody.data[0].id).toBe(created.id);
      expect(listedBody.meta.total).toBe(1);

      const one = await request(server())
        .get(`/api/v1/customers/${created.id}`)
        .set('Authorization', authHeader(owner))
        .expect(200);
      expect((one.body as CustomerResponse).customer.id).toBe(created.id);

      const updated = await request(server())
        .patch(`/api/v1/customers/${created.id}`)
        .set('Authorization', authHeader(owner))
        .send({ address: '123 Main St', phone: null })
        .expect(200);
      const updatedCustomer = (updated.body as CustomerResponse).customer;
      expect(updatedCustomer.address).toBe('123 Main St');
      expect(updatedCustomer.phone).toBeNull();

      await request(server())
        .delete(`/api/v1/customers/${created.id}`)
        .set('Authorization', authHeader(owner))
        .expect(204);

      await request(server())
        .get(`/api/v1/customers/${created.id}`)
        .set('Authorization', authHeader(owner))
        .expect(404);
    });

    it('rejects invalid payloads with 400', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');

      await request(server())
        .post('/api/v1/customers')
        .set('Authorization', authHeader(owner))
        .send({ name: '' })
        .expect(400);

      await request(server())
        .post('/api/v1/customers')
        .set('Authorization', authHeader(owner))
        .send({ name: 'Bob', email: 'not-an-email' })
        .expect(400);

      await request(server())
        .post('/api/v1/customers')
        .set('Authorization', authHeader(owner))
        .send({ name: 'Bob', hacker: true })
        .expect(400);
    });
  });

  describe('tenant isolation', () => {
    it('keeps customers scoped to the owning organization', async () => {
      const { session: a } = await ownerInOrg('a@example.com', 'Org A');
      const { session: b } = await ownerInOrg('b@example.com', 'Org B');

      const created = await createCustomer(a, {
        name: 'Secret Client',
        email: 'secret@example.com',
      });

      const listedB = await request(server())
        .get('/api/v1/customers')
        .set('Authorization', authHeader(b))
        .expect(200);
      expect((listedB.body as PaginatedCustomers).data).toHaveLength(0);

      await request(server())
        .get(`/api/v1/customers/${created.id}`)
        .set('Authorization', authHeader(b))
        .expect(404);

      await request(server())
        .patch(`/api/v1/customers/${created.id}`)
        .set('Authorization', authHeader(b))
        .send({ name: 'Hijacked' })
        .expect(404);

      await request(server())
        .delete(`/api/v1/customers/${created.id}`)
        .set('Authorization', authHeader(b))
        .expect(404);

      const stillThere = await request(server())
        .get(`/api/v1/customers/${created.id}`)
        .set('Authorization', authHeader(a))
        .expect(200);
      expect((stillThere.body as CustomerResponse).customer.name).toBe(
        'Secret Client',
      );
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

      const byManager = await createCustomer(manager, {
        name: 'Walk-in',
        email: 'walkin@example.com',
      });

      await request(server())
        .get(`/api/v1/customers/${byManager.id}`)
        .set('Authorization', authHeader(staff))
        .expect(200);

      await request(server())
        .get('/api/v1/customers')
        .set('Authorization', authHeader(staff))
        .expect(200);

      await request(server())
        .post('/api/v1/customers')
        .set('Authorization', authHeader(staff))
        .send({ name: 'Not Allowed' })
        .expect(403);

      await request(server())
        .patch(`/api/v1/customers/${byManager.id}`)
        .set('Authorization', authHeader(staff))
        .send({ name: 'Hacked' })
        .expect(403);

      await request(server())
        .delete(`/api/v1/customers/${byManager.id}`)
        .set('Authorization', authHeader(staff))
        .expect(403);
    });
  });

  describe('pagination, search, and sorting', () => {
    it('paginates results and reports meta', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');

      for (let i = 0; i < 25; i += 1) {
        await createCustomer(owner, { name: `Customer ${i}` });
      }

      const res = await request(server())
        .get('/api/v1/customers?page=1&limit=10')
        .set('Authorization', authHeader(owner))
        .expect(200);

      const body = res.body as PaginatedCustomers;
      expect(body.data).toHaveLength(10);
      expect(body.meta).toEqual({
        page: 1,
        limit: 10,
        total: 25,
        totalPages: 3,
      });
    });

    it('searches by name and email', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      await createCustomer(owner, {
        name: 'Alice Smith',
        email: 'alice@corp.com',
      });
      await createCustomer(owner, { name: 'Bob Jones', email: 'bob@corp.com' });
      await createCustomer(owner, { name: 'Carol', email: 'carol@alice.io' });

      const byName = await request(server())
        .get('/api/v1/customers?search=smith')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const byNameBody = byName.body as PaginatedCustomers;
      expect(byNameBody.meta.total).toBe(1);
      expect(byNameBody.data[0].name).toBe('Alice Smith');

      const byEmail = await request(server())
        .get('/api/v1/customers?search=alice')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const byEmailBody = byEmail.body as PaginatedCustomers;
      expect(byEmailBody.meta.total).toBe(2);
    });

    it('sorts by name', async () => {
      const { session: owner } = await ownerInOrg('owner@example.com', 'Acme');
      await createCustomer(owner, { name: 'Charlie' });
      await createCustomer(owner, { name: 'Alice' });
      await createCustomer(owner, { name: 'Bob' });

      const sorted = await request(server())
        .get('/api/v1/customers?sort=name')
        .set('Authorization', authHeader(owner))
        .expect(200);
      const sortedBody = sorted.body as PaginatedCustomers;
      expect(sortedBody.data.map((c) => c.name)).toEqual([
        'Alice',
        'Bob',
        'Charlie',
      ]);
    });
  });

  describe('tenant requirement', () => {
    it('rejects customer access without an active tenant', async () => {
      const session = await registerUser('lone@example.com');

      await request(server())
        .get('/api/v1/customers')
        .set('Authorization', authHeader(session))
        .expect(403);

      await request(server())
        .post('/api/v1/customers')
        .set('Authorization', authHeader(session))
        .send({ name: 'X' })
        .expect(403);
    });
  });
});
