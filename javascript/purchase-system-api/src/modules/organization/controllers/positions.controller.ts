import { Body, Controller, Param, Patch, Post, Get } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok } from '@shared/utils/response.js';
import { PositionsService } from '../services/positions.service.js';
import {
  createPositionSchema,
  createPositionTypeSchema,
  updatePositionSchema,
  updatePositionTypeSchema,
  type CreatePositionInput,
  type CreatePositionTypeInput,
  type UpdatePositionInput,
  type UpdatePositionTypeInput,
} from '../validators/positions.validator.js';

const UuidParam = new ZodValidationPipe(z.uuid());

@Controller()
export class PositionsController {
  constructor(private readonly positions: PositionsService) {}

  @RequirePermission('positions:read')
  @Get('position-types')
  async listTypes() {
    return ok(await this.positions.listTypes());
  }

  @RequirePermission('positions:create')
  @Post('position-types')
  async createType(
    @Body(new ZodValidationPipe(createPositionTypeSchema)) body: CreatePositionTypeInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.positions.createType(body, actor.id));
  }

  @RequirePermission('positions:update')
  @Patch('position-types/:id')
  async updateType(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(updatePositionTypeSchema)) body: UpdatePositionTypeInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.positions.updateType(id, body, actor.id));
  }

  @RequirePermission('positions:create')
  @Post('departments/:id/positions')
  async create(
    @Param('id', UuidParam) departmentId: string,
    @Body(new ZodValidationPipe(createPositionSchema)) body: CreatePositionInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.positions.createInDepartment(departmentId, body, actor.id));
  }

  @RequirePermission('positions:update')
  @Patch('positions/:id')
  async update(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(updatePositionSchema)) body: UpdatePositionInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.positions.update(id, body, actor.id));
  }
}
