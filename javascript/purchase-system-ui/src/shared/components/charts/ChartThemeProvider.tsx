import { createTheme, ThemeProvider } from '@mui/material/styles'
import { useMemo, type ReactNode } from 'react'
import { useTheme } from '@/shared/components/provider/theme-provider'
import { useChartTokens } from './useChartTokens'

/**
 * MUI theme for the MUI X Charts only (tooltips, legends, axes). It mirrors the app's design
 * tokens and light/dark mode; no CssBaseline, so Tailwind keeps owning the page styles.
 */
export function ChartThemeProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme()
  const c = useChartTokens()
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: resolvedTheme,
          primary: { main: c.primary },
          error: { main: c.destructive },
          success: { main: c.success },
          warning: { main: c.warning },
          text: { primary: c.foreground, secondary: c['muted-foreground'] },
          divider: c.border,
          background: { paper: c.popover, default: c.popover },
        },
        typography: {
          fontFamily: "'Inter', 'Inter Variable', ui-sans-serif, system-ui, sans-serif",
        },
        shape: { borderRadius: 8 },
      }),
    [resolvedTheme, c],
  )
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>
}
