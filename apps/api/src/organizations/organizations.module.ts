import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { InvitationsController } from './invitations.controller';
import { InvitationsService } from './invitations.service';
import { MembersService } from './members.service';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';

@Module({
  imports: [AuthModule],
  controllers: [OrganizationsController, InvitationsController],
  providers: [OrganizationsService, MembersService, InvitationsService],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
