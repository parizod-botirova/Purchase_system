import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok, paginated } from '@shared/utils/response.js';
import { PlanPositionsService } from '../services/plan-positions.service.js';
import {
  cancelPlanPositionSchema,
  createPlanPositionSchema,
  listPlanPositionsQuerySchema,
  statsPlanPositionsQuerySchema,
  updatePlanPositionSchema,
  type CancelPlanPositionInput,
  type CreatePlanPositionInput,
  type ListPlanPositionsQuery,
  type StatsPlanPositionsQuery,
  type UpdatePlanPositionInput,
} from '../validators/plan-positions.validator.js';

const UuidParam = new ZodValidationPipe(z.uuid());

/** `plan:read` / `plan:read:own_department` is enforced in the service (OR semantics). */
@Controller('plan-positions')
export class PlanPositionsController {
  constructor(private readonly positions: PlanPositionsService) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(listPlanPositionsQuerySchema)) query: ListPlanPositionsQuery,
    @CurrentUser() actor: AuthUser,
  ) {
    const result = await this.positions.list(query, actor);
    return paginated(result.items, result.page, result.limit, result.total);
  }

  @Get('stats')
  async stats(
    @Query(new ZodValidationPipe(statsPlanPositionsQuerySchema)) query: StatsPlanPositionsQuery,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.positions.stats(query.plan_year_id, actor));
  }

  @Get(':id')
  async card(@Param('id', UuidParam) id: string, @CurrentUser() actor: AuthUser) {
    return ok(await this.positions.card(id, actor));
  }

  @RequirePermission('plan:create')
  @Post()
  async create(
    @Body(new ZodValidationPipe(createPlanPositionSchema)) body: CreatePlanPositionInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.positions.create(body, actor.id));
  }

  @RequirePermission('plan:update')
  @Patch(':id')
  async update(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(updatePlanPositionSchema)) body: UpdatePlanPositionInput,
  ) {
    return ok(await this.positions.update(id, body));
  }

  @RequirePermission('plan:update')
  @Post(':id/cancel')
  @HttpCode(200)
  async cancel(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(cancelPlanPositionSchema)) body: CancelPlanPositionInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.positions.cancel(id, body.reason, actor.id));
  }

  @RequirePermission('plan:approve')
  @Post(':id/approve')
  @HttpCode(200)
  async approve(@Param('id', UuidParam) id: string, @CurrentUser() actor: AuthUser) {
    return ok(await this.positions.approve(id, actor.id));
  }
}
