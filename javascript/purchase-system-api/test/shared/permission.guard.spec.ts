import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '@shared/errors/app-error.js';
import { PermissionGuard } from '@shared/guards/permission.guard.js';

function context(
  user: unknown,
  meta: Record<string, unknown>,
): ExecutionContext {
  const handler = () => undefined;
  Reflect.defineMetadata(
    'required_permission',
    meta.required_permission,
    handler,
  );
  Reflect.defineMetadata('is_public', meta.is_public, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('PermissionGuard', () => {
  const guard = new PermissionGuard(new Reflector());

  it('allows routes without a required permission', () => {
    expect(guard.canActivate(context({ permissions: [] }, {}))).toBe(true);
  });

  it('allows a user holding the permission', () => {
    expect(
      guard.canActivate(
        context(
          { permissions: ['users:read'] },
          { required_permission: 'users:read' },
        ),
      ),
    ).toBe(true);
  });

  it('refuses a user without it', () => {
    expect(() =>
      guard.canActivate(
        context(
          { permissions: ['users:create'] },
          { required_permission: 'users:read' },
        ),
      ),
    ).toThrow(AppError);
  });

  it('skips public routes', () => {
    expect(
      guard.canActivate(
        context(undefined, {
          required_permission: 'users:read',
          is_public: true,
        }),
      ),
    ).toBe(true);
  });
});
