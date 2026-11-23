import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Checkbox } from '@/shared/components/ui/checkbox'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import { Input } from '@/shared/components/ui/input'
import { Menu, MenuItem } from '@/shared/components/widgets/Menu'
import { MoreHorizontal } from '@/shared/components/widgets/Icons'
import { apiMessage } from '@/shared/libs/apiError'
import { usePermission } from '../../hooks/usePermission'
import {
  useResetUserPassword,
  useSetUserRoles,
  useSetUserStatus,
} from '../../queries/users.queries'
import { useRoles } from '../../queries/roles.queries'
import type { UserListItem } from '../../types/identity.types'
import { UserEditDialog } from './UserEditDialog'

type Mode = 'edit' | 'roles' | 'status' | 'reset' | null

export function UserRowActions({ user }: { user: UserListItem }) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<Mode>(null)
  const canUpdate = usePermission('users:update')
  const canRoles = usePermission('users:update:roles')
  const canStatus = usePermission('users:update:status')
  const canReset = usePermission('users:update:password')
  const close = () => setMode(null)

  return (
    <>
      <Menu
        align="end"
        label={t('users.actions')}
        trigger={
          <span className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground">
            <MoreHorizontal className="size-4" />
          </span>
        }
      >
        {(c) => (
          <>
            {canUpdate && (
              <MenuItem
                onSelect={() => {
                  setMode('edit')
                  c()
                }}
              >
                {t('users.edit')}
              </MenuItem>
            )}
            {canRoles && (
              <MenuItem
                onSelect={() => {
                  setMode('roles')
                  c()
                }}
              >
                {t('users.roles')}
              </MenuItem>
            )}
            {canStatus && (
              <MenuItem
                onSelect={() => {
                  setMode('status')
                  c()
                }}
              >
                {user.status === 'active'
                  ? t('users.deactivate')
                  : t('users.activate')}
              </MenuItem>
            )}
            {canReset && (
              <MenuItem
                onSelect={() => {
                  setMode('reset')
                  c()
                }}
              >
                {t('users.reset_password')}
              </MenuItem>
            )}
          </>
        )}
      </Menu>

      <UserEditDialog userId={user.id} open={mode === 'edit'} onClose={close} />
      <RolesDialog user={user} open={mode === 'roles'} onClose={close} />
      <StatusDialog user={user} open={mode === 'status'} onClose={close} />
      <ResetDialog user={user} open={mode === 'reset'} onClose={close} />
    </>
  )
}

interface DialogProps {
  user: UserListItem
  open: boolean
  onClose: () => void
}

function RolesDialog({ user, open, onClose }: DialogProps) {
  const { t } = useTranslation()
  const roles = useRoles()
  const setRoles = useSetUserRoles(user.id)
  const [selected, setSelected] = useState<string[]>(user.roles.map((r) => r.id))

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  }
  async function save() {
    try {
      await setRoles.mutateAsync(selected)
      toast.success(t('users.roles_saved'))
      onClose()
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('users.roles')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void save()} disabled={setRoles.isPending}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-2 py-2">
        {roles.data?.map((r) => (
          <label
            key={r.id}
            className="flex items-center gap-3 rounded-md px-1 py-1.5 text-sm"
          >
            <Checkbox
              checked={selected.includes(r.id)}
              onChange={() => toggle(r.id)}
            />
            <span>
              {r.name_uz}{' '}
              <span className="text-muted-foreground">({r.id_prefix})</span>
            </span>
          </label>
        ))}
      </div>
    </Dialog>
  )
}

function StatusDialog({ user, open, onClose }: DialogProps) {
  const { t } = useTranslation()
  const setStatus = useSetUserStatus(user.id)
  const [reason, setReason] = useState('')
  const deactivating = user.status === 'active'

  async function save() {
    try {
      await setStatus.mutateAsync(
        deactivating
          ? { status: 'inactive', reason }
          : { status: 'active' },
      )
      toast.success(t('users.status_saved'))
      setReason('')
      onClose()
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={deactivating ? t('users.deactivate') : t('users.activate')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant={deactivating ? 'destructive' : 'default'}
            onClick={() => void save()}
            disabled={setStatus.isPending || (deactivating && !reason.trim())}
          >
            {deactivating ? t('users.deactivate') : t('users.activate')}
          </Button>
        </>
      }
    >
      <div className="space-y-3 py-2">
        <p className="text-sm text-muted-foreground">
          {deactivating
            ? t('users.deactivate_hint', { number: user.number })
            : t('users.activate_hint', { number: user.number })}
        </p>
        {deactivating && (
          <Field label={t('users.reason')}>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        )}
      </div>
    </Dialog>
  )
}

function ResetDialog({ user, open, onClose }: DialogProps) {
  const { t } = useTranslation()
  const reset = useResetUserPassword(user.id)
  const [temp, setTemp] = useState('')

  async function save() {
    try {
      await reset.mutateAsync(temp)
      toast.success(t('users.password_reset_done'))
      setTemp('')
      onClose()
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('users.reset_password')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => void save()}
            disabled={reset.isPending || temp.length < 8}
          >
            {t('users.reset_password')}
          </Button>
        </>
      }
    >
      <div className="space-y-2 py-2">
        <Field label={t('users.temp_password')}>
          <Input value={temp} onChange={(e) => setTemp(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}
