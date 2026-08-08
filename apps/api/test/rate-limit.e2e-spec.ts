import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import Redis from 'ioredis';
import request from 'supertest';
import { App } from 'supertest/types';

import { AppModule } from './../src/app.module';

describe('Rate limiting (e2e)', () => {
  let app: INestApplication<App>;

  const originalEnv: Record<string, string | undefined> = {};

  beforeAll(async () => {
    for (const key of [
      'THROTTLE_ENABLED',
      'THROTTLE_TTL_MS',
      'THROTTLE_LIMIT',
      'THROTTLE_AUTH_TTL_MS',
      'THROTTLE_AUTH_LIMIT',
    ]) {
      originalEnv[key] = process.env[key];
    }

    process.env.THROTTLE_ENABLED = 'true';
    process.env.THROTTLE_TTL_MS = '60000';
    process.env.THROTTLE_LIMIT = '2';
    process.env.THROTTLE_AUTH_TTL_MS = '60000';
    process.env.THROTTLE_AUTH_LIMIT = '2';

    const redis = new Redis('redis://localhost:6379');
    await redis.flushdb();
    redis.disconnect();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('blocks requests beyond the global limit', async () => {
    await request(app.getHttpServer()).get('/api/v1/').expect(200);
    await request(app.getHttpServer()).get('/api/v1/').expect(200);
    await request(app.getHttpServer()).get('/api/v1/').expect(429);
  });

  it('applies a stricter limit to auth endpoints', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong-password' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong-password' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong-password' })
      .expect(429);
  });
});
