import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CurrentTenant } from '../tenant/decorators/current-tenant.decorator';
import { TenantGuard } from '../tenant/guards/tenant.guard';
import { SubscriptionLimitService } from './subscription-limit.service';
import { QueuesService } from '../queues/queues.service';
import { EMAIL_JOBS } from '@launchflow/shared';

@Controller('subscriptions')
@UseGuards(JwtAuthGuard, TenantGuard)
export class SubscriptionsController {
  constructor(
    private readonly limitsService: SubscriptionLimitService,
    private readonly queuesService: QueuesService,
  ) {}

  @Get('usage')
  getUsage(@CurrentTenant() tenantId: string) {
    return this.limitsService.getTenantUsage(tenantId);
  }

  @Post('contact-developer')
  async contactDeveloper(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: { id: string; name: string; email: string },
    @Body() body: { message?: string; requestedPlan?: string },
  ) {
    const usage = await this.limitsService.getTenantUsage(tenantId);

    // Queue upgrade notification email to developer
    await this.queuesService.sendEmail(EMAIL_JOBS.sendVerification, {
      to: 'developer@lunchflow.io',
      subject: `[Plan Upgrade Request] Tenant ${tenantId}`,
      text: `Upgrade Request Details:\nUser: ${user.name} (${user.email})\nTenant ID: ${tenantId}\nCurrent Plan: ${usage.plan}\nRequested Plan: ${body.requestedPlan ?? 'PREMIUM'}\nMessage: ${body.message ?? 'User requested custom pricing details for Premium upgrade.'}`,
    });

    return {
      ok: true,
      message:
        'Upgrade inquiry sent successfully! A developer will contact you shortly.',
    };
  }
}
