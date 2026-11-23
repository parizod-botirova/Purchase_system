import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { ErrorCode } from '@shared/constants/errors.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import {
  RolesRepository,
  type PermissionCatalogRow,
  type RoleWithPermissions,
} from '../repositories/roles.repository.js';
import { PermissionsService } from './permissions.service.js';
import type {
  CreateRoleInput,
  RolePermissionsInput,
  UpdateRoleInput,
} from '../validators/roles.validator.js';

const AGGREGATE = 'role';

/** Roles, role permissions, and the permission catalog (FEAT-01 slice 5). */
@Injectable()
export class RolesService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly roles: RolesRepository,
    private readonly outbox: OutboxRepository,
    private readonly permissions: PermissionsService,
  ) {}

  listPermissions(): Promise<PermissionCatalogRow[]> {
    return this.roles.catalog();
  }

  listRoles(): Promise<RoleWithPermissions[]> {
    return this.roles.listWithPermissions();
  }

  async getRole(id: string): Promise<RoleWithPermissions> {
    const role = await this.roles.findWithPermissions(id);
    if (!role) throw new AppError(ErrorCode.ROLE_NOT_FOUND);
    return role;
  }

  async createRole(
    input: CreateRoleInput,
    actorId: string,
  ): Promise<RoleWithPermissions> {
    if (await this.roles.codeTaken(input.code))
      throw new AppError(ErrorCode.ROLE_CODE_TAKEN);
    if (input.copied_from_role_id && !(await this.roles.findById(input.copied_from_role_id)))
      throw new AppError(ErrorCode.ROLE_NOT_FOUND);

    const id = await this.db.transaction(async (tx) => {
      const newId = await this.roles.create(tx, {
        code: input.code,
        id_prefix: input.id_prefix,
        name_uz: input.name_uz,
        name_ru: input.name_ru ?? null,
        name_en: input.name_en ?? null,
        copied_from_role_id: input.copied_from_role_id ?? null,
        createdBy: actorId,
      });
      await this.outbox.add(tx, AGGREGATE, 'RoleCreated', { role_id: newId });
      return newId;
    });
    return this.getRole(id);
  }

  async updateRole(
    id: string,
    input: UpdateRoleInput,
    actorId: string,
  ): Promise<RoleWithPermissions> {
    const role = await this.roles.findById(id);
    if (!role) throw new AppError(ErrorCode.ROLE_NOT_FOUND);

    const changesCode = input.code !== undefined && input.code !== role.code;
    const changesPrefix =
      input.id_prefix !== undefined && input.id_prefix !== role.id_prefix;
    if (role.is_system && (changesCode || changesPrefix))
      throw new AppError(ErrorCode.ROLE_IS_SYSTEM);
    if (changesCode && (await this.roles.codeTaken(input.code as string, id)))
      throw new AppError(ErrorCode.ROLE_CODE_TAKEN);

    await this.db.transaction(async (tx) => {
      await this.roles.update(tx, id, {
        code: input.code ?? null,
        id_prefix: input.id_prefix ?? null,
        name_uz: input.name_uz ?? null,
        name_ru: input.name_ru ?? null,
        name_en: input.name_en ?? null,
      });
      await this.outbox.add(tx, AGGREGATE, 'RoleUpdated', {
        role_id: id,
        updated_by: actorId,
      });
    });
    return this.getRole(id);
  }

  async deleteRole(id: string, actorId: string): Promise<void> {
    const role = await this.roles.findById(id);
    if (!role) throw new AppError(ErrorCode.ROLE_NOT_FOUND);
    if (role.is_system) throw new AppError(ErrorCode.ROLE_IS_SYSTEM);
    if (await this.roles.isInUse(id)) throw new AppError(ErrorCode.ROLE_IN_USE);

    await this.db.transaction(async (tx) => {
      await this.roles.delete(tx, id);
      await this.outbox.add(tx, AGGREGATE, 'RoleDeleted', {
        role_id: id,
        deleted_by: actorId,
      });
    });
  }

  async replacePermissions(
    id: string,
    input: RolePermissionsInput,
    actorId: string,
  ): Promise<RoleWithPermissions> {
    const role = await this.roles.findById(id);
    if (!role) throw new AppError(ErrorCode.ROLE_NOT_FOUND);

    const codes = [...new Set(input.permission_codes)];
    const missing = await this.roles.missingPermissionCodes(codes);
    if (missing.length > 0)
      throw new AppError(ErrorCode.PERMISSION_NOT_FOUND, {
        permission_codes: missing.map((c) => `unknown permission: ${c}`),
      });

    const lockedCodes = await this.roles.lockedPermissionCodes(id);
    const removedLocked = lockedCodes.filter((c) => !codes.includes(c));
    if (removedLocked.length > 0) throw new AppError(ErrorCode.PERMISSION_LOCKED);

    const affectedUserIds = await this.roles.userIdsWithRole(id);
    await this.db.transaction(async (tx) => {
      await this.roles.replacePermissions(tx, id, codes, lockedCodes, actorId);
      await this.outbox.add(tx, AGGREGATE, 'RolePermissionsChanged', { role_id: id });
    });
    await Promise.all(affectedUserIds.map((userId) => this.permissions.invalidate(userId)));
    return this.getRole(id);
  }
}
