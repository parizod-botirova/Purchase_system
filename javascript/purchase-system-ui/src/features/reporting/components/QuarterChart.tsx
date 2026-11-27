import { BarChart } from '@mui/x-charts/BarChart'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { cartesianSx, tickLabelStyle } from '@/shared/components/charts/chartStyles'
import { useChartTokens } from '@/shared/components/charts/useChartTokens'
import type { PlanByQuarter } from '../types/reporting.types'

/** Stacking order, bottom to top. */
const SEGMENTS = ['completed', 'in_progress', 'not_started', 'overdue'] as const

/**
 * Plan by quarter (Part B §1a / §5c): one stacked bar per quarter splitting its plan items into
 * completed, in progress, not started and overdue (quarter ended, no purchase, waiting for the
 * General Director's decision). The current quarter is marked on the axis. Clicking the red
 * "overdue" part opens the overdue list in Reja grafigi; clicking elsewhere selects the quarter.
 */
export function QuarterChart({
  data,
  selected,
  onSelect,
  height = 300,
}: {
  data: PlanByQuarter[]
  selected: number | null
  onSelect: (quarter: number | null) => void
  height?: number
}) {
  const { t } = useTranslation()
  const c = useChartTokens()
  const navigate = useNavigate()
  const color: Record<(typeof SEGMENTS)[number], string> = {
    completed: c.success,
    in_progress: c.primary,
    not_started: c['muted-foreground'],
    overdue: c.destructive,
  }
  const rows = [1, 2, 3, 4].map((quarter) => data.find((d) => d.quarter === quarter))
  const dataset = rows.map((q, i) => ({
    quarter: String(i + 1),
    current: q?.timing === 'current',
    completed: q?.completed ?? 0,
    in_progress: q?.in_progress ?? 0,
    not_started: q?.not_started ?? 0,
    overdue: q?.overdue ?? 0,
  }))

  return (
    <BarChart
      height={height}
      dataset={dataset}
      borderRadius={4}
      grid={{ horizontal: true }}
      xAxis={[
        {
          scaleType: 'band',
          dataKey: 'quarter',
          tickLabelStyle,
          categoryGapRatio: 0.45,
          valueFormatter: (v: string, ctx) => {
            const label = t('reporting.quarter', { n: v })
            const isCurrent = dataset[Number(v) - 1]?.current
            return isCurrent && ctx.location === 'tick' ? `${label} · ${t('charts.current_quarter')}` : label
          },
        },
      ]}
      yAxis={[{ tickMinStep: 1, width: 44, tickLabelStyle }]}
      series={SEGMENTS.map((key) => ({
        id: key,
        dataKey: key,
        stack: 'plan',
        label: t(`charts.plan_${key}`),
        color: color[key],
      }))}
      onItemClick={(_, item) => {
        if (item.seriesId === 'overdue') {
          void navigate('/planning?overdue=true')
          return
        }
        const quarter = item.dataIndex + 1
        onSelect(selected === quarter ? null : quarter)
      }}
      slotProps={{
        legend: { position: { vertical: 'top', horizontal: 'end' }, toggleVisibilityOnClick: true },
      }}
      sx={cartesianSx(c)}
    />
  )
}
