import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok, paginated } from '@shared/utils/response.js';
import { DelegationsService } from '../services/delegations.service.js';
import {
  createDelegationSchema,
  listDelegationsQuerySchema,
  type CreateDelegationInput,
  type ListDelegationsQuery,
} from '../validators/delegations.validator.js';

@Controller('delegations')
export class DelegationsController {
  constructor(private readonly delegations: DelegationsService) {}

  @RequirePermission('delegations:create')
  @Get()
  async list(
    @Query(new ZodValidationPipe(listDelegationsQuerySchema))
    query: ListDelegationsQuery,
  ) {
    const result = await this.delegations.list(query);
    return paginated(result.items, result.page, result.limit, result.total);
  }

  @RequirePermission('delegations:create')
  @Post()
  async create(
    @Body(new ZodValidationPipe(createDelegationSchema)) body: CreateDelegationInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.delegations.create(body, actor.id));
  }

  @RequirePermission('delegations:revoke')
  @Post(':id/revoke')
  @HttpCode(200)
  async revoke(
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.delegations.revoke(id, actor.id));
  }
}
