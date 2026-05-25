import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
   BadRequestException,
   NotFoundException,
   ForbiddenException,
  Query,
  HttpException,
  Req,
 } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { existsSync, unlinkSync } from 'fs';
import type { Response } from 'express';
import type { Request } from 'express';
import { DocumentPermission, Permission } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import { ApiTags, ApiOperation, ApiBody, ApiConsumes } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { DocumentPermissionGuard } from '../access-control/document-permission.guard';
import { RequireDocumentPermission } from '../access-control/document-permission.decorator';
import { PermissionGuard } from '../permissions/guards/permission.guard';
import { RequirePermission } from '../permissions/decorators/permission.decorator';
import type { AuthUser } from '../auth/types/auth-user.type';
import { RejectDocumentDto } from './dto/review-document.dto';
import { CreateDocumentDto } from './dto/create-document.dto';
import { DocumentsService } from './documents.service';
import { SettingsService } from '../settings/settings.service';
import { StorageService } from '../storage/storage.service';
import { PermissionsService } from '../permissions/permissions.service';
import { EventsService } from '../events/events.service';
import { PrismaService } from '../prisma/prisma.service';
import { getTempPath } from '../config/storage-path';
import { DropboxResponseError } from 'dropbox';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UsersService } from '../users/users.service';

@ApiTags('Documents')
@Controller('documents')
export class DocumentsController {
  private readonly logger = new Logger(DocumentsController.name);

  constructor(
    private readonly documentsService: DocumentsService,
    private readonly settingsService: SettingsService,
    private readonly storageService: StorageService,
    private readonly permissionsService: PermissionsService,
    private readonly eventsService: EventsService,
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  async list(@CurrentUser() user: AuthUser) {
    const perms = await this.permissionsService.getUserPermissions(user.userId);
    const permStrings = new Set(Array.from(perms).map(String));
    return this.documentsService.listForUser(
      user.userId,
      user.role,
      permStrings,
      user.departmentId ?? null,
    );
  }

  @Get('pending')
  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission(Permission.DOCUMENT_APPROVE)
  @ApiOperation({ summary: 'List documents pending approval' })
  async listPending(@CurrentUser() user: AuthUser) {
    const perms = await this.permissionsService.getUserPermissions(user.userId);
    const permStrings = new Set(Array.from(perms).map(String));
    return this.documentsService.listPending(
      user.userId,
      user.role,
      permStrings,
      user.departmentId ?? null,
    );
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const perms = await this.permissionsService.getUserPermissions(user.userId);
    const permStrings = new Set(Array.from(perms).map(String));
    return this.documentsService.getForUser(
      user.userId,
      id,
      user.role,
      permStrings,
      user.departmentId ?? null,
    );
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a document with file' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: getTempPath(),
        filename: (_req, file, cb) => {
          const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
          cb(null, `${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
      // Upper bound safety net (e.g. 500MB) to prevent disk exhaustion. Exact limit checked in handler.
      limits: { fileSize: 500 * 1024 * 1024 }, 
    }),
  )
  async create(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: CreateDocumentDto,
  ) {
    if (!file) throw new BadRequestException('A file is required');

    const uploadId = randomBytes(8).toString('hex');
    this.logger.log(
      `[upload:${uploadId}] start userId=${user.userId} email=${user.email} original=${file.originalname} mime=${file.mimetype} size=${file.size} temp=${file.path}`,
    );

    // 1. Dynamic Validation against Settings
    const allowedMimes = await this.settingsService.getAllowedMimeTypes();
    const maxSizeBytes = await this.settingsService.getMaxUploadSizeBytes();

    if (!allowedMimes.includes(file.mimetype)) {
      if (existsSync(file.path)) unlinkSync(file.path);
      this.logger.warn(
        `[upload:${uploadId}] rejected mime=${file.mimetype} allowed=${allowedMimes.join(',')}`,
      );
      throw new BadRequestException(`File type not allowed. Supported: ${allowedMimes.join(', ')}`);
    }

    if (file.size > maxSizeBytes) {
      if (existsSync(file.path)) unlinkSync(file.path);
      this.logger.warn(
        `[upload:${uploadId}] rejected too_large size=${file.size} max=${maxSizeBytes}`,
      );
      throw new BadRequestException(`File exceeds maximum allowed size of ${maxSizeBytes / 1024 / 1024}MB`);
    }

    // 3. Check total storage quota (LOCAL only)
    const provider = await this.settingsService.getStorageProvider();
    this.logger.log(`[upload:${uploadId}] active_storage_provider=${provider}`);
    if (provider === 'LOCAL') {
      const limitBytes = await this.settingsService.getLocalStorageLimitBytes();
      const usedAgg = await this.prisma.document.aggregate({
        where: { isDeleted: false, storageProvider: 'LOCAL' },
        _sum: { sizeBytes: true },
      });
      const usedBytes = Number(usedAgg._sum.sizeBytes ?? 0);
      this.logger.log(
        `[upload:${uploadId}] local_quota_check used=${usedBytes} limit=${limitBytes} incoming=${file.size}`,
      );
      if (usedBytes + file.size > limitBytes) {
        if (existsSync(file.path)) unlinkSync(file.path);
        const usedGB = (usedBytes / 1024 ** 3).toFixed(2);
        const limitGB = (limitBytes / 1024 ** 3).toFixed(0);
        this.logger.warn(
          `[upload:${uploadId}] rejected quota_exceeded used=${usedBytes} limit=${limitBytes}`,
        );
        throw new BadRequestException(
          `Storage quota exceeded. Used ${usedGB} GB of ${limitGB} GB limit.`,
        );
      }
    }

    // 5. Move file to final storage provider
    const uniqueKey = file.filename;
    let finalStorageKey: string;
    try {
      this.logger.log(
        `[upload:${uploadId}] storage_copy_start key=${uniqueKey} from=${file.path}`,
      );
      finalStorageKey = await this.storageService.copyTempFileToStorage(
        file.path,
        uniqueKey,
        provider,
      );
      this.logger.log(`[upload:${uploadId}] storage_copy_ok key=${finalStorageKey}`);
    } catch (err) {
      if (existsSync(file.path)) unlinkSync(file.path);

      const safeMessage = this.describeUploadFailure(err);
      this.logger.error(
        `[upload:${uploadId}] storage_copy_failed key=${uniqueKey} msg=${safeMessage}`,
        err instanceof Error ? err.stack : String(err),
      );

      if (err instanceof HttpException) throw err;
      throw new BadRequestException(
        `Failed to store uploaded file (${provider}). ${safeMessage}`,
      );
    }

    // Handle potential array sent as JSON string in multipart form or single string
    let finalCategoryIds: string[] | undefined = undefined;
    if (body.categoryIds) {
      if (typeof body.categoryIds === 'string') {
        try {
          const parsed = JSON.parse(body.categoryIds);
          finalCategoryIds = Array.isArray(parsed) ? parsed : [parsed];
        } catch {
          finalCategoryIds = [body.categoryIds];
        }
      } else {
        finalCategoryIds = body.categoryIds;
      }
    }

    // 6. Save to DB
    let doc;
    try {
      this.logger.log(
        `[upload:${uploadId}] creating db row title="${body.title}" categories=${finalCategoryIds?.length ?? 0}`,
      );
      doc = await this.documentsService.createWithFile(
        user.userId,
        user.role,
        user.departmentId ?? null,
        {
          ...body,
          categoryIds: finalCategoryIds,
        },
        {
          originalFilename: file.originalname,
          mimeType: file.mimetype,
          sizeBytes: file.size,
          storageProvider: provider,
          storageKey: finalStorageKey,
        },
      );
      this.logger.log(`[upload:${uploadId}] created document id=${doc.id}`);
    } catch (err) {
      const safe = DocumentsController.describeError(err);
      this.logger.error(
        `[upload:${uploadId}] db create failed after storage upload; attempting storage cleanup key=${finalStorageKey}: ${safe.message}`,
        safe.stack,
      );
      try {
        await this.storageService.deleteFile(finalStorageKey, provider);
      } catch (cleanupErr) {
        const cleanupSafe = DocumentsController.describeError(cleanupErr);
        this.logger.error(
          `[upload:${uploadId}] storage cleanup failed: ${cleanupSafe.message}`,
          cleanupSafe.stack,
        );
      }

      if (err instanceof HttpException) throw err;
      throw new BadRequestException(`Failed to create document record. ${safe.message}`);
    }

    // 7. Notify connected admins/approvers in real-time
    this.eventsService.emit({
      type: 'document.uploaded',
      documentId: doc.id,
      title: doc.title,
      uploadedBy: user.email,
      classification: doc.classification,
      createdAt: doc.createdAt,
    });

    return doc;
  }

  private describeUploadFailure(err: unknown): string {
    if (err instanceof DropboxResponseError) {
      const status = err.status;
      const rpc = err.error as unknown;

      // Most Dropbox API failures include `error_summary` at the top-level JSON object.
      if (rpc && typeof rpc === 'object') {
        const summary = (rpc as { error_summary?: unknown }).error_summary;
        if (typeof summary === 'string' && summary.trim()) {
          return `Dropbox HTTP ${status}: ${summary.trim()}`;
        }
      }

      // Fallback: stringify the RPC error payload (still usually safe; avoids silent 400s)
      try {
        return `Dropbox HTTP ${status}: ${JSON.stringify(rpc)}`;
      } catch {
        return `Dropbox HTTP ${status}: (unserializable error payload)`;
      }
    }

    if (err instanceof Error) return err.message;
    return String(err);
  }

  private static describeError(err: unknown): { message: string; stack?: string } {
    if (err instanceof Error) {
      return { message: err.message, stack: err.stack };
    }
    return { message: String(err) };
  }

  @Post(':id/approve')
  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission(Permission.DOCUMENT_APPROVE)
  async approve(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.documentsService.approve(id, user.userId);
  }

  @Post(':id/reject')
  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission(Permission.DOCUMENT_APPROVE)
  @ApiOperation({ summary: 'Reject a pending document' })
  @ApiBody({ type: RejectDocumentDto })
  async reject(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: RejectDocumentDto,
  ) {
    return this.documentsService.reject(id, user.userId, dto.rejectionReason);
  }


  @Patch(':id/favorite')
  @UseGuards(JwtAuthGuard)
  async toggleFavorite(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const doc = await this.documentsService.findById(id);
    if (!doc) throw new NotFoundException('Document not found');
    const updated = await this.prisma.document.update({
      where: { id },
      data: { isFavorite: !doc.isFavorite },
    });
    return { isFavorite: updated.isFavorite };
  }

  @Post(':id/share')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Generate a public share link for a document' })
  async shareDocument(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const doc = await this.documentsService.findById(id);
    if (!doc) throw new NotFoundException('Document not found');

    // Reuse existing token or generate a new one
    const token = doc.shareToken ?? randomBytes(24).toString('hex');
    await this.prisma.document.update({
      where: { id },
      data: { isShared: true, shareToken: token },
    });
    return { shareToken: token, shareUrl: `/shared/${token}` };
  }

  @Patch(':id/unshare')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Revoke the public share link for a document' })
  async unshareDocument(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.prisma.document.update({
      where: { id },
      data: { isShared: false, shareToken: null },
    });
    return { success: true };
  }

  @Post(':id/token')
  @UseGuards(JwtAuthGuard, DocumentPermissionGuard)
  @RequireDocumentPermission(DocumentPermission.DOWNLOAD)
  @ApiOperation({ summary: 'Generate a one-time download token for a document' })
  async generateToken(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const token = await this.documentsService.createDownloadToken(id, user.userId);
    return { token };
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Stream document file with JWT or One-Time Token' })
  async download(
    @Param('id') id: string, 
    @Res() res: Response,
    @Req() req: Request,
    @Query('disposition') disposition = 'attachment',
    @Query('token') token?: string,
  ) {
    // 1. Validate Access (Either via JWT or One-Time Token)
    let hasAccess = false;

    if (token) {
      hasAccess = await this.documentsService.validateAndUseToken(token, id);
    } else {
      const user = await this.getOptionalBearerUser(req);
      if (!user) {
        throw new ForbiddenException('Invalid or expired download token / No permissions');
      }
      const perms = await this.permissionsService.getUserPermissions(user.userId);
      const permStrings = new Set(Array.from(perms).map(String));
      const doc = await this.documentsService.getForUser(
        user.userId,
        id,
        user.role,
        permStrings,
        user.departmentId ?? null,
      );
      hasAccess = !!doc;
    }

    if (!hasAccess) {
      throw new ForbiddenException('Invalid or expired download token / No permissions');
    }

    const doc = await this.documentsService.findById(id);
    if (!doc) throw new NotFoundException('Document not found');

    const finalDisposition = ['inline', 'attachment'].includes(disposition) ? disposition : 'attachment';

    res.set({
      'Content-Type': doc.mimeType,
    });

    if (finalDisposition === 'attachment') {
      res.set({
        'Content-Disposition': `attachment; filename="${encodeURIComponent(doc.originalFilename)}"`,
      });
    }

    try {
      const stream = await this.storageService.getFileStream(
        doc.storageKey,
        doc.storageProvider,
      );
      stream.pipe(res);
    } catch (err: any) {
      if (err instanceof NotFoundException) throw err;
      throw new NotFoundException('File could not be retrieved from storage provider');
    }
  }

  private async getOptionalBearerUser(req: Request): Promise<AuthUser | null> {
    const authorization = req.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) return null;

    const token = authorization.slice('Bearer '.length).trim();
    if (!token) return null;

    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(token, {
        secret: process.env.JWT_SECRET,
      });
    } catch {
      return null;
    }
    if (payload.isMfaPending) return null;

    const user = await this.usersService.findById(payload.sub);
    if (!user) return null;

    return {
      userId: user.id,
      email: user.email,
      role: user.role?.name ?? payload.role ?? '',
      departmentId: user.departmentId ?? null,
      sessionId: payload.sessionId,
    };
  }
}
