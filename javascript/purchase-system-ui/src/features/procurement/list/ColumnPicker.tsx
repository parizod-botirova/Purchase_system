import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/components/ui/button'
import { Checkbox } from '@/shared/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover'
import { Settings } from '@/shared/components/widgets/Icons'
import type { ColumnDef } from './columns'

/** "Ustunlar" window: show or hide each list column; the first column always stays. */
export function ColumnPicker({
  columns,
  visible,
  onToggle,
  onReset,
}: {
  columns: ColumnDef[]
  visible: string[]
  onToggle: (id: string) => void
  onReset: () => void
}) {
  const { t } = useTranslation()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <Settings className="size-4" /> {t('plist.columns')}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-3">
        <p className="text-muted-foreground mb-2 text-xs font-semibold">
          {t('plist.columns_hint')}
        </p>
        <ul className="max-h-80 space-y-1 overflow-auto">
          {columns.map((c, i) => (
            <li key={c.id}>
              <label className="hover:bg-muted flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm">
                <Checkbox
                  checked={visible.includes(c.id)}
                  disabled={i === 0}
                  onChange={() => onToggle(c.id)}
                />
                {c.label}
              </label>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="text-primary mt-2 text-xs font-medium hover:underline"
          onClick={onReset}
        >
          {t('plist.columns_reset')}
        </button>
      </PopoverContent>
    </Popover>
  )
}
