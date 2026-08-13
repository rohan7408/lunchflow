import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PlatformAdminGuard } from './platform-admin.guard';
import { AdminService } from './admin.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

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

  @Post('tenants')
  createTenant(
    @Body()
    body: {
      name: string;
      slug?: string;
      plan?: string;
      ownerId?: string;
    },
  ) {
    return this.adminService.createTenant(body);
  }

  @Patch('tenants/:id')
  updateTenant(
    @Param('id') tenantId: string,
    @Body()
    body: {
      name?: string;
      slug?: string;
      plan?: string;
      isActive?: boolean;
    },
  ) {
    return this.adminService.updateTenant(tenantId, body);
  }

  @Patch('tenants/:id/plan')
  updatePlan(
    @Param('id') tenantId: string,
    @Body() body: { plan: 'FREE' | 'PREMIUM' },
  ) {
    return this.adminService.updateTenantPlan(tenantId, body.plan);
  }

  @Delete('tenants/:id')
  deleteTenant(@Param('id') tenantId: string) {
    return this.adminService.deleteTenant(tenantId);
  }

  @Get('users')
  getUsers() {
    return this.adminService.getAllUsers();
  }

  @Post('users')
  createUser(
    @Body()
    body: {
      name: string;
      email: string;
      password?: string;
      isPlatformAdmin?: boolean;
      isEmailVerified?: boolean;
    },
  ) {
    return this.adminService.createUser(body);
  }

  @Patch('users/:id')
  updateUser(
    @Param('id') userId: string,
    @Body()
    body: {
      name?: string;
      email?: string;
      isPlatformAdmin?: boolean;
      isEmailVerified?: boolean;
    },
  ) {
    return this.adminService.updateUser(userId, body);
  }

  @Delete('users/:id')
  deleteUser(@CurrentUser() user: { id: string }, @Param('id') userId: string) {
    return this.adminService.deleteUser(user.id, userId);
  }
}
