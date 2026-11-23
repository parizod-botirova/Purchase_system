import { useAuth } from './useAuth'

/** True when the signed-in user's effective permissions include `permission`. */
export function usePermission(permission: string): boolean {
  const { permissions } = useAuth()
  return permissions.includes(permission)
}
