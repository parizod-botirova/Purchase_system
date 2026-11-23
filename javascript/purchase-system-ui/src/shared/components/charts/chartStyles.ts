import type { SxProps, Theme } from '@mui/material/styles'
import { barClasses } from '@mui/x-charts/BarChart'
import { axisClasses } from '@mui/x-charts/ChartsAxis'
import { chartsGridClasses } from '@mui/x-charts/ChartsGrid'
import { legendClasses } from '@mui/x-charts/ChartsLegend'
import type { ChartTokens } from './useChartTokens'

/** Shared look for every cartesian chart: quiet axes, dashed horizontal grid, token colors. */
export function cartesianSx(c: ChartTokens): SxProps<Theme> {
  return {
    [`& .${axisClasses.line}, & .${axisClasses.tick}`]: { display: 'none' },
    [`& .${axisClasses.tickLabel}`]: { fill: c['muted-foreground'] },
    [`& .${chartsGridClasses.line}`]: { stroke: c.border, strokeDasharray: '4 4' },
    [`& .${legendClasses.label}`]: { color: c.foreground, fontSize: 13 },
    [`& .${barClasses.element}`]: { cursor: 'pointer' },
  }
}

export const tickLabelStyle = { fontSize: 12 } as const

/** Compact so'm for axes: tiyin → 1.2K / 3.4M / 5.6B. */
export const compactSom = (minor: number): string =>
  new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(minor / 100)
