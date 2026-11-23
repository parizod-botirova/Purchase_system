import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok, paginated } from '@shared/utils/response.js';
import { IssuesService } from '../services/issues.service.js';
import {
  answerIssueSchema,
  closeIssueSchema,
  issueMessageSchema,
  listIssuesQuerySchema,
  raiseIssueSchema,
  type AnswerIssueInput,
  type CloseIssueInput,
  type IssueMessageInput,
  type ListIssuesQuery,
  type RaiseIssueInput,
} from '../validators/issues.validator.js';

const UuidParam = new ZodValidationPipe(z.uuid());

/** `issues:read` / `issues:read:own` are enforced in the service (OR semantics). */
@Controller()
export class IssuesController {
  constructor(private readonly issues: IssuesService) {}

  @Get('issues')
  async list(
    @Query(new ZodValidationPipe(listIssuesQuerySchema)) query: ListIssuesQuery,
    @CurrentUser() actor: AuthUser,
  ) {
    const result = await this.issues.list(query, actor);
    return paginated(result.items, result.page, result.limit, result.total);
  }

  @Get('issues/stats')
  async stats(@CurrentUser() actor: AuthUser) {
    return ok(await this.issues.stats(actor));
  }

  @Get('issues/:id')
  async detail(@Param('id', UuidParam) id: string, @CurrentUser() actor: AuthUser) {
    return ok(await this.issues.detail(id, actor));
  }

  @Get('purchases/:purchaseId/issues')
  async forPurchase(
    @Param('purchaseId', UuidParam) purchaseId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.issues.listForPurchase(purchaseId, actor));
  }

  @RequirePermission('issues:create')
  @Post('purchases/:purchaseId/issues')
  async raise(
    @Param('purchaseId', UuidParam) purchaseId: string,
    @Body(new ZodValidationPipe(raiseIssueSchema)) body: RaiseIssueInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.issues.raise(purchaseId, body, actor.id));
  }

  @RequirePermission('issues:answer')
  @Post('issues/:id/pick')
  @HttpCode(200)
  async pick(@Param('id', UuidParam) id: string, @CurrentUser() actor: AuthUser) {
    return ok(await this.issues.pick(id, actor.id));
  }

  @RequirePermission('issues:answer')
  @Post('issues/:id/answer')
  @HttpCode(200)
  async answer(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(answerIssueSchema)) body: AnswerIssueInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.issues.answer(id, body, actor.id));
  }

  @RequirePermission('issues:close:own')
  @Post('issues/:id/close')
  @HttpCode(200)
  async close(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(closeIssueSchema)) body: CloseIssueInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.issues.close(id, body, actor.id));
  }

  @Post('issues/:id/messages')
  async addMessage(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(issueMessageSchema)) body: IssueMessageInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.issues.addMessage(id, body, actor.id));
  }
}
