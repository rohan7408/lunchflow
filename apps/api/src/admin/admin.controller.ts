import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PlatformAdminGuard } from './platform-admin.guard';
import { AdminService } from './admin.service';

@Controller('admin')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  getStats() {
    return this.adminService.getPlatformStats();
  }

  @Get('tenants')
  getTenants() {
    return this.adminService.getAllTenants();
  }

  @Get('users')
  getUsers() {
    return this.adminService.getAllUsers();
  }

  @Patch('tenants/:id/plan')
  updatePlan(
    @Param('id') tenantId: string,
    @Body() body: { plan: 'FREE' | 'PREMIUM' },
  ) {
    return this.adminService.updateTenantPlan(tenantId, body.plan);
  }
}
