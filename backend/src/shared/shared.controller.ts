import { Controller, Get, Param, NotFoundException, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

@ApiTags('Shared')
@Controller('shared')
export class SharedController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  @Get(':token')
  @ApiOperation({ summary: 'Get public document metadata by share token (no auth required)' })
  async getSharedDocument(@Param('token') token: string) {
    const doc = await this.prisma.document.findUnique({
      where: { shareToken: token },
      include: { uploadedBy: { select: { name: true, email: true } } },
    });

    if (!doc || !doc.isShared || doc.isDeleted) {
      throw new NotFoundException('Shared document not found or link has been revoked');
    }

    return {
      id: doc.id,
      title: doc.title,
      description: doc.description,
      classification: doc.classification,
      status: doc.status,
      mimeType: doc.mimeType,
      originalFilename: doc.originalFilename,
      sizeBytes: doc.sizeBytes.toString(),
      createdAt: doc.createdAt.toISOString(),
      uploadedBy: doc.uploadedBy
        ? { name: doc.uploadedBy.name ?? null, email: doc.uploadedBy.email }
        : null,
      shareToken: token,
    };
  }

  @Get(':token/view')
  @ApiOperation({ summary: 'Stream the shared document file (no auth required)' })
  async viewSharedDocument(@Param('token') token: string, @Res() res: Response) {
    const doc = await this.prisma.document.findUnique({
      where: { shareToken: token },
    });

    if (!doc || !doc.isShared || doc.isDeleted) {
      throw new NotFoundException('Shared document not found or link has been revoked');
    }

    res.set({
      'Content-Type': doc.mimeType,
      'Content-Disposition': `inline; filename="${encodeURIComponent(doc.originalFilename)}"`,
    });

    const stream = await this.storageService.getFileStream(
      doc.storageKey,
      doc.storageProvider,
    );
    stream.pipe(res);
  }
}
