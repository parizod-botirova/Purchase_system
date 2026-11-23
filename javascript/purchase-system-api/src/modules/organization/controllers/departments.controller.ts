import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok, paginated } from '@shared/utils/response.js';
import { DepartmentsService } from '../services/departments.service.js';
import {
  createDepartmentSchema,
  listDepartmentsQuerySchema,
  updateDepartmentSchema,
  type CreateDepartmentInput,
  type ListDepartmentsQuery,
  type UpdateDepartmentInput,
} from '../validators/departments.validator.js';

@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  @RequirePermission('departments:read')
  @Get()
  async list(
    @Query(new ZodValidationPipe(listDepartmentsQuerySchema)) query: ListDepartmentsQuery,
  ) {
    const result = await this.departments.list(query);
    return paginated(result.items, result.page, result.limit, result.total);
  }

  @RequirePermission('departments:read')
  @Get('stats')
  async stats() {
    return ok(await this.departments.stats());
  }

  @RequirePermission('departments:read')
  @Get(':slug')
  async card(@Param('slug') slug: string) {
    return ok(await this.departments.card(slug));
  }

  @RequirePermission('departments:create')
  @Post()
  async create(
    @Body(new ZodValidationPipe(createDepartmentSchema)) body: CreateDepartmentInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.departments.create(body, actor.id));
  }

  @RequirePermission('departments:update')
  @Patch(':id')
  async update(
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Body(new ZodValidationPipe(updateDepartmentSchema)) body: UpdateDepartmentInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.departments.update(id, body, actor.id));
  }
}
