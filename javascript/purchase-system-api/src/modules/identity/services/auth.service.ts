import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { SettingsService } from '@modules/core/services/settings.service.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { ErrorCode } from '@shared/constants/errors.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import type { SignInFailureReason } from '../entities/session.entity.js';
import { PasswordService, PASSWORD_HISTORY_SIZE } from './password.service.js';
import { PermissionsService } from './permissions.service.js';
import { TokenService } from './token.service.js';
import { UsersRepository, type SignatureRow } from '../repositories/users.repository.js';
import { SessionsRepository } from '../repositories/sessions.repository.js';
import { SignInAttemptsRepository } from '../repositories/sign-in-attempts.repository.js';

export interface RequestContext {
  ip: string | null;
  userAgent: string | null;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  must_change_password: boolean;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly users: UsersRepository,
    private readonly sessions: SessionsRepository,
    private readonly attempts: SignInAttemptsRepository,
    private readonly tokens: TokenService,
    private readonly passwords: PasswordService,
    private readonly permissions: PermissionsService,
    private readonly settings: SettingsService,
    private readonly outbox: OutboxRepository,
  ) {}

  /** Sign in with user number + password. Same 401 for an unknown user and a wrong
   * password (no enumeration). Locks the account after too many failures. */
  async signIn(
    userNumber: string,
    password: string,
    ctx: RequestContext,
  ): Promise<TokenPair> {
    const record = await this.users.findAuthByNumber(userNumber);

    if (!record) {
      await this.logAttempt(userNumber, null, false, 'unknown_user', ctx);
      throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS);
    }

    if (record.locked_until && new Date(record.locked_until) > new Date()) {
      await this.logAttempt(userNumber, record.id, false, 'locked', ctx);
      throw new AppError(ErrorCode.ACCOUNT_LOCKED, undefined, {
        locked_until: record.locked_until,
      });
    }

    if (record.status === 'inactive') {
      await this.logAttempt(userNumber, record.id, false, 'inactive', ctx);
      throw new AppError(ErrorCode.ACCOUNT_INACTIVE);
    }

    const ok = await this.passwords.verify(password, record.password_hash);
    if (!ok) {
      await this.handleWrongPassword(record.id, userNumber, ctx);
    }

    if (
      record.temp_password_expires_at &&
      new Date(record.temp_password_expires_at) < new Date()
    ) {
      await this.logAttempt(userNumber, record.id, false, null, ctx);
      throw new AppError(ErrorCode.TEMP_PASSWORD_EXPIRED);
    }

    const refreshToken = this.tokens.generateRefreshToken();
    const sessionId = await this.db.transaction(async (tx) => {
      await this.users.recordSuccessfulSignIn(record.id, ctx.ip, tx);
      const sid = await this.sessions.create(
        {
          userId: record.id,
          refreshTokenHash: this.tokens.hashRefreshToken(refreshToken),
          familyId: this.tokens.newFamilyId(),
          expiresAt: this.tokens.refreshExpiry(),
          ip: ctx.ip,
          userAgent: ctx.userAgent,
        },
        tx,
      );
      await this.outbox.add(tx, 'user', 'UserSignedIn', {
        user_id: record.id,
        session_id: sid,
      });
      return sid;
    });
    await this.logAttempt(userNumber, record.id, true, null, ctx);
    return {
      access_token: this.tokens.issueAccessToken(record.id, sessionId),
      refresh_token: refreshToken,
      expires_in: this.tokens.accessTtlSeconds(),
      must_change_password: record.must_change_password,
    };
  }

  /** Rotate the refresh token. Reusing a revoked token revokes the whole family. */
  async refresh(refreshToken: string, ctx: RequestContext): Promise<TokenPair> {
    const hash = this.tokens.hashRefreshToken(refreshToken);
    const session = await this.sessions.findByHash(hash);
    if (!session) throw new AppError(ErrorCode.AUTH_REFRESH_INVALID);

    if (session.revoked_at) {
      await this.sessions.revokeFamily(session.family_id, 'reuse');
      throw new AppError(ErrorCode.AUTH_REFRESH_REUSED);
    }
    if (new Date(session.expires_at) < new Date())
      throw new AppError(ErrorCode.AUTH_REFRESH_INVALID);

    const refresh = this.tokens.generateRefreshToken();
    const newSessionId = await this.sessions.rotate(session.id, {
      userId: session.user_id,
      refreshTokenHash: this.tokens.hashRefreshToken(refresh),
      familyId: session.family_id,
      expiresAt: this.tokens.refreshExpiry(),
      ip: ctx.ip,
      userAgent: ctx.userAgent,
    });
    const mustChange = await this.users.mustChangePassword(session.user_id);
    return {
      access_token: this.tokens.issueAccessToken(session.user_id, newSessionId),
      refresh_token: refresh,
      expires_in: this.tokens.accessTtlSeconds(),
      must_change_password: mustChange,
    };
  }

  /** Revoke the current session. */
  async signOut(sessionId: string): Promise<void> {
    await this.sessions.revoke(sessionId, 'sign_out');
  }

  /** Change the password: verify current, check policy + reuse, clear
   * must_change_password, and revoke every other session. */
  async changePassword(
    userId: string,
    sessionId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const security = await this.users.findById(userId);
    if (!security) throw new AppError(ErrorCode.AUTH_REQUIRED);

    const auth = await this.users.findAuthByNumber(security.number);
    if (!auth || !(await this.passwords.verify(currentPassword, auth.password_hash)))
      throw new AppError(ErrorCode.PASSWORD_WRONG_CURRENT);

    await this.passwords.validatePolicy(newPassword);

    const recent = await this.users.recentPasswordHashes(
      userId,
      PASSWORD_HISTORY_SIZE,
    );
    if (await this.passwords.matchesAny(newPassword, [auth.password_hash, ...recent]))
      throw new AppError(ErrorCode.PASSWORD_REUSED);

    const newHash = await this.passwords.hash(newPassword);
    await this.db.transaction(async (tx) => {
      await this.users.setPassword(tx, userId, newHash, false);
      await this.users.addPasswordHistory(tx, userId, newHash);
      await this.outbox.add(tx, 'user', 'PasswordChanged', { user_id: userId });
    });
    await this.sessions.revokeOthersForUser(userId, sessionId, 'password');
    await this.permissions.invalidate(userId);
  }

  /** The signed-in user: profile, roles, effective permissions, settings, position. */
  async me(userId: string): Promise<Record<string, unknown>> {
    const user = await this.users.findById(userId);
    if (!user) throw new AppError(ErrorCode.AUTH_REQUIRED);
    const [profile, roles, permissions, settings, mustChange, position] =
      await Promise.all([
        this.users.profileOf(userId),
        this.users.rolesOf(userId),
        this.permissions.effectiveFor(userId),
        this.users.settingsOf(userId),
        this.users.mustChangePassword(userId),
        user.position_id
          ? this.users.positionWithDepartment(user.position_id)
          : Promise.resolve(null),
      ]);
    return {
      user: {
        id: user.id,
        number: user.number,
        status: user.status,
        created_at: user.created_at,
      },
      profile,
      roles,
      permissions,
      settings: { locale: settings?.locale ?? 'uz' },
      position,
      must_change_password: mustChange,
    };
  }

  async updateProfile(
    userId: string,
    input: {
      last_name: string;
      first_name: string;
      middle_name: string | null;
      phone: string | null;
      email: string | null;
    },
  ): Promise<Record<string, unknown>> {
    await this.users.updateOwnProfile(userId, {
      last_name: input.last_name,
      first_name: input.first_name,
      middle_name: input.middle_name ?? null,
      phone: input.phone ?? null,
      email: input.email ?? null,
    });
    return this.me(userId);
  }

  async listSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<Record<string, unknown>[]> {
    const rows = await this.sessions.listActiveForUser(userId);
    return rows.map((s) => ({
      id: s.id,
      ip: s.ip,
      user_agent: s.user_agent,
      created_at: s.created_at,
      last_used_at: s.last_used_at,
      current: s.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const revoked = await this.sessions.revokeForUser(userId, sessionId, 'sign_out');
    if (!revoked) throw new AppError(ErrorCode.NOT_FOUND);
  }

  async revokeOtherSessions(userId: string, currentSessionId: string): Promise<void> {
    await this.sessions.revokeOthersForUser(userId, currentSessionId, 'sign_out');
  }

  async getSignature(
    userId: string,
  ): Promise<{ signature: SignatureRow | null; status: 'none' | 'valid' | 'expired' }> {
    const signature = await this.users.getSignature(userId);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(
      new Date(),
    );
    const status = !signature ? 'none' : signature.valid_to < today ? 'expired' : 'valid';
    return { signature, status };
  }

  async setSignature(
    userId: string,
    input: SignatureRow,
  ): Promise<{ signature: SignatureRow | null; status: 'none' | 'valid' | 'expired' }> {
    await this.users.upsertSignature(userId, input);
    return this.getSignature(userId);
  }

  async deleteSignature(userId: string): Promise<void> {
    await this.users.deleteSignature(userId);
  }

  async updateSettings(userId: string, locale: string): Promise<{ locale: string }> {
    await this.users.updateLocale(userId, locale);
    return { locale };
  }

  // --- helpers ---

  private async handleWrongPassword(
    userId: string,
    userNumber: string,
    ctx: RequestContext,
  ): Promise<never> {
    const count = await this.users.incrementFailure(userId);
    const limit = await this.settings.get<number>('lockout_attempts', 5);
    if (count >= limit) {
      const minutes = await this.settings.get<number>('lockout_minutes', 15);
      const lockedUntil = new Date(Date.now() + minutes * 60_000);
      await this.db.transaction(async (tx) => {
        await this.users.lockUntil(userId, lockedUntil, tx);
        await this.outbox.add(tx, 'user', 'UserLocked', {
          user_id: userId,
          locked_until: lockedUntil.toISOString(),
        });
      });
      await this.logAttempt(userNumber, userId, false, 'locked', ctx);
      throw new AppError(ErrorCode.ACCOUNT_LOCKED, undefined, {
        locked_until: lockedUntil.toISOString(),
      });
    }
    await this.db.transaction((tx) =>
      this.outbox.add(tx, 'user', 'SignInFailed', {
        user_id: userId,
        reason: 'wrong_password',
      }),
    );
    await this.logAttempt(userNumber, userId, false, 'wrong_password', ctx);
    throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS);
  }

  private async logAttempt(
    userNumber: string,
    userId: string | null,
    succeeded: boolean,
    failureReason: SignInFailureReason | null,
    ctx: RequestContext,
  ): Promise<void> {
    await this.attempts.record({
      user_number_entered: userNumber,
      user_id: userId,
      succeeded,
      failure_reason: failureReason,
      ip: ctx.ip,
      user_agent: ctx.userAgent,
    });
  }
}
