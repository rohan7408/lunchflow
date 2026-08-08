import { IsString, IsUUID, MinLength } from 'class-validator';

export class SwitchTenantDto {
  @IsUUID()
  organizationId: string;

  @IsString()
  @MinLength(16)
  refreshToken: string;
}
