import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  EMAIL_JOBS,
  INVOICE_JOBS,
  NOTIFICATION_JOBS,
  QUEUE_NAMES,
} from '@launchflow/shared';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import request from 'supertest';
import { App } from 'supertest/types';

import { REDIS } from '../src/redis/redis.constants';
import { AppModule } from './../src/app.module';

interface Session {
  accessToken: string;
  refreshToken: string;
}

interface Organization {
  organization: { id: string; name: string; slug: string };
  membership: { role: string };
}

const QUEUE_PREFIX = process.env.REDIS_QUEUE_PREFIX ?? 'launchflow';

describe('Background jobs (e2e)', () => {
  let app: INestApplication<App>;
  let redis: Redis;
  let emailQueue: Queue;
  let invoiceQueue: Queue;
  let notificationQueue: Queue;

  function newQueue(name: string): Queue {
    return new Queue(name, {
      connection: new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
        maxRetriesPerRequest: null,
      }),
      prefix: QUEUE_PREFIX,
    });
  }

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

    redis = app.get(REDIS);
    await redis.flushdb();

    emailQueue = newQueue(QUEUE_NAMES.email);
    invoiceQueue = newQueue(QUEUE_NAMES.invoice);
    notificationQueue = newQueue(QUEUE_NAMES.notification);
  });

  afterAll(async () => {
    await Promise.all([
      emailQueue.close(),
      invoiceQueue.close(),
      notificationQueue.close(),
    ]);
    await app.close();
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

  function authHeader(session: Session) {
    return `Bearer ${session.accessToken}`;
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
  ): Promise<{ id: string; number: string }> {
    const res = await request(server())
      .post('/api/v1/orders')
      .set('Authorization', authHeader(session))
      .send(body)
      .expect(201);
    return (res.body as { order: { id: string; number: string } }).order;
  }

  async function waitingJobs(queue: Queue): Promise<{ name: string }[]> {
    const jobs = await queue.getJobs(['waiting', 'delayed', 'active']);
    return jobs.map((job) => ({ name: job.name }));
  }

  it('enqueues a verification email job on registration', async () => {
    await request(server())
      .post('/api/v1/auth/register')
      .send({
        email: 'verify-jobs@example.com',
        name: 'Verifier',
        password: 'password123',
      })
      .expect(201);

    const names = (await waitingJobs(emailQueue)).map((job) => job.name);
    expect(names).toContain(EMAIL_JOBS.sendVerification);
  });

  it('enqueues an invitation email job when a member is invited', async () => {
    const { session: owner, org } = await ownerInOrg(
      'inviter-jobs@example.com',
      'Acme',
    );

    await request(server())
      .post(`/api/v1/organizations/${org.organization.id}/invitations`)
      .set('Authorization', authHeader(owner))
      .send({ email: 'invitee-jobs@example.com', role: 'EMPLOYEE' })
      .expect(201);

    const names = (await waitingJobs(emailQueue)).map((job) => job.name);
    expect(names).toContain(EMAIL_JOBS.sendInvitation);
  });

  it('enqueues a low-stock notification when a product runs low', async () => {
    const { session: owner } = await ownerInOrg(
      'stock-jobs@example.com',
      'Acme',
    );

    await createProduct(owner, 'Oat Milk', 4.5, 2);

    const names = (await waitingJobs(notificationQueue)).map((job) => job.name);
    expect(names).toContain(NOTIFICATION_JOBS.lowStock);
  });

  it('enqueues an order-created notification and an invoice email job', async () => {
    const { session: owner } = await ownerInOrg(
      'flow-jobs@example.com',
      'Acme',
    );

    const product = await createProduct(owner, 'Burger', 9.99, 10);
    const customer = await createCustomer(owner, 'Alice Doe');
    const order = await createOrder(owner, {
      customerId: customer.id,
      items: [{ productId: product.id, quantity: 2 }],
      taxRate: 8,
    });

    const notificationNames = (await waitingJobs(notificationQueue)).map(
      (job) => job.name,
    );
    expect(notificationNames).toContain(NOTIFICATION_JOBS.orderCreated);

    await request(server())
      .post('/api/v1/invoices')
      .set('Authorization', authHeader(owner))
      .send({ orderId: order.id })
      .expect(201);

    const invoiceNames = (await waitingJobs(invoiceQueue)).map(
      (job) => job.name,
    );
    expect(invoiceNames).toContain(INVOICE_JOBS.generated);
  });
});
