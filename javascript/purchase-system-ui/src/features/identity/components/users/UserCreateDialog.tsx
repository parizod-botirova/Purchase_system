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
import { useRoles } from '../../queries/roles.queries'
import { useCreateUser } from '../../queries/users.queries'
import { createUserSchema } from '../../validators/users.validators'
import { PositionSelect } from './PositionSelect'

interface Props {
  open: boolean
  onClose: () => void
}

const EMPTY = {
  role_id: '',
  position_id: '',
  last_name: '',
  first_name: '',
  middle_name: '',
  phone: '',
  email: '',
  locale: 'uz',
  temp_password: '',
}

export function UserCreateDialog({ open, onClose }: Props) {
  const { t } = useTranslation()
  const roles = useRoles()
  const createUser = useCreateUser()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})

  function set(key: keyof typeof EMPTY, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function submit() {
    const parsed = createUserSchema.safeParse(form)
    if (!parsed.success) {
      setErrors(zodErrors(parsed.error))
      return
    }
    setErrors({})
    try {
      await createUser.mutateAsync({
        ...parsed.data,
        middle_name: form.middle_name || null,
        phone: form.phone || null,
        email: form.email || null,
      })
      toast.success(t('users.created'))
      setForm(EMPTY)
      onClose()
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('users.create')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="user-create" disabled={createUser.isPending}>
            {t('users.create')}
          </Button>
        </>
      }
    >
      <form
        id="user-create"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        className="space-y-4"
      >
        <Field label={t('users.role')} error={errors.role_id && t('common.required')}>
          <Select value={form.role_id || undefined} onValueChange={(v) => set('role_id', v)}>
            <SelectTrigger>
              <SelectValue placeholder="—" />
            </SelectTrigger>
            <SelectContent>
              {roles.data?.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name_uz} ({r.id_prefix})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field
          label={t('users.position')}
          error={errors.position_id && t('common.required')}
        >
          <PositionSelect
            value={form.position_id}
            onChange={(v) => set('position_id', v)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label={t('users.last_name')}
            error={errors.last_name && t('common.required')}
          >
            <Input
              value={form.last_name}
              onChange={(e) => set('last_name', e.target.value)}
            />
          </Field>
          <Field
            label={t('users.first_name')}
            error={errors.first_name && t('common.required')}
          >
            <Input
              value={form.first_name}
              onChange={(e) => set('first_name', e.target.value)}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('users.middle_name')}>
            <Input
              value={form.middle_name}
              onChange={(e) => set('middle_name', e.target.value)}
            />
          </Field>
          <Field label={t('users.phone')}>
            <Input
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              placeholder="+998 XX XXX XX XX"
            />
          </Field>
        </div>
        <Field label={t('users.email')} error={errors.email && t('users.bad_email')}>
          <Input
            type="email"
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('profile.language')}>
            <Select value={form.locale} onValueChange={(v) => set('locale', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="uz">O&apos;zbekcha</SelectItem>
                <SelectItem value="ru">Русский</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field
            label={t('users.temp_password')}
            error={errors.temp_password && t('users.weak_password')}
          >
            <Input
              type="text"
              value={form.temp_password}
              onChange={(e) => set('temp_password', e.target.value)}
            />
          </Field>
        </div>
      </form>
    </Dialog>
  )
}
