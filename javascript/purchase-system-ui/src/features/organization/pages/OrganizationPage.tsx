import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/shared/components/widgets/PageHeader'
import { OrganizationForm } from '../components/organization/OrganizationForm'

export function OrganizationPage() {
  const { t } = useTranslation()
  return (
    <div className="space-y-6">
      <PageHeader title={t('organization.title')} description={t('organization.subtitle')} />
      <OrganizationForm />
    </div>
  )
}
