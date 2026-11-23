import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok } from '@shared/utils/response.js';
import { PlanYearsService } from '../services/plan-years.service.js';
import { createPlanYearSchema, type CreatePlanYearInput } from '../validators/plan-years.validator.js';

const UuidParam = new ZodValidationPipe(z.uuid());

@Controller('plan-years')
export class PlanYearsController {
  constructor(private readonly planYears: PlanYearsService) {}

  @RequirePermission('plan:read')
  @Get()
  async list() {
    return ok(await this.planYears.list());
  }

  @RequirePermission('plan:create')
  @Post()
  async create(@Body(new ZodValidationPipe(createPlanYearSchema)) body: CreatePlanYearInput) {
    return ok(await this.planYears.create(body));
  }

  @RequirePermission('plan:approve')
  @Post(':id/approve')
  @HttpCode(200)
  async approve(@Param('id', UuidParam) id: string, @CurrentUser() actor: AuthUser) {
    return ok(await this.planYears.approve(id, actor.id));
  }

  @RequirePermission('plan:approve')
  @Post(':id/close')
  @HttpCode(200)
  async close(@Param('id', UuidParam) id: string, @CurrentUser() actor: AuthUser) {
    return ok(await this.planYears.close(id, actor.id));
  }
}
