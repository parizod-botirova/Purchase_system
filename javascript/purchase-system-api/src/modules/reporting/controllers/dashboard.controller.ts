import { Controller, Get } from '@nestjs/common';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ok } from '@shared/utils/response.js';
import { DashboardService } from '../services/dashboard.service.js';

@Controller()
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @RequirePermission('dashboard:read')
  @Get('dashboard')
  async get() {
    return ok(await this.dashboard.get());
  }
}
