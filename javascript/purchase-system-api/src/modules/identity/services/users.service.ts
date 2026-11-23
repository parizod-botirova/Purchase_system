import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { SequencesService } from '@modules/core/services/sequences.service.js';
import { SettingsService } from '@modules/core/services/settings.service.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { ErrorCode } from '@shared/constants/errors.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import { RolesRepository } from '../repositories/roles.repository.js';
import { SessionsRepository } from '../repositories/sessions.repository.js';
import { UsersRepository } from '../repositories/users.repository.js';
import { PasswordService } from './password.service.js';
import { PermissionsService } from './permissions.service.js';
import type {
  CreateUserInput,
  ListUsersQuery,
  PasswordResetInput,
  UpdateUserInput,
  UserRolesInput,
  UserStatusInput,
} from '../validators/users.validator.js';

const DAY_MS = 86_400_000;

@Injectable()
export class UsersService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly users: UsersRepository,
    private readonly roles: RolesRepository,
    private readonly sessions: SessionsRepository,
    private readonly sequences: SequencesService,
    private readonly settings: SettingsService,
    private readonly passwords: PasswordService,
    private readonly permissions: PermissionsService,
    private readonly outbox: OutboxRepository,
  ) {}

  async list(query: ListUsersQuery): Promise<{
    items: unknown[];
    page: number;
    limit: number;
    total: number;
  }> {
    const { items, total } = await this.users.list({
      status: query.status,
      roleCode: query.role,
      search: query.search,
      sort: query.sort,
      order: query.order,
      page: query.page,
      limit: query.limit,
    });
    return { items, page: query.page, limit: query.limit, total };
  }

  async stats(): Promise<{ total: number; active: number; inactive: number }> {
    return this.users.stats();
  }

  async create(
    input: CreateUserInput,
    actorId: string,
  ): Promise<Record<string, unknown>> {
    const role = await this.roles.findById(input.role_id);
    if (!role) throw new AppError(ErrorCode.ROLE_NOT_FOUND);
    await this.passwords.validatePolicy(input.temp_password);
    await this.assertPositionAssignable(
      input.position_id,
      role.requires_head_position,
      null,
    );

    const tempDays = await this.settings.get<number>('temp_password_days', 3);
    const passwordHash = await this.passwords.hash(input.temp_password);
    const tempExpiresAt = new Date(Date.now() + tempDays * DAY_MS);

    const id = await this.db.transaction(async (tx) => {
      const number = await this.sequences.next(tx, role.id_prefix, 0, 5);
      const created = await this.users.createUser(tx, {
        number,
        roleId: role.id,
        positionId: input.position_id,
        lastName: input.last_name,
        firstName: input.first_name,
        middleName: input.middle_name ?? null,
        phone: input.phone ?? null,
        email: input.email ?? null,
        locale: input.locale,
        passwordHash,
        tempExpiresAt,
        createdBy: actorId,
      });
      await this.outbox.add(tx, 'user', 'UserCreated', {
        user_id: created,
        created_by: actorId,
      });
      return created;
    });
    return this.card(id);
  }

  async card(id: string): Promise<Record<string, unknown>> {
    const user = await this.users.findById(id);
    if (!user) throw new AppError(ErrorCode.USER_NOT_FOUND);
    const [profile, roles, settings, position] = await Promise.all([
      this.users.profileOf(id),
      this.users.rolesOf(id),
      this.users.settingsOf(id),
      user.position_id
        ? this.users.positionWithDepartment(user.position_id)
        : Promise.resolve(null),
    ]);
    return {
      id: user.id,
      number: user.number,
      status: user.status,
      version: user.version,
      created_at: user.created_at,
      position,
      profile,
      roles,
      settings: { locale: settings?.locale ?? 'uz' },
    };
  }

  async updateProfile(
    id: string,
    input: UpdateUserInput,
  ): Promise<Record<string, unknown>> {
    const user = await this.users.findById(id);
    if (!user) throw new AppError(ErrorCode.USER_NOT_FOUND);
    const roleRequiresHead = await this.roles.userHoldsHeadRequiringRole(id);
    await this.assertPositionAssignable(input.position_id, roleRequiresHead, id);
    const updated = await this.users.updateProfile(id, input.version, input.position_id, {
      last_name: input.last_name,
      first_name: input.first_name,
      middle_name: input.middle_name ?? null,
      phone: input.phone ?? null,
      email: input.email ?? null,
    });
    if (!updated) throw new AppError(ErrorCode.VERSION_CONFLICT);
    await this.db.transaction((tx) =>
      this.outbox.add(tx, 'user', 'UserUpdated', { user_id: id }),
    );
    return this.card(id);
  }

  async setStatus(
    id: string,
    input: UserStatusInput,
    actorId: string,
  ): Promise<Record<string, unknown>> {
    const user = await this.users.findById(id);
    if (!user) throw new AppError(ErrorCode.USER_NOT_FOUND);

    if (input.status === 'inactive') {
      if (!input.reason) throw new AppError(ErrorCode.REASON_REQUIRED);
      if (id === actorId) throw new AppError(ErrorCode.CANNOT_DEACTIVATE_SELF);
      if (
        (await this.users.hasRoleCode(id, 'org_admin')) &&
        (await this.users.countActiveAdmins(id)) === 0
      )
        throw new AppError(ErrorCode.LAST_ADMIN);
      await this.db.transaction(async (tx) => {
        await this.users.setStatus(id, 'inactive', input.reason as string, actorId, tx);
        await this.outbox.add(tx, 'user', 'UserStatusChanged', {
          user_id: id,
          status: 'inactive',
        });
      });
      await this.sessions.revokeAllForUser(id, 'admin');
    } else {
      await this.db.transaction(async (tx) => {
        await this.users.setStatus(id, 'active', null, actorId, tx);
        await this.outbox.add(tx, 'user', 'UserStatusChanged', {
          user_id: id,
          status: 'active',
        });
      });
    }
    await this.permissions.invalidate(id);
    return this.card(id);
  }

  async setRoles(
    id: string,
    input: UserRolesInput,
    actorId: string,
  ): Promise<Record<string, unknown>> {
    const user = await this.users.findById(id);
    if (!user) throw new AppError(ErrorCode.USER_NOT_FOUND);

    const codes = await this.roles.codesForIds(input.role_ids);
    if (codes.length !== input.role_ids.length)
      throw new AppError(ErrorCode.ROLE_NOT_FOUND);

    if (await this.roles.anyRequiresHeadPosition(input.role_ids)) {
      const pos = user.position_id
        ? await this.users.positionInfo(user.position_id)
        : null;
      if (!pos || !pos.is_head)
        throw new AppError(ErrorCode.ROLE_REQUIRES_HEAD_POSITION);
    }

    const currentlyAdmin = await this.users.hasRoleCode(id, 'org_admin');
    const willBeAdmin = codes.includes('org_admin');
    if (
      currentlyAdmin &&
      !willBeAdmin &&
      user.status === 'active' &&
      (await this.users.countActiveAdmins(id)) === 0
    )
      throw new AppError(ErrorCode.LAST_ADMIN);

    await this.db.transaction(async (tx) => {
      await this.users.setRoles(tx, id, input.role_ids, actorId);
      await this.outbox.add(tx, 'user', 'UserRolesChanged', {
        user_id: id,
        role_ids: input.role_ids,
      });
    });
    await this.permissions.invalidate(id);
    return this.card(id);
  }

  async resetPassword(
    id: string,
    input: PasswordResetInput,
    actorId: string,
  ): Promise<void> {
    const user = await this.users.findById(id);
    if (!user) throw new AppError(ErrorCode.USER_NOT_FOUND);
    await this.passwords.validatePolicy(input.temp_password);

    const tempDays = await this.settings.get<number>('temp_password_days', 3);
    const passwordHash = await this.passwords.hash(input.temp_password);
    const tempExpiresAt = new Date(Date.now() + tempDays * DAY_MS);

    await this.db.transaction(async (tx) => {
      await this.users.resetPassword(tx, id, passwordHash, tempExpiresAt, actorId);
      await this.outbox.add(tx, 'user', 'PasswordReset', {
        user_id: id,
        reset_by: actorId,
      });
    });
    await this.sessions.revokeAllForUser(id, 'password');
    await this.permissions.invalidate(id);
  }

  /** Validate a position assignment (FEAT-02): it must exist and be active; a head position
   * must be free (excluding `excludeUserId`); a head-requiring role needs a head position. */
  private async assertPositionAssignable(
    positionId: string,
    roleRequiresHead: boolean,
    excludeUserId: string | null,
  ): Promise<void> {
    const position = await this.users.positionInfo(positionId);
    if (!position) throw new AppError(ErrorCode.VALIDATION_FAILED);
    if (!position.is_active) throw new AppError(ErrorCode.POSITION_INACTIVE);
    if (
      position.is_head &&
      (await this.users.positionActiveHolderCount(positionId, excludeUserId)) > 0
    )
      throw new AppError(ErrorCode.POSITION_HEAD_OCCUPIED);
    if (roleRequiresHead && !position.is_head)
      throw new AppError(ErrorCode.ROLE_REQUIRES_HEAD_POSITION);
  }
}
