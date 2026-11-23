import { Building2, MapPin, PencilLine } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import { Input } from '@/shared/components/ui/input'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'
import { zodErrors } from '@/shared/libs/form'
import { useOrganization, useUpdateOrganization } from '../../queries/organization.queries'
import type { Organization } from '../../types/organization.types'
import { orgSchema } from '../../validators/organization.validators'

export function OrganizationForm() {
  const q = useOrganization()

  if (q.isLoading)
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    )
  if (q.isError || !q.data)
    return (
      <p className="rounded-lg border border-border p-8 text-center text-sm text-destructive">
        {apiMessage(q.error)}
      </p>
    )
  return <OrgView key={q.data.data.id} org={q.data.data} />
}

type SectionKey = 'legal' | 'address'

/** Keyed on the loaded org so state initializes from props — no sync effect. */
function OrgView({ org }: { org: Organization }) {
  const { t } = useTranslation()
  const update = useUpdateOrganization()
  const canEdit = usePermission('organization:update')
  const [editing, setEditing] = useState<SectionKey | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const initial = {
    name_uz: org.name_uz,
    name_ru: org.name_ru ?? '',
    name_en: org.name_en ?? '',
    legal_name: org.legal_name ?? '',
    stir: org.stir,
    address: org.address ?? '',
  }
  const [form, setForm] = useState(initial)
  const set = (key: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [key]: value }))

  function openEdit(section: SectionKey) {
    setForm(initial)
    setErrors({})
    setEditing(section)
  }
  function close() {
    setErrors({})
    setEditing(null)
  }

  async function save() {
    const parsed = orgSchema.safeParse(form)
    if (!parsed.success) return setErrors(zodErrors(parsed.error))
    setErrors({})
    try {
      await update.mutateAsync({
        ...parsed.data,
        name_ru: form.name_ru || null,
        name_en: form.name_en || null,
        legal_name: form.legal_name || null,
        address: form.address || null,
      })
      toast.success(t('organization.saved'))
      setEditing(null)
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  const monogram = org.name_uz.trim().charAt(0).toUpperCase() || 'U'
  const footer = (
    <>
      <Button variant="outline" onClick={close}>
        {t('common.cancel')}
      </Button>
      <Button onClick={() => void save()} disabled={update.isPending}>
        {t('common.save')}
      </Button>
    </>
  )

  return (
    <div className="flex flex-col gap-3 lg:flex-row">
      <aside className="shrink-0 lg:w-64">
        <div className="space-y-4 rounded-xl border border-border bg-card p-5">
          <div className="flex size-20 items-center justify-center rounded-xl bg-primary/10 text-2xl font-bold text-primary">
            {monogram}
          </div>
          <div>
            <p className="font-semibold">{org.name_uz}</p>
            {org.legal_name && <p className="text-sm text-muted-foreground">{org.legal_name}</p>}
          </div>
          <dl className="space-y-2 border-t border-border pt-3 text-sm">
            <SummaryRow label={t('organization.stir')} value={org.stir} />
            <SummaryRow label={t('organization.address')} value={org.address ?? '—'} />
          </dl>
        </div>
      </aside>

      <div className="flex-1 space-y-3">
        <Section
          title={t('organization.legal_details')}
          description={t('organization.legal_details_desc')}
          canEdit={canEdit}
          onEdit={() => openEdit('legal')}
        >
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
            <ReadField label={t('organization.name_uz')} value={org.name_uz} />
            <ReadField label={t('organization.name_ru')} value={org.name_ru} />
            <ReadField label={t('organization.name_en')} value={org.name_en} />
            <ReadField label={t('organization.legal_name')} value={org.legal_name} />
            <ReadField label={t('organization.stir')} value={org.stir} />
          </div>
        </Section>

        <Section
          title={t('organization.address_details')}
          description={t('organization.address_details_desc')}
          canEdit={canEdit}
          onEdit={() => openEdit('address')}
        >
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
            <ReadField label={t('organization.address')} value={org.address} />
          </div>
        </Section>
      </div>

      <Dialog
        open={editing === 'legal'}
        onClose={close}
        icon={<Building2 className="size-5" />}
        title={t('organization.edit_legal')}
        description={t('organization.legal_details_desc')}
        footer={footer}
      >
        <div className="space-y-4 py-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('organization.name_uz')} error={errors.name_uz && t('common.required')}>
              <Input value={form.name_uz} onChange={(e) => set('name_uz', e.target.value)} />
            </Field>
            <Field label={t('organization.name_ru')}>
              <Input value={form.name_ru} onChange={(e) => set('name_ru', e.target.value)} />
            </Field>
            <Field label={t('organization.name_en')}>
              <Input value={form.name_en} onChange={(e) => set('name_en', e.target.value)} />
            </Field>
            <Field label={t('organization.legal_name')}>
              <Input value={form.legal_name} onChange={(e) => set('legal_name', e.target.value)} />
            </Field>
          </div>
          <Field
            label={t('organization.stir')}
            error={errors.stir && t('organization.stir_hint')}
          >
            <Input
              value={form.stir}
              onChange={(e) => set('stir', e.target.value)}
              placeholder="123456789"
            />
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={editing === 'address'}
        onClose={close}
        icon={<MapPin className="size-5" />}
        title={t('organization.edit_address')}
        description={t('organization.address_details_desc')}
        footer={footer}
      >
        <div className="py-1">
          <Field label={t('organization.address')}>
            <Input value={form.address} onChange={(e) => set('address', e.target.value)} />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}

function Section({
  title,
  description,
  canEdit,
  onEdit,
  children,
}: {
  title: string
  description?: string
  canEdit: boolean
  onEdit: () => void
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <span className="h-4 w-1 rounded-full bg-primary" />
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {canEdit && (
          <Button variant="ghost" size="icon" aria-label={t('common.edit')} onClick={onEdit}>
            <PencilLine className="size-4" />
          </Button>
        )}
      </div>
      {children}
    </section>
  )
}

function ReadField({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm text-foreground">{value || '—'}</p>
    </div>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate text-right font-medium">{value}</dd>
    </div>
  )
}
