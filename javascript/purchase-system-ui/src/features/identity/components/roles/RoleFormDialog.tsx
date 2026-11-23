import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import { Input } from '@/shared/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { apiMessage } from '@/shared/libs/apiError'
import { zodErrors } from '@/shared/libs/form'
import { useCreateRole, useRoles, useUpdateRole } from '../../queries/roles.queries'
import type { Role } from '../../types/identity.types'
import {
  createRoleSchema,
  editRoleSchema,
} from '../../validators/roles.validators'

interface Props {
  role?: Role
  open: boolean
  onClose: () => void
}

export function RoleFormDialog({ role, open, onClose }: Props) {
  const { t } = useTranslation()
  const roles = useRoles()
  const create = useCreateRole()
  const update = useUpdateRole(role?.id ?? '')
  const editing = Boolean(role)
  const [form, setForm] = useState({
    code: role?.code ?? '',
    id_prefix: role?.id_prefix ?? '',
    name_uz: role?.name_uz ?? '',
    name_ru: role?.name_ru ?? '',
    name_en: role?.name_en ?? '',
    copied_from_role_id: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function submit() {
    if (editing) {
      const parsed = editRoleSchema.safeParse(form)
      if (!parsed.success) return setErrors(zodErrors(parsed.error))
      setErrors({})
      try {
        await update.mutateAsync({
          name_uz: form.name_uz,
          name_ru: form.name_ru || null,
          name_en: form.name_en || null,
        })
        toast.success(t('roles.saved'))
        onClose()
      } catch (e) {
        toast.error(apiMessage(e))
      }
      return
    }
    const parsed = createRoleSchema.safeParse(form)
    if (!parsed.success) return setErrors(zodErrors(parsed.error))
    setErrors({})
    try {
      await create.mutateAsync({
        code: form.code,
        id_prefix: form.id_prefix,
        name_uz: form.name_uz,
        name_ru: form.name_ru || null,
        name_en: form.name_en || null,
        ...(form.copied_from_role_id
          ? { copied_from_role_id: form.copied_from_role_id }
          : {}),
      })
      toast.success(t('roles.created'))
      onClose()
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? t('roles.edit') : t('roles.create')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => void submit()}
            disabled={create.isPending || update.isPending}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4 py-1">
        {!editing && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('roles.code')} error={errors.code && t('roles.code_hint')}>
                <Input
                  value={form.code}
                  onChange={(e) => set('code', e.target.value)}
                  placeholder="senior_lawyer"
                />
              </Field>
              <Field
                label={t('roles.prefix')}
                error={errors.id_prefix && t('roles.prefix_hint')}
              >
                <Input
                  value={form.id_prefix}
                  onChange={(e) => set('id_prefix', e.target.value.toUpperCase())}
                  placeholder="YR"
                  maxLength={2}
                />
              </Field>
            </div>
            <Field label={t('roles.copy_from')}>
              <Select
                value={form.copied_from_role_id || undefined}
                onValueChange={(v) => set('copied_from_role_id', v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  {roles.data?.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name_uz}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </>
        )}
        <Field label={t('roles.name_uz')} error={errors.name_uz && t('common.required')}>
          <Input value={form.name_uz} onChange={(e) => set('name_uz', e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('roles.name_ru')}>
            <Input value={form.name_ru} onChange={(e) => set('name_ru', e.target.value)} />
          </Field>
          <Field label={t('roles.name_en')}>
            <Input value={form.name_en} onChange={(e) => set('name_en', e.target.value)} />
          </Field>
        </div>
      </div>
    </Dialog>
  )
}
