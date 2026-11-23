import { z } from 'zod';

/** A URL slug: Latin lowercase words joined by hyphens, max 64 (AGENTS.md Part D §7). */
export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'invalid slug')
  .max(64);

/**
 * Generate a slug from an Uzbek-Latin name (Part D §7): lower-case, collapse the Uzbek
 * `oʻ`/`gʻ` letters (and their apostrophe variants) to `o`/`g`, turn every other non
 * `[a-z0-9]` run into a single `-`, and trim leading/trailing `-`. Collision handling
 * (`-2`, `-3`) is the caller's job (needs the database).
 */
export function slugify(nameUz: string): string {
  return nameUz
    .toLowerCase()
    .replace(/o[ʻ'‘’`]/g, 'o')
    .replace(/g[ʻ'‘’`]/g, 'g')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

/**
 * Pick a unique slug from a base: `base`, then `base-2`, `base-3`, … until `taken`
 * returns false. `taken` is an async existence check against the departments table.
 */
export async function uniqueSlug(
  nameUz: string,
  taken: (slug: string) => Promise<boolean>,
): Promise<string> {
  const base = slugify(nameUz) || 'department';
  if (!(await taken(base))) return base;
  for (let n = 2; ; n += 1) {
    const candidate = `${base}-${n}`.slice(0, 64);
    if (!(await taken(candidate))) return candidate;
  }
}
