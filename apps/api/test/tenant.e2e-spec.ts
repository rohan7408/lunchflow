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

describe('Tenant context and cross-tenant access (e2e)', () => {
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
    await prisma.invitation.deleteMany();
    await prisma.organizationMember.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.user.deleteMany();
  });

  function server() {
    return app.getHttpServer();
  }

  function decodeJwtPayload(token: string): Record<string, unknown> {
    const payload = token.split('.')[1];
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = Buffer.from(normalized, 'base64').toString('utf8');
    return JSON.parse(json) as Record<string, unknown>;
  }

  interface TokenPair {
    accessToken: string;
    refreshToken: string;
  }

  async function registerUser(email: string): Promise<Session> {
    const res = await request(server())
      .post('/api/v1/auth/register')
      .send({ email, name: email.split('@')[0], password: 'password123' })
      .expect(201);
    const body = res.body as TokenPair;
    return {
      accessToken: body.accessToken,
      refreshToken: body.refreshToken,
    };
  }

  async function login(email: string): Promise<Session> {
    const res = await request(server())
      .post('/api/v1/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);
    const body = res.body as TokenPair;
    return {
      accessToken: body.accessToken,
      refreshToken: body.refreshToken,
    };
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

  describe('tenant context in the JWT', () => {
    it('issues an access token without a tenant when the user has no organizations', async () => {
      const session = await registerUser('solo@example.com');

      expect(decodeJwtPayload(session.accessToken).tenantId).toBeNull();
    });

    it('defaults the active tenant to the first active membership on login', async () => {
      const session = await registerUser('owner@example.com');
      const first = await createOrg(session, 'First Org');
      await createOrg(session, 'Second Org');

      const reLogin = await login('owner@example.com');

      expect(decodeJwtPayload(reLogin.accessToken).tenantId).toBe(
        first.organization.id,
      );
    });
  });

  describe('switching the active tenant', () => {
    it('re-issues tokens bound to the new organization and revokes the old refresh token', async () => {
      const session = await registerUser('switcher@example.com');
      const first = await createOrg(session, 'First Org');
      const second = await createOrg(session, 'Second Org');
      const reLogin = await login('switcher@example.com');
      expect(decodeJwtPayload(reLogin.accessToken).tenantId).toBe(
        first.organization.id,
      );

      const res = await request(server())
        .post('/api/v1/auth/switch-tenant')
        .set('Authorization', `Bearer ${reLogin.accessToken}`)
        .send({
          organizationId: second.organization.id,
          refreshToken: reLogin.refreshToken,
        })
        .expect(200);

      const body = res.body as TokenPair;
      expect(decodeJwtPayload(body.accessToken).tenantId).toBe(
        second.organization.id,
      );

      await request(server())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: reLogin.refreshToken })
        .expect(401);
    });

    it('preserves the tenant across refresh-token rotation', async () => {
      const session = await registerUser('switcher@example.com');
      await createOrg(session, 'First Org');
      const second = await createOrg(session, 'Second Org');
      const reLogin = await login('switcher@example.com');

      const switched = await request(server())
        .post('/api/v1/auth/switch-tenant')
        .set('Authorization', `Bearer ${reLogin.accessToken}`)
        .send({
          organizationId: second.organization.id,
          refreshToken: reLogin.refreshToken,
        })
        .expect(200);

      const switchedBody = switched.body as TokenPair;
      const rotated = await request(server())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: switchedBody.refreshToken })
        .expect(200);

      const rotatedBody = rotated.body as TokenPair;
      expect(decodeJwtPayload(rotatedBody.accessToken).tenantId).toBe(
        second.organization.id,
      );
    });

    it('rejects switching to an organization the user does not belong to', async () => {
      const owner = await registerUser('owner@example.com');
      const outsider = await registerUser('outsider@example.com');
      const org = await createOrg(owner, 'Owner Org');

      await request(server())
        .post('/api/v1/auth/switch-tenant')
        .set('Authorization', `Bearer ${outsider.accessToken}`)
        .send({
          organizationId: org.organization.id,
          refreshToken: outsider.refreshToken,
        })
        .expect(403);
    });
  });

  describe('cross-tenant access to organizations', () => {
    it('denies reading and managing another tenant organization', async () => {
      const a = await registerUser('a@example.com');
      const b = await registerUser('b@example.com');
      const orgA = await createOrg(a, 'Org A');
      await createOrg(b, 'Org B');

      await request(server())
        .get(`/api/v1/organizations/${orgA.organization.id}`)
        .set('Authorization', `Bearer ${b.accessToken}`)
        .expect(403);

      await request(server())
        .get(`/api/v1/organizations/${orgA.organization.id}/members`)
        .set('Authorization', `Bearer ${b.accessToken}`)
        .expect(403);

      await request(server())
        .patch(`/api/v1/organizations/${orgA.organization.id}`)
        .set('Authorization', `Bearer ${b.accessToken}`)
        .send({ name: 'Hijacked' })
        .expect(403);
    });
  });

  describe('tenant context endpoint', () => {
    it('returns the active organization for a member', async () => {
      const session = await registerUser('member@example.com');
      const org = await createOrg(session, 'Acme');
      const reLogin = await login('member@example.com');

      const res = await request(server())
        .get('/api/v1/tenant/context')
        .set('Authorization', `Bearer ${reLogin.accessToken}`)
        .expect(200);

      const body = res.body as {
        organization: { id: string };
        role: string;
      };
      expect(body.organization.id).toBe(org.organization.id);
      expect(body.role).toBe('OWNER');
    });

    it('reflects the organization after switching tenants', async () => {
      const session = await registerUser('member@example.com');
      await createOrg(session, 'First Org');
      const second = await createOrg(session, 'Second Org');
      const reLogin = await login('member@example.com');

      const switched = await request(server())
        .post('/api/v1/auth/switch-tenant')
        .set('Authorization', `Bearer ${reLogin.accessToken}`)
        .send({
          organizationId: second.organization.id,
          refreshToken: reLogin.refreshToken,
        })
        .expect(200);

      const switchedBody = switched.body as TokenPair;
      const res = await request(server())
        .get('/api/v1/tenant/context')
        .set('Authorization', `Bearer ${switchedBody.accessToken}`)
        .expect(200);

      const body = res.body as { organization: { id: string } };
      expect(body.organization.id).toBe(second.organization.id);
    });

    it('rejects requests without an active tenant', async () => {
      await registerUser('lone@example.com');
      const reLogin = await login('lone@example.com');
      expect(decodeJwtPayload(reLogin.accessToken).tenantId).toBeNull();

      await request(server())
        .get('/api/v1/tenant/context')
        .set('Authorization', `Bearer ${reLogin.accessToken}`)
        .expect(403);
    });

    it('rejects a token whose membership has been revoked', async () => {
      const session = await registerUser('member@example.com');
      const org = await createOrg(session, 'Acme');
      const reLogin = await login('member@example.com');

      await prisma.organizationMember.deleteMany({
        where: { organizationId: org.organization.id },
      });

      await request(server())
        .get('/api/v1/tenant/context')
        .set('Authorization', `Bearer ${reLogin.accessToken}`)
        .expect(403);
    });
  });
});
