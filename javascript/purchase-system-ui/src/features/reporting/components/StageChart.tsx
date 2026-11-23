import { BarChart } from '@mui/x-charts/BarChart'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { cartesianSx, tickLabelStyle } from '@/shared/components/charts/chartStyles'
import { useChartTokens } from '@/shared/components/charts/useChartTokens'
import type { PurchasesByStage } from '../types/reporting.types'

/**
 * Active purchases per stage, stacked into on-time and overdue. Clicking a bar opens the
 * procurement list filtered to that stage (the overdue part also filters `overdue=true`);
 * clicking a legend item hides or shows that part.
 */
export function StageChart({
  stages,
  height = 300,
}: {
  stages: PurchasesByStage[]
  height?: number
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const c = useChartTokens()

  const byNo = new Map(stages.map((s) => [s.stage_no, s]))
  const dataset = Array.from({ length: 10 }, (_, i) => {
    const s = byNo.get(i + 1)
    const overdue = s?.overdue ?? 0
    return { stage: String(i + 1), on_time: (s?.count ?? 0) - overdue, overdue }
  })

  if (!dataset.some((d) => d.on_time + d.overdue > 0))
    return (
      <p className="text-muted-foreground py-10 text-center text-sm">{t('dashboard.no_active')}</p>
    )

  const open = (index: number, overdueOnly: boolean): void => {
    const q = new URLSearchParams({ stage: String(index + 1), status: 'active' })
    if (overdueOnly) q.set('overdue', 'true')
    void navigate(`/procurement?${q.toString()}`)
  }

  return (
    <BarChart
      height={height}
      dataset={dataset}
      borderRadius={6}
      grid={{ horizontal: true }}
      xAxis={[
        {
          scaleType: 'band',
          dataKey: 'stage',
          tickLabelStyle,
          valueFormatter: (v: string, ctx) =>
            ctx.location === 'tooltip' ? `${v}. ${t(`procurement.stage_names.${v}`)}` : v,
        },
      ]}
      yAxis={[{ tickMinStep: 1, width: 36, tickLabelStyle }]}
      series={[
        {
          id: 'on_time',
          dataKey: 'on_time',
          stack: 'all',
          label: t('charts.on_time'),
          color: c.primary,
        },
        {
          id: 'overdue',
          dataKey: 'overdue',
          stack: 'all',
          label: t('charts.overdue'),
          color: c.destructive,
        },
      ]}
      onItemClick={(_, item) => open(item.dataIndex, item.seriesId === 'overdue')}
      slotProps={{
        legend: { position: { vertical: 'top', horizontal: 'end' }, toggleVisibilityOnClick: true },
      }}
      sx={cartesianSx(c)}
    />
  )
}
