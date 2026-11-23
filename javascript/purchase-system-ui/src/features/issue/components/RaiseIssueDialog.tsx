import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { apiMessage } from '@/shared/libs/apiError'
import { issueApi } from '../api/issue.api'
import { ISSUES_KEY } from '../queries/issue.queries'
import type { IssueType } from '../types/issue.types'

const TYPES: IssueType[] = ['price', 'document', 'deadline', 'other']

export function RaiseIssueDialog({
  purchaseId,
  open,
  onClose,
  onRaised,
}: {
  purchaseId: string
  open: boolean
  onClose: () => void
  onRaised?: () => void
}) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [type, setType] = useState<IssueType>('price')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  function submit() {
    setBusy(true)
    void issueApi
      .raise(purchaseId, type, problem.trim())
      .then(() => {
        toast.success(t('issue.raised'))
        void qc.invalidateQueries({ queryKey: ISSUES_KEY })
        setProblem('')
        setType('price')
        onRaised?.()
        onClose()
      })
      .catch((e: unknown) => toast.error(apiMessage(e)))
      .finally(() => setBusy(false))
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('issue.raise')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button disabled={!problem.trim() || busy} onClick={submit}>
            {t('issue.raise')}
          </Button>
        </>
      }
    >
      <div className="space-y-3 py-2">
        <Field label={t('issue.type')}>
          <Select value={type} onValueChange={(v) => setType(v as IssueType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPES.map((ty) => (
                <SelectItem key={ty} value={ty}>
                  {t(`issue.types.${ty}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t('issue.problem')}>
          <textarea
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
            rows={4}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </Field>
      </div>
    </Dialog>
  )
}
