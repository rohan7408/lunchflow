import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<{ user?: { id?: string } }>();
    const user = request.user;

    if (!user?.id) {
      throw new ForbiddenException('User authentication required');
    }

    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { isPlatformAdmin: true },
    });

    if (!dbUser || !dbUser.isPlatformAdmin) {
      throw new ForbiddenException(
        'Portal isolation access denied: Platform Admin privileges required.',
      );
    }

    return true;
  }
}
