import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok } from '@shared/utils/response.js';
import { BudgetsService } from '../services/budgets.service.js';
import {
  budgetQuerySchema,
  setCapSchema,
  setCodeSchema,
  type BudgetQuery,
  type SetCapInput,
  type SetCodeInput,
} from '../validators/budgets.validator.js';

const UuidParam = new ZodValidationPipe(z.uuid());

@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgets: BudgetsService) {}

  @RequirePermission('budgets:read')
  @Get()
  async list(@Query(new ZodValidationPipe(budgetQuerySchema)) query: BudgetQuery) {
    return ok(await this.budgets.list(query.year));
  }

  @RequirePermission('budgets:read')
  @Get(':department_id')
  async card(
    @Param('department_id', UuidParam) departmentId: string,
    @Query(new ZodValidationPipe(budgetQuerySchema)) query: BudgetQuery,
  ) {
    return ok(await this.budgets.forDepartment(departmentId, query.year));
  }

  @RequirePermission('budgets:update')
  @Put(':department_id/cap')
  async setCap(
    @Param('department_id', UuidParam) departmentId: string,
    @Body(new ZodValidationPipe(setCapSchema)) body: SetCapInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.budgets.setCap(departmentId, body, actor.id));
  }

  @RequirePermission('budgets:update')
  @Put(':department_id/code')
  async setCode(
    @Param('department_id', UuidParam) departmentId: string,
    @Body(new ZodValidationPipe(setCodeSchema)) body: SetCodeInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.budgets.setCode(departmentId, body, actor.id));
  }
}
