import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuditModule } from '@modules/audit/audit.module.js';
import { BudgetModule } from '@modules/budget/budget.module.js';
import { CoreModule } from '@modules/core/core.module.js';
import { IdentityModule } from '@modules/identity/identity.module.js';
import { IssueModule } from '@modules/issue/issue.module.js';
import { NotificationModule } from '@modules/notification/notification.module.js';
import { OrganizationModule } from '@modules/organization/organization.module.js';
import { PlanningModule } from '@modules/planning/planning.module.js';
import { ProcurementModule } from '@modules/procurement/procurement.module.js';
import { ReportingModule } from '@modules/reporting/reporting.module.js';
import { AppExceptionFilter } from '@shared/filters/app-exception.filter.js';
import { JwtAuthGuard } from '@shared/guards/jwt-auth.guard.js';
import { PermissionGuard } from '@shared/guards/permission.guard.js';

@Module({
  imports: [
    CoreModule,
    IdentityModule,
    OrganizationModule,
    AuditModule,
    NotificationModule,
    PlanningModule,
    BudgetModule,
    ProcurementModule,
    IssueModule,
    ReportingModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_FILTER, useClass: AppExceptionFilter },
  ],
})
export class AppModule {}
