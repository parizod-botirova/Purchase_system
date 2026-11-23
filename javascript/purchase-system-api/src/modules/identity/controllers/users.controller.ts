import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok, paginated } from '@shared/utils/response.js';
import { UsersService } from '../services/users.service.js';
import {
  createUserSchema,
  listUsersQuerySchema,
  passwordResetSchema,
  updateUserSchema,
  userRolesSchema,
  userStatusSchema,
  type CreateUserInput,
  type ListUsersQuery,
  type PasswordResetInput,
  type UpdateUserInput,
  type UserRolesInput,
  type UserStatusInput,
} from '../validators/users.validator.js';

const UuidParam = new ZodValidationPipe(z.uuid());

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @RequirePermission('users:read')
  @Get()
  async list(
    @Query(new ZodValidationPipe(listUsersQuerySchema)) query: ListUsersQuery,
  ) {
    const result = await this.users.list(query);
    return paginated(result.items, result.page, result.limit, result.total);
  }

  @RequirePermission('users:create')
  @Post()
  async create(
    @Body(new ZodValidationPipe(createUserSchema)) body: CreateUserInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.users.create(body, actor.id));
  }

  @RequirePermission('users:read')
  @Get('stats')
  async stats() {
    return ok(await this.users.stats());
  }

  @RequirePermission('users:read')
  @Get(':id')
  async card(@Param('id', UuidParam) id: string) {
    return ok(await this.users.card(id));
  }

  @RequirePermission('users:update')
  @Patch(':id')
  async update(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) body: UpdateUserInput,
  ) {
    return ok(await this.users.updateProfile(id, body));
  }

  @RequirePermission('users:update:status')
  @Patch(':id/status')
  async status(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(userStatusSchema)) body: UserStatusInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.users.setStatus(id, body, actor.id));
  }

  @RequirePermission('users:update:roles')
  @Put(':id/roles')
  async roles(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(userRolesSchema)) body: UserRolesInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.users.setRoles(id, body, actor.id));
  }

  @RequirePermission('users:update:password')
  @Post(':id/password-reset')
  @HttpCode(204)
  async passwordReset(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(passwordResetSchema)) body: PasswordResetInput,
    @CurrentUser() actor: AuthUser,
  ): Promise<void> {
    await this.users.resetPassword(id, body, actor.id);
  }
}
