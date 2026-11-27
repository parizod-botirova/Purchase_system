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
  planYear: number | null
  /** an approved year: the new position is an unplanned one (RT-…, approved on entry) */
  unplanned: boolean
  /** a list row to edit; the full position (with items) is fetched by id */
  editId: string | null
}

export function PlanPositionFormDialog({
  open,
  onClose,
  planYearId,
  planYear,
  unplanned,
  editId,
}: Props) {
  const { t } = useTranslation()
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t(editId ? 'planning.edit_position' : 'planning.add_position')}
      description={
        editId
          ? undefined
          : t(unplanned ? 'planning.add_unplanned_hint' : 'planning.add_position_hint', {
              year: planYear,
            })
      }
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
/** "840000000" → "840 000 000" (Part A §1: space as the thousands separator). */
const groupDigits = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')

/**
 * Figma "Yangi reja qo'shish": one entry = one plan item in one quarter (decision 2026-11-25).
 * Fields: what is bought, department, quantity, quarter, planned price. A need in several
 * quarters is entered once per quarter. The ru/en names stay optional in the API and are not
 * asked here; editing keeps whatever they hold.
 */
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
  // a position split over several quarters (entered before this form) keeps its items as they are
  const split = (position?.items?.length ?? 0) > 1

  const [form, setForm] = useState({
    name_uz: position?.name_uz ?? '',
    department_id: position?.department_id ?? '',
    quantity: position?.quantity ?? '',
    quarter: position?.items?.[0]?.quarter ? String(position.items[0].quarter) : '',
    price: position ? toSoum(position.estimated_amount_minor) : '',
  })
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }))

  async function submit() {
    const price = Number(form.price) || 0
    if (!form.name_uz.trim() || !form.department_id || (!split && (!form.quarter || price <= 0)))
      return setError(t('common.required'))
    setError(null)
    const amount = Math.round(price * 100)
    const money = split
      ? {}
      : {
          estimated_amount_minor: amount,
          items: [{ quarter: Number(form.quarter), planned_amount_minor: amount }],
        }
    const quantity = form.quantity.trim() || null
    try {
      if (editing && position) {
        await update.mutateAsync({
          name_uz: form.name_uz.trim(),
          department_id: form.department_id,
          ...(quantity ? { quantity } : {}),
          ...money,
        })
      } else {
        await create.mutateAsync({
          plan_year_id: planYearId,
          department_id: form.department_id,
          name_uz: form.name_uz.trim(),
          quantity,
          estimated_amount_minor: amount,
          items: [{ quarter: Number(form.quarter), planned_amount_minor: amount }],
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
      <Field label={t('planning.what_to_buy')}>
        <Input
          value={form.name_uz}
          placeholder={t('planning.what_to_buy_ph')}
          onChange={(e) => set('name_uz', e.target.value)}
        />
      </Field>
      <Field label={t('planning.department_of')}>
        <Select value={form.department_id || undefined} onValueChange={(v) => set('department_id', v)}>
          <SelectTrigger>
            <SelectValue placeholder={t('planning.pick_department')} />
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={t('planning.quantity')}>
          <Input
            value={form.quantity}
            maxLength={100}
            placeholder={t('planning.quantity_ph')}
            onChange={(e) => set('quantity', e.target.value)}
          />
        </Field>
        <Field label={t('planning.quarter')}>
          <Select
            value={form.quarter || undefined}
            onValueChange={(v) => set('quarter', v)}
            disabled={split}
          >
            <SelectTrigger>
              <SelectValue placeholder={t('planning.pick_quarter')} />
            </SelectTrigger>
            <SelectContent>
              {[1, 2, 3, 4].map((q) => (
                <SelectItem key={q} value={String(q)}>
                  {t('planning.quarter_n', { n: q })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label={t('planning.planned_price_soum')}>
        <Input
          inputMode="numeric"
          value={groupDigits(form.price)}
          placeholder={t('planning.planned_price_ph')}
          disabled={split}
          onChange={(e) => set('price', e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''))}
        />
      </Field>
      {split && <p className="text-muted-foreground text-xs">{t('planning.split_readonly')}</p>}
      {error && <p className="text-destructive text-sm">{error}</p>}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={create.isPending || update.isPending}>
          {t(editing ? 'common.save' : 'planning.add_to_plan')}
        </Button>
      </div>
    </form>
  )
}
