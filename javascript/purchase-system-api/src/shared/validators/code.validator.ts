import { z } from 'zod';

/** A machine key: starts with a lowercase letter, then lowercase letters/digits/underscore
 * (AGENTS.md Part D §7). Used for seed/system values the code refers to. */
export const codeSchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/, 'invalid code')
  .max(64);
