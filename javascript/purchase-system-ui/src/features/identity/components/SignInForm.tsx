import { useState, type FormEvent } from 'react'
import { Info } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { PasswordInput } from '@/shared/components/ui/password-input'
import { Label } from '@/shared/components/ui/label'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { signInSchema } from '../validators/auth.validators'

interface SignInFormProps {
  onSubmit: (userId: string, password: string) => void
  isLoading: boolean
  errorMessage?: string | null
  /** Figma 01b: while the account is locked the submit button is disabled. */
  locked?: boolean
}

export function SignInForm({ onSubmit, isLoading, errorMessage, locked }: SignInFormProps) {
  const { t } = useTranslation()
  const [userId, setUserId] = useState('')
  const [password, setPassword] = useState('')
  const [invalid, setInvalid] = useState(false)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const parsed = signInSchema.safeParse({ user_id: userId, password })
    if (!parsed.success) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    onSubmit(parsed.data.user_id, parsed.data.password)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="user_id">{t('sign_in.user_id')}</Label>
        <Input
          id="user_id"
          autoComplete="username"
          placeholder={t('sign_in.user_id_placeholder')}
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          aria-invalid={invalid && !userId.trim()}
          className="h-11"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">{t('sign_in.password')}</Label>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          placeholder={t('sign_in.password_placeholder')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={invalid && !password}
          className="h-11"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => toast.info(t('sign_in.forgot_hint'))}
          className="text-sm font-semibold text-primary hover:underline"
        >
          {t('sign_in.forgot')}
        </button>
      </div>

      {errorMessage && (
        <div className="flex items-start gap-2 rounded-md bg-muted px-3.5 py-3 text-sm text-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <Button type="submit" className="h-11 w-full text-base" disabled={isLoading || locked}>
        {isLoading && <Spinner />}
        {t('sign_in.submit')}
      </Button>
    </form>
  )
}
