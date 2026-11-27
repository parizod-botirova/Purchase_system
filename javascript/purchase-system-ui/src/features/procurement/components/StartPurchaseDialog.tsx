import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { usePlanDepartments } from '@/features/planning/queries/planning.queries'
import type { PlanPosition } from '@/features/planning/types/planning.types'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { Input } from '@/shared/components/ui/input'
import { FileText, Search } from '@/shared/components/widgets/Icons'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { api } from '@/shared/libs/api'
import { apiMessage } from '@/shared/libs/apiError'
import { formatMoneyTiyin } from '@/shared/libs/format'
import { procurementApi } from '../api/procurement.api'
import { uploadFile } from '../detail/helpers'
import type { PurchaseMethod } from '../types/procurement.types'

export function StartPurchaseDialog({
  open,
  onClose,
  onStarted,
}: {
  open: boolean
  onClose: () => void
  onStarted: (number: string) => void
}) {
  const { t } = useTranslation()
  const [positionId, setPositionId] = useState('')
  const [planItemId, setPlanItemId] = useState('')
  const [method, setMethod] = useState<PurchaseMethod>('e_shop')
  const [report, setReport] = useState<File | null>(null)
  const [spec, setSpec] = useState<File | null>(null)
  const [resolution, setResolution] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  // Department first (required), then that department's startable plan positions:
  // planned (RJ-…) and unplanned (RT-…), narrowed by an optional search.
  const depts = usePlanDepartments()
  const [deptId, setDeptId] = useState('')
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  useEffect(() => {
    const h = setTimeout(() => setTerm(search.trim()), 300)
    return () => clearTimeout(h)
  }, [search])
  const positions = useQuery({
    queryKey: ['approved-positions', deptId, term],
    queryFn: () => {
      const q = new URLSearchParams({
        status: 'approved',
        startable: 'true',
        department_id: deptId,
        sort: 'number',
        order: 'asc',
        limit: '100',
      })
      if (term) q.set('search', term)
      return api.get<PlanPosition[]>(`/plan-positions?${q.toString()}`)
    },
    enabled: open && Boolean(deptId),
  })
  const found = positions.data?.data ?? []
  const groups = [
    { key: 'planned', rows: found.filter((p) => !p.added_after_approval) },
    { key: 'unplanned', rows: found.filter((p) => p.added_after_approval) },
  ].filter((g) => g.rows.length)
  const [picked, setPicked] = useState<PlanPosition | null>(null)
  const card = useQuery({
    queryKey: ['approved-position', positionId],
    queryFn: () => api.get<PlanPosition>(`/plan-positions/${positionId}`),
    enabled: Boolean(positionId),
  })

  // unplanned (RT-…) items may also carry the General Director's resolution (optional)
  const unplanned = Boolean(picked?.added_after_approval)
  // one quarter per entry (2026-11-25): a single open item is chosen automatically
  // only items a purchase can start on now (the API refuses the others)
  const items = (card.data?.data.items ?? []).filter(
    (it) =>
      it.id &&
      it.status !== 'cancelled' &&
      !it.overdue &&
      !(it.purchase_number && it.purchase_status !== 'stopped'),
  )
  const itemId = items.length === 1 ? (items[0].id ?? '') : planItemId
  function pick(p: PlanPosition | null) {
    setPicked(p)
    setPositionId(p?.id ?? '')
    setPlanItemId('')
    setResolution(null)
  }

  async function start() {
    if (!itemId || !report || !spec) return
    setBusy(true)
    try {
      // files are uploaded only on submit, so cancelling leaves nothing behind
      const [report_file_id, specification_file_id, resolution_file_id] = await Promise.all([
        uploadFile(report),
        uploadFile(spec),
        unplanned && resolution ? uploadFile(resolution) : Promise.resolve(undefined),
      ])
      const res = await procurementApi.start(itemId, method, {
        report_file_id,
        specification_file_id,
        ...(resolution_file_id ? { resolution_file_id } : {}),
      })
      toast.success(t('procurement.started'))
      onStarted(res.data.number)
    } catch (e) {
      toast.error(apiMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={t('procurement.start')}>
      <div className="space-y-4 pb-2">
        <Field label={t('procurement.department')}>
          <Select
            value={deptId || undefined}
            onValueChange={(v) => {
              setDeptId(v)
              setSearch('')
              pick(null)
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder={t('procurement.pick_department')} />
            </SelectTrigger>
            <SelectContent>
              {depts.data?.data.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name_uz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        {deptId && (
          <Field label={t('procurement.plan_position')}>
            {picked ? (
              <div className="border-primary flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-mono text-xs">{picked.number}</span> · {picked.name_uz}
                </span>
                <button
                  type="button"
                  className="text-primary text-xs font-medium hover:underline"
                  onClick={() => pick(null)}
                >
                  {t('procurement.change')}
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="relative">
                  <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                  <Input
                    value={search}
                    autoFocus
                    className="pl-9"
                    placeholder={t('procurement.plan_search_ph')}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <ul
                  role="listbox"
                  className="border-border max-h-56 overflow-y-auto rounded-md border text-sm"
                >
                  {positions.isLoading ? (
                    <li className="flex justify-center p-3">
                      <Spinner />
                    </li>
                  ) : groups.length ? (
                    groups.map((g) => (
                      <li key={g.key}>
                        <p className="bg-muted text-muted-foreground sticky top-0 px-3 py-1 text-[11px] font-semibold uppercase">
                          {t(`procurement.group_${g.key}`)} · {g.rows.length}
                        </p>
                        <ul>
                          {g.rows.map((p) => (
                            <li key={p.id}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={false}
                                className="hover:bg-muted flex w-full flex-col items-start px-3 py-2 text-left"
                                onClick={() => pick(p)}
                              >
                                <span>
                                  <span className="font-mono text-xs">{p.number}</span> ·{' '}
                                  {p.name_uz}
                                </span>
                                <span className="text-muted-foreground text-xs">
                                  {p.quarters?.length
                                    ? `${p.quarters.map((q) => t('procurement.quarter_n', { n: q })).join(', ')} · `
                                    : ''}
                                  {formatMoneyTiyin(Number(p.estimated_amount_minor))}
                                  {p.quantity ? ` · ${p.quantity}` : ''}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))
                  ) : (
                    <li className="text-muted-foreground p-3 text-center text-xs">
                      {t(term ? 'procurement.plan_search_empty' : 'procurement.plan_dept_empty')}
                    </li>
                  )}
                </ul>
                {(positions.data?.meta?.total ?? 0) > found.length && (
                  <p className="text-muted-foreground text-xs">
                    {t('procurement.plan_more', {
                      shown: found.length,
                      total: positions.data?.meta?.total,
                    })}
                  </p>
                )}
              </div>
            )}
          </Field>
        )}

        {positionId && items.length !== 1 && (
          <Field label={t('procurement.plan_item')}>
            {card.isLoading ? (
              <Spinner />
            ) : (
              <Select value={planItemId || undefined} onValueChange={(v) => setPlanItemId(v)}>
                <SelectTrigger>
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  {items.map((it) => (
                    <SelectItem key={it.id} value={it.id ?? ''}>
                      {t('procurement.quarter_n', { n: it.quarter })} ·{' '}
                      {formatMoneyTiyin(Number(it.planned_amount_minor))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
        )}

        <Field label={t('procurement.method_label')}>
          <Select value={method} onValueChange={(v) => setMethod(v as PurchaseMethod)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="e_shop">{t('procurement.methods.e_shop')}</SelectItem>
              <SelectItem value="auction">{t('procurement.methods.auction')}</SelectItem>
            </SelectContent>
          </Select>
        </Field>

        <FilePick label={t('procurement.start_report')} file={report} onPick={setReport} />
        <FilePick label={t('procurement.start_specification')} file={spec} onPick={setSpec} />
        {unplanned && (
          <FilePick
            label={t('procurement.start_resolution')}
            file={resolution}
            onPick={setResolution}
          />
        )}
        <p className="text-muted-foreground text-xs">
          {t(unplanned ? 'procurement.start_docs_hint_rt' : 'procurement.start_docs_hint')}
        </p>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button disabled={!itemId || !report || !spec || busy} onClick={() => void start()}>
            {t('procurement.start')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

/** One required file for step 1: shows the chosen file name, or a "choose" button. */
function FilePick({
  label,
  file,
  onPick,
}: {
  label: string
  file: File | null
  onPick: (f: File | null) => void
}) {
  const { t } = useTranslation()
  const ref = useRef<HTMLInputElement>(null)
  return (
    <Field label={label}>
      <input
        ref={ref}
        type="file"
        className="hidden"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
        onChange={(e) => {
          onPick(e.target.files?.[0] ?? null)
          e.target.value = ''
        }}
      />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="border-input hover:bg-muted flex h-10 w-full items-center gap-2 rounded-md border px-3 text-left text-sm"
      >
        <FileText className="text-primary size-4 shrink-0" aria-hidden />
        <span className={file ? 'truncate' : 'text-muted-foreground'}>
          {file ? file.name : t('procurement.choose_file')}
        </span>
      </button>
    </Field>
  )
}
