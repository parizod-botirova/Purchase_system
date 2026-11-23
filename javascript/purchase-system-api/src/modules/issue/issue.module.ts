import { Module } from '@nestjs/common';
import { NotificationModule } from '@modules/notification/notification.module.js';
import { OrganizationModule } from '@modules/organization/organization.module.js';
import { IssuesController } from './controllers/issues.controller.js';
import { DeadlinePausesRepository } from './repositories/deadline-pauses.repository.js';
import { IssueMessagesRepository } from './repositories/issue-messages.repository.js';
import { IssuesRepository } from './repositories/issues.repository.js';
import { DeadlinePausesService } from './services/deadline-pauses.service.js';
import { IssuesService } from './services/issues.service.js';

/** Module 08 (issue): issues on a purchase stage pause the deadline clock (Part B §4).
 * OrganizationModule provides the WorkCalendarService used for pause/working-day maths. */
@Module({
  imports: [OrganizationModule, NotificationModule],
  controllers: [IssuesController],
  providers: [
    IssuesService,
    DeadlinePausesService,
    IssuesRepository,
    IssueMessagesRepository,
    DeadlinePausesRepository,
  ],
})
export class IssueModule {}
