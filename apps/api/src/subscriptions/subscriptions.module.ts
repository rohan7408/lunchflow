import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { QueuesModule } from '../queues/queues.module';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionLimitService } from './subscription-limit.service';

@Module({
  imports: [PrismaModule, QueuesModule],
  controllers: [SubscriptionsController],
  providers: [SubscriptionLimitService],
  exports: [SubscriptionLimitService],
})
export class SubscriptionsModule {}
