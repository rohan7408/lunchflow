import { Controller, ForbiddenException, Get, UseGuards } from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentTenant } from './decorators/current-tenant.decorator';
import { TenantGuard } from './guards/tenant.guard';

@Controller('tenant')
@UseGuards(JwtAuthGuard, TenantGuard)
export class TenantController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('context')
  async context(
    @CurrentUser() user: AuthenticatedUser,
    @CurrentTenant() tenantId: string,
  ) {
    const membership = await this.prisma.organizationMember.findFirst({
      where: { organizationId: tenantId, userId: user.id, status: 'ACTIVE' },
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
