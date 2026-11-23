import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Checkbox } from '@/shared/components/ui/checkbox'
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
import {
  useCreatePosition,
  usePositionTypes,
} from '../../queries/organization.queries'
import { positionSchema } from '../../validators/organization.validators'

interface Props {
  open: boolean
  onClose: () => void
  departmentId: string
}

export function PositionFormDialog({ open, onClose, departmentId }: Props) {
  const { t } = useTranslation()
  return (
    <Dialog open={open} onClose={onClose} title={t('positions.create')}>
      <PosForm key={departmentId} departmentId={departmentId} onClose={onClose} />
    </Dialog>
  )
}

function PosForm({
  departmentId,
  onClose,
}: {
  departmentId: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const types = usePositionTypes()
  const create = useCreatePosition(departmentId)
  const [form, setForm] = useState({
    position_type_id: '',
    name_uz: '',
    name_ru: '',
    name_en: '',
    is_head: false,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  async function submit() {
    const parsed = positionSchema.safeParse(form)
    if (!parsed.success) return setErrors(zodErrors(parsed.error))
    setErrors({})
    try {
      await create.mutateAsync({
        ...parsed.data,
        name_ru: form.name_ru || null,
        name_en: form.name_en || null,
      })
      toast.success(t('positions.created'))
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
      <Field label={t('positions.type')} error={errors.position_type_id && t('common.required')}>
        <Select
          value={form.position_type_id || undefined}
          onValueChange={(v) => setForm((f) => ({ ...f, position_type_id: v }))}
        >
          <SelectTrigger>
            <SelectValue placeholder="—" />
          </SelectTrigger>
          <SelectContent>
            {types.data?.data.map((pt) => (
              <SelectItem key={pt.id} value={pt.id}>
                {pt.name_uz}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label={t('positions.name_uz')} error={errors.name_uz && t('common.required')}>
        <Input value={form.name_uz} onChange={(e) => setForm((f) => ({ ...f, name_uz: e.target.value }))} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('positions.name_ru')}>
          <Input value={form.name_ru} onChange={(e) => setForm((f) => ({ ...f, name_ru: e.target.value }))} />
        </Field>
        <Field label={t('positions.name_en')}>
          <Input value={form.name_en} onChange={(e) => setForm((f) => ({ ...f, name_en: e.target.value }))} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={form.is_head}
          onChange={(e) => setForm((f) => ({ ...f, is_head: e.target.checked }))}
        />
        {t('positions.is_head')}
      </label>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={create.isPending}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  )
}
