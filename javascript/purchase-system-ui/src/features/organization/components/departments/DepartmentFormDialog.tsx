import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import { Input } from '@/shared/components/ui/input'
import { apiMessage } from '@/shared/libs/apiError'
import { zodErrors } from '@/shared/libs/form'
import {
  useCreateDepartment,
  useUpdateDepartment,
} from '../../queries/organization.queries'
import type { Department } from '../../types/organization.types'
import { departmentSchema } from '../../validators/organization.validators'

interface Props {
  open: boolean
  onClose: () => void
  department?: Department | null
}

export function DepartmentFormDialog({ open, onClose, department }: Props) {
  const { t } = useTranslation()
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t(department ? 'departments.edit' : 'departments.create')}
      description={department ? undefined : t('departments.slug_note')}
    >
      <DeptForm key={department?.id ?? 'new'} department={department ?? null} onClose={onClose} />
    </Dialog>
  )
}

/** Mounted inside the Dialog (unmounts on close) + keyed, so state initializes from
 * props without a reset effect. */
function DeptForm({
  department,
  onClose,
}: {
  department: Department | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const create = useCreateDepartment()
  const update = useUpdateDepartment(department?.id ?? '')
  const editing = Boolean(department)
  const [form, setForm] = useState({
    name_uz: department?.name_uz ?? '',
    name_ru: department?.name_ru ?? '',
    name_en: department?.name_en ?? '',
    description: department?.description ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function submit() {
    const parsed = departmentSchema.safeParse(form)
    if (!parsed.success) return setErrors(zodErrors(parsed.error))
    setErrors({})
    const body = {
      ...parsed.data,
      name_ru: form.name_ru || null,
      name_en: form.name_en || null,
      description: form.description || null,
    }
    try {
      if (editing) await update.mutateAsync(body)
      else await create.mutateAsync(body)
      toast.success(t(editing ? 'departments.updated' : 'departments.created'))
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
      <Field label={t('departments.name_uz')} error={errors.name_uz && t('common.required')}>
        <Input value={form.name_uz} onChange={(e) => set('name_uz', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('departments.name_ru')}>
          <Input value={form.name_ru} onChange={(e) => set('name_ru', e.target.value)} />
        </Field>
        <Field label={t('departments.name_en')}>
          <Input value={form.name_en} onChange={(e) => set('name_en', e.target.value)} />
        </Field>
      </div>
      <Field label={t('departments.description')}>
        <Input value={form.description} onChange={(e) => set('description', e.target.value)} />
      </Field>
      {editing && department && (
        <p className="text-xs text-muted-foreground">
          {t('departments.slug')}: <span className="font-mono">{department.slug}</span>
        </p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={create.isPending || update.isPending}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  )
}
