import type { TFunction } from 'i18next'
import type { ReactNode } from 'react'
import { formatDate } from '@/shared/libs/format'
import { cn } from '@/shared/libs/utils'
import { money } from '../detail/helpers'
import { State } from './State'
import type { PurchaseListItem, PurchaseSort } from '../types/procurement.types'

/** Which default column set a viewer gets (Figma "4 · Ish jarayoni", one list per role). */
export type ListRole = 'xt' | 'iq' | 'bx' | 'yr' | 'xm' | 'kp' | 'bd'

export interface ColumnDef {
  id: string
  label: string
  sort?: PurchaseSort
  className?: string
  render: (p: PurchaseListItem) => ReactNode
}

/** The first unticked checkpoint of the current step — the sub-line under "Qaysi bosqichda". */
const NEXT_STEP: Record<number, string[]> = {
  1: ['lot_available'],
  2: ['references_submitted', 'economist_approved'],
  3: ['lot_applied'],
  4: ['deposit_sent', 'winner_determined'],
  5: ['contract_uploaded', 'legal_review'],
  6: ['contract_account_closed'],
  7: [],
  8: ['goods_arrived', 'goods_compliant'],
  9: ['invoice_closed'],
  10: ['purchase_completed'],
}

const STAGE_OWNER: Record<number, string> = {
  1: 'procurement_officer',
  2: 'economist',
  3: 'procurement_officer',
  4: 'accountant',
  5: 'lawyer',
  6: 'accountant',
  7: 'procurement_officer',
  8: 'facility_manager',
  9: 'accountant',
  10: 'procurement_officer',
}

function has(p: PurchaseListItem, code: string): boolean {
  if (code === 'economist_approved') return Boolean(p.approved_at)
  return (p.checkpoint_codes ?? []).includes(code)
}

export function buildColumns(t: TFunction): ColumnDef[] {
  const wait = t('plist.waiting')
  return [
    {
      id: 'name',
      label: t('plist.name'),
      className: 'min-w-40 font-medium',
      render: (p) => (
        <span className={p.overdue ? 'text-destructive' : ''}>{p.subject_uz ?? p.number}</span>
      ),
    },
    { id: 'number', label: t('plist.number'), sort: 'number', render: (p) => p.number },
    {
      id: 'department',
      label: t('plist.department'),
      className: 'min-w-32',
      render: (p) => p.department_name_uz ?? '—',
    },
    {
      id: 'plan_id',
      label: t('plist.plan_id'),
      className: 'whitespace-nowrap',
      render: (p) => (p.added_after_approval ? '—' : (p.plan_item_number ?? '—')),
    },
    {
      id: 'method',
      label: t('plist.method'),
      render: (p) => (
        <span className="border-border rounded border px-2 py-0.5 text-xs whitespace-nowrap">
          {t(`procurement.methods.${p.method}`)}
        </span>
      ),
    },
    {
      id: 'planned',
      label: t('plist.planned'),
      className: 'whitespace-nowrap',
      render: (p) => (p.added_after_approval ? '—' : money(p.planned_amount_minor)),
    },
    {
      id: 'actual',
      label: t('plist.actual'),
      className: 'whitespace-nowrap',
      render: (p) => money(p.reference_price_minor),
    },
    {
      id: 'price',
      label: t('plist.price'),
      className: 'whitespace-nowrap',
      render: (p) => money(p.contract_price_minor),
    },
    {
      id: 'deposit',
      label: t('plist.deposit'),
      className: 'whitespace-nowrap',
      render: (p) => money(p.deposit_minor),
    },
    { id: 'budget_code', label: t('plist.budget_code'), render: (p) => p.budget_code ?? '—' },
    {
      id: 'quarter',
      label: t('plist.quarter'),
      render: (p) => (p.quarter ? t('reporting.quarter', { n: p.quarter }) : '—'),
    },
    {
      id: 'unplanned',
      label: t('plist.unplanned'),
      render: (p) => (p.added_after_approval ? t('common.yes') : t('common.no')),
    },
    {
      id: 'started',
      label: t('plist.started'),
      sort: 'created_at',
      render: (p) => (p.started_at ? formatDate(p.started_at) : '—'),
    },
    {
      id: 'deadline',
      label: t('plist.deadline'),
      sort: 'overall_due_on',
      className: 'whitespace-nowrap',
      render: (p) =>
        p.overall_due_on ? (
          <span className={p.overdue ? 'text-destructive font-semibold' : ''}>
            {formatDate(p.overall_due_on)}
          </span>
        ) : (
          '—'
        ),
    },
    {
      id: 'stage',
      label: t('plist.stage'),
      className: 'min-w-44',
      render: (p) => {
        const next = (NEXT_STEP[p.current_stage_no] ?? []).find((c) => !has(p, c))
        const finished = p.status === 'completed' || p.status === 'stopped'
        return (
          <div className="space-y-0.5">
            <p
              className={cn('text-sm font-medium', p.overdue ? 'text-destructive' : 'text-primary')}
            >
              {p.current_stage_no}. {t(`procurement.stage_names.${p.current_stage_no}`)}
            </p>
            <p className="text-muted-foreground text-xs">
              {finished
                ? t(`procurement.statuses.${p.status}`)
                : next
                  ? t(`plist.next.${next}`)
                  : ''}
            </p>
          </div>
        )
      },
    },
    {
      id: 'status',
      label: t('plist.status'),
      sort: 'status',
      render: (p) => (
        <span
          className={cn(
            'text-sm font-medium',
            p.status === 'stopped' ? 'text-destructive' : 'text-primary',
          )}
        >
          {t(`procurement.statuses.${p.status}`)}
        </span>
      ),
    },
    {
      id: 'owner',
      label: t('plist.owner'),
      render: (p) =>
        p.status === 'active' || p.status === 'returned'
          ? t(`purchase.roles.${STAGE_OWNER[p.current_stage_no]}`)
          : '—',
    },
    {
      id: 'approval',
      label: t('plist.approval'),
      render: (p) =>
        p.status === 'returned' ? (
          <span className="text-destructive font-medium">{t('plist.rejected')}</span>
        ) : (
          <State
            done={Boolean(p.approved_at)}
            doneLabel={t('plist.approved')}
            waitLabel={wait}
            late={p.overdue}
          />
        ),
    },
    {
      id: 'applied_state',
      label: t('plist.applied_state'),
      render: (p) => (
        <State
          done={has(p, 'lot_applied')}
          doneLabel={t('plist.applied')}
          waitLabel={t('plist.not_applied')}
          late={p.overdue}
        />
      ),
    },
    {
      id: 'deposit_state',
      label: t('plist.deposit_state'),
      render: (p) => (
        <State
          done={has(p, 'deposit_sent')}
          doneLabel={t('plist.transferred')}
          waitLabel={wait}
          late={p.overdue}
        />
      ),
    },
    {
      id: 'contract_state',
      label: t('plist.contract_state'),
      render: (p) => (
        <State
          done={has(p, 'contract_uploaded')}
          doneLabel={t('plist.uploaded')}
          waitLabel={t('plist.not_uploaded')}
          late={p.overdue}
        />
      ),
    },
    {
      id: 'account_state',
      label: t('plist.account_state'),
      render: (p) => (
        <State
          done={has(p, 'contract_account_closed')}
          doneLabel={t('plist.closed')}
          waitLabel={wait}
          late={p.overdue}
        />
      ),
    },
    {
      id: 'invoice_state',
      label: t('plist.invoice_state'),
      render: (p) => (
        <State
          done={has(p, 'invoice_closed')}
          doneLabel={t('plist.closed')}
          waitLabel={wait}
          late={p.overdue}
        />
      ),
    },
    {
      id: 'legal_state',
      label: t('plist.legal_state'),
      render: (p) => (
        <State
          done={has(p, 'legal_review')}
          doneLabel={t('plist.checked')}
          waitLabel={wait}
          late={p.overdue}
        />
      ),
    },
    {
      id: 'delivery',
      label: t('plist.delivery'),
      render: (p) => (p.delivery_due_date ? formatDate(p.delivery_due_date) : '—'),
    },
    {
      id: 'goods_arrived',
      label: t('plist.goods_arrived'),
      render: (p) => (has(p, 'goods_arrived') ? t('common.yes') : t('common.no')),
    },
    {
      id: 'goods_state',
      label: t('plist.goods_state'),
      render: (p) =>
        has(p, 'goods_compliant') ? (
          <div>
            <p className="text-primary font-medium">{t('plist.accepted')}</p>
            <p className="text-muted-foreground text-xs">{t('purchase.compliant')}</p>
          </div>
        ) : p.goods_compliant === false ? (
          <div>
            <p className="text-destructive font-medium">{t('plist.not_accepted')}</p>
            <p className="text-muted-foreground text-xs">{t('purchase.non_compliant')}</p>
          </div>
        ) : (
          <State done={false} doneLabel="" waitLabel={wait} late={p.overdue} />
        ),
    },
    {
      id: 'goods_returned',
      label: t('plist.goods_returned'),
      render: (p) =>
        p.goods_returned ? (
          <span className="text-destructive font-medium">{t('common.yes')}</span>
        ) : (
          t('common.no')
        ),
    },
    {
      id: 'commission',
      label: t('plist.commission'),
      className: 'whitespace-nowrap',
      render: (p) => money(p.commission_minor),
    },
    {
      id: 'refund',
      label: t('plist.refund'),
      className: 'whitespace-nowrap',
      render: (p) => money(p.refund_minor),
    },
    {
      id: 'issues',
      label: t('plist.issues'),
      render: (p) =>
        p.open_issues ? (
          <span className="text-destructive font-semibold">{p.open_issues}</span>
        ) : (
          '0'
        ),
    },
  ]
}

const BASE = ['name', 'department', 'plan_id', 'method', 'planned', 'started']

/** Default visible columns per role, following the Figma list of each role. */
export const DEFAULT_COLUMNS: Record<ListRole, string[]> = {
  xt: [...BASE, 'deadline', 'stage'],
  bd: [...BASE, 'deadline', 'stage'],
  iq: [...BASE, 'deadline', 'approval'],
  bx: [...BASE, 'deadline', 'deposit_state', 'account_state', 'invoice_state'],
  yr: [...BASE, 'deadline', 'legal_state'],
  xm: [...BASE, 'delivery', 'goods_state'],
  kp: [...BASE, 'deadline', 'status'],
}
