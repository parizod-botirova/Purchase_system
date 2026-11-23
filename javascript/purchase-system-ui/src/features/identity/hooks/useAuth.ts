import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { ME_KEY, useMe } from '../queries/auth.queries'
import {
  hasSession,
  signIn as doSignIn,
  signOut as doSignOut,
} from '../services/auth.service'

export function useAuth() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const meQuery = useMe()
  const me = meQuery.data

  async function signIn(userId: string, password: string) {
    const tokens = await doSignIn(userId, password)
    await qc.invalidateQueries({ queryKey: ME_KEY })
    return tokens
  }

  async function signOut() {
    await doSignOut()
    qc.clear()
    navigate('/sign-in', { replace: true })
  }

  return {
    me,
    isLoadingMe: meQuery.isLoading,
    isFetchedMe: meQuery.isFetched,
    hasSession: hasSession(),
    isAuthenticated: hasSession() && Boolean(me),
    mustChange: Boolean(me?.must_change_password),
    permissions: me?.permissions ?? [],
    signIn,
    signOut,
    refetchMe: meQuery.refetch,
  }
}
