/**
 * Connection settings for Postgres, with the server certificate verified.
 *
 * Managed Postgres (Neon, Supabase, RDS, Cloud SQL with a public CA) presents a
 * certificate Node's bundled CA store already trusts, so verification costs
 * nothing and stops anyone on the network path from impersonating the database
 * and reading or rewriting every query. A private CA is supplied as PEM in
 * DATABASE_CA_CERT. Skipping verification takes `sslmode=no-verify` in the URL,
 * so it is always a visible, deliberate choice.
 *
 * `sslmode` is removed from the URL handed to pg, because pg lets the URL's
 * sslmode replace the `ssl` option outright: with `?sslmode=require` a
 * DATABASE_CA_CERT would be silently dropped, and pg 9 will stop verifying
 * under `require` altogether. The policy here is the only one that applies.
 */
export type PgSsl = false | { rejectUnauthorized: boolean; ca?: string };

const LOCAL = /sslmode=disable|(@|\/\/)(localhost|127\.0\.0\.1|\[::1\])[:/]|host=\//;

export function pgSslOptions(connectionString: string, env: Record<string, string | undefined> = process.env): PgSsl {
  if (LOCAL.test(connectionString)) return false;
  if (/sslmode=no-verify/.test(connectionString)) return { rejectUnauthorized: false };
  const ca = env.DATABASE_CA_CERT?.trim();
  return ca ? { rejectUnauthorized: true, ca } : { rejectUnauthorized: true };
}

/** The URL without its sslmode parameter, every other parameter kept in order. */
function withoutSslmode(connectionString: string): string {
  return connectionString
    .replace(/([?&])sslmode=[^&#]*&?/g, '$1')
    .replace(/[?&]$/, '');
}

export function pgConnectionConfig(
  connectionString: string,
  env: Record<string, string | undefined> = process.env,
): { connectionString: string; ssl: PgSsl } {
  return { connectionString: withoutSslmode(connectionString), ssl: pgSslOptions(connectionString, env) };
}
