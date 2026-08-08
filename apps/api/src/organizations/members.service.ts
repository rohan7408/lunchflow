import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { UserRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { OrganizationsService } from './organizations.service';

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
  ) {}

  async list(orgId: string, userId: string) {
    await this.organizations.requireMember(orgId, userId);

    const members = await this.prisma.organizationMember.findMany({
      where: { organizationId: orgId },
      include: {
        user: {
          select: { id: true, name: true, email: true, isEmailVerified: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return members.map((m) => ({
      id: m.id,
      userId: m.userId,
      role: m.role,
      status: m.status,
      joinedAt: m.createdAt,
      user: m.user,
    }));
  }

  async changeRole(
    orgId: string,
    actorUserId: string,
    memberUserId: string,
    dto: UpdateMemberRoleDto,
  ) {
    await this.organizations.requireRole(orgId, actorUserId, [UserRole.OWNER]);

    const target = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: { organizationId: orgId, userId: memberUserId },
      },
    });
    if (!target || target.status !== 'ACTIVE') {
      throw new NotFoundException('Member not found');
    }
    if (target.userId === actorUserId) {
      throw new BadRequestException('You cannot change your own role');
    }
    if (target.role === UserRole.OWNER) {
      throw new BadRequestException('You cannot change the owner role');
    }

    const member = await this.prisma.organizationMember.update({
      where: { id: target.id },
      data: { role: dto.role },
    });

    return { member };
  }

  async remove(orgId: string, actorUserId: string, memberUserId: string) {
    await this.organizations.requireRole(orgId, actorUserId, [UserRole.OWNER]);

    const target = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: { organizationId: orgId, userId: memberUserId },
      },
    });
    if (!target || target.status !== 'ACTIVE') {
      throw new NotFoundException('Member not found');
    }
    if (target.userId === actorUserId) {
      throw new BadRequestException('You cannot remove yourself');
    }
    if (target.role === UserRole.OWNER) {
      throw new BadRequestException('You cannot remove the owner');
    }

    await this.prisma.organizationMember.delete({ where: { id: target.id } });
    return { removed: true };
  }
}
