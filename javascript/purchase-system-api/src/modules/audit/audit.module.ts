import { Module } from '@nestjs/common';
import { AuditLogsController } from './controllers/audit-logs.controller.js';
import { AuditLogsRepository } from './repositories/audit-logs.repository.js';
import { AuditLogsService } from './services/audit-logs.service.js';

/** Module 03 (audit): a read-only projection of the FEAT-00 `domain_events` outbox.
 * No business table, no writes, emits no events. CoreModule (global) provides DATA_SOURCE. */
@Module({
  controllers: [AuditLogsController],
  providers: [AuditLogsService, AuditLogsRepository],
})
export class AuditModule {}
