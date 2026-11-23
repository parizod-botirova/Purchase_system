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
import { useCreateDelegation } from '../../queries/delegations.queries'
import { useUsers } from '../../queries/users.queries'
import { createDelegationSchema } from '../../validators/delegations.validators'

interface Props {
  open: boolean
  onClose: () => void
}

const EMPTY = {
  user_id: '',
  delegate_id: '',
  starts_on: '',
  ends_on: '',
  reason: '',
}

export function DelegationFormDialog({ open, onClose }: Props) {
  const { t } = useTranslation()
  const users = useUsers({ page: 1, limit: 100 })
  const create = useCreateDelegation()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})

  function set(key: keyof typeof EMPTY, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function label(err: string | undefined): string | undefined {
    if (!err) return undefined
    if (err === 'date_order') return t('delegations.date_order')
    if (err === 'self') return t('delegations.self')
    return t('common.required')
  }

  async function submit() {
    const parsed = createDelegationSchema.safeParse(form)
    if (!parsed.success) return setErrors(zodErrors(parsed.error))
    setErrors({})
    try {
      await create.mutateAsync(parsed.data)
      toast.success(t('delegations.created'))
      setForm(EMPTY)
      onClose()
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  const options = users.data?.data ?? []

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('delegations.create')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void submit()} disabled={create.isPending}>
            {t('delegations.create')}
          </Button>
        </>
      }
    >
      <div className="space-y-4 py-1">
        <Field label={t('delegations.user')} error={label(errors.user_id)}>
          <Select value={form.user_id || undefined} onValueChange={(v) => set('user_id', v)}>
            <SelectTrigger>
              <SelectValue placeholder="—" />
            </SelectTrigger>
            <SelectContent>
              {options.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.number}
                  {u.profile ? ` · ${u.profile.last_name} ${u.profile.first_name}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t('delegations.delegate')} error={label(errors.delegate_id)}>
          <Select
            value={form.delegate_id || undefined}
            onValueChange={(v) => set('delegate_id', v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="—" />
            </SelectTrigger>
            <SelectContent>
              {options.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.number}
                  {u.profile ? ` · ${u.profile.last_name} ${u.profile.first_name}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('delegations.starts_on')} error={label(errors.starts_on)}>
            <Input
              type="date"
              value={form.starts_on}
              onChange={(e) => set('starts_on', e.target.value)}
            />
          </Field>
          <Field label={t('delegations.ends_on')} error={label(errors.ends_on)}>
            <Input
              type="date"
              value={form.ends_on}
              onChange={(e) => set('ends_on', e.target.value)}
            />
          </Field>
        </div>
        <Field label={t('delegations.reason')} error={label(errors.reason)}>
          <Input value={form.reason} onChange={(e) => set('reason', e.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}
