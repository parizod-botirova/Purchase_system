const TZ = 'Asia/Tashkent'

/** DD.MM.YYYY, optionally with HH:mm (24h), rendered in Asia/Tashkent. */
export function formatDate(value: string | Date, withTime = false): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''
  const day = new Intl.DateTimeFormat('ru-RU', {
    timeZone: TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
  if (!withTime) return day
  const time = new Intl.DateTimeFormat('ru-RU', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
  return `${day}, ${time}`
}

/** Integer tiyin → "1 250 000 so'm" (space thousands, no decimals by default). */
export function formatMoneyTiyin(tiyin: number, withCurrency = true): string {
  const soum = Math.round(tiyin / 100)
  const digits = String(Math.abs(soum)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const grouped = soum < 0 ? `-${digits}` : digits
  return withCurrency ? `${grouped} so'm` : grouped
}

/** Localized relative time ("2 soat oldin" / "2 часа назад" / "2h ago"), falling back to the
 * DD.MM.YYYY date for items older than ~30 days. */
export function timeAgo(value: string | Date, locale: string): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''
  const diffSec = (date.getTime() - Date.now()) / 1000
  const abs = Math.abs(diffSec)
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  if (abs < 45) return rtf.format(Math.round(diffSec), 'second')
  if (abs < 2700) return rtf.format(Math.round(diffSec / 60), 'minute')
  if (abs < 72_000) return rtf.format(Math.round(diffSec / 3600), 'hour')
  if (abs < 2_592_000) return rtf.format(Math.round(diffSec / 86_400), 'day')
  return formatDate(date)
}
