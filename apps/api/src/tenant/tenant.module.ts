import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { TenantController } from './tenant.controller';

@Module({
  imports: [AuthModule],
  controllers: [TenantController],
})
export class TenantModule {}
