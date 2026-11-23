/** Anything that runs raw SQL: the DataSource, or the EntityManager of an open transaction. */
export interface Sql {
  query<T = unknown>(sql: string, parameters?: unknown[]): Promise<T>;
}
