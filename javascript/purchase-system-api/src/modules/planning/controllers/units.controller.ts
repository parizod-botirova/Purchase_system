import { Controller, Get } from '@nestjs/common';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ok } from '@shared/utils/response.js';
import { UnitsService } from '../services/units.service.js';

@Controller('units')
export class UnitsController {
  constructor(private readonly units: UnitsService) {}

  @RequirePermission('plan:read')
  @Get()
  async list() {
    return ok(await this.units.list());
  }
}
