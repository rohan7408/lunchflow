import { Controller, ForbiddenException, Get, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentTenant } from './decorators/current-tenant.decorator';
import { TenantGuard } from './guards/tenant.guard';

@Controller('tenant')
@UseGuards(JwtAuthGuard, TenantGuard)
export class TenantController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('context')
  async context(@CurrentTenant() tenantId: string) {
    const membership = await this.prisma.organizationMember.findFirst({
      where: { organizationId: tenantId, status: 'ACTIVE' },
      include: { organization: true },
    });
    if (!membership) {
      throw new ForbiddenException(
        'Your membership in this organization is no longer active',
      );
    }
    return {
      organization: membership.organization,
      role: membership.role,
    };
  }
}
