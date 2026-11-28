/**
 * Thin adapter from a Neon DATABASE_URL to the store module's `Sql` interface.
 *
 * The @neondatabase/serverless package is imported dynamically so this file
 * type-checks and builds before the dependency is integrated into
 * package.json (auditor owns the shared package/lock edit for PR11).
 * Ownership boundary is flexible: if the backend worker prefers to own the
 * connection/env wiring, this file can move there unchanged.
 */
import type { Sql } from './store.js';

type NeonQueryFn = {
  (text: string, params?: readonly unknown[]): Promise<Array<Record<string, unknown>>>;
  query?: (text: string, params?: readonly unknown[]) => Promise<Array<Record<string, unknown>>>;
};

/**
 * Create a Sql function over Neon's HTTP driver, the right fit for short-lived
 * hosted functions (no TCP pool to manage). Never logs the connection string.
 */
export async function createNeonSql(databaseUrl: string): Promise<Sql> {
  if (!databaseUrl || !databaseUrl.startsWith('postgres')) {
    throw new Error('DATABASE_URL is missing or not a Postgres connection string.');
  }
  const specifier = '@neondatabase/serverless';
  const mod = (await import(specifier)) as { neon: (url: string) => NeonQueryFn };
  const q = mod.neon(databaseUrl);
  return async (text, params = []) => {
    if (typeof q.query === 'function') {
      return q.query(text, params);
    }
    return q(text, params);
  };
}
