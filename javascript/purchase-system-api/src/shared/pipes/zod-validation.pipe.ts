import { PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';
import { ErrorCode } from '../constants/errors.js';
import { AppError, type FieldErrors } from '../errors/app-error.js';

/** Validates a body/query against a Zod schema; failures become `422 VALIDATION_FAILED` with `fields`. */
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    const fields: FieldErrors = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || '_';
      (fields[key] ??= []).push(issue.message);
    }
    throw new AppError(ErrorCode.VALIDATION_FAILED, fields);
  }
}
