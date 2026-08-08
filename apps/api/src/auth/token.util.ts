import { createHash, randomBytes } from 'node:crypto';

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function generateToken(): string {
  return randomBytes(32).toString('hex');
}

export function parseTtlMs(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) {
    throw new Error(`Invalid TTL format: ${value}`);
  }
  const amount = Number(match[1]);
  const unit = match[2];
  const msPerUnit: Record<string, number> = {
    s: 1000,
    m: 60_000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * msPerUnit[unit];
}
