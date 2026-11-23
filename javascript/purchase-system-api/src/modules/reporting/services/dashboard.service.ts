import { Injectable } from '@nestjs/common';
import { ReportingRepository } from '../repositories/reporting.repository.js';

/** The home dashboard (Part B §5c) — assembled from the reporting views. Read-only. */
@Injectable()
export class DashboardService {
  constructor(private readonly repo: ReportingRepository) {}

  async get(): Promise<Record<string, unknown>> {
    const [kpis, planByQuarter, byStage] = await Promise.all([
      this.repo.kpis(),
      this.repo.planByQuarter(),
      this.repo.purchasesByStage(),
    ]);
    return {
      open_issues: kpis.open_issues,
      issues_past_answer_deadline: kpis.issues_past_due,
      paused: {
        purchases: kpis.purchases_paused,
        total_working_days: kpis.total_paused_working_days,
      },
      issues_solved_this_month: kpis.issues_solved_this_month,
      avg_answer_working_days: kpis.avg_answer_working_days,
      plan_by_quarter: planByQuarter,
      purchases_by_stage: byStage,
    };
  }
}
