import { BarChart } from '@mui/x-charts/BarChart'
import { useTranslation } from 'react-i18next'
import { cartesianSx, tickLabelStyle } from '@/shared/components/charts/chartStyles'
import { useChartTokens } from '@/shared/components/charts/useChartTokens'
import type { PlanByQuarter } from '../types/reporting.types'

/**
 * Plan by quarter: purchases started vs planned positions, side by side. Clicking a quarter
 * selects it (the caller highlights that quarter's card); the legend toggles each series.
 */
export function QuarterChart({
  data,
  selected,
  onSelect,
  height = 280,
}: {
  data: PlanByQuarter[]
  selected: number | null
  onSelect: (quarter: number | null) => void
  height?: number
}) {
  const { t } = useTranslation()
  const c = useChartTokens()
  const dataset = [1, 2, 3, 4].map((quarter) => {
    const q = data.find((d) => d.quarter === quarter)
    return { quarter: String(quarter), purchases: q?.purchases ?? 0, positions: q?.positions ?? 0 }
  })

  return (
    <BarChart
      height={height}
      dataset={dataset}
      borderRadius={6}
      grid={{ horizontal: true }}
      xAxis={[
        {
          scaleType: 'band',
          dataKey: 'quarter',
          tickLabelStyle,
          categoryGapRatio: 0.35,
          valueFormatter: (v: string) => t('reporting.quarter', { n: v }),
        },
      ]}
      yAxis={[{ tickMinStep: 1, width: 40, tickLabelStyle }]}
      series={[
        { id: 'purchases', dataKey: 'purchases', label: t('charts.purchases'), color: c.primary },
        {
          id: 'positions',
          dataKey: 'positions',
          label: t('charts.positions'),
          color: c['chart-2'],
        },
      ]}
      onAxisClick={(_, axis) => {
        if (!axis) return
        const quarter = axis.dataIndex + 1
        onSelect(selected === quarter ? null : quarter)
      }}
      slotProps={{
        legend: { position: { vertical: 'top', horizontal: 'end' }, toggleVisibilityOnClick: true },
      }}
      sx={cartesianSx(c)}
    />
  )
}
