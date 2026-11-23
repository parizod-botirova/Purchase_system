import { Navigate, Outlet } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/features/identity/hooks/useAuth'
import { hasSession } from '@/features/identity/services/auth.service'
import { Button } from '@/shared/components/ui/button'
import { PageSpinner } from '@/shared/components/widgets/Spinner'
import { AppHeader } from './AppHeader'
import { AppSidebar } from './AppSidebar'
import { SidebarProvider } from './sidebar-context'

/** App shell: a collapsible icon-rail sidebar (brand + role, captioned icon nav, account menu
 * in the footer) beside a sticky top bar (collapse toggle + breadcrumb left, controls right). */
export function DashboardLayout() {
  const { t } = useTranslation()
  const { isLoadingMe, isFetchedMe, me, mustChange, refetchMe } = useAuth()

  if (!hasSession()) return <Navigate to="/sign-in" replace />
  if (isLoadingMe || (!isFetchedMe && !me)) return <PageSpinner />
  // The session token is still present here (a 401 clears it and the guard above sends to
  // /sign-in). So `me` missing means /auth/me failed for a non-auth reason — the API is down
  // or errored. Show a retry screen; navigating to /sign-in would ping-pong with SignInPage's
  // hasSession() redirect back to "/" in an infinite reload loop.
  if (isFetchedMe && !me)
    return (
      <div className="bg-background flex h-svh flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-muted-foreground text-sm">{t('errors.network')}</p>
        <Button variant="outline" onClick={() => void refetchMe()}>
          {t('common.retry')}
        </Button>
      </div>
    )
  if (mustChange) return <Navigate to="/change-password" replace />

  return (
    <SidebarProvider>
      <div className="bg-background flex h-svh overflow-hidden">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader />
          <main className="min-h-0 flex-1 overflow-auto px-6 py-8 md:px-10">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  )
}
