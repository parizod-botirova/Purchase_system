import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate } from 'react-router'
import { LangPill } from '@/shared/components/widgets/LangPill'
import { UniconLogo } from '@/shared/components/widgets/UniconLogo'
import { ApiError } from '@/shared/libs/api'
import { SignInForm } from '../components/SignInForm'
import { useAuth } from '../hooks/useAuth'
import { hasSession } from '../services/auth.service'

const ERROR_KEYS: Record<string, string> = {
  AUTH_INVALID_CREDENTIALS: 'sign_in.error_credentials',
  ACCOUNT_LOCKED: 'sign_in.error_locked',
  ACCOUNT_INACTIVE: 'sign_in.error_inactive',
  TEMP_PASSWORD_EXPIRED: 'sign_in.error_temp_expired',
}

export function SignInPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)
  const [loading, setLoading] = useState(false)

  if (hasSession()) return <Navigate to="/" replace />

  async function handleSubmit(userId: string, password: string) {
    setLoading(true)
    setError(null)
    setLocked(false)
    try {
      const tokens = await signIn(userId, password)
      if (tokens.must_change_password) {
        navigate('/change-password', { replace: true, state: { tempPassword: password } })
      } else {
        navigate('/', { replace: true })
      }
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'UNKNOWN'
      setError(t(ERROR_KEYS[code] ?? 'errors.generic'))
      setLocked(code === 'ACCOUNT_LOCKED')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-8 shadow-sm sm:p-10">
      <div className="mb-6 flex items-center justify-between">
        <UniconLogo className="text-xl" />
        <LangPill />
      </div>
      <h1 className="text-2xl font-bold text-primary">{t('sign_in.title')}</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">{t('sign_in.subtitle')}</p>
      <SignInForm onSubmit={handleSubmit} isLoading={loading} errorMessage={error} locked={locked} />
    </div>
  )
}
