import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import type { DocumentClassification } from '@prisma/client';

const CLASSIFICATIONS: DocumentClassification[] = [
  'INTERNAL',
  'RESTRICTED',
  'CONFIDENTIAL',
];

export class CreateDocumentDto {
  @ApiProperty({ example: 'Annual Report 2025', description: 'The title of the document' })
  @IsString()
  @MaxLength(160)
  title!: string;

  @ApiProperty({ example: 'Summarizes key performance metrics', description: 'Brief description' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ enum: ['INTERNAL', 'RESTRICTED', 'CONFIDENTIAL'], description: 'Security classification' })
  @IsOptional()
  @IsIn(CLASSIFICATIONS)
  classification?: DocumentClassification;

  @ApiProperty({ type: [String], description: 'List of category IDs to associate with this document' })
  @IsOptional()
  @IsString({ each: true })
  categoryIds?: string[];

  @ApiProperty({ description: 'Department that owns this document for access control' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  departmentId!: string;
}

