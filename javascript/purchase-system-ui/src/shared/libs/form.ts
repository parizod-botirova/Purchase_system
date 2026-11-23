import type { ZodError } from 'zod'

/** Flattens a ZodError into `{ 'field.path': firstMessage }`. */
export function zodErrors(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of err.issues) {
    const key = issue.path.join('.')
    if (!(key in out)) out[key] = issue.message
  }
  return out
}
