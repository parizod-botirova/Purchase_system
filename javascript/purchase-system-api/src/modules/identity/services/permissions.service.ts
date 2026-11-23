import { Injectable } from '@nestjs/common';
import { CacheService } from '@shared/cache/cache.service.js';
import { UsersRepository } from '../repositories/users.repository.js';

export interface AuthContext {
  permissions: string[];
  must_change_password: boolean;
}

const CACHE_TTL_SECONDS = 60;
const cacheKey = (userId: string) => `authctx:${userId}`;

/** Effective permissions for a user (own roles' grants plus active delegations), cached
 * per user. A role, permission, delegation, or password change invalidates the cache, so
 * changes take effect on the next request. */
@Injectable()
export class PermissionsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly cache: CacheService,
  ) {}

  /** The request-time auth context: effective permissions + the must-change flag. */
  async contextFor(userId: string): Promise<AuthContext> {
    const cached = await this.cache.get<AuthContext>(cacheKey(userId));
    if (cached) return cached;
    const [permissions, mustChange] = await Promise.all([
      this.users.effectivePermissions(userId),
      this.users.mustChangePassword(userId),
    ]);
    const context: AuthContext = {
      permissions,
      must_change_password: mustChange,
    };
    await this.cache.set(cacheKey(userId), context, CACHE_TTL_SECONDS);
    return context;
  }

  async effectiveFor(userId: string): Promise<string[]> {
    return (await this.contextFor(userId)).permissions;
  }

  async has(userId: string, permission: string): Promise<boolean> {
    return (await this.effectiveFor(userId)).includes(permission);
  }

  /** Drop the cached context after a role, permission, delegation, or password change. */
  async invalidate(userId: string): Promise<void> {
    await this.cache.del(cacheKey(userId));
  }
}
