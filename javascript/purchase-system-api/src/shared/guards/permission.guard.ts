import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../constants/errors.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator.js';
import { AppError } from '../errors/app-error.js';
import type { AuthUser } from '../types/auth.types.js';

/** Global guard after `JwtAuthGuard`: enforces `@RequirePermission(...)` on the route. */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets))
      return true;

    const required = this.reflector.getAllAndOverride<string | undefined>(
      PERMISSION_KEY,
      targets,
    );
    if (!required) return true;

    const user = context.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (!user?.permissions.includes(required))
      throw new AppError(ErrorCode.PERMISSION_DENIED);
    return true;
  }
}
