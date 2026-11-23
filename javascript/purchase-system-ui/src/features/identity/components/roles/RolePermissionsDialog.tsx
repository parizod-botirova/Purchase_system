import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Checkbox } from '@/shared/components/ui/checkbox'
import { Dialog } from '@/shared/components/ui/dialog'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'
import {
  usePermissionsCatalog,
  useSetRolePermissions,
} from '../../queries/roles.queries'
import type { Permission, Role } from '../../types/identity.types'

interface Props {
  role: Role
  open: boolean
  onClose: () => void
}

export function RolePermissionsDialog({ role, open, onClose }: Props) {
  const { t } = useTranslation()
  const catalog = usePermissionsCatalog()
  const save = useSetRolePermissions(role.id)
  const [selected, setSelected] = useState<string[]>(role.permissions)

  const groups = useMemo(() => {
    const map = new Map<string, Permission[]>()
    for (const p of catalog.data ?? []) {
      const list = map.get(p.module) ?? []
      list.push(p)
      map.set(p.module, list)
    }
    return [...map.entries()]
  }, [catalog.data])

  function toggle(code: string) {
    setSelected((s) =>
      s.includes(code) ? s.filter((c) => c !== code) : [...s, code],
    )
  }

  async function commit() {
    try {
      await save.mutateAsync(selected)
      toast.success(t('roles.permissions_saved'))
      onClose()
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('roles.permissions_for', { name: role.name_uz })}
      className="max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void commit()} disabled={save.isPending}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      {catalog.isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : (
        <div className="space-y-5 py-2">
          {groups.map(([module, perms]) => (
            <section key={module} className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {module}
              </h3>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {perms.map((p) => (
                  <label
                    key={p.code}
                    className="flex items-start gap-2.5 rounded-md px-1 py-1 text-sm"
                  >
                    <Checkbox
                      className="mt-0.5"
                      checked={selected.includes(p.code)}
                      onChange={() => toggle(p.code)}
                    />
                    <span>
                      <span className="font-medium">{p.name_uz}</span>
                      <span className="block font-mono text-xs text-muted-foreground">
                        {p.code}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </Dialog>
  )
}
