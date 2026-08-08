import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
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

interface PaginatedResponse {
  data: unknown[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

describe('Caching (e2e)', () => {
  let app: INestApplication<App>;
  let redis: Redis;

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
  });

  afterAll(async () => {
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

  async function tenantCacheKeys(tenantId: string): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const keys: string[] = [];
      const stream = redis.scanStream({
        match: `lf:cache:${tenantId}:*`,
        count: 100,
      });
      stream.on('data', (chunk: string[]) => keys.push(...chunk));
      stream.on('end', () => resolve(keys));
      stream.on('error', reject);
    });
  }

  it('caches a list response and invalidates it on a write', async () => {
    const { session: owner, org } = await ownerInOrg(
      'cache@example.com',
      'Acme',
    );

    const first = await request(server())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);
    expect((first.body as PaginatedResponse).meta.total).toBe(0);

    const keysAfterList = await tenantCacheKeys(org.organization.id);
    expect(keysAfterList.length).toBeGreaterThan(0);

    await request(server())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Burger', price: 9.99, stock: 10 })
      .expect(201);

    const keysAfterWrite = await tenantCacheKeys(org.organization.id);
    expect(keysAfterWrite.length).toBe(0);

    const second = await request(server())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);
    expect((second.body as PaginatedResponse).meta.total).toBe(1);
  });

  it('serves a second read from the cache', async () => {
    const { session: owner, org } = await ownerInOrg(
      'cache2@example.com',
      'Acme',
    );

    await request(server())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);

    const keysAfterFirst = await tenantCacheKeys(org.organization.id);
    expect(keysAfterFirst.length).toBeGreaterThan(0);

    await request(server())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);

    const keysAfterSecond = await tenantCacheKeys(org.organization.id);
    expect(keysAfterSecond).toEqual(keysAfterFirst);
  });
});
