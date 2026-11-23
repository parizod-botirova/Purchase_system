import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import { Input } from '@/shared/components/ui/input'
import { apiMessage } from '@/shared/libs/apiError'
import { useSetCap, useSetCode } from '../queries/budget.queries'
import type { DepartmentBudget } from '../types/budget.types'

interface Props {
  /** null → the dialog is closed. The parent keys this component by department so it
   * remounts (and re-initialises) whenever a different department is edited. */
  budget: DepartmentBudget | null
  year: number
  onClose: () => void
}

const toSoum = (tiyin: string | number | null | undefined) =>
  tiyin == null ? '' : String(Math.round(Number(tiyin) / 100))

export function CapCodeDialog({ budget, year, onClose }: Props) {
  const { t } = useTranslation()
  const setCap = useSetCap()
  const setCode = useSetCode()
  const [cap, setCapVal] = useState(toSoum(budget?.cap_amount_minor))
  const [code, setCodeVal] = useState(budget?.budget_code ?? '')

  async function save() {
    if (!budget) return
    try {
      const capMinor = cap.trim() === '' ? null : Math.round(Number(cap) * 100)
      await setCap.mutateAsync({ departmentId: budget.department_id, year, cap: capMinor })
      await setCode.mutateAsync({
        departmentId: budget.department_id,
        year,
        code: code.trim() || null,
      })
      toast.success(t('budget.saved'))
      onClose()
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <Dialog
      open={budget != null}
      onClose={onClose}
      title={budget ? t('budget.edit_title', { name: budget.name_uz }) : ''}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
        className="space-y-4 pb-2"
      >
        <Field label={t('budget.cap_soum')}>
          <Input
            type="number"
            min="0"
            value={cap}
            placeholder={t('budget.no_cap')}
            onChange={(e) => setCapVal(e.target.value)}
          />
        </Field>
        <Field label={t('budget.code')}>
          <Input value={code} onChange={(e) => setCodeVal(e.target.value)} />
        </Field>
        <p className="text-xs text-muted-foreground">{t('budget.cap_hint')}</p>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={setCap.isPending || setCode.isPending}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
