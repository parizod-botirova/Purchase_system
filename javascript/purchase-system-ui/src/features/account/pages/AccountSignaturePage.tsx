import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  useDeleteSignature,
  useSetSignature,
  useSignature,
} from '@/features/identity/queries/auth.queries'
import type { Signature } from '@/features/identity/types/identity.types'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'

const EMPTY: Signature = {
  serial_number: '',
  full_name: '',
  tin: '',
  pinfl: '',
  valid_from: '',
  valid_to: '',
}

/** The edit form. Seeded once from `initial`; the page remounts it (via `key`) when the stored
 * signature appears or is removed, so no state-syncing effect is needed. */
function SignatureForm({
  initial,
  hasSig,
  saving,
  removing,
  error,
  onSave,
  onRemove,
}: {
  initial: Signature
  hasSig: boolean
  saving: boolean
  removing: boolean
  error: string | null
  onSave: (values: Signature) => void
  onRemove: () => void
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState(initial)
  const set = (k: keyof Signature) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  function submit(e: FormEvent) {
    e.preventDefault()
    onSave(form)
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="serial">{t('account.sig_f_serial')}</Label>
          <Input id="serial" value={form.serial_number} onChange={set('serial_number')} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="holder">{t('account.sig_f_holder')}</Label>
          <Input id="holder" value={form.full_name} onChange={set('full_name')} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tin">{t('account.sig_f_tin')}</Label>
          <Input id="tin" inputMode="numeric" value={form.tin} onChange={set('tin')} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pinfl">{t('account.sig_f_pinfl')}</Label>
          <Input id="pinfl" inputMode="numeric" value={form.pinfl} onChange={set('pinfl')} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="from">{t('account.sig_f_from')}</Label>
          <Input id="from" type="date" value={form.valid_from} onChange={set('valid_from')} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="to">{t('account.sig_f_to')}</Label>
          <Input id="to" type="date" value={form.valid_to} onChange={set('valid_to')} />
        </div>
      </div>

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving && <Spinner />}
          {hasSig ? t('account.sig_update') : t('account.sig_register')}
        </Button>
        {hasSig && (
          <Button
            type="button"
            variant="outline"
            className="text-destructive"
            disabled={removing}
            onClick={onRemove}
          >
            {t('account.sig_remove')}
          </Button>
        )}
      </div>
    </form>
  )
}

/** `/account/signature` — the user's E-IMZO signature metadata (no live signing yet). */
export function AccountSignaturePage() {
  const { t } = useTranslation()
  const q = useSignature()
  const save = useSetSignature()
  const remove = useDeleteSignature()
  const [error, setError] = useState<string | null>(null)

  const sig = q.data?.signature ?? null
  const status = q.data?.status ?? 'none'
  const statusVariant =
    status === 'valid' ? 'success' : status === 'expired' ? 'destructive' : 'secondary'

  function onSave(values: Signature) {
    setError(null)
    save.mutate(values, {
      onSuccess: () => toast.success(t('account.sig_saved')),
      onError: (err) => setError(apiMessage(err)),
    })
  }

  function onRemove() {
    setError(null)
    remove.mutate(undefined, {
      onSuccess: () => toast.success(t('account.sig_removed')),
      onError: (err) => setError(apiMessage(err)),
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('account.sig_title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('account.sig_desc')}</p>
      </CardHeader>
      <CardContent className="space-y-6">
        {q.isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted px-4 py-3">
              <Badge variant={statusVariant}>{t(`account.sig_status_${status}`)}</Badge>
              {sig && (
                <span className="text-sm text-foreground/80">
                  {sig.full_name} ·{' '}
                  {t('account.sig_valid_range', { from: sig.valid_from, to: sig.valid_to })}
                </span>
              )}
            </div>

            <p className="text-xs text-muted-foreground">{t('account.sig_hint')}</p>

            <SignatureForm
              key={sig ? 'has' : 'none'}
              initial={sig ?? EMPTY}
              hasSig={!!sig}
              saving={save.isPending}
              removing={remove.isPending}
              error={error}
              onSave={onSave}
              onRemove={onRemove}
            />
          </>
        )}
      </CardContent>
    </Card>
  )
}
