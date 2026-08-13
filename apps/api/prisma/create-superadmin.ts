import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

async function createSuperAdmin(): Promise<void> {
  const rawEmail = process.env.SUPERADMIN_EMAIL;
  const rawPassword = process.env.SUPERADMIN_PASSWORD;

  if (!rawEmail || !rawPassword) {
    console.error(
      'Error: Both SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD environment variables must be set.',
    );
    console.error('Example usage:');
    console.error(
      '  SUPERADMIN_EMAIL="admin@example.com" SUPERADMIN_PASSWORD="StrongPassword123!" pnpm --filter @launchflow/api admin:create',
    );
    process.exit(1);
  }

  const email = rawEmail.trim().toLowerCase();
  const password = rawPassword;

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    console.error('Error: Invalid SUPERADMIN_EMAIL format.');
    process.exit(1);
  }

  // Validate password strength (minimum 12 characters, max 72 due to bcrypt limit)
  if (password.length < 12) {
    console.error('Error: SUPERADMIN_PASSWORD must be at least 12 characters long.');
    process.exit(1);
  }
  if (password.length > 72) {
    console.error('Error: SUPERADMIN_PASSWORD must not exceed 72 characters.');
    process.exit(1);
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('Error: DATABASE_URL environment variable is required.');
    process.exit(1);
  }

  // Configure PrismaPg adapter with SSL support for external PostgreSQL connections (e.g. Render)
  const isLocalDb =
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1') ||
    connectionString.includes('@db:');

  const adapter = new PrismaPg({
    connectionString,
    ...(isLocalDb ? {} : { ssl: { rejectUnauthorized: false } }),
  });

  const prisma = new PrismaClient({ adapter });

  try {
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      if (existingUser.isPlatformAdmin) {
        console.error(
          `Error: Account with email "${email}" already exists and is already a Super Admin. Silent overwrite is refused.`,
        );
      } else {
        console.error(
          `Error: User with email "${email}" already exists as a standard user. Silent overwrite is refused.`,
        );
      }
      process.exit(1);
    }

    const name = process.env.SUPERADMIN_NAME?.trim() || 'Super Admin';
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        isEmailVerified: true,
        isPlatformAdmin: true,
      },
    });

    console.log(`Super Admin account created successfully for: ${user.email}`);
  } catch (error) {
    console.error('Error creating Super Admin:', (error as Error).message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

createSuperAdmin();
