import { DataSource } from 'typeorm';
import { env } from './env.js';

/** TypeORM is used only as a connection pool + raw parameterized SQL (D1). */
export function createDataSource(url = env().DATABASE_URL): DataSource {
  return new DataSource({
    type: 'postgres',
    url,
    entities: [],
    synchronize: false,
    migrationsRun: false,
    extra: { min: env().DB_POOL_MIN, max: env().DB_POOL_MAX },
  });
}
