import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { FilesService } from '@modules/core/services/files.service.js';
import type { ReportExportRow } from '../entities/reporting.entity.js';
import { ReportExportsRepository } from '../repositories/report-exports.repository.js';
import { ReportingRepository } from '../repositories/reporting.repository.js';
import type { ExportPurchasesInput, ExportReportInput } from '../validators/reporting.validator.js';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** so'm, integer, from tiyin (Part A §2) — the export shows whole so'm. */
function somFromTiyin(tiyin: string | null): number {
  return tiyin == null ? 0 : Number(BigInt(tiyin) / 100n);
}

/** Builds an Excel of a purchase/report list, stores it as a file, logs a report_exports row. */
@Injectable()
export class ExportsService {
  constructor(
    private readonly repo: ReportingRepository,
    private readonly exportsRepo: ReportExportsRepository,
    private readonly files: FilesService,
  ) {}

  async exportPurchases(
    filters: ExportPurchasesInput,
    actorId: string,
  ): Promise<{ file_id: string; report_code: string }> {
    const rows = await this.repo.purchaseList(filters);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Purchases');
    ws.columns = [
      { header: 'Raqam', key: 'number', width: 18 },
      { header: "Bo'lim", key: 'dept', width: 30 },
      { header: 'Usul', key: 'method', width: 12 },
      { header: 'Bosqich', key: 'stage', width: 10 },
      { header: 'Holat', key: 'status', width: 12 },
      { header: 'Muddat', key: 'due', width: 14 },
    ];
    for (const r of rows) {
      ws.addRow({
        number: r.number,
        dept: r.department_name_uz,
        method: r.method,
        stage: r.current_stage_no,
        status: r.status,
        due: r.overall_due_on ?? '',
      });
    }
    const file = await this.store(wb, 'purchases', actorId);
    await this.exportsRepo.insert({
      report_code: 'purchases',
      filters: filters as Record<string, unknown>,
      file_id: file,
      requested_by: actorId,
    });
    return { file_id: file, report_code: 'purchases' };
  }

  async exportReport(input: ExportReportInput, actorId: string): Promise<{ file_id: string }> {
    const rows = await this.repo.departmentSpend(input.year);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Department spend');
    ws.columns = [
      { header: "Bo'lim", key: 'dept', width: 30 },
      { header: 'Reja (soʻm)', key: 'planned', width: 18 },
      { header: 'Cheklov (soʻm)', key: 'cap', width: 18 },
      { header: 'Majburiyat (soʻm)', key: 'committed', width: 18 },
      { header: 'Sarflangan (soʻm)', key: 'spent', width: 18 },
    ];
    for (const r of rows) {
      ws.addRow({
        dept: r.name_uz,
        planned: somFromTiyin(r.planned_amount_minor),
        cap: r.cap_amount_minor == null ? '' : somFromTiyin(r.cap_amount_minor),
        committed: somFromTiyin(r.committed_amount_minor),
        spent: somFromTiyin(r.spent_amount_minor),
      });
    }
    const file = await this.store(wb, 'department_spend', actorId);
    await this.exportsRepo.insert({
      report_code: input.report,
      filters: { year: input.year },
      file_id: file,
      requested_by: actorId,
    });
    return { file_id: file };
  }

  listExports(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: ReportExportRow[]; total: number }> {
    return this.exportsRepo.listForUser(userId, page, limit);
  }

  private async store(wb: ExcelJS.Workbook, code: string, actorId: string): Promise<string> {
    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const stored = await this.files.upload({
      file_name: `${code}-${Date.now()}.xlsx`,
      mime_type: XLSX_MIME,
      body: buffer,
      uploaded_by: actorId,
    });
    return stored.id;
  }
}
