import { env } from '@configs/env.js';
import type { Sql } from '@shared/types/sql.types.js';
import { hashPassword } from '@shared/utils/bcrypt.js';
import type { Seed } from './index.js';

// Role codes (prefix per AGENTS.md Part B §2).
const DH = 'department_head';
const PO = 'procurement_officer';
const EC = 'economist';
const AC = 'accountant';
const LW = 'lawyer';
const FM = 'facility_manager';
const CO = 'compliance_officer';
const IA = 'internal_auditor';
const CE = 'ceo';
const AD = 'org_admin';

const SYSTEM_ROLES: Array<{
  code: string;
  prefix: string;
  uz: string;
  ru: string;
  en: string;
  head?: boolean;
}> = [
  { code: DH, prefix: 'BR', uz: "Bo'linma rahbari", ru: 'Руководитель подразделения', en: 'Department head', head: true },
  { code: PO, prefix: 'XT', uz: 'XTEB xodimi', ru: 'Сотрудник ОПЗ', en: 'Procurement officer' },
  { code: EC, prefix: 'IQ', uz: 'Iqtisodchi', ru: 'Экономист', en: 'Economist' },
  { code: AC, prefix: 'BX', uz: 'Buxgalter', ru: 'Бухгалтер', en: 'Accountant' },
  { code: LW, prefix: 'YR', uz: 'Yurist', ru: 'Юрист', en: 'Lawyer' },
  { code: FM, prefix: 'XM', uz: "Xo'jalik mudiri", ru: 'Завхоз', en: 'Facility manager' },
  { code: CO, prefix: 'KP', uz: 'Komplayens', ru: 'Комплаенс', en: 'Compliance officer' },
  { code: IA, prefix: 'IA', uz: 'Ichki audit', ru: 'Внутренний аудит', en: 'Internal auditor' },
  { code: CE, prefix: 'BD', uz: 'Bosh direktor', ru: 'Генеральный директор', en: 'CEO' },
  { code: AD, prefix: 'AD', uz: 'Administrator', ru: 'Администратор', en: 'Administrator' },
];

const ALL = [DH, PO, EC, AC, LW, FM, CO, IA, CE, AD];

// Permission catalog (AGENTS.md Part B §2). name_* are English placeholders pending uz/ru
// translation (decided 2026-11-10). `locked` = the grant cannot be removed from org_admin.
interface Perm {
  code: string;
  module: string;
  name: string;
  roles: string[];
  locked?: boolean;
}

const PERMISSIONS: Perm[] = [
  { code: 'users:read', module: 'identity', name: 'User list and card', roles: [AD], locked: true },
  { code: 'users:create', module: 'identity', name: 'Create a user with a temporary password', roles: [AD] },
  { code: 'users:update', module: 'identity', name: 'Edit profile and department', roles: [AD] },
  { code: 'users:update:status', module: 'identity', name: 'Deactivate or reactivate a user', roles: [AD] },
  { code: 'users:update:roles', module: 'identity', name: "Change a user's role", roles: [AD], locked: true },
  { code: 'users:update:password', module: 'identity', name: 'Reset to a new temporary password', roles: [AD] },
  { code: 'roles:read', module: 'identity', name: 'Role list and their permissions', roles: [AD], locked: true },
  { code: 'roles:create', module: 'identity', name: 'Create custom roles', roles: [AD] },
  { code: 'roles:update', module: 'identity', name: 'Edit roles and system-role names', roles: [AD] },
  { code: 'roles:delete', module: 'identity', name: 'Delete custom roles', roles: [AD] },
  { code: 'roles:update:permissions', module: 'identity', name: 'Edit role permissions', roles: [AD], locked: true },
  { code: 'delegations:create', module: 'identity', name: 'Set a substitute', roles: [AD] },
  { code: 'delegations:revoke', module: 'identity', name: 'End a substitute', roles: [AD] },
  { code: 'organization:update', module: 'organization', name: 'Company profile', roles: [AD] },
  { code: 'departments:read', module: 'organization', name: 'Department list', roles: ALL },
  { code: 'departments:create', module: 'organization', name: 'Create departments', roles: [AD] },
  { code: 'departments:update', module: 'organization', name: 'Manage departments', roles: [AD] },
  { code: 'positions:read', module: 'organization', name: 'Positions and position types', roles: ALL },
  { code: 'positions:create', module: 'organization', name: 'Add positions', roles: [AD] },
  { code: 'positions:update', module: 'organization', name: 'Manage positions and position types', roles: [AD] },
  { code: 'calendar:read', module: 'organization', name: 'Work calendar', roles: ALL },
  { code: 'calendar:update', module: 'organization', name: 'Holidays and transferred days', roles: [AD] },
  { code: 'stage_deadlines:update', module: 'procurement', name: 'Working-day norm per stage', roles: [AD] },
  { code: 'settings:update', module: 'core', name: 'System rules', roles: [AD] },
  { code: 'audit_logs:read', module: 'audit', name: 'System log', roles: [IA, AD] },
  { code: 'plan:read', module: 'planning', name: 'Whole annual plan', roles: [PO, EC, CO, IA, CE] },
  { code: 'plan:read:own_department', module: 'planning', name: "Own department's plan", roles: [DH] },
  { code: 'plan:create', module: 'planning', name: 'Add and edit plan positions and quarterly items', roles: [PO] },
  { code: 'plan:update', module: 'planning', name: 'Edit the plan', roles: [PO] },
  { code: 'plan:approve', module: 'planning', name: 'Approve or close a plan year', roles: [CE] },
  { code: 'plan_decisions:create', module: 'planning', name: 'Propose a decision on an overdue plan item', roles: [PO] },
  { code: 'plan_decisions:decide', module: 'planning', name: 'Approve or reject a decision on an overdue plan item', roles: [CE] },
  { code: 'budgets:read', module: 'budget', name: 'Department budgets', roles: [EC, CE] },
  { code: 'budgets:update', module: 'budget', name: 'Set caps and budget codes', roles: [EC] },
  { code: 'purchases:read', module: 'procurement', name: 'All purchases', roles: [PO, EC, AC, LW, FM, CO, IA, CE] },
  { code: 'purchases:read:own_department', module: 'procurement', name: "Own department's purchases", roles: [DH] },
  { code: 'purchases:create', module: 'procurement', name: 'Start a purchase for any department', roles: [PO] },
  { code: 'purchases:create:own_department', module: 'procurement', name: 'Start a purchase for own department', roles: [DH] },
  { code: 'purchases:approve', module: 'procurement', name: 'Stage 2 approve', roles: [EC] },
  { code: 'purchases:return', module: 'procurement', name: 'Stage 2 return with a comment', roles: [EC] },
  { code: 'purchases:update:reference_price', module: 'procurement', name: 'Reference price', roles: [PO] },
  { code: 'purchases:update:allocation', module: 'procurement', name: 'Budget code, max price, financing', roles: [EC] },
  { code: 'purchases:update:contract_price', module: 'procurement', name: 'Contract price with the winner', roles: [PO] },
  { code: 'purchases:update:payment_term', module: 'procurement', name: 'Resolution date and payment term', roles: [PO] },
  { code: 'purchases:update:delivery_date', module: 'procurement', name: 'Delivery due date', roles: [PO] },
  { code: 'purchases:update:goods_status', module: 'procurement', name: 'Compliant or non-compliant goods', roles: [FM] },
  { code: 'purchases:update:exchange', module: 'procurement', name: 'Deposit, commission, refund amounts', roles: [PO, AC] },
  { code: 'purchases:update:report_status', module: 'procurement', name: 'Report status at closing', roles: [PO] },
  { code: 'purchases:stop', module: 'procurement', name: 'Stop a purchase', roles: [PO] },
  { code: 'purchases:repeat_trade', module: 'procurement', name: 'Send a failed trade back to stage 3', roles: [PO] },
  { code: 'purchases:comment', module: 'procurement', name: 'Add a comment', roles: [DH, PO, EC, AC, LW, FM] },
  { code: 'purchases:export', module: 'procurement', name: 'Excel export of the list', roles: [PO, EC, AC, LW, FM, CO, IA, CE] },
  { code: 'documents:upload', module: 'core', name: 'Attach files to a purchase', roles: [DH, PO, EC, AC, LW, FM] },
  { code: 'checkpoints:mark:references_submitted', module: 'procurement', name: 'Tick references submitted', roles: [PO] },
  { code: 'checkpoints:mark:lot_available', module: 'procurement', name: 'Tick lot available', roles: [PO] },
  { code: 'checkpoints:mark:lot_applied', module: 'procurement', name: 'Tick lot applied', roles: [PO] },
  { code: 'checkpoints:mark:winner_determined', module: 'procurement', name: 'Tick winner determined', roles: [PO] },
  { code: 'checkpoints:mark:contract_uploaded', module: 'procurement', name: 'Tick contract uploaded', roles: [PO] },
  { code: 'checkpoints:mark:purchase_completed', module: 'procurement', name: 'Tick purchase completed', roles: [PO] },
  { code: 'checkpoints:mark:deposit_sent', module: 'procurement', name: 'Tick deposit sent', roles: [AC] },
  { code: 'checkpoints:mark:contract_account_closed', module: 'procurement', name: 'Tick contract account closed', roles: [AC] },
  { code: 'checkpoints:mark:invoice_closed', module: 'procurement', name: 'Tick invoice closed', roles: [AC] },
  { code: 'checkpoints:mark:legal_review', module: 'procurement', name: 'Tick legal review', roles: [LW] },
  { code: 'checkpoints:mark:goods_arrived', module: 'procurement', name: 'Tick goods arrived', roles: [FM] },
  { code: 'checkpoints:mark:goods_compliant', module: 'procurement', name: 'Tick goods compliant', roles: [FM] },
  { code: 'issues:read', module: 'issue', name: 'All issues', roles: [PO, CO, IA, CE] },
  { code: 'issues:read:own', module: 'issue', name: 'Issues I raised', roles: [DH, EC, AC, LW, FM] },
  { code: 'issues:create', module: 'issue', name: 'Raise an issue on a stage', roles: [DH, EC, AC, LW, FM] },
  { code: 'issues:answer', module: 'issue', name: 'Write the solution', roles: [PO] },
  { code: 'issues:close:own', module: 'issue', name: 'Mark my issue solved or not solved', roles: [DH, EC, AC, LW, FM] },
  { code: 'dashboard:read', module: 'reporting', name: 'Home dashboard', roles: [PO, CE] },
  { code: 'reports:read', module: 'reporting', name: 'Department charts', roles: [PO, EC, CO, IA, CE] },
  { code: 'reports:export', module: 'reporting', name: 'Excel of reports', roles: [PO, EC, CE] },
];

/**
 * Identity seed (FEAT-01): the 10 system roles, the permission catalog with default and
 * locked grants, the identity settings, and the first admin AD-00001. Idempotent.
 */
export const identitySeed: Seed = {
  name: 'identity',
  async run(tx: Sql) {
    // 1. System roles.
    await tx.query(
      `INSERT INTO roles (code, id_prefix, name_uz, name_ru, name_en, is_system, requires_head_position)
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::boolean[], $7::boolean[])
       ON CONFLICT (code) DO NOTHING`,
      [
        SYSTEM_ROLES.map((r) => r.code),
        SYSTEM_ROLES.map((r) => r.prefix),
        SYSTEM_ROLES.map((r) => r.uz),
        SYSTEM_ROLES.map((r) => r.ru),
        SYSTEM_ROLES.map((r) => r.en),
        SYSTEM_ROLES.map(() => true),
        SYSTEM_ROLES.map((r) => r.head ?? false),
      ],
    );

    // 2. Permission catalog (English placeholder names for all three locales).
    await tx.query(
      `INSERT INTO permissions (code, module, name_uz, name_ru, name_en)
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[])
       ON CONFLICT (code) DO NOTHING`,
      [
        PERMISSIONS.map((p) => p.code),
        PERMISSIONS.map((p) => p.module),
        PERMISSIONS.map((p) => p.name),
        PERMISSIONS.map((p) => p.name),
        PERMISSIONS.map((p) => p.name),
      ],
    );

    // 3. Default and locked grants.
    const gRole: string[] = [];
    const gPerm: string[] = [];
    const gLocked: boolean[] = [];
    for (const p of PERMISSIONS) {
      for (const role of p.roles) {
        gRole.push(role);
        gPerm.push(p.code);
        gLocked.push(p.locked === true && role === AD);
      }
    }
    await tx.query(
      `INSERT INTO role_permissions (role_id, permission_code, is_locked)
       SELECT r.id, g.permission_code, g.is_locked
       FROM unnest($1::text[], $2::text[], $3::boolean[]) AS g(role_code, permission_code, is_locked)
       JOIN roles r ON r.code = g.role_code
       ON CONFLICT (role_id, permission_code) DO NOTHING`,
      [gRole, gPerm, gLocked],
    );

    // 4. Identity settings.
    await tx.query(
      `INSERT INTO settings (code, value) VALUES
         ('lockout_attempts', '5'::jsonb),
         ('lockout_minutes', '15'::jsonb),
         ('temp_password_days', '3'::jsonb),
         ('password_min_length', '8'::jsonb)
       ON CONFLICT (code) DO NOTHING`,
    );

    // 5. First admin AD-00001 (number sequence seeded so the next admin is AD-00002).
    await tx.query(
      `INSERT INTO sequences (prefix, year, last_value) VALUES ('AD', 0, 1)
       ON CONFLICT (prefix, year) DO NOTHING`,
    );
    // position_id is NOT NULL from FEAT-02 (003); seat AD-00001 in the Administratsiya
    // head position the 003 migration bootstraps.
    await tx.query(
      `INSERT INTO users (number, status, position_id)
       SELECT 'AD-00001', 'active', p.id
       FROM positions p
       JOIN departments d ON d.id = p.department_id
       WHERE d.slug = 'administratsiya' AND p.is_head
       LIMIT 1
       ON CONFLICT (number) DO NOTHING`,
    );
    await tx.query(
      `INSERT INTO user_roles (user_id, role_id)
       SELECT u.id, r.id FROM users u, roles r WHERE u.number = 'AD-00001' AND r.code = $1
       ON CONFLICT (user_id, role_id) DO NOTHING`,
      [AD],
    );
    await tx.query(
      `INSERT INTO user_profiles (user_id, last_name, first_name)
       SELECT id, 'Administrator', 'System' FROM users WHERE number = 'AD-00001'
       ON CONFLICT (user_id) DO NOTHING`,
    );
    await tx.query(
      `INSERT INTO user_settings (user_id, locale)
       SELECT id, 'uz' FROM users WHERE number = 'AD-00001'
       ON CONFLICT (user_id) DO NOTHING`,
    );
    const passwordHash = await hashPassword(env().SEED_ADMIN_PASSWORD);
    await tx.query(
      `INSERT INTO user_security (user_id, password_hash, must_change_password)
       SELECT id, $1, true FROM users WHERE number = 'AD-00001'
       ON CONFLICT (user_id) DO NOTHING`,
      [passwordHash],
    );
  },
};
