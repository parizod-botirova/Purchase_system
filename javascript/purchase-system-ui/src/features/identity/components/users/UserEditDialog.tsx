import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import { Input } from '@/shared/components/ui/input'
import { apiMessage } from '@/shared/libs/apiError'
import { zodErrors } from '@/shared/libs/form'
import { usersApi } from '../../api/users.api'
import { useUpdateUser } from '../../queries/users.queries'
import type { UserCard } from '../../types/identity.types'
import { editUserSchema } from '../../validators/users.validators'

interface Props {
  userId: string
  open: boolean
  onClose: () => void
}

export function UserEditDialog({ userId, open, onClose }: Props) {
  const { t } = useTranslation()
  const card = useQuery({
    queryKey: ['users', userId, 'card'],
    queryFn: async () => (await usersApi.card(userId)).data,
    enabled: open,
  })

  return (
    <Dialog open={open} onClose={onClose} title={t('users.edit')}>
      {card.isLoading || !card.data ? (
        <p className="py-6 text-sm text-muted-foreground">{t('common.loading')}</p>
      ) : (
        <EditForm key={card.data.version} card={card.data} onClose={onClose} />
      )}
    </Dialog>
  )
}

/** Mounted only once the card is loaded, so the form initializes from props — no effect. */
function EditForm({ card, onClose }: { card: UserCard; onClose: () => void }) {
  const { t } = useTranslation()
  const update = useUpdateUser(card.id)
  const p = card.profile
  const [form, setForm] = useState({
    last_name: p?.last_name ?? '',
    first_name: p?.first_name ?? '',
    middle_name: p?.middle_name ?? '',
    phone: p?.phone ?? '',
    email: p?.email ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function submit() {
    const parsed = editUserSchema.safeParse(form)
    if (!parsed.success) return setErrors(zodErrors(parsed.error))
    setErrors({})
    try {
      await update.mutateAsync({
        version: card.version,
        last_name: form.last_name,
        first_name: form.first_name,
        middle_name: form.middle_name || null,
        phone: form.phone || null,
        email: form.email || null,
      })
      toast.success(t('users.updated'))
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
          <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} />
        </Field>
      </div>
      <Field label={t('users.email')} error={errors.email && t('users.bad_email')}>
        <Input
          type="email"
          value={form.email}
          onChange={(e) => set('email', e.target.value)}
        />
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={update.isPending}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  )
}
