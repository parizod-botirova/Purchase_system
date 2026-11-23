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
  useCreatePositionType,
  useUpdatePositionType,
} from '../../queries/organization.queries'
import type { PositionType } from '../../types/organization.types'
import { positionTypeSchema } from '../../validators/organization.validators'

interface Props {
  open: boolean
  onClose: () => void
  positionType?: PositionType | null
}

export function PositionTypeDialog({ open, onClose, positionType }: Props) {
  const { t } = useTranslation()
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t(positionType ? 'position_types.edit' : 'position_types.create')}
    >
      <PTypeForm
        key={positionType?.id ?? 'new'}
        positionType={positionType ?? null}
        onClose={onClose}
      />
    </Dialog>
  )
}

function PTypeForm({
  positionType,
  onClose,
}: {
  positionType: PositionType | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const create = useCreatePositionType()
  const update = useUpdatePositionType(positionType?.id ?? '')
  const editing = Boolean(positionType)
  const [form, setForm] = useState({
    code: positionType?.code ?? '',
    name_uz: positionType?.name_uz ?? '',
    name_ru: positionType?.name_ru ?? '',
    name_en: positionType?.name_en ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function submit() {
    const parsed = positionTypeSchema.safeParse(form)
    if (!parsed.success) return setErrors(zodErrors(parsed.error))
    setErrors({})
    const names = {
      name_uz: parsed.data.name_uz,
      name_ru: form.name_ru || null,
      name_en: form.name_en || null,
    }
    try {
      if (editing) await update.mutateAsync(names)
      else await create.mutateAsync({ code: parsed.data.code, ...names })
      toast.success(t(editing ? 'position_types.updated' : 'position_types.created'))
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
      <Field label={t('position_types.code')} error={errors.code && t('position_types.code_hint')}>
        <Input
          value={form.code}
          onChange={(e) => set('code', e.target.value)}
          disabled={editing}
          placeholder="specialist"
        />
      </Field>
      <Field label={t('position_types.name_uz')} error={errors.name_uz && t('common.required')}>
        <Input value={form.name_uz} onChange={(e) => set('name_uz', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('position_types.name_ru')}>
          <Input value={form.name_ru} onChange={(e) => set('name_ru', e.target.value)} />
        </Field>
        <Field label={t('position_types.name_en')}>
          <Input value={form.name_en} onChange={(e) => set('name_en', e.target.value)} />
        </Field>
      </div>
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
