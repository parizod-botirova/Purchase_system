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
import { apiMessage } from '@/shared/libs/apiError'
import { zodErrors } from '@/shared/libs/form'
import { useUpsertCalendarDay } from '../../queries/organization.queries'
import type { CalendarDay, CalendarKind } from '../../types/organization.types'
import { calendarDaySchema } from '../../validators/organization.validators'

interface Props {
  open: boolean
  onClose: () => void
  day?: CalendarDay | null
  year: number
}

const KINDS: CalendarKind[] = ['holiday', 'day_off', 'working_day']

export function CalendarDayDialog({ open, onClose, day, year }: Props) {
  const { t } = useTranslation()
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t(day ? 'calendar.edit_day' : 'calendar.add_day')}
    >
      <CalForm key={day?.day_date ?? 'new'} day={day ?? null} year={year} onClose={onClose} />
    </Dialog>
  )
}

function CalForm({
  day,
  year,
  onClose,
}: {
  day: CalendarDay | null
  year: number
  onClose: () => void
}) {
  const { t } = useTranslation()
  const upsert = useUpsertCalendarDay()
  const editing = Boolean(day)
  const [date, setDate] = useState(day?.day_date ?? `${year}-01-01`)
  const [form, setForm] = useState<{
    kind: CalendarKind
    name_uz: string
    name_ru: string
    name_en: string
  }>({
    kind: day?.kind ?? 'holiday',
    name_uz: day?.name_uz ?? '',
    name_ru: day?.name_ru ?? '',
    name_en: day?.name_en ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  async function submit() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setErrors({ date: t('common.required') })
    const parsed = calendarDaySchema.safeParse(form)
    if (!parsed.success) return setErrors(zodErrors(parsed.error))
    setErrors({})
    try {
      await upsert.mutateAsync({
        date,
        body: {
          kind: parsed.data.kind,
          name_uz: form.name_uz || null,
          name_ru: form.name_ru || null,
          name_en: form.name_en || null,
        },
      })
      toast.success(t('calendar.saved'))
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
      <Field label={t('calendar.date')} error={errors.date}>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={editing} />
      </Field>
      <Field label={t('calendar.kind')}>
        <Select
          value={form.kind}
          onValueChange={(v) => setForm((f) => ({ ...f, kind: v as CalendarKind }))}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {KINDS.map((k) => (
              <SelectItem key={k} value={k}>
                {t(`calendar.kind_${k}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label={t('calendar.name_uz')}>
        <Input value={form.name_uz} onChange={(e) => setForm((f) => ({ ...f, name_uz: e.target.value }))} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('calendar.name_ru')}>
          <Input value={form.name_ru} onChange={(e) => setForm((f) => ({ ...f, name_ru: e.target.value }))} />
        </Field>
        <Field label={t('calendar.name_en')}>
          <Input value={form.name_en} onChange={(e) => setForm((f) => ({ ...f, name_en: e.target.value }))} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={upsert.isPending}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  )
}
