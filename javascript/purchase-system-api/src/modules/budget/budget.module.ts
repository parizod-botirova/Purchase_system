import { Module } from '@nestjs/common';
import { BudgetsController } from './controllers/budgets.controller.js';
import { BudgetCapsRepository } from './repositories/budget-caps.repository.js';
import { BudgetsRepository } from './repositories/budgets.repository.js';
import { BudgetsService } from './services/budgets.service.js';

/** Module 06 (budget): the derived department budget (Σ approved plan positions) plus the
 * optional cap and budget code. CoreModule (global) provides DATA_SOURCE and the OutboxRepository. */
@Module({
  controllers: [BudgetsController],
  providers: [BudgetsService, BudgetsRepository, BudgetCapsRepository],
})
export class BudgetModule {}
