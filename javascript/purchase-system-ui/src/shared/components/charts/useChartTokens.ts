import { useMemo, useSyncExternalStore } from 'react'

/** Design tokens the charts read. Names are the CSS custom properties in `styles/globals.css`. */
const TOKENS = [
  'primary',
  'destructive',
  'success',
  'warning',
  'muted-foreground',
  'foreground',
  'border',
  'popover',
  'popover-foreground',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
] as const

export type ChartToken = (typeof TOKENS)[number]
export type ChartTokens = Record<ChartToken, string>

/** Resolve any CSS color (hex, oklch, var-based…) to `rgb()/rgba()` by painting one pixel.
 * MUI X Charts derives hover/fade shades from series colors, which needs a parseable color. */
function toRgb(ctx: CanvasRenderingContext2D, color: string): string {
  ctx.clearRect(0, 0, 1, 1)
  ctx.fillStyle = '#000'
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
  return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`
}

/** Watch the <html> class list: the theme provider toggles `.dark` there after render, so the
 * token values must be read after that change, not on the render that requested it. */
function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}
const htmlClass = (): string => document.documentElement.className

/** The current theme's chart colors as plain rgb strings; recomputed when light/dark changes. */
export function useChartTokens(): ChartTokens {
  const themeClass = useSyncExternalStore(subscribe, htmlClass, () => '')
  return useMemo(() => {
    const style = getComputedStyle(document.documentElement)
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const out = {} as ChartTokens
    for (const name of TOKENS) {
      const raw = style.getPropertyValue(`--${name}`).trim() || '#888888'
      out[name] = ctx ? toRgb(ctx, raw) : raw
    }
    return out
    // themeClass is the trigger: the `.dark` class on <html> swaps the variable values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeClass])
}
