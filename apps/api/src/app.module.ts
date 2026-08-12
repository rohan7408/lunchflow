import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { Redis } from 'ioredis';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { CustomersModule } from './customers/customers.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { InvoicesModule } from './invoices/invoices.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { NotificationsModule } from './notifications/notifications.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { AdminModule } from './admin/admin.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';
import { QueuesModule } from './queues/queues.module';
import { REDIS } from './redis/redis.constants';
import { RedisModule } from './redis/redis.module';
import { TenantModule } from './tenant/tenant.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    RedisModule,
    QueuesModule,
    ThrottlerModule.forRootAsync({
      inject: [REDIS],
      useFactory: (redis: Redis) => {
        const enabled = (process.env.THROTTLE_ENABLED ?? 'true') !== 'false';
        return {
          throttlers: enabled
            ? [
                {
                  name: 'default',
                  ttl: Number(process.env.THROTTLE_TTL_MS ?? 60_000),
                  limit: Number(process.env.THROTTLE_LIMIT ?? 100),
                },
              ]
            : [],
          storage: enabled
            ? new ThrottlerStorageRedisService(redis)
            : undefined,
        };
      },
    }),
    PrismaModule,
    AuthModule,
    OrganizationsModule,
    TenantModule,
    ProductsModule,
    CustomersModule,
    OrdersModule,
    InvoicesModule,
    PaymentsModule,
    DashboardModule,
    NotificationsModule,
    SubscriptionsModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
