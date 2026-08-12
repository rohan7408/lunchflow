import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';

import { OrganizationMember, UserRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateOrganizationDto) {
    const ownedOrgsCount = await this.prisma.organizationMember.count({
      where: { userId, role: UserRole.OWNER, status: 'ACTIVE' },
    });
    if (ownedOrgsCount >= 1) {
      const members = await this.prisma.organizationMember.findMany({
        where: { userId, role: UserRole.OWNER, status: 'ACTIVE' },
        include: { organization: true },
      });
      const hasPremium = members.some((m) => m.organization.plan === 'PREMIUM');
      if (!hasPremium) {
        throw new ForbiddenException(
          'FREE plan allows a maximum of 1 Organization workspace. Upgrade to PREMIUM to create unlimited workspaces.',
        );
      }
    }

    if (dto.slug) {
      const taken = await this.prisma.organization.findUnique({
        where: { slug: dto.slug },
      });
      if (taken) {
        throw new ConflictException('Slug is already in use');
      }
    }

    const slug = dto.slug ?? (await this.uniqueSlug(dto.name));

    return this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: { name: dto.name, slug },
      });
      const membership = await tx.organizationMember.create({
        data: {
          organizationId: organization.id,
          userId,
          role: UserRole.OWNER,
          status: 'ACTIVE',
        },
      });
      return { organization, membership };
    });
  }

  async listForUser(userId: string) {
    const memberships = await this.prisma.organizationMember.findMany({
      where: { userId },
      include: { organization: true },
      orderBy: { createdAt: 'asc' },
    });

    return memberships.map((m) => ({
      organization: m.organization,
      role: m.role,
      status: m.status,
    }));
  }

  async findOne(orgId: string, userId: string) {
    const membership = await this.requireMember(orgId, userId);
    const organization = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    return { organization, membership };
  }

  async update(orgId: string, userId: string, dto: UpdateOrganizationDto) {
    await this.requireRole(orgId, userId, [UserRole.OWNER]);

    const data: { name?: string; slug?: string } = {};
    if (dto.name !== undefined) {
      data.name = dto.name;
    }
    if (dto.slug !== undefined) {
      data.slug = dto.slug;
    }

    if (data.slug !== undefined) {
      const taken = await this.prisma.organization.findUnique({
        where: { slug: data.slug },
      });
      if (taken && taken.id !== orgId) {
        throw new ConflictException('Slug is already in use');
      }
    }

    const organization = await this.prisma.organization.update({
      where: { id: orgId },
      data,
    });

    return { organization };
  }

  async requireMember(
    orgId: string,
    userId: string,
  ): Promise<OrganizationMember> {
    const organization = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    const membership = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: { organizationId: orgId, userId },
      },
    });
    if (!membership || membership.status !== 'ACTIVE') {
      throw new ForbiddenException('You are not a member of this organization');
    }

    return membership;
  }

  async requireRole(
    orgId: string,
    userId: string,
    roles: UserRole[],
  ): Promise<OrganizationMember> {
    const membership = await this.requireMember(orgId, userId);
    if (!roles.includes(membership.role)) {
      throw new ForbiddenException(
        'You do not have permission to perform this action',
      );
    }
    return membership;
  }

  async uniqueSlug(base: string): Promise<string> {
    const slug = slugify(base) || 'organization';
    const existing = await this.prisma.organization.findUnique({
      where: { slug },
    });
    if (!existing) {
      return slug;
    }
    return `${slug}-${randomBytes(2).toString('hex')}`;
  }
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
