import type { ReactNode } from 'react'
import { cn } from '@/shared/libs/utils'
import { Label } from './label'

interface FieldProps {
  label: string
  htmlFor?: string
  error?: string
  className?: string
  children: ReactNode
}

export function Field({ label, htmlFor, error, className, children }: FieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
