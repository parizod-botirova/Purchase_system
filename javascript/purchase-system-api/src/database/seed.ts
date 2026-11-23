import { fileURLToPath } from 'node:url';
import type { DataSource } from 'typeorm';
import { createDataSource } from '@configs/database.js';
import { env } from '@configs/env.js';
import { baseSeeds, demoSeeds, type Seed } from './seeds/index.js';

export class DemoSeedInProductionError extends Error {
  constructor() {
    super('The demo seed never runs in production (NODE_ENV=production).');
  }
}

/** Runs the base seeds, plus the demo seeds when `demo` is true. Each seed is its own transaction. */
export async function seed(db: DataSource, demo: boolean): Promise<string[]> {
  if (demo && env().NODE_ENV === 'production')
    throw new DemoSeedInProductionError();
  const steps: Seed[] = demo ? [...baseSeeds, ...demoSeeds] : baseSeeds;
  for (const step of steps) await db.transaction((tx) => step.run(tx));
  return steps.map((s) => s.name);
}

async function main(): Promise<void> {
  const demo = process.argv.includes('--demo');
  const db = await createDataSource().initialize();
  try {
    const ran = await seed(db, demo);
    console.log(`seeded: ${ran.join(', ') || '(nothing)'}`);
  } finally {
    await db.destroy();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Exit explicitly on success so the process never lingers after the seed commits
  // (db.destroy() already ran); the failure path keeps its non-zero exit.
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err.message ?? err);
      process.exit(1);
    });
}
