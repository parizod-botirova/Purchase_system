import { SetMetadata } from '@nestjs/common';

export const PERMISSION_KEY = 'required_permission';

/** Require one permission code, e.g. `@RequirePermission('users:read')` (AGENTS.md Part B §2). */
export const RequirePermission = (permission: string) =>
  SetMetadata(PERMISSION_KEY, permission);
