import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { LangPill } from '@/shared/components/widgets/LangPill'
import { UniconLogo } from '@/shared/components/widgets/UniconLogo'
import { ApiError } from '@/shared/libs/api'
import { ChangePasswordForm } from '../components/ChangePasswordForm'
import { useAuth } from '../hooks/useAuth'
import { useChangePassword } from '../queries/auth.queries'
import { hasSession } from '../services/auth.service'

const ERROR_KEYS: Record<string, string> = {
  PASSWORD_TOO_WEAK: 'change_password.too_weak',
  PASSWORD_REUSED: 'change_password.reused',
  PASSWORD_WRONG_CURRENT: 'change_password.wrong_current',
}

export function ChangePasswordPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const changePassword = useChangePassword()
  const { refetchMe } = useAuth()
  const [error, setError] = useState<string | null>(null)

  if (!hasSession()) return <Navigate to="/sign-in" replace />

  // Carried from sign-in on the forced-change flow, so the temp password isn't re-typed.
  const knownCurrent = (location.state as { tempPassword?: string } | null)?.tempPassword ?? null

  async function handleSubmit(current: string, next: string) {
    setError(null)
    try {
      await changePassword.mutateAsync({ current_password: current, new_password: next })
      toast.success(t('change_password.success'))
      await refetchMe()
      navigate('/', { replace: true })
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'UNKNOWN'
      setError(t(ERROR_KEYS[code] ?? 'errors.generic'))
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-8 shadow-sm sm:p-10">
      <div className="mb-6 flex items-center justify-between">
        <UniconLogo className="text-xl" />
        <LangPill />
      </div>
      <h1 className="text-2xl font-bold text-primary">{t('change_password.title')}</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">{t('change_password.subtitle')}</p>
      <ChangePasswordForm
        onSubmit={handleSubmit}
        isLoading={changePassword.isPending}
        errorMessage={error}
        knownCurrent={knownCurrent}
      />
    </div>
  )
}
