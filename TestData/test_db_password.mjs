#!/usr/bin/env node
/**
 * Tests a Supabase database password WITHOUT running a dump and WITHOUT
 * needing a Supabase access token.
 *
 * It opens a real Postgres connection, runs a few harmless read-only queries,
 * and tells you what it found. It writes nothing and changes nothing.
 *
 * ---------------------------------------------------------------------------
 * SETUP (once)
 *
 *      cd TestData && npm install --no-save pg
 *
 * ---------------------------------------------------------------------------
 * USAGE
 *
 * A) Just give it the password - it already knows this project's host:
 *
 *      cd TestData
 *      SUPABASE_DB_PASSWORD='...' node test_db_password.mjs
 *
 * B) Or paste a connection string from the dashboard
 *    (Dashboard -> Connect -> Session pooler; replace [YOUR-PASSWORD]):
 *
 *      node test_db_password.mjs "postgresql://postgres.<ref>:<pw>@<host>:5432/postgres"
 *
 * ---------------------------------------------------------------------------
 * WHAT IT TELLS YOU
 *
 *   WRONG PASSWORD   -> you reached the right server; the password is wrong
 *   not this region  -> right password maybe, wrong host
 *   CONNECTED        -> you are clear to run archive_2026_project.sh
 *
 * ---------------------------------------------------------------------------
 * NOTE ON HOSTS
 *
 * Do NOT use the direct host db.<ref>.supabase.co - it is IPv6-only, and on an
 * IPv4-only network it fails with ENOTFOUND no matter how correct the password
 * is. The pooler is IPv4 and is what this script uses.
 *
 * This project's verified pooler host:
 *     aws-1-us-east-2.pooler.supabase.com   (port 5432, session pooler)
 * Username is postgres.<project-ref>, not plain "postgres".
 */

import pg from 'pg';
import { setTimeout as sleep } from 'node:timers/promises';

const REF = process.env.SUPABASE_PROJECT_REF || 'zrgralboiwmbunmsrehz';
const PW = process.env.SUPABASE_DB_PASSWORD || '';
const ARG = process.argv[2];

// Pooler hosts to try, best first.
//
// aws-1-us-east-2 is where the 2026 project actually lives. We found it by
// probing every Supabase pooler region with a deliberately wrong password:
// the wrong region answers "tenant/user not found", the RIGHT region answers
// "password authentication failed". Only us-east-2 on the aws-1 pooler gave
// the second answer.
//
// (Worth knowing: the project is NOT in us-west-1, which is the natural guess
// for a California team and what the old setup guide suggested choosing.)
const HOSTS = [
  'aws-1-us-east-2.pooler.supabase.com',   // verified for this project
  'aws-0-us-east-2.pooler.supabase.com',
  'aws-1-us-east-1.pooler.supabase.com',
  'aws-0-us-west-1.pooler.supabase.com',
];

const redact = (s) => s.replace(/:\/\/([^:]+):([^@]*)@/, '://$1:' + '*'.repeat(8) + '@');

function candidates() {
  if (ARG) return [ARG];
  if (!PW) {
    console.error('No connection string argument and SUPABASE_DB_PASSWORD is not set.\n');
    console.error('Either:');
    console.error('  node test_db_password.mjs "postgresql://postgres.REF:PW@aws-0-REGION.pooler.supabase.com:5432/postgres"');
    console.error("  SUPABASE_DB_PASSWORD='...' node test_db_password.mjs");
    process.exit(2);
  }
  const enc = encodeURIComponent(PW);
  // 5432 = session pooler (what pg_dump needs). 6543 = transaction pooler.
  return HOSTS.map(
    (h) => `postgresql://postgres.${REF}:${enc}@${h}:5432/postgres`
  );
}

async function tryOne(connectionString) {
  const client = new pg.Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 12_000,
    query_timeout: 15_000,
  });
  try {
    await client.connect();
    return { ok: true, client };
  } catch (err) {
    try { await client.end(); } catch {}
    return { ok: false, err };
  }
}

function classify(err) {
  const m = (err && err.message) || String(err);
  const code = err && err.code;
  if (/password authentication failed/i.test(m))        return ['WRONG PASSWORD', m];
  if (/tenant.*not found/i.test(m))                     return ['not this region', m];
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN')     return ['DNS - host does not resolve', m];
  if (code === 'ENETUNREACH')                           return ['NETWORK UNREACHABLE (IPv6?)', m];
  if (code === 'ETIMEDOUT' || /timeout/i.test(m))       return ['TIMEOUT - firewall or wrong host', m];
  if (/SASL|SCRAM/i.test(m))                            return ['AUTH HANDSHAKE FAILED', m];
  return ['ERROR', m];
}

const list = candidates();
console.log(`Testing ${list.length === 1 ? 'the supplied connection string' : `${list.length} pooler regions`} for project ${REF}\n`);

let connected = null;
for (const cs of list) {
  const label = cs.match(/@([^:]+):/)?.[1] ?? cs;
  process.stdout.write(`  ${label.padEnd(45)} `);
  const res = await tryOne(cs);
  if (res.ok) {
    console.log('CONNECTED');
    connected = { client: res.client, cs };
    break;
  }
  const [kind, detail] = classify(res.err);
  console.log(kind);
  // A wrong password proves we reached the right server -- stop, don't
  // hammer every other region with a bad credential.
  if (kind === 'WRONG PASSWORD') {
    console.log(`\n  -> ${detail}`);
    console.log('\nThe host is right, the password is not.');
    console.log('Reset it: Dashboard -> Project Settings -> Database -> Reset database password.');
    console.log('Resetting is safe - the app authenticates with the publishable key, not this password.');
    process.exit(1);
  }
  await sleep(150);
}

if (!connected) {
  console.log('\nCould not connect with any candidate.');
  console.log('Get the exact string from: Dashboard -> Connect -> Session pooler,');
  console.log('then re-run:  node test_db_password.mjs "<that URI with your password>"');
  process.exit(1);
}

const { client, cs } = connected;
console.log(`\nConnection OK: ${redact(cs)}\n`);

const checks = [
  ['server version',      'SELECT current_setting($$server_version$$) AS v'],
  ['current user',        'SELECT current_user AS v'],
  ['tables in public',    "SELECT COUNT(*)::text AS v FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"],
  ['views in public',     "SELECT COUNT(*)::text AS v FROM information_schema.views WHERE table_schema='public'"],
  ['RLS policies',        "SELECT COUNT(*)::text AS v FROM pg_policies WHERE schemaname='public'"],
  ['functions in public', "SELECT COUNT(*)::text AS v FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'"],
  ['scouting_reports',    'SELECT COUNT(*)::text AS v FROM scouting_reports'],
  ['profiles (RLS-only)', 'SELECT COUNT(*)::text AS v FROM profiles'],
];

let failures = 0;
for (const [label, sql] of checks) {
  try {
    const { rows } = await client.query(sql);
    console.log(`  ${label.padEnd(22)} ${rows[0].v}`);
  } catch (e) {
    failures++;
    console.log(`  ${label.padEnd(22)} FAILED: ${e.message}`);
  }
}

await client.end();

console.log('\n----------------------------------------------------------');
if (failures === 0) {
  console.log('Password is valid and you can read the schema.');
  console.log('You are clear to run:  bash TestData/archive_2026_project.sh');
  console.log('\nThat script also needs SUPABASE_ACCESS_TOKEN for the edge-function');
  console.log('download -- get one at https://supabase.com/dashboard/account/tokens');
} else {
  console.log(`Connected, but ${failures} check(s) failed.`);
  console.log('The password works. A missing table just means the schema differs');
  console.log('from what we expected -- the dump will still work.');
}
