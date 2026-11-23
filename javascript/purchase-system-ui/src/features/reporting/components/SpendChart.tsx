import { BarChart } from '@mui/x-charts/BarChart'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { cartesianSx, compactSom, tickLabelStyle } from '@/shared/components/charts/chartStyles'
import { useChartTokens } from '@/shared/components/charts/useChartTokens'
import { formatMoneyTiyin } from '@/shared/libs/format'
import type { DepartmentSpend } from '../types/reporting.types'

function deptName(row: DepartmentSpend, lng: string): string {
  if (lng.startsWith('ru') && row.name_ru) return row.name_ru
  if (lng.startsWith('en') && row.name_en) return row.name_en
  return row.name_uz
}
const short = (s: string): string => (s.length > 22 ? `${s.slice(0, 21)}…` : s)

/**
 * Budget per department: planned, committed and spent side by side (horizontal bars, so long
 * department names stay readable). Clicking a department opens its purchases; the legend
 * toggles each series.
 */
export function SpendChart({ rows }: { rows: DepartmentSpend[] }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const c = useChartTokens()

  if (!rows.length)
    return (
      <p className="text-muted-foreground py-10 text-center text-sm">{t('reporting.no_data')}</p>
    )

  const dataset = [...rows]
    .sort((a, b) => Number(b.planned_amount_minor) - Number(a.planned_amount_minor))
    .map((r) => ({
      id: r.department_id,
      name: deptName(r, i18n.language),
      planned: Number(r.planned_amount_minor),
      committed: Number(r.committed_amount_minor),
      spent: Number(r.spent_amount_minor),
    }))
  const money = (v: number | null): string => (v == null ? '—' : formatMoneyTiyin(v, false))

  return (
    <BarChart
      layout="horizontal"
      height={Math.max(260, dataset.length * 56 + 60)}
      dataset={dataset}
      borderRadius={4}
      grid={{ vertical: true }}
      yAxis={[
        {
          scaleType: 'band',
          dataKey: 'name',
          width: 160,
          tickLabelStyle,
          categoryGapRatio: 0.3,
          barGapRatio: 0.15,
          valueFormatter: (v: string, ctx) => (ctx.location === 'tick' ? short(v) : v),
        },
      ]}
      xAxis={[{ valueFormatter: (v: number) => compactSom(v), tickLabelStyle }]}
      series={[
        {
          id: 'planned',
          dataKey: 'planned',
          label: t('reporting.planned'),
          color: c.primary,
          valueFormatter: money,
        },
        {
          id: 'committed',
          dataKey: 'committed',
          label: t('reporting.committed'),
          color: c.warning,
          valueFormatter: money,
        },
        {
          id: 'spent',
          dataKey: 'spent',
          label: t('reporting.spent'),
          color: c.success,
          valueFormatter: money,
        },
      ]}
      onItemClick={(_, item) => {
        const row = dataset[item.dataIndex]
        if (row) void navigate(`/procurement?department_id=${row.id}`)
      }}
      slotProps={{
        legend: { position: { vertical: 'top', horizontal: 'end' }, toggleVisibilityOnClick: true },
      }}
      sx={cartesianSx(c)}
    />
  )
}
