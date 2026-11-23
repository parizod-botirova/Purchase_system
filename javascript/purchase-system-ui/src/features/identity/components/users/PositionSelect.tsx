import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import {
  useDepartmentPositions,
  useDepartments,
} from '../../queries/delegations.queries'

interface PositionSelectProps {
  value: string
  onChange: (positionId: string) => void
}

/** Department → position cascade (reads FEAT-02 organization endpoints). */
export function PositionSelect({ value, onChange }: PositionSelectProps) {
  const { t } = useTranslation()
  const [slug, setSlug] = useState('')
  const departments = useDepartments()
  const positions = useDepartmentPositions(slug || undefined)

  return (
    <div className="grid grid-cols-2 gap-2">
      <Select
        value={slug || undefined}
        onValueChange={(v) => {
          setSlug(v)
          onChange('')
        }}
      >
        <SelectTrigger>
          <SelectValue placeholder={t('users.department')} />
        </SelectTrigger>
        <SelectContent>
          {departments.data?.map((d) => (
            <SelectItem key={d.id} value={d.slug}>
              {d.name_uz}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={value || undefined} onValueChange={(v) => onChange(v)} disabled={!slug}>
        <SelectTrigger>
          <SelectValue placeholder={t('users.position')} />
        </SelectTrigger>
        <SelectContent>
          {positions.data?.positions
            ?.filter((p) => p.is_active !== false)
            .map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name_uz}
                {p.is_head ? ' ★' : ''}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
    </div>
  )
}
