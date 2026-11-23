import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/components/ui/button'
import { PasswordInput } from '@/shared/components/ui/password-input'
import { Label } from '@/shared/components/ui/label'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { changePasswordSchema } from '../validators/auth.validators'

interface ChangePasswordFormProps {
  onSubmit: (current: string, next: string) => void
  isLoading: boolean
  errorMessage?: string | null
  /** The temp password the user just signed in with (forced-change flow, Figma 02). When
   * present the "current password" field is hidden and this value is used. */
  knownCurrent?: string | null
}

export function ChangePasswordForm({
  onSubmit,
  isLoading,
  errorMessage,
  knownCurrent,
}: ChangePasswordFormProps) {
  const { t } = useTranslation()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)

  const effectiveCurrent = knownCurrent ?? current

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const parsed = changePasswordSchema.safeParse({
      current_password: effectiveCurrent,
      new_password: next,
      confirm,
    })
    if (!parsed.success) {
      const first = parsed.error.issues[0]
      setFieldError(
        first?.message === 'mismatch'
          ? t('change_password.mismatch')
          : t('change_password.too_weak'),
      )
      return
    }
    setFieldError(null)
    onSubmit(effectiveCurrent, next)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {!knownCurrent && (
        <div className="space-y-1.5">
          <Label htmlFor="current">{t('change_password.current')}</Label>
          <PasswordInput
            id="current"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className="h-11"
          />
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="new">{t('change_password.new')}</Label>
        <PasswordInput
          id="new"
          autoComplete="new-password"
          placeholder={t('change_password.new_placeholder')}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          className="h-11"
        />
        <p className="text-xs text-muted-foreground">{t('change_password.hint')}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm">{t('change_password.confirm')}</Label>
        <PasswordInput
          id="confirm"
          autoComplete="new-password"
          placeholder={t('change_password.confirm_placeholder')}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="h-11"
        />
      </div>
      {(fieldError ?? errorMessage) && (
        <p className="text-sm text-destructive" role="alert">
          {fieldError ?? errorMessage}
        </p>
      )}
      <Button type="submit" className="h-11 w-full text-base" disabled={isLoading}>
        {isLoading && <Spinner />}
        {t('change_password.submit')}
      </Button>
    </form>
  )
}
