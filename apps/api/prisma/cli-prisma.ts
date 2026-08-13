import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

/**
 * Shared Prisma Client factory for trusted CLI administration utilities.
 * Configures the PrismaPg adapter with TLS/SSL settings required for
 * external PostgreSQL database connections (such as Render PostgreSQL).
 */
export function createCliPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('Error: DATABASE_URL environment variable is required.');
    process.exit(1);
  }

  const isLocalDb =
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1') ||
    connectionString.includes('@db:');

  const adapter = new PrismaPg({
    connectionString,
    ...(isLocalDb ? {} : { ssl: { rejectUnauthorized: false } }),
  });

  return new PrismaClient({ adapter });
}
