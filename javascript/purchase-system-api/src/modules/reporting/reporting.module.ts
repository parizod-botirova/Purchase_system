import { Module } from '@nestjs/common';
import { DashboardController } from './controllers/dashboard.controller.js';
import { ExportsController } from './controllers/exports.controller.js';
import { ReportsController } from './controllers/reports.controller.js';
import { ReportExportsRepository } from './repositories/report-exports.repository.js';
import { ReportingRepository } from './repositories/reporting.repository.js';
import { DashboardService } from './services/dashboard.service.js';
import { ExportsService } from './services/exports.service.js';
import { ReportsService } from './services/reports.service.js';

/** Module 09 (reporting): read-only dashboard + department charts + Excel export over the
 * FEAT-05..08 views. CoreModule (global) provides DATA_SOURCE and FilesService. */
@Module({
  controllers: [DashboardController, ReportsController, ExportsController],
  providers: [
    DashboardService,
    ReportsService,
    ExportsService,
    ReportingRepository,
    ReportExportsRepository,
  ],
})
export class ReportingModule {}
