import { Module } from '@nestjs/common';
import { CalendarController } from './controllers/calendar.controller.js';
import { DepartmentsController } from './controllers/departments.controller.js';
import { OrganizationController } from './controllers/organization.controller.js';
import { PositionsController } from './controllers/positions.controller.js';
import { DepartmentsRepository } from './repositories/departments.repository.js';
import { OrganizationRepository } from './repositories/organization.repository.js';
import { PositionsRepository } from './repositories/positions.repository.js';
import { WorkCalendarRepository } from './repositories/work-calendar.repository.js';
import { DepartmentsService } from './services/departments.service.js';
import { OrganizationService } from './services/organization.service.js';
import { PositionsService } from './services/positions.service.js';
import { WorkCalendarService } from './services/work-calendar.service.js';

/** Module 02 (organization): company profile, departments, positions, work calendar.
 * CoreModule (global) provides DATA_SOURCE, SettingsService and the OutboxRepository.
 * WorkCalendarService is exported for the working-day maths used from FEAT-05 on. */
@Module({
  controllers: [
    OrganizationController,
    DepartmentsController,
    PositionsController,
    CalendarController,
  ],
  providers: [
    OrganizationService,
    DepartmentsService,
    PositionsService,
    WorkCalendarService,
    OrganizationRepository,
    DepartmentsRepository,
    PositionsRepository,
    WorkCalendarRepository,
  ],
  exports: [WorkCalendarService],
})
export class OrganizationModule {}
