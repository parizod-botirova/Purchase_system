import { legendClasses } from '@mui/x-charts/ChartsLegend'
import { PieChart, pieClasses } from '@mui/x-charts/PieChart'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useChartTokens } from '@/shared/components/charts/useChartTokens'
import type { Dashboard } from '../types/reporting.types'

/** Issues at a glance: open on time, open past the answer deadline, solved this month.
 * Clicking a slice opens the issues list. */
export function IssuesDonut({ d, height = 220 }: { d: Dashboard; height?: number }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const c = useChartTokens()
  const late = d.issues_past_answer_deadline
  const data = [
    {
      id: 'open',
      value: Math.max(0, d.open_issues - late),
      label: t('charts.issues_open'),
      color: c.primary,
    },
    { id: 'late', value: late, label: t('charts.issues_late'), color: c.destructive },
    {
      id: 'solved',
      value: d.issues_solved_this_month,
      label: t('charts.issues_solved'),
      color: c.success,
    },
  ]
  const total = data.reduce((a, s) => a + s.value, 0)

  if (total === 0)
    return (
      <p className="text-muted-foreground py-10 text-center text-sm">{t('charts.no_issues')}</p>
    )

  return (
    <PieChart
      height={height}
      series={[
        {
          data,
          innerRadius: '62%',
          outerRadius: '95%',
          paddingAngle: 2,
          cornerRadius: 4,
          highlightScope: { fade: 'global', highlight: 'item' },
          faded: { additionalRadius: -4, color: 'gray' },
        },
      ]}
      onItemClick={() => void navigate('/issues')}
      slotProps={{
        legend: { direction: 'vertical', position: { vertical: 'middle', horizontal: 'end' } },
      }}
      sx={{
        [`& .${pieClasses.arc}`]: { cursor: 'pointer', stroke: 'transparent' },
        [`& .${legendClasses.label}`]: { color: c.foreground, fontSize: 13 },
      }}
    />
  )
}
