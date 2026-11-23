/** A department's derived budget for a year: allocated (Σ approved plan positions, bigint tiyin
 * as text) plus the optional cap and budget code. `over_cap` is computed, never stored. */
export interface DepartmentBudgetRow {
  department_id: string;
  slug: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  allocated_amount_minor: string;
  cap_amount_minor: string | null;
  budget_code: string | null;
}

/** One approved plan position that makes up a department's allocated amount. */
export interface BudgetBreakdownRow {
  id: string;
  number: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  estimated_amount_minor: string;
}
