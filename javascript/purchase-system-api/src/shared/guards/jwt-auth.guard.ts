import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import jwt from 'jsonwebtoken';
import { env } from '@configs/env.js';
import { SessionsRepository } from '@modules/identity/repositories/sessions.repository.js';
import { PermissionsService } from '@modules/identity/services/permissions.service.js';
import { ErrorCode } from '../constants/errors.js';
import { ALLOW_PASSWORD_CHANGE_KEY } from '../decorators/allow-password-change.decorator.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { AppError } from '../errors/app-error.js';
import type { AuthUser } from '../types/auth.types.js';

/**
 * Global guard (FEAT-01): every route needs a valid access token unless `@Public()`.
 * Verifies the token, checks the session is still active, loads the user's effective
 * permissions and must-change flag, and blocks all but the allowed routes while the
 * password must be changed.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsRepository,
    private readonly permissions: PermissionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets))
      return true;

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: AuthUser;
    }>();
    const header = request.headers['authorization'];
    if (!header?.startsWith('Bearer '))
      throw new AppError(ErrorCode.AUTH_REQUIRED);

    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(header.slice(7), env().JWT_ACCESS_SECRET, {
        algorithms: ['HS256'],
      }) as jwt.JwtPayload;
    } catch {
      throw new AppError(ErrorCode.AUTH_REQUIRED);
    }
    if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string')
      throw new AppError(ErrorCode.AUTH_REQUIRED);

    const userId = payload.sub;
    const sessionId = payload.sid;
    if (!(await this.sessions.isActive(sessionId)))
      throw new AppError(ErrorCode.AUTH_REQUIRED);

    const ctx = await this.permissions.contextFor(userId);
    request.user = {
      id: userId,
      session_id: sessionId,
      permissions: ctx.permissions,
      must_change_password: ctx.must_change_password,
    };

    if (
      ctx.must_change_password &&
      !this.reflector.getAllAndOverride<boolean>(ALLOW_PASSWORD_CHANGE_KEY, targets)
    )
      throw new AppError(ErrorCode.PASSWORD_CHANGE_REQUIRED);

    return true;
  }
}
