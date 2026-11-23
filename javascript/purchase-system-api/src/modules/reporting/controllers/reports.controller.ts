import { Controller, Get, Query } from '@nestjs/common';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import { ok } from '@shared/utils/response.js';
import { ReportsService } from '../services/reports.service.js';
import { yearQuerySchema, type YearQuery } from '../validators/reporting.validator.js';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @RequirePermission('reports:read')
  @Get('department-spend')
  async departmentSpend(@Query(new ZodValidationPipe(yearQuerySchema)) query: YearQuery) {
    return ok(await this.reports.departmentSpend(query.year));
  }

  @RequirePermission('reports:read')
  @Get('purchases-by-stage')
  async purchasesByStage() {
    return ok(await this.reports.purchasesByStage());
  }
}
