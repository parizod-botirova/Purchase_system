import { Module } from '@nestjs/common';
import { NotificationModule } from '@modules/notification/notification.module.js';
import { OrganizationModule } from '@modules/organization/organization.module.js';
import { PurchasesController } from './controllers/purchases.controller.js';
import { StageDefinitionsController } from './controllers/stage-definitions.controller.js';
import { CheckpointsRepository } from './repositories/checkpoints.repository.js';
import { FulfilmentRepository } from './repositories/fulfilment.repository.js';
import { PurchaseMoneyRepository } from './repositories/purchase-money.repository.js';
import { PurchaseRecordsRepository } from './repositories/purchase-records.repository.js';
import { PurchasesRepository } from './repositories/purchases.repository.js';
import { StageConfigRepository } from './repositories/stage-config.repository.js';
import { StagesRepository } from './repositories/stages.repository.js';
import { CheckpointsService } from './services/checkpoints.service.js';
import { DeadlinesService } from './services/deadlines.service.js';
import { PurchasesService } from './services/purchases.service.js';
import { StagesService } from './services/stages.service.js';

/** Module 07 (procurement): purchases run through the 10 role-owned stages.
 * CoreModule (global) provides DATA_SOURCE, SequencesService and the OutboxRepository;
 * OrganizationModule provides the WorkCalendarService for stage deadlines. */
@Module({
  imports: [OrganizationModule, NotificationModule],
  controllers: [PurchasesController, StageDefinitionsController],
  providers: [
    PurchasesService,
    StagesService,
    CheckpointsService,
    DeadlinesService,
    PurchasesRepository,
    StagesRepository,
    CheckpointsRepository,
    StageConfigRepository,
    PurchaseMoneyRepository,
    FulfilmentRepository,
    PurchaseRecordsRepository,
  ],
})
export class ProcurementModule {}
