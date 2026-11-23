import { Module } from '@nestjs/common';
import { PlanPositionsController } from './controllers/plan-positions.controller.js';
import { PlanYearsController } from './controllers/plan-years.controller.js';
import { UnitsController } from './controllers/units.controller.js';
import { PlanItemsRepository } from './repositories/plan-items.repository.js';
import { PlanPositionsRepository } from './repositories/plan-positions.repository.js';
import { PlanYearsRepository } from './repositories/plan-years.repository.js';
import { UnitsRepository } from './repositories/units.repository.js';
import { PlanPositionsService } from './services/plan-positions.service.js';
import { PlanYearsService } from './services/plan-years.service.js';
import { UnitsService } from './services/units.service.js';

/** Module 05 (planning): annual plan years, positions, quarterly items, units catalog.
 * CoreModule (global) provides DATA_SOURCE, SequencesService and the OutboxRepository. */
@Module({
  controllers: [PlanYearsController, PlanPositionsController, UnitsController],
  providers: [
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
