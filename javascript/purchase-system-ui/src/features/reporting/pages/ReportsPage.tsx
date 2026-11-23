import { Coins, CreditCard, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { PageHeader } from '@/shared/components/widgets/PageHeader'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { StatCard } from '@/shared/components/widgets/StatCard'
import { apiMessage } from '@/shared/libs/apiError'
import { formatMoneyTiyin } from '@/shared/libs/format'
import { DepartmentSpendTable } from '../components/DepartmentSpendTable'
import { SpendChart } from '../components/SpendChart'
import { StageChart } from '../components/StageChart'
import { UtilizationGauge } from '../components/UtilizationGauge'
import {
  useDepartmentSpend,
  useExportPurchases,
  useExportReport,
  usePurchasesByStage,
  useReportYears,
} from '../queries/reporting.queries'

export function ReportsPage() {
  const { t } = useTranslation()
  const canExportReports = usePermission('reports:export')
  const canExportPurchases = usePermission('purchases:export')
  const years = useReportYears()
  const [pickedYear, setPickedYear] = useState<number | null>(null)
  const yearList = useMemo(
    () => [...(years.data?.data ?? [])].sort((a, b) => b.year - a.year),
    [years.data],
  )
  const currentYear = new Date().getFullYear()
  const year =
    pickedYear ?? yearList.find((y) => y.year === currentYear)?.year ?? yearList[0]?.year ?? null
  const spend = useDepartmentSpend(year)
  const byStage = usePurchasesByStage()
  const exportPurchases = useExportPurchases()
  const exportReport = useExportReport()

  const onExported = (): void => void toast.success(t('reporting.export_ready'))
  const onExportErr = (e: unknown): void => void toast.error(apiMessage(e))

  const rows = spend.data?.data ?? []
  const sum = (f: 'planned_amount_minor' | 'committed_amount_minor' | 'spent_amount_minor') =>
    rows.reduce((a, r) => a + Number(r[f]), 0)
  const planned = sum('planned_amount_minor')
  const committed = sum('committed_amount_minor')
  const spent = sum('spent_amount_minor')
  const utilization = planned > 0 ? Math.round((spent / planned) * 100) : 0
  const money = (v: number) => (spend.isLoading ? '—' : formatMoneyTiyin(v, false))

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('reporting.title')}
        description={t('reporting.subtitle')}
        actions={
          <>
            {year != null && (
              <Select value={String(year)} onValueChange={(v) => setPickedYear(Number(v))}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {yearList.map((y) => (
                    <SelectItem key={y.id} value={String(y.year)}>
                      {y.year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {canExportPurchases && (
              <Button
                variant="outline"
                disabled={exportPurchases.isPending}
                onClick={() =>
                  void exportPurchases.mutateAsync().then(onExported).catch(onExportErr)
                }
              >
                {t('reporting.export_purchases')}
              </Button>
            )}
            {canExportReports && year != null && (
              <Button
                variant="outline"
                disabled={exportReport.isPending}
                onClick={() =>
                  void exportReport.mutateAsync(year).then(onExported).catch(onExportErr)
                }
              >
                {t('reporting.export_spend')}
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('reporting.total_planned')} value={money(planned)} icon={Wallet} />
        <StatCard
          label={t('reporting.total_committed')}
          value={money(committed)}
          icon={Coins}
          tone="warning"
        />
        <StatCard
          label={t('reporting.total_spent')}
          value={money(spent)}
          icon={CreditCard}
          tone="success"
        />
        <Card className="gap-0 py-3">
          <p className="text-muted-foreground px-5 text-sm">{t('reporting.utilization')}</p>
          {spend.isLoading ? (
            <p className="px-5 py-6 text-2xl font-semibold">—</p>
          ) : (
            <UtilizationGauge percent={utilization} height={110} />
          )}
        </Card>
      </div>

      <div className="grid gap-3">
        <Card>
          <CardHeader>
            <CardTitle>{t('reporting.budget_by_dept')}</CardTitle>
          </CardHeader>
          <CardContent>
            {spend.isLoading ? (
              <div className="flex justify-center py-16">
                <Spinner />
              </div>
            ) : spend.isError ? (
              <p className="text-destructive py-6 text-center text-sm">{apiMessage(spend.error)}</p>
            ) : (
              <SpendChart rows={rows} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.by_stage')}</CardTitle>
          </CardHeader>
          <CardContent>
            {byStage.isLoading ? (
              <div className="flex justify-center py-16">
                <Spinner />
              </div>
            ) : byStage.data?.data ? (
              <StageChart stages={byStage.data.data} />
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('reporting.department_spend')}</CardTitle>
        </CardHeader>
        <CardContent>
          {spend.isLoading ? (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          ) : spend.isError ? (
            <p className="text-destructive py-6 text-center text-sm">{apiMessage(spend.error)}</p>
          ) : rows.length ? (
            <DepartmentSpendTable rows={rows} />
          ) : (
            <p className="text-muted-foreground py-6 text-center text-sm">
              {t('reporting.no_data')}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
