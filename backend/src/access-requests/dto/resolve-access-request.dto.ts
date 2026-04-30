import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum AccessRequestAction {
  APPROVE = 'approve',
  REJECT = 'reject',
}

export class ResolveAccessRequestDto {
  @ApiProperty({ enum: AccessRequestAction, description: 'The action to perform on the request' })
  @IsEnum(AccessRequestAction)
  @IsNotEmpty()
  action: AccessRequestAction;
}
