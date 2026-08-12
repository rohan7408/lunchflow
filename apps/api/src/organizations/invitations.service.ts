import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EMAIL_JOBS } from '@launchflow/shared';

import { UserRole } from '../generated/prisma/client';
import { generateToken, hashToken } from '../auth/token.util';
import { PrismaService } from '../prisma/prisma.service';
import { QueuesService } from '../queues/queues.service';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { OrganizationsService } from './organizations.service';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
    private readonly queues: QueuesService,
    private readonly config: ConfigService,
  ) {}

  async invite(orgId: string, actorUserId: string, dto: InviteMemberDto) {
    await this.organizations.requireRole(orgId, actorUserId, [
      UserRole.OWNER,
      UserRole.MANAGER,
    ]);

    const email = dto.email.toLowerCase();
    if (email === actorUserId) {
      throw new BadRequestException('You cannot invite yourself');
    }

    const invitee = await this.prisma.user.findUnique({ where: { email } });
    if (invitee) {
      const member = await this.prisma.organizationMember.findUnique({
        where: {
          organizationId_userId: { organizationId: orgId, userId: invitee.id },
        },
      });
      if (member) {
        throw new BadRequestException('This user is already a member');
      }
    }

    const pending = await this.prisma.invitation.findFirst({
      where: {
        organizationId: orgId,
        email,
        status: 'PENDING',
      },
    });
    if (pending) {
      throw new ConflictException(
        'An invitation for this email is already pending',
      );
    }

    const token = generateToken();
    const invitation = await this.prisma.invitation.create({
      data: {
        organizationId: orgId,
        email,
        role: dto.role,
        status: 'PENDING',
        token: hashToken(token),
        expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
        createdById: actorUserId,
      },
    });

    const acceptUrl = `${this.config.get<string>('FRONTEND_URL', 'http://localhost:3000')}/accept-invitation?token=${token}`;
    await this.queues.sendEmail(EMAIL_JOBS.sendInvitation, {
      to: email,
      subject: 'You have been invited to join an organization',
      text: `You have been invited to join an organization on LaunchFlow.\nAccept the invitation using this link (valid for 7 days):\n${acceptUrl}`,
    });

    return { invitation: this.toPublicInvitation(invitation) };
  }

  async list(orgId: string, userId: string) {
    await this.organizations.requireMember(orgId, userId);

    const invitations = await this.prisma.invitation.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: 'desc' },
    });

    return invitations.map((i) => this.toPublicInvitation(i));
  }

  async accept(userId: string, dto: AcceptInvitationDto) {
    const invitation = await this.prisma.invitation.findUnique({
      where: { token: hashToken(dto.token) },
      include: { organization: true },
    });

    if (!invitation || invitation.status !== 'PENDING') {
      throw new NotFoundException('Invitation not found or already used');
    }
    if (invitation.expiresAt < new Date()) {
      throw new BadRequestException('Invitation has expired');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (invitation.email !== user.email.toLowerCase()) {
      throw new ForbiddenException(
        'This invitation was sent to a different email address',
      );
    }

    const existing = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: invitation.organizationId,
          userId,
        },
      },
    });
    if (existing) {
      throw new ConflictException(
        'You are already a member of this organization',
      );
    }

    const [membership] = await this.prisma.$transaction([
      this.prisma.organizationMember.create({
        data: {
          organizationId: invitation.organizationId,
          userId,
          role: invitation.role,
          status: 'ACTIVE',
        },
      }),
      this.prisma.invitation.update({
        where: { id: invitation.id },
        data: { status: 'ACCEPTED' },
      }),
    ]);

    return {
      organization: invitation.organization,
      membership,
    };
  }

  private toPublicInvitation(invitation: {
    id: string;
    email: string;
    role: UserRole;
    status: string;
    createdAt: Date;
    expiresAt: Date;
  }) {
    return {
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      status: invitation.status,
      createdAt: invitation.createdAt,
      expiresAt: invitation.expiresAt,
    };
  }
}
