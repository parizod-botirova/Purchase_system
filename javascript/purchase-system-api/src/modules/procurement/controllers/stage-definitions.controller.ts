import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok } from '@shared/utils/response.js';
import { PurchasesService } from '../services/purchases.service.js';
import { stageDeadlineSchema, type StageDeadlineInput } from '../validators/purchases.validator.js';

@Controller()
export class StageDefinitionsController {
  constructor(private readonly purchases: PurchasesService) {}

  @RequirePermission('purchases:read')
  @Get('stage-definitions')
  async stageDefinitions() {
    return ok(await this.purchases.stageConfig());
  }

  @RequirePermission('stage_deadlines:update')
  @Patch('stage-deadlines/:stage_no')
  async updateDeadline(
    @Param('stage_no', new ZodValidationPipe(z.coerce.number().int().min(1).max(10)))
    stageNo: number,
    @Body(new ZodValidationPipe(stageDeadlineSchema)) body: StageDeadlineInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.updateStageDeadline(stageNo, body.norm_days, actor.id));
  }
}
