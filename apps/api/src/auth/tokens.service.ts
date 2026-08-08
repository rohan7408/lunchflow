import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { generateToken, hashToken, parseTtlMs } from './token.util';

@Injectable()
export class TokensService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async issueAccessToken(
    user: {
      id: string;
      email: string;
      name: string;
      isEmailVerified: boolean;
    },
    tenantId: string | null,
  ): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.isEmailVerified,
      tenantId,
    };
    return this.jwtService.signAsync(payload);
  }

  async issueRefreshToken(
    userId: string,
    tenantId: string | null,
  ): Promise<string> {
    const token = generateToken();
    const ttl = this.config.get<string>('JWT_REFRESH_TTL', '7d');
    const expiresAt = new Date(Date.now() + parseTtlMs(ttl));
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tenantId,
        tokenHash: hashToken(token),
        expiresAt,
      },
    });
    return token;
  }

  async rotateRefreshToken(refreshToken: string): Promise<{
    accessToken: string;
    refreshToken: string;
    userId: string;
  }> {
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
      include: { user: true },
    });

    if (!record) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (record.revokedAt || record.expiresAt <= new Date()) {
      throw new UnauthorizedException('Refresh token is expired or revoked');
    }

    await this.prisma.refreshToken.update({
      where: { id: record.id },
      data: { revokedAt: new Date() },
    });

    const accessToken = await this.issueAccessToken(
      record.user,
      record.tenantId,
    );
    const newRefreshToken = await this.issueRefreshToken(
      record.userId,
      record.tenantId,
    );

    return {
      accessToken,
      refreshToken: newRefreshToken,
      userId: record.userId,
    };
  }

  /**
   * Switches the caller's active tenant and issues a fresh token pair bound to
   * the new organization. The previous refresh token is revoked.
   */
  async switchTenantContext(
    user: {
      id: string;
      email: string;
      name: string;
      isEmailVerified: boolean;
    },
    organizationId: string,
    currentRefreshToken: string,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    userId: string;
  }> {
    await this.revokeRefreshToken(currentRefreshToken);

    const accessToken = await this.issueAccessToken(user, organizationId);
    const newRefreshToken = await this.issueRefreshToken(
      user.id,
      organizationId,
    );

    return {
      accessToken,
      refreshToken: newRefreshToken,
      userId: user.id,
    };
  }

  async revokeRefreshToken(refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
