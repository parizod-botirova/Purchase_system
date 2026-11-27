import { Module } from '@nestjs/common';
import { NotificationModule } from '@modules/notification/notification.module.js';
import { PlanItemDecisionsController } from './controllers/plan-item-decisions.controller.js';
import { PlanPositionsController } from './controllers/plan-positions.controller.js';
import { PlanYearsController } from './controllers/plan-years.controller.js';
import { UnitsController } from './controllers/units.controller.js';
import { PlanItemDecisionsRepository } from './repositories/plan-item-decisions.repository.js';
import { PlanItemsRepository } from './repositories/plan-items.repository.js';
import { PlanPositionsRepository } from './repositories/plan-positions.repository.js';
import { PlanYearsRepository } from './repositories/plan-years.repository.js';
import { UnitsRepository } from './repositories/units.repository.js';
import { PlanItemDecisionsService } from './services/plan-item-decisions.service.js';
import { PlanPositionsService } from './services/plan-positions.service.js';
import { PlanYearsService } from './services/plan-years.service.js';
import { UnitsService } from './services/units.service.js';

/** Module 05 (planning): annual plan years, positions, quarterly items, units catalog, and
 * decisions on overdue plan items (XT proposes, BD decides).
 * CoreModule (global) provides DATA_SOURCE, SequencesService and the OutboxRepository. */
@Module({
  imports: [NotificationModule],
  controllers: [
    PlanYearsController,
    PlanPositionsController,
    PlanItemDecisionsController,
    UnitsController,
  ],
  providers: [
    PlanItemDecisionsService,
    PlanItemDecisionsRepository,
    PlanYearsService,
    PlanPositionsService,
    UnitsService,
    PlanYearsRepository,
    PlanPositionsRepository,
    PlanItemsRepository,
    UnitsRepository,
  ],
})
export class PlanningModule {}
