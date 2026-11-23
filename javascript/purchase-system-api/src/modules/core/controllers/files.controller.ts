import '@fastify/multipart';
import { Controller, Get, Param, Post, Req, Res } from '@nestjs/common';
import type { MultipartFile } from '@fastify/multipart';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ErrorCode } from '@shared/constants/errors.js';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { AppError } from '@shared/errors/app-error.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok } from '@shared/utils/response.js';
import { FilesService } from '../services/files.service.js';

/**
 * Generic file endpoints (FEAT-00). Upload a file (multipart) to get a `file_id` that
 * business features (purchase documents, issue attachments, exports) reference; download
 * by id via a short-lived signed URL. Size limit and allowed types live in FilesService.
 */
@Controller('files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @RequirePermission('documents:upload')
  @Post()
  async upload(@Req() req: FastifyRequest, @CurrentUser() actor: AuthUser) {
    const part: MultipartFile | undefined = await req.file();
    if (!part) throw new AppError(ErrorCode.FILE_REQUIRED);
    const body = await part.toBuffer();
    const stored = await this.files.upload({
      file_name: part.filename,
      mime_type: part.mimetype,
      body,
      uploaded_by: actor.id,
    });
    return ok({
      file_id: stored.id,
      file_name: stored.file_name,
      mime_type: stored.mime_type,
      size_bytes: stored.size_bytes,
      sha256: stored.sha256,
    });
  }

  @Get(':id/download')
  async download(
    @Param('id') id: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const url = await this.files.downloadUrl(id);
    reply.redirect(url, 302);
  }
}
