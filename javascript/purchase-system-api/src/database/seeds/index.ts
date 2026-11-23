import type { Sql } from '@shared/types/sql.types.js';
import { identitySeed } from './identity.seed.js';
import { organizationSeed } from './organization.seed.js';
import { procurementSeed } from './procurement.seed.js';
import { unitsSeed } from './units.seed.js';

/** One idempotent seed step. `run` must be safe to repeat (ON CONFLICT DO NOTHING / upserts). */
export interface Seed {
  name: string;
  run(tx: Sql): Promise<void>;
}

/**
 * Base seeds run in every environment (AGENTS.md Part D §9). Modules append theirs in
 * build order: identity (FEAT-01), organization (FEAT-02), …
 */
export const baseSeeds: Seed[] = [
  {
    name: 'core_settings',
    async run(tx) {
      // Settings owned by module 00. Later modules add their own defaults.
      await tx.query(
        `INSERT INTO settings (code, value) VALUES ('file_max_mb', '20'::jsonb)
         ON CONFLICT (code) DO NOTHING`,
      );
    },
  },
  identitySeed,
  organizationSeed,
  unitsSeed,
  procurementSeed,
];

/** Demo data for development only; filled by later features (users per role, a 2026 plan, …). */
export const demoSeeds: Seed[] = [];
