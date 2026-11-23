import { ERROR_STATUS, type ErrorCode } from '../constants/errors.js';

/** Field-level validation messages: `{ field_name: ['message', ...] }`. */
export type FieldErrors = Record<string, string[]>;

/** The only error type services throw; the global filter turns it into the envelope. */
export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    readonly fields?: FieldErrors,
    readonly detail?: Record<string, unknown>,
  ) {
    super(code);
    this.status = ERROR_STATUS[code];
  }
}
