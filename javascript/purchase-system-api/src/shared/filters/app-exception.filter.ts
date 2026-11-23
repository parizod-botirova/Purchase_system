import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ErrorCode } from '../constants/errors.js';
import { AppError } from '../errors/app-error.js';
import { resolveLocale, translateError } from '../i18n/messages.js';
import type { ErrorResponse } from '../types/api.types.js';
import { env } from '@configs/env.js';

const HTTP_TO_CODE: Record<number, ErrorCode> = {
  400: ErrorCode.VALIDATION_FAILED,
  401: ErrorCode.AUTH_REQUIRED,
  403: ErrorCode.PERMISSION_DENIED,
  404: ErrorCode.NOT_FOUND,
  409: ErrorCode.VERSION_CONFLICT,
  413: ErrorCode.FILE_TOO_LARGE,
  415: ErrorCode.FILE_TYPE_NOT_ALLOWED,
  422: ErrorCode.VALIDATION_FAILED,
  429: ErrorCode.RATE_LIMITED,
};

/** Turns every thrown error into `{ success: false, error: { code, message, fields? } }`. */
@Catch()
export class AppExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(AppExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<FastifyRequest>();
    const reply = ctx.getResponse<FastifyReply>();
    const locale = resolveLocale(
      request.headers['accept-language'],
      env().APP_DEFAULT_LOCALE,
    );

    let status = 500;
    let code: ErrorCode = ErrorCode.INTERNAL_ERROR;
    let fields: Record<string, string[]> | undefined;
    let detail: Record<string, unknown> | undefined;

    if (exception instanceof AppError) {
      status = exception.status;
      code = exception.code;
      fields = exception.fields;
      detail = exception.detail;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      code =
        HTTP_TO_CODE[status] ??
        (status >= 500
          ? ErrorCode.INTERNAL_ERROR
          : ErrorCode.VALIDATION_FAILED);
    } else {
      this.logger.error(
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ErrorResponse = {
      success: false,
      error: {
        code,
        message: translateError(code, locale),
        ...(fields ? { fields } : {}),
        ...(detail ?? {}),
      },
    };
    void reply.status(status).send(body);
  }
}
