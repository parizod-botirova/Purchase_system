import { Body, Controller, Get, Patch } from '@nestjs/common';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok } from '@shared/utils/response.js';
import { OrganizationService } from '../services/organization.service.js';
import {
  updateOrganizationSchema,
  type UpdateOrganizationInput,
} from '../validators/organization.validator.js';

@Controller('organization')
export class OrganizationController {
  constructor(private readonly organization: OrganizationService) {}

  @Get()
  async get() {
    return ok(await this.organization.get());
  }

  @RequirePermission('organization:update')
  @Patch()
  async update(
    @Body(new ZodValidationPipe(updateOrganizationSchema)) body: UpdateOrganizationInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.organization.update(body, actor.id));
  }
}
