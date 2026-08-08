export interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  emailVerified: boolean;
  tenantId: string | null;
}
