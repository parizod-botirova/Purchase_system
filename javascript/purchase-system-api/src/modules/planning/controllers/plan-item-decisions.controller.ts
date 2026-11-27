import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok } from '@shared/utils/response.js';
import { PlanItemDecisionsService } from '../services/plan-item-decisions.service.js';
import {
  decidePlanItemDecisionSchema,
  listPlanItemDecisionsQuerySchema,
  proposePlanItemDecisionSchema,
  type DecidePlanItemDecisionInput,
  type ListPlanItemDecisionsQuery,
  type ProposePlanItemDecisionInput,
} from '../validators/plan-item-decisions.validator.js';

const UuidParam = new ZodValidationPipe(z.uuid());

/** Decisions on overdue plan items (Part B §1a): XT proposes, BD approves or rejects. */
@Controller()
export class PlanItemDecisionsController {
  constructor(private readonly decisions: PlanItemDecisionsService) {}

  @RequirePermission('plan_decisions:create')
  @Post('plan-items/:id/decisions')
  async propose(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(proposePlanItemDecisionSchema)) body: ProposePlanItemDecisionInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.decisions.propose(id, body, actor.id));
  }

  @RequirePermission('plan:read')
  @Get('plan-item-decisions')
  async list(
    @Query(new ZodValidationPipe(listPlanItemDecisionsQuerySchema)) query: ListPlanItemDecisionsQuery,
  ) {
    return ok(
      await this.decisions.list({ positionId: query.plan_position_id, status: query.status }),
    );
  }

  @RequirePermission('plan_decisions:decide')
  @Post('plan-item-decisions/:id/approve')
  @HttpCode(200)
  async approve(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(decidePlanItemDecisionSchema)) body: DecidePlanItemDecisionInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.decisions.approve(id, body, actor.id));
  }

  @RequirePermission('plan_decisions:decide')
  @Post('plan-item-decisions/:id/reject')
  @HttpCode(200)
  async reject(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(decidePlanItemDecisionSchema)) body: DecidePlanItemDecisionInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.decisions.reject(id, body, actor.id));
  }
}
