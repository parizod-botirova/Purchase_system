import { Injectable } from '@nestjs/common';
import type { DepartmentSpendRow, PurchasesByStageRow } from '../entities/reporting.entity.js';
import { ReportingRepository } from '../repositories/reporting.repository.js';

/** Department charts and the purchases-by-stage report (Part B §5a). Read-only. */
@Injectable()
export class ReportsService {
  constructor(private readonly repo: ReportingRepository) {}

  departmentSpend(year: number): Promise<DepartmentSpendRow[]> {
    return this.repo.departmentSpend(year);
  }

  purchasesByStage(): Promise<PurchasesByStageRow[]> {
    return this.repo.purchasesByStage();
  }
}
