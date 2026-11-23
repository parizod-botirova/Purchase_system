import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import { Input } from '@/shared/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'
import { formatMoneyTiyin } from '@/shared/libs/format'
import {
  useCreatePlanPosition,
  usePlanDepartments,
  usePlanPosition,
  useUpdatePlanPosition,
} from '../queries/planning.queries'
import type { PlanPosition } from '../types/planning.types'

interface Props {
  open: boolean
  onClose: () => void
  planYearId: string
  /** a list row to edit; the full position (with items) is fetched by id */
  editId: string | null
}

export function PlanPositionFormDialog({ open, onClose, planYearId, editId }: Props) {
  const { t } = useTranslation()
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t(editId ? 'planning.edit_position' : 'planning.add_position')}
    >
      {editId ? (
        <EditLoader id={editId} onClose={onClose} />
      ) : (
        <PositionForm key="new" position={null} planYearId={planYearId} onClose={onClose} />
      )}
    </Dialog>
  )
}

function EditLoader({ id, onClose }: { id: string; onClose: () => void }) {
  const q = usePlanPosition(id)
  if (q.isLoading || !q.data)
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    )
  return (
    <PositionForm
      key={id}
      position={q.data.data}
      planYearId={q.data.data.plan_year_id}
      onClose={onClose}
    />
  )
}

const toSoum = (tiyin: string | number) => String(Math.round(Number(tiyin) / 100))

function PositionForm({
  position,
  planYearId,
  onClose,
}: {
  position: PlanPosition | null
  planYearId: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const depts = usePlanDepartments()
  const create = useCreatePlanPosition()
  const update = useUpdatePlanPosition(position?.id ?? '')
  const editing = Boolean(position)

  const [form, setForm] = useState({
    department_id: position?.department_id ?? '',
    name_uz: position?.name_uz ?? '',
    name_ru: position?.name_ru ?? '',
    name_en: position?.name_en ?? '',
    estimated: position ? toSoum(position.estimated_amount_minor) : '',
  })
  const [quarters, setQuarters] = useState<string[]>(() =>
    [1, 2, 3, 4].map((qn) => {
      const it = position?.items?.find((i) => i.quarter === qn)
      return it ? toSoum(it.planned_amount_minor) : ''
    }),
  )
  const [error, setError] = useState<string | null>(null)

  const estimatedSoum = Number(form.estimated) || 0
  const quartersSum = quarters.reduce((s, v) => s + (Number(v) || 0), 0)
  const mismatch = quartersSum !== estimatedSoum

  async function submit() {
    if (!form.department_id) return setError(t('common.required'))
    if (!form.name_uz.trim()) return setError(t('common.required'))
    const items = quarters
      .map((v, i) => ({ quarter: i + 1, planned_amount_minor: Math.round((Number(v) || 0) * 100) }))
      .filter((it) => it.planned_amount_minor > 0)
    if (!items.length) return setError(t('planning.need_quarter'))
    if (mismatch) return setError(t('planning.quarters_sum_mismatch'))
    setError(null)
    const estimated_amount_minor = Math.round(estimatedSoum * 100)
    try {
      if (editing && position) {
        await update.mutateAsync({
          name_uz: form.name_uz,
          name_ru: form.name_ru || null,
          name_en: form.name_en || null,
          department_id: form.department_id,
          estimated_amount_minor,
          items,
        })
      } else {
        await create.mutateAsync({
          plan_year_id: planYearId,
          department_id: form.department_id,
          name_uz: form.name_uz,
          name_ru: form.name_ru || null,
          name_en: form.name_en || null,
          estimated_amount_minor,
          items,
        })
      }
      toast.success(t(editing ? 'planning.position_updated' : 'planning.position_created'))
      onClose()
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      className="space-y-4 pb-2"
    >
      <Field label={t('planning.department')}>
        <Select
          value={form.department_id || undefined}
          onValueChange={(v) => setForm((f) => ({ ...f, department_id: v }))}
        >
          <SelectTrigger>
            <SelectValue placeholder="—" />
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
      <Field label={t('planning.subject')}>
        <Input
          value={form.name_uz}
          onChange={(e) => setForm((f) => ({ ...f, name_uz: e.target.value }))}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('planning.subject_ru')}>
          <Input
            value={form.name_ru}
            onChange={(e) => setForm((f) => ({ ...f, name_ru: e.target.value }))}
          />
        </Field>
        <Field label={t('planning.subject_en')}>
          <Input
            value={form.name_en}
            onChange={(e) => setForm((f) => ({ ...f, name_en: e.target.value }))}
          />
        </Field>
      </div>
      <Field label={t('planning.estimated_soum')}>
        <Input
          type="number"
          min="0"
          value={form.estimated}
          onChange={(e) => setForm((f) => ({ ...f, estimated: e.target.value }))}
        />
      </Field>
      <div className="grid grid-cols-4 gap-2">
        {quarters.map((v, i) => (
          <Field key={i} label={t('planning.quarter_n', { n: i + 1 })}>
            <Input
              type="number"
              min="0"
              value={v}
              onChange={(e) =>
                setQuarters((qs) => qs.map((x, j) => (j === i ? e.target.value : x)))
              }
            />
          </Field>
        ))}
      </div>
      <p className={`text-xs ${mismatch ? 'text-destructive' : 'text-muted-foreground'}`}>
        {t('planning.quarters_total')}: {formatMoneyTiyin(quartersSum * 100)} /{' '}
        {formatMoneyTiyin(estimatedSoum * 100)}
      </p>
      {error && <p className="text-destructive text-sm">{error}</p>}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={create.isPending || update.isPending || mismatch}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  )
}
