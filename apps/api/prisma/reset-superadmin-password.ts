import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import { createCliPrismaClient } from './cli-prisma';

async function resetSuperAdminPassword(): Promise<void> {
  const rawEmail = process.env.SUPERADMIN_EMAIL;
  const rawNewPassword = process.env.SUPERADMIN_NEW_PASSWORD;

  if (!rawEmail || !rawNewPassword) {
    console.error(
      'Error: Both SUPERADMIN_EMAIL and SUPERADMIN_NEW_PASSWORD environment variables must be set.',
    );
    console.error('Example usage:');
    console.error(
      '  SUPERADMIN_EMAIL="admin@example.com" SUPERADMIN_NEW_PASSWORD="YourNewStrongPassword123!" pnpm --filter @launchflow/api admin:reset-password',
    );
    process.exit(1);
  }

  const email = rawEmail.trim().toLowerCase();
  const newPassword = rawNewPassword;

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    console.error('Error: Invalid SUPERADMIN_EMAIL format.');
    process.exit(1);
  }

  // Validate password length (minimum 12 characters, max 72 due to bcrypt limit)
  if (newPassword.length < 12) {
    console.error(
      'Error: SUPERADMIN_NEW_PASSWORD must be at least 12 characters long.',
    );
    process.exit(1);
  }
  if (newPassword.length > 72) {
    console.error(
      'Error: SUPERADMIN_NEW_PASSWORD must not exceed 72 characters.',
    );
    process.exit(1);
  }

  const prisma = createCliPrismaClient();

  try {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      console.error(`Error: Account with email "${email}" does not exist.`);
      process.exit(1);
    }

    if (!user.isPlatformAdmin) {
      console.error(
        `Error: Account with email "${email}" is not a platform Super Admin. Password reset is refused.`,
      );
      process.exit(1);
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const now = new Date();

    // Transactionally update password and invalidate all active sessions/refresh tokens
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
      prisma.session.deleteMany({
        where: { userId: user.id },
      }),
      prisma.passwordResetToken.deleteMany({
        where: { userId: user.id },
      }),
    ]);

    console.log(`Super Admin password reset successfully for: ${user.email}`);
  } catch (error) {
    console.error(
      'Error resetting Super Admin password:',
      (error as Error).message,
    );
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

resetSuperAdminPassword();
