import { IsEmail, IsIn, MaxLength } from 'class-validator';

import { UserRole } from '../../generated/prisma/enums';

export class InviteMemberDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsIn([UserRole.MANAGER, UserRole.EMPLOYEE], {
    message: 'Role must be MANAGER or EMPLOYEE',
  })
  role!: UserRole;
}
