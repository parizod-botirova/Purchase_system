import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/shared/libs/utils'

interface MenuProps {
  trigger: ReactNode
  children: (close: () => void) => ReactNode
  align?: 'start' | 'end'
  side?: 'top' | 'bottom'
  label?: string
  triggerClassName?: string
  /** Match the panel width to the trigger instead of the default `min-w-44`. */
  matchTriggerWidth?: boolean
}

/** Minimal accessible dropdown: toggle button + panel, closes on outside-click / Escape. */
export function Menu({
  trigger,
  children,
  align = 'end',
  side = 'bottom',
  label,
  triggerClassName,
  matchTriggerWidth,
}: MenuProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={label}
        className={cn(
          'inline-flex items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          triggerClassName,
        )}
      >
        {trigger}
      </button>
      {open && (
        <div
          role="menu"
          className={cn(
            'absolute z-50 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md',
            matchTriggerWidth ? 'w-full' : 'min-w-44',
            side === 'top' ? 'bottom-full mb-2' : 'mt-2',
            align === 'end' ? 'right-0' : 'left-0',
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

interface MenuItemProps {
  children: ReactNode
  onSelect: () => void
  active?: boolean
}

export function MenuItem({ children, onSelect, active }: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-none',
        active && 'bg-accent text-accent-foreground',
      )}
    >
      {children}
    </button>
  )
}
