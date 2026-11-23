import { Controller, Get, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import { ok, paginated } from '@shared/utils/response.js';
import { AuditLogsService } from '../services/audit-logs.service.js';
import {
  listAuditLogsQuerySchema,
  type ListAuditLogsQuery,
} from '../validators/audit-logs.validator.js';

@Controller('audit-logs')
export class AuditLogsController {
  constructor(private readonly audit: AuditLogsService) {}

  @RequirePermission('audit_logs:read')
  @Get()
  async list(
    @Query(new ZodValidationPipe(listAuditLogsQuerySchema)) query: ListAuditLogsQuery,
  ) {
    const result = await this.audit.list(query);
    return paginated(result.items, result.page, result.limit, result.total);
  }

  // Declared before `:id` so the literal path wins.
  @RequirePermission('audit_logs:read')
  @Get('facets')
  async facets() {
    return ok(await this.audit.facets());
  }

  @RequirePermission('audit_logs:read')
  @Get('stats')
  async stats() {
    return ok(await this.audit.stats());
  }

  @RequirePermission('audit_logs:read')
  @Get(':id')
  async byId(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return ok(await this.audit.byId(id));
  }
}
