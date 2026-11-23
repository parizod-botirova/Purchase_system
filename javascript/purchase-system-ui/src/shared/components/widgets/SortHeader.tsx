import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'

/** A sortable column header: click to toggle asc/desc on `field`. */
export function SortHeader<T extends string>({
  label,
  field,
  sort,
  order,
  onSort,
}: {
  label: string
  field: T
  sort: T
  order: 'asc' | 'desc'
  onSort: (field: T) => void
}) {
  const active = sort === field
  const Icon = !active ? ArrowUpDown : order === 'asc' ? ArrowUp : ArrowDown
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className="inline-flex items-center gap-1 font-semibold transition-colors hover:text-foreground"
    >
      {label}
      <Icon className={active ? 'size-3.5 text-primary' : 'size-3.5 text-muted-foreground'} />
    </button>
  )
}
