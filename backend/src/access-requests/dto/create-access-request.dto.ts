import { IsArray, IsEnum, IsNotEmpty, IsString, ArrayNotEmpty } from 'class-validator';
import { DocumentPermission } from '@prisma/client';
import { ApiProperty } from '@nestjs/swagger';

export class CreateAccessRequestDto {
  @ApiProperty({ example: 'uuid-123', description: 'The ID of the document to request access for' })
  @IsString()
  @IsNotEmpty()
  documentId: string;

  @ApiProperty({ 
    enum: DocumentPermission, 
    isArray: true, 
    example: ['VIEW', 'DOWNLOAD'],
    description: 'The permissions levels requested'
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(DocumentPermission, { each: true })
  permissions: DocumentPermission[];

  @ApiProperty({ example: 'Need a copy for Q3 reporting', description: 'The justification for the request' })
  @IsString()
  @IsNotEmpty()
  reason: string;
}
