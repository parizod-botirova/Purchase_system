import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok, paginated } from '@shared/utils/response.js';
import { ExportsService } from '../services/exports.service.js';
import {
  exportPurchasesSchema,
  exportReportSchema,
  listExportsQuerySchema,
  type ExportPurchasesInput,
  type ExportReportInput,
  type ListExportsQuery,
} from '../validators/reporting.validator.js';

@Controller('exports')
export class ExportsController {
  constructor(private readonly exports: ExportsService) {}

  @RequirePermission('purchases:export')
  @Post('purchases')
  @HttpCode(202)
  async exportPurchases(
    @Body(new ZodValidationPipe(exportPurchasesSchema)) body: ExportPurchasesInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.exports.exportPurchases(body, actor.id));
  }

  @RequirePermission('reports:export')
  @Post('reports')
  @HttpCode(202)
  async exportReport(
    @Body(new ZodValidationPipe(exportReportSchema)) body: ExportReportInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.exports.exportReport(body, actor.id));
  }

  /** My past exports. Own-scoped (the `reports:export`/`purchases:export` OR in the spec is
   * expressed as own-data here — the single-permission guard can't OR). */
  @Get()
  async list(
    @Query(new ZodValidationPipe(listExportsQuerySchema)) query: ListExportsQuery,
    @CurrentUser() actor: AuthUser,
  ) {
    const result = await this.exports.listExports(actor.id, query.page, query.limit);
    return paginated(result.items, query.page, query.limit, result.total);
  }
}
