import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok } from '@shared/utils/response.js';
import { RolesService } from '../services/roles.service.js';
import {
  createRoleSchema,
  rolePermissionsSchema,
  updateRoleSchema,
  type CreateRoleInput,
  type RolePermissionsInput,
  type UpdateRoleInput,
} from '../validators/roles.validator.js';

const UuidParam = new ZodValidationPipe(z.uuid());

@Controller()
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @RequirePermission('roles:read')
  @Get('permissions')
  async permissions() {
    return ok(await this.roles.listPermissions());
  }

  @RequirePermission('roles:read')
  @Get('roles')
  async list() {
    return ok(await this.roles.listRoles());
  }

  @RequirePermission('roles:read')
  @Get('roles/:id')
  async get(@Param('id', UuidParam) id: string) {
    return ok(await this.roles.getRole(id));
  }

  @RequirePermission('roles:create')
  @Post('roles')
  async create(
    @Body(new ZodValidationPipe(createRoleSchema)) body: CreateRoleInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.roles.createRole(body, actor.id));
  }

  @RequirePermission('roles:update')
  @Patch('roles/:id')
  async update(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(updateRoleSchema)) body: UpdateRoleInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.roles.updateRole(id, body, actor.id));
  }

  @RequirePermission('roles:delete')
  @Delete('roles/:id')
  @HttpCode(204)
  async remove(
    @Param('id', UuidParam) id: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<void> {
    await this.roles.deleteRole(id, actor.id);
  }

  @RequirePermission('roles:update:permissions')
  @Put('roles/:id/permissions')
  async setPermissions(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(rolePermissionsSchema)) body: RolePermissionsInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.roles.replacePermissions(id, body, actor.id));
  }
}
