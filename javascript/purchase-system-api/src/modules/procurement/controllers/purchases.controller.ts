import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok, paginated } from '@shared/utils/response.js';
import { CheckpointsService } from '../services/checkpoints.service.js';
import { PurchasesService } from '../services/purchases.service.js';
import {
  allocationSchema,
  approveSchema,
  commentSchema,
  completeSchema,
  contractPriceSchema,
  contractSchema,
  createPurchaseSchema,
  deliveryDateSchema,
  documentSchema,
  exchangeSchema,
  goodsStatusSchema,
  listPurchasesQuerySchema,
  markCheckpointSchema,
  reasonSchema,
  referencePriceSchema,
  reportStatusSchema,
  type AllocationInput,
  type ApproveInput,
  type CommentInput,
  type CompleteInput,
  type ContractInput,
  type ContractPriceInput,
  type CreatePurchaseInput,
  type DeliveryDateInput,
  type DocumentInput,
  type ExchangeInput,
  type GoodsStatusInput,
  type ListPurchasesQuery,
  type MarkCheckpointInput,
  type ReasonInput,
  type ReferencePriceInput,
  type ReportStatusInput,
} from '../validators/purchases.validator.js';

const UuidParam = new ZodValidationPipe(z.uuid());

/** `purchases:read` / `:own_department` is enforced in the service (OR semantics) for the
 * list/detail/create routes; the single-permission stage actions use @RequirePermission. */
@Controller('purchases')
export class PurchasesController {
  constructor(
    private readonly purchases: PurchasesService,
    private readonly checkpoints: CheckpointsService,
  ) {}

  @Post()
  async create(
    @Body(new ZodValidationPipe(createPurchaseSchema)) body: CreatePurchaseInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.start(body, actor));
  }

  @Get()
  async list(
    @Query(new ZodValidationPipe(listPurchasesQuerySchema)) query: ListPurchasesQuery,
    @CurrentUser() actor: AuthUser,
  ) {
    const r = await this.purchases.list(query, actor);
    return paginated(r.items, r.page, r.limit, r.total);
  }

  @Get('stats')
  async stats(@CurrentUser() actor: AuthUser) {
    return ok(await this.purchases.stats(actor));
  }

  @Get(':number')
  async detail(@Param('number') number: string, @CurrentUser() actor: AuthUser) {
    return ok(await this.purchases.detailByNumber(number, actor));
  }

  @RequirePermission('purchases:update:reference_price')
  @Patch(':id/reference-price')
  async referencePrice(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(referencePriceSchema)) body: ReferencePriceInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.referencePrice(id, body, actor));
  }

  @RequirePermission('purchases:update:allocation')
  @Patch(':id/allocation')
  async allocation(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(allocationSchema)) body: AllocationInput,
  ) {
    return ok(await this.purchases.allocation(id, body));
  }

  @RequirePermission('purchases:approve')
  @Post(':id/approve')
  @HttpCode(200)
  async approve(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(approveSchema)) body: ApproveInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.approve(id, body, actor));
  }

  @RequirePermission('purchases:return')
  @Post(':id/return')
  @HttpCode(200)
  async return(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(reasonSchema)) body: ReasonInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.returnToXt(id, body, actor));
  }

  @RequirePermission('purchases:update:contract_price')
  @Patch(':id/contract-price')
  async contractPrice(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(contractPriceSchema)) body: ContractPriceInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.contractPrice(id, body, actor));
  }

  @RequirePermission('purchases:update:payment_term')
  @Patch(':id/contract')
  async contract(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(contractSchema)) body: ContractInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.contract(id, body, actor));
  }

  @RequirePermission('purchases:update:delivery_date')
  @Patch(':id/delivery-date')
  async deliveryDate(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(deliveryDateSchema)) body: DeliveryDateInput,
  ) {
    return ok(await this.purchases.deliveryDate(id, body));
  }

  @RequirePermission('purchases:update:goods_status')
  @Patch(':id/goods-status')
  async goodsStatus(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(goodsStatusSchema)) body: GoodsStatusInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.goodsStatus(id, body, actor));
  }

  @RequirePermission('purchases:update:report_status')
  @Patch(':id/report-status')
  async reportStatus(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(reportStatusSchema)) body: ReportStatusInput,
  ) {
    return ok(await this.purchases.reportStatus(id, body));
  }

  @RequirePermission('purchases:update:exchange')
  @Post(':id/exchange')
  async exchange(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(exchangeSchema)) body: ExchangeInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok({ id: await this.purchases.exchange(id, body, actor) });
  }

  @Post(':id/checkpoints')
  @HttpCode(200)
  async mark(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(markCheckpointSchema)) body: MarkCheckpointInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.checkpoints.mark(id, body, actor));
  }

  @Delete(':id/checkpoints/:code')
  @HttpCode(200)
  async untick(
    @Param('id', UuidParam) id: string,
    @Param('code') code: string,
    @Body(new ZodValidationPipe(reasonSchema)) body: ReasonInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.checkpoints.untick(id, code, body, actor));
  }

  @RequirePermission('checkpoints:mark:purchase_completed')
  @Post(':id/complete')
  @HttpCode(200)
  async complete(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(completeSchema)) body: CompleteInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.complete(id, body, actor));
  }

  @RequirePermission('purchases:stop')
  @Post(':id/stop')
  @HttpCode(200)
  async stop(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(reasonSchema)) body: ReasonInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.stop(id, body, actor));
  }

  @RequirePermission('purchases:repeat_trade')
  @Post(':id/repeat-trade')
  @HttpCode(200)
  async repeatTrade(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(reasonSchema)) body: ReasonInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.repeatTrade(id, body, actor));
  }

  @RequirePermission('purchases:comment')
  @Post(':id/comments')
  async comment(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(commentSchema)) body: CommentInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.comment(id, body, actor));
  }

  @RequirePermission('documents:upload')
  @Post(':id/documents')
  async document(
    @Param('id', UuidParam) id: string,
    @Body(new ZodValidationPipe(documentSchema)) body: DocumentInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.purchases.document(id, body, actor));
  }
}
