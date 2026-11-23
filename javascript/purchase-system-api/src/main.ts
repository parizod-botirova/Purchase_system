import { createApp } from './bootstrap.js';
import { env } from '@configs/env.js';

async function main(): Promise<void> {
  const e = env(); // fails fast with every invalid key listed
  const app = await createApp();
  await app.listen(e.APP_PORT, '0.0.0.0');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
