import { IsIn } from 'class-validator';

import { UserRole } from '../../generated/prisma/enums';

export class UpdateMemberRoleDto {
  @IsIn([UserRole.MANAGER, UserRole.EMPLOYEE], {
    message: 'Role must be MANAGER or EMPLOYEE',
  })
  role!: UserRole;
}
