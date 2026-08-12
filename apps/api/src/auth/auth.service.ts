import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EMAIL_JOBS } from '@launchflow/shared';

import { User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QueuesService } from '../queues/queues.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { PasswordService } from './password.service';
import { generateToken, hashToken } from './token.util';
import { TokensService } from './tokens.service';

const EMAIL_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly password: PasswordService,
    private readonly tokens: TokensService,
    private readonly queues: QueuesService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await this.password.hash(dto.password);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        passwordHash,
      },
    });

    // Auto-create default workspace for new user
    const slugBase =
      dto.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'my-company';
    const randomSuffix = Math.random().toString(36).substring(2, 6);
    const slug = `${slugBase}-${randomSuffix}`;

    const organization = await this.prisma.organization.create({
      data: {
        name: `${dto.name}'s Workspace`,
        slug,
      },
    });

    await this.prisma.organizationMember.create({
      data: {
        organizationId: organization.id,
        userId: user.id,
        role: 'OWNER',
        status: 'ACTIVE',
      },
    });

    await this.sendVerificationEmail(user);

    const { accessToken, refreshToken } = await this.issueTokens(user.id);
    return { user: this.toPublicUser(user), accessToken, refreshToken };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await this.password.verify(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const { accessToken, refreshToken } = await this.issueTokens(user.id);
    return { user: this.toPublicUser(user), accessToken, refreshToken };
  }

  async refresh(refreshToken: string) {
    return this.tokens.rotateRefreshToken(refreshToken);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.tokens.revokeRefreshToken(refreshToken);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }
    return this.toPublicUser(user);
  }

  async switchTenant(
    userId: string,
    organizationId: string,
    refreshToken: string,
  ) {
    const membership = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: { organizationId, userId },
      },
    });
    if (!membership || membership.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'You are not an active member of this organization',
      );
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const { accessToken, refreshToken: newRefreshToken } =
      await this.tokens.switchTenantContext(user, organizationId, refreshToken);

    return {
      user: this.toPublicUser(user),
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  async verifyEmail(token: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { emailVerificationTokenHash: hashToken(token) },
    });

    if (!user || !user.emailVerificationExpiresAt) {
      throw new UnauthorizedException('Invalid verification token');
    }
    if (user.emailVerificationExpiresAt < new Date()) {
      throw new UnauthorizedException('Verification token has expired');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        isEmailVerified: true,
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
      },
    });
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) {
      return;
    }

    const token = generateToken();
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS),
      },
    });

    const resetUrl = `${this.frontendUrl()}/auth/reset-password?token=${token}`;
    await this.queues.sendEmail(EMAIL_JOBS.sendPasswordReset, {
      to: user.email,
      subject: 'Reset your LaunchFlow password',
      text: `Reset your password using this link (valid for 24 hours):\n${resetUrl}`,
    });
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(dto.token) },
    });

    if (!record || record.usedAt || record.expiresAt <= new Date()) {
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    const passwordHash = await this.password.hash(dto.newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    await this.tokens.revokeAllForUser(record.userId);
  }

  private async issueTokens(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException();
    }

    const tenantId = await this.resolveActiveTenant(userId);

    const [accessToken, refreshToken] = await Promise.all([
      this.tokens.issueAccessToken(user, tenantId),
      this.tokens.issueRefreshToken(user.id, tenantId),
    ]);
    return { accessToken, refreshToken };
  }

  private async resolveActiveTenant(userId: string): Promise<string | null> {
    const membership = await this.prisma.organizationMember.findFirst({
      where: { userId, status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
      select: { organizationId: true },
    });
    return membership?.organizationId ?? null;
  }

  private async sendVerificationEmail(user: User): Promise<void> {
    const token = generateToken();
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerificationTokenHash: hashToken(token),
        emailVerificationExpiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS),
      },
    });

    const verifyUrl = `${this.frontendUrl()}/auth/verify-email?token=${token}`;
    await this.queues.sendEmail(EMAIL_JOBS.sendVerification, {
      to: user.email,
      subject: 'Verify your LaunchFlow email',
      text: `Verify your email using this link (valid for 24 hours):\n${verifyUrl}`,
    });
  }

  private frontendUrl(): string {
    return this.config.get<string>('FRONTEND_URL', 'http://localhost:3000');
  }

  private toPublicUser(user: User) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      isEmailVerified: user.isEmailVerified,
      isPlatformAdmin: user.isPlatformAdmin,
    };
  }
}
