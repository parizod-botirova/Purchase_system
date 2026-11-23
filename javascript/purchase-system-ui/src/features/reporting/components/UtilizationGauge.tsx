import { Gauge, gaugeClasses } from '@mui/x-charts/Gauge'
import { useChartTokens } from '@/shared/components/charts/useChartTokens'

/** Spent ÷ planned as a half-ring gauge; the arc turns red above 100%. */
export function UtilizationGauge({ percent, height = 160 }: { percent: number; height?: number }) {
  const c = useChartTokens()
  return (
    <Gauge
      height={height}
      value={Math.min(percent, 100)}
      startAngle={-110}
      endAngle={110}
      innerRadius="78%"
      cornerRadius="50%"
      text={`${percent}%`}
      sx={{
        [`& .${gaugeClasses.valueText}`]: { fontSize: 28, fontWeight: 600 },
        [`& .${gaugeClasses.valueText} text`]: { fill: c.foreground },
        [`& .${gaugeClasses.valueArc}`]: { fill: percent > 100 ? c.destructive : c.success },
        [`& .${gaugeClasses.referenceArc}`]: { fill: c.border },
      }}
    />
  )
}
