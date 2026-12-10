import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { pgConnectionConfig } from '../src/store/pg-ssl.js';
import { PostgresStore } from '../src/store/postgres.js';

/** What pg will actually use, after it merges the URL with the options. */
const effectiveSsl = (url: string, env: Record<string, string | undefined> = {}) =>
  new pg.Client(pgConnectionConfig(url, env)).connectionParameters.ssl;

test('the store verifies the server certificate of a remote database', async () => {
  const store = new PostgresStore('postgresql://u:p@db.example.com/cars');
  try {
    const opts = (store as unknown as { pool: { options: { ssl: unknown } } }).pool.options;
    assert.deepEqual(opts.ssl, { rejectUnauthorized: true });
  } finally {
    await store.close();
  }
});

test('a remote database is verified whether or not the URL names an sslmode', () => {
  assert.deepEqual(effectiveSsl('postgresql://u:p@ep-x.neon.tech/db'), { rejectUnauthorized: true });
  assert.deepEqual(effectiveSsl('postgresql://u:p@ep-x.neon.tech/db?sslmode=require'), { rejectUnauthorized: true });
  assert.deepEqual(effectiveSsl('postgresql://u:p@ep-x.neon.tech/db?channel_binding=require&sslmode=require'), { rejectUnauthorized: true });
});

test('a private CA from DATABASE_CA_CERT survives an sslmode in the URL', () => {
  const ca = '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----';
  assert.deepEqual(effectiveSsl('postgresql://u:p@10.1.2.3/db?sslmode=require', { DATABASE_CA_CERT: ca }), { rejectUnauthorized: true, ca });
});

test('verification is skipped only when the URL says sslmode=no-verify', () => {
  assert.deepEqual(effectiveSsl('postgresql://u:p@db.example.com/db?sslmode=no-verify'), { rejectUnauthorized: false });
});

test('local and unix-socket databases use no TLS', () => {
  for (const url of [
    'postgresql://u:p@localhost:5432/db',
    'postgresql://u:p@127.0.0.1/db',
    'postgresql://localhost/db',
    'postgresql://u:p@db.example.com/db?sslmode=disable',
    'postgresql://u:p@/db?host=/cloudsql/proj:region:inst',
  ]) assert.equal(effectiveSsl(url), false, url);
});

test('a remote host that merely contains "localhost" is not treated as local', () => {
  assert.deepEqual(effectiveSsl('postgresql://u:p@localhost.attacker.example/db'), { rejectUnauthorized: true });
});

test('other query parameters are kept when sslmode is removed', () => {
  assert.equal(
    pgConnectionConfig('postgresql://u:p@h/db?sslmode=require&application_name=carsearch', {}).connectionString,
    'postgresql://u:p@h/db?application_name=carsearch',
  );
  assert.equal(pgConnectionConfig('postgresql://u:p@h/db?a=1&sslmode=require', {}).connectionString, 'postgresql://u:p@h/db?a=1');
});

test('opting out of verification is announced in the log, verifying is silent', async () => {
  const warn = mock.method(console, 'warn', () => {});
  try {
    await new PostgresStore('postgresql://u:p@db.example.com/cars?sslmode=no-verify').close();
    assert.equal(warn.mock.callCount(), 1);
    assert.match(String(warn.mock.calls[0].arguments[0]), /NOT being verified/);

    await new PostgresStore('postgresql://u:p@db.example.com/cars').close();
    assert.equal(warn.mock.callCount(), 1);
  } finally {
    warn.mock.restore();
  }
});
