/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('NotificationsController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let testUser: { id: string; email: string };
  let userToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);

    // Register a user for notification testing
    const email = `notif-user-${Date.now()}@example.com`;
    const regRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email,
        password: 'Password123!',
        name: 'Notification Test User',
      });

    userToken = regRes.body.accessToken;
    testUser = regRes.body.user;
  });

  afterAll(async () => {
    if (testUser) {
      await prisma.notification.deleteMany({ where: { userId: testUser.id } });
      await prisma.user.deleteMany({ where: { id: testUser.id } });
    }
    await app.close();
  });

  it('rejects unauthenticated GET /notifications with 401', async () => {
    await request(app.getHttpServer()).get('/notifications').expect(401);
  });

  it('returns empty notification list and zero unread count for new user', async () => {
    const res = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(res.body.data).toEqual([]);
    expect(res.body.meta.unreadCount).toBe(0);
    expect(res.body.meta.total).toBe(0);
  });

  it('creates notification and reads it via PATCH /notifications/:id/read', async () => {
    // Manually seed a notification
    const notification = await prisma.notification.create({
      data: {
        userId: testUser.id,
        type: 'TEST_ALERT',
        title: 'Test Order Created',
        body: 'Your test order was created successfully',
      },
    });

    const listRes = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(listRes.body.meta.total).toBe(1);
    expect(listRes.body.meta.unreadCount).toBe(1);

    // Mark as read
    const readRes = await request(app.getHttpServer())
      .patch(`/notifications/${notification.id}/read`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(readRes.body.isRead).toBe(true);

    const listAfterRes = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(listAfterRes.body.meta.unreadCount).toBe(0);
  });

  it('marks all notifications as read via PATCH /notifications/read-all', async () => {
    await prisma.notification.createMany({
      data: [
        { userId: testUser.id, type: 'ALERT_1', title: 'Unread 1' },
        { userId: testUser.id, type: 'ALERT_2', title: 'Unread 2' },
      ],
    });

    const markAllRes = await request(app.getHttpServer())
      .patch('/notifications/read-all')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(markAllRes.body.message).toBe('All notifications marked as read');

    const listRes = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(listRes.body.meta.unreadCount).toBe(0);
  });
});
