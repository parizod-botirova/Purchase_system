import { api } from '@/shared/libs/api'
import type { Department, DepartmentCard } from '../types/identity.types'

/** Minimal organization reads used by the user form's department→position picker.
 * The full organization admin UI is a separate FEAT-02 slice. */
export const organizationApi = {
  departments: () => api.get<Department[]>('/departments?limit=100'),
  department: (slug: string) => api.get<DepartmentCard>(`/departments/${slug}`),
}
