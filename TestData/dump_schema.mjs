#!/usr/bin/env node
/**
 * Dumps the real schema of a Supabase project by reading the Postgres
 * catalog directly. No Docker, no pg_dump, no local Postgres install.
 *
 * `supabase db dump` runs pg_dump inside a Docker container, so it needs
 * Docker Desktop even when dumping a REMOTE database. This script does the
 * same job over the ordinary Postgres connection instead.
 *
 * It is strictly read-only. It writes nothing to the database.
 *
 * ---------------------------------------------------------------------------
 * SETUP (once)
 *
 *      cd TestData && npm install --no-save pg
 *
 * USAGE
 *
 *      cd TestData
 *      SUPABASE_DB_PASSWORD='...' node dump_schema.mjs
 *
 *   or with an explicit connection string:
 *
 *      node dump_schema.mjs "postgresql://postgres.<ref>:<pw>@<host>:5432/postgres"
 *
 * ---------------------------------------------------------------------------
 * OUTPUT  (all under TestData/2026/)
 *
 *   schema_2026_public.sql    Readable DDL: tables, constraints, indexes,
 *                             views, functions, triggers, RLS, buckets, and
 *                             pg_cron schedules (secrets redacted).
 *   schema_2026_raw.json      Every catalog row, unformatted, for diffing.
 *   json/profiles.json        The three RLS-protected tables the anon-key
 *   json/comments.json        REST export could not read.
 *   json/point_wagers.json
 *   csv/*.csv                 Same three, as CSV.
 */

import pg from 'pg';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '2026');
const REF = process.env.SUPABASE_PROJECT_REF || 'zrgralboiwmbunmsrehz';
const PW = process.env.SUPABASE_DB_PASSWORD || '';
const HOST = process.env.SUPABASE_DB_HOST || 'aws-1-us-east-2.pooler.supabase.com';

const conn =
  process.argv[2] ||
  (PW
    ? `postgresql://postgres.${REF}:${encodeURIComponent(PW)}@${HOST}:5432/postgres`
    : null);

if (!conn) {
  console.error('Set SUPABASE_DB_PASSWORD, or pass a connection string as the first argument.');
  console.error("  SUPABASE_DB_PASSWORD='...' node dump_schema.mjs");
  process.exit(2);
}

mkdirSync(join(OUT, 'json'), { recursive: true });
mkdirSync(join(OUT, 'csv'), { recursive: true });

const client = new pg.Client({
  connectionString: conn,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 15_000,
  statement_timeout: 60_000,
});

const q = async (sql, params = []) => (await client.query(sql, params)).rows;

// --- catalog queries -------------------------------------------------------

const Q = {
  columns: `
    SELECT c.relname AS table_name, c.relkind, a.attnum, a.attname,
           format_type(a.atttypid, a.atttypmod) AS data_type,
           a.attnotnull AS not_null,
           pg_get_expr(d.adbin, d.adrelid) AS default_expr,
           a.attidentity, a.attgenerated
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
    WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m')
    ORDER BY c.relname, a.attnum`,

  constraints: `
    SELECT conrelid::regclass::text AS table_name, conname, contype,
           pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE connamespace = 'public'::regnamespace
    ORDER BY conrelid::regclass::text,
             CASE contype WHEN 'p' THEN 1 WHEN 'u' THEN 2 WHEN 'f' THEN 3 ELSE 4 END,
             conname`,

  indexes: `
    SELECT tablename, indexname, indexdef
    FROM pg_indexes WHERE schemaname = 'public'
    ORDER BY tablename, indexname`,

  views: `
    SELECT viewname AS name,
           pg_get_viewdef(('public.' || quote_ident(viewname))::regclass, true) AS definition
    FROM pg_views WHERE schemaname = 'public' ORDER BY viewname`,

  functions: `
    SELECT p.proname AS name,
           pg_get_function_identity_arguments(p.oid) AS args,
           l.lanname AS language, p.prosecdef AS security_definer,
           pg_get_functiondef(p.oid) AS definition
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    JOIN pg_language l ON l.oid = p.prolang
    WHERE n.nspname = 'public' AND p.prokind IN ('f','p')
    ORDER BY p.proname`,

  triggers: `
    SELECT n.nspname AS schema, c.relname AS table_name, t.tgname AS name,
           pg_get_triggerdef(t.oid) AS definition
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE NOT t.tgisinternal AND n.nspname IN ('public','auth','storage')
    ORDER BY n.nspname, c.relname, t.tgname`,

  policies: `
    SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
    FROM pg_policies WHERE schemaname IN ('public','storage')
    ORDER BY schemaname, tablename, policyname`,

  rls: `
    SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled,
           c.relforcerowsecurity AS rls_forced
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY c.relname`,

  sequences: `
    SELECT sequencename AS name, data_type, start_value, increment_by, last_value
    FROM pg_sequences WHERE schemaname = 'public' ORDER BY sequencename`,

  buckets: `
    SELECT id, name, public, file_size_limit, allowed_mime_types, created_at
    FROM storage.buckets ORDER BY id`,

  extensions: `
    SELECT extname AS name, extversion AS version FROM pg_extension ORDER BY extname`,

  grants: `
    SELECT table_name, grantee, string_agg(privilege_type, ', ' ORDER BY privilege_type) AS privileges
    FROM information_schema.role_table_grants
    WHERE table_schema = 'public' AND grantee IN ('anon','authenticated','service_role')
    GROUP BY table_name, grantee ORDER BY table_name, grantee`,

  // Scheduled jobs. pg_cron is installed, and this is where anything that runs
  // on a timer lives -- notably whatever invokes the resolve-wagers edge
  // function. Nothing about these schedules exists anywhere in the repo.
  cron_jobs: `
    SELECT jobid, jobname, schedule, command, database, username, active
    FROM cron.job ORDER BY jobid`,

  // Recent outcomes, so you can see whether a job is actually succeeding.
  cron_recent_runs: `
    SELECT jobid, status, return_message, start_time, end_time
    FROM cron.job_run_details
    ORDER BY start_time DESC LIMIT 25`,
};

// Scheduled commands routinely embed an Authorization: Bearer <service_role JWT>
// header to call an edge function. Strip anything secret-shaped before it is
// written to a file that lands in git.
function redact(text) {
  if (typeof text !== 'string') return text;
  return text
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, '<REDACTED_JWT>')
    .replace(/sb_secret_[A-Za-z0-9_-]+/g, '<REDACTED_SECRET_KEY>')
    .replace(/sbp_[A-Za-z0-9]{20,}/g, '<REDACTED_ACCESS_TOKEN>')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]{20,}/gi, '$1<REDACTED>')
    .replace(/((?:password|apikey|api_key|secret|token)\s*[=:]\s*'?)[^'\s,)]{12,}/gi, '$1<REDACTED>');
}

// --- DDL rendering ---------------------------------------------------------

function renderTable(name, cols, constraints) {
  const width = Math.max(...cols.map((c) => c.attname.length)) + 2;
  const lines = cols.map((c) => {
    let s = `    ${c.attname.padEnd(width)}${c.data_type}`;
    if (c.attidentity === 'a') s += ' GENERATED ALWAYS AS IDENTITY';
    if (c.attidentity === 'd') s += ' GENERATED BY DEFAULT AS IDENTITY';
    if (c.not_null) s += ' NOT NULL';
    if (c.default_expr && !c.attidentity) s += ` DEFAULT ${c.default_expr}`;
    return s;
  });
  for (const k of constraints.filter((x) => x.table_name === name)) {
    lines.push(`    CONSTRAINT ${k.conname} ${k.definition}`);
  }
  return `CREATE TABLE public.${name} (\n${lines.join(',\n')}\n);`;
}

function toCsv(rows) {
  if (!rows.length) return '';
  const cols = [...new Set(rows.flatMap(Object.keys))];
  const esc = (v) => {
    if (v === null || v === undefined) return '';
    const s = v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n') + '\n';
}

// --- run -------------------------------------------------------------------

await client.connect();
console.log(`Connected to ${REF} via ${HOST}\n`);

const cat = {};
for (const [key, sql] of Object.entries(Q)) {
  try {
    cat[key] = await q(sql);
    console.log(`  ${key.padEnd(14)} ${String(cat[key].length).padStart(4)} rows`);
  } catch (e) {
    cat[key] = [];
    console.log(`  ${key.padEnd(14)} FAILED: ${e.message}`);
  }
}

// Redact secrets out of the scheduled-job commands before anything is written.
let redactedCount = 0;
for (const job of cat.cron_jobs ?? []) {
  const clean = redact(job.command);
  if (clean !== job.command) redactedCount++;
  job.command = clean;
}
for (const run of cat.cron_recent_runs ?? []) {
  run.return_message = redact(run.return_message);
}
if (redactedCount) {
  console.log(`\n  NOTE: redacted secrets from ${redactedCount} cron command(s) before writing.`);
}

// Complete the data export: the three tables RLS hid from the anon key.
console.log('');
const dataTables = ['profiles', 'comments', 'point_wagers'];
const dataCounts = {};
for (const t of dataTables) {
  try {
    const rows = await q(`SELECT * FROM public.${t}`);
    writeFileSync(join(OUT, 'json', `${t}.json`), JSON.stringify(rows, null, 2) + '\n');
    writeFileSync(join(OUT, 'csv', `${t}.csv`), toCsv(rows));
    dataCounts[t] = rows.length;
    console.log(`  data ${t.padEnd(14)} ${String(rows.length).padStart(4)} rows exported`);
  } catch (e) {
    dataCounts[t] = `ERROR: ${e.message}`;
    console.log(`  data ${t.padEnd(14)} FAILED: ${e.message}`);
  }
}

await client.end();

// --- write schema_2026_public.sql ------------------------------------------

const byTable = {};
for (const c of cat.columns) (byTable[c.table_name] ??= []).push(c);
const tableNames = Object.keys(byTable).filter(
  (n) => cat.columns.find((c) => c.table_name === n)?.relkind === 'r'
);

const rlsOn = new Map(cat.rls.map((r) => [r.table_name, r.rls_enabled]));
const H = (t) => `\n-- ${'='.repeat(72)}\n-- ${t}\n-- ${'='.repeat(72)}\n`;

let sql = `-- Schema of the 2026 Falkon Scouting Supabase project
-- Project ref : ${REF}
-- Captured    : ${new Date().toISOString()}
-- Method      : read from the Postgres catalog by TestData/dump_schema.mjs
--               (supabase db dump needs Docker; this does not)
--
-- This file is DESCRIPTIVE, generated from pg_catalog. It is faithful to what
-- the database contained, but it is not a pg_dump and is not guaranteed to
-- replay cleanly in one pass -- object ordering and ownership are not modelled.
-- For runnable setup instructions see Guides/SUPABASE_2026_DB_INIT.md.
`;

sql += H('EXTENSIONS');
sql += cat.extensions.map((e) => `-- ${e.name} ${e.version}`).join('\n') + '\n';

sql += H('TABLES');
for (const t of tableNames.sort()) {
  sql += `\n${renderTable(t, byTable[t], cat.constraints)}\n`;
  if (rlsOn.get(t)) sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
}

sql += H('INDEXES');
sql += cat.indexes.map((i) => `${i.indexdef};`).join('\n') + '\n';

sql += H('VIEWS');
for (const v of cat.views) sql += `\nCREATE OR REPLACE VIEW public.${v.name} AS\n${v.definition}\n`;

sql += H('FUNCTIONS');
for (const f of cat.functions) sql += `\n${f.definition}\n`;

sql += H('TRIGGERS');
sql += cat.triggers.map((t) => `${t.definition};`).join('\n') + '\n';

sql += H('ROW LEVEL SECURITY POLICIES');
for (const p of cat.policies) {
  const roles = Array.isArray(p.roles) ? p.roles.join(', ') : p.roles;
  sql += `\nCREATE POLICY ${JSON.stringify(p.policyname)} ON ${p.schemaname}.${p.tablename}\n`;
  sql += `    AS ${p.permissive} FOR ${p.cmd} TO ${roles}\n`;
  if (p.qual) sql += `    USING (${p.qual})\n`;
  if (p.with_check) sql += `    WITH CHECK (${p.with_check})\n`;
  sql = sql.replace(/\n$/, ';\n');
}

sql += H('SCHEDULED JOBS (pg_cron)');
if (!cat.cron_jobs?.length) {
  sql += '-- No cron jobs found, or the connecting role cannot read cron.job.\n';
} else {
  for (const j of cat.cron_jobs) {
    sql += `\n-- job ${j.jobid} "${j.jobname ?? ''}"  schedule: ${j.schedule}  active: ${j.active}  runs as: ${j.username}\n`;
    sql += `-- SELECT cron.schedule('${j.jobname ?? j.jobid}', '${j.schedule}', $job$\n`;
    sql += String(j.command).split('\n').map((l) => `--   ${l}`).join('\n') + '\n';
    sql += '-- $job$);\n';
  }
  sql += '\n-- Secret-shaped values above are replaced with <REDACTED_*>.\n';
  sql += '-- The real values are in the dashboard under Database > Cron Jobs.\n';
}

if (cat.cron_recent_runs?.length) {
  sql += '\n-- Recent runs, newest first:\n';
  for (const r of cat.cron_recent_runs.slice(0, 10)) {
    const t = r.start_time instanceof Date ? r.start_time.toISOString() : String(r.start_time);
    sql += `--   job ${r.jobid}  ${r.status}  ${t}  ${String(r.return_message ?? '').slice(0, 60)}\n`;
  }
}

sql += H('STORAGE BUCKETS');
for (const b of cat.buckets) {
  sql += `-- ${b.id} | public=${b.public} | size_limit=${b.file_size_limit} | mime=${JSON.stringify(b.allowed_mime_types)}\n`;
}

sql += H('GRANTS (anon / authenticated / service_role)');
sql += cat.grants.map((g) => `-- ${g.table_name.padEnd(24)} ${g.grantee.padEnd(14)} ${g.privileges}`).join('\n') + '\n';

writeFileSync(join(OUT, 'schema_2026_public.sql'), sql);
writeFileSync(
  join(OUT, 'schema_2026_raw.json'),
  JSON.stringify({ captured_at: new Date().toISOString(), project_ref: REF, data_exported: dataCounts, catalog: cat }, null, 2) + '\n'
);

console.log(`\nWrote 2026/schema_2026_public.sql  (${(sql.length / 1024).toFixed(1)} KB)`);
console.log('Wrote 2026/schema_2026_raw.json');
console.log('\nNothing was modified in the database.');
