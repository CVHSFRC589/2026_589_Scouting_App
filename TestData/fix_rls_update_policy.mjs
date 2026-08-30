#!/usr/bin/env node
/**
 * Closes the UPDATE exposure on scouting_reports.
 *
 * THE PROBLEM
 *   Policy "Allow updates for service role" is granted to the `public` role
 *   with USING (true) WITH CHECK (true). Despite the name it does not apply
 *   to the service role -- that role bypasses RLS entirely and never needed a
 *   policy. What it actually does is let ANY caller, including an anonymous
 *   one holding the publishable key that ships inside the app, UPDATE any
 *   scouting report.
 *
 *   Confirmed against the live project on 2026-08-30 with an anonymous PATCH
 *   that returned 23514 (check-constraint violation) rather than 42501 (RLS
 *   violation) -- i.e. RLS permitted the write and only a CHECK stopped it.
 *   The same is true through the pit_reports view.
 *
 * THE FIX
 *   Drop that policy. Replace it with one that allows UPDATE only to
 *   authenticated users holding the 'mentor' role, which is exactly what the
 *   app's only update path needs: the pit-report edit button in RobotData.tsx
 *   is already gated behind `isMentor`.
 *
 * ---------------------------------------------------------------------------
 * USAGE
 *
 *   cd TestData && npm install --no-save pg        # once
 *
 *   SUPABASE_DB_PASSWORD='...' node fix_rls_update_policy.mjs --dry-run
 *   SUPABASE_DB_PASSWORD='...' node fix_rls_update_policy.mjs --apply
 *
 *   --dry-run  runs everything inside a transaction and ROLLS BACK, so you
 *              see exactly what would change without changing it.
 *   --apply    commits.
 *
 * Neither mode touches any scouting data. Only policies.
 */

import pg from 'pg';

const REF = process.env.SUPABASE_PROJECT_REF || 'zrgralboiwmbunmsrehz';
const PW = process.env.SUPABASE_DB_PASSWORD || '';
const HOST = process.env.SUPABASE_DB_HOST || 'aws-1-us-east-2.pooler.supabase.com';

const APPLY = process.argv.includes('--apply');
const DRY = process.argv.includes('--dry-run');

if (!APPLY && !DRY) {
  console.error('Choose a mode:\n  --dry-run   show the change and roll back\n  --apply     commit the change');
  process.exit(2);
}
if (!PW && !process.argv[2]?.startsWith('postgres')) {
  console.error("Set SUPABASE_DB_PASSWORD.  SUPABASE_DB_PASSWORD='...' node fix_rls_update_policy.mjs --dry-run");
  process.exit(2);
}

const conn = `postgresql://postgres.${REF}:${encodeURIComponent(PW)}@${HOST}:5432/postgres`;
const client = new pg.Client({ connectionString: conn, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15_000 });

const POLICY_TO_DROP = 'Allow updates for service role';
const NEW_POLICY = 'mentors can update reports';

const showPolicies = async (label) => {
  const { rows } = await client.query(
    `SELECT policyname, cmd, roles::text, qual, with_check
       FROM pg_policies
      WHERE schemaname='public' AND tablename='scouting_reports'
      ORDER BY cmd, policyname`
  );
  console.log(`\n--- UPDATE policies on scouting_reports (${label}) ---`);
  const upd = rows.filter((r) => r.cmd === 'UPDATE' || r.cmd === 'ALL');
  if (!upd.length) console.log('   (none)');
  for (const r of upd) {
    console.log(`   ${r.policyname}`);
    console.log(`      roles  ${r.roles}`);
    console.log(`      USING  ${r.qual}`);
    console.log(`      CHECK  ${r.with_check}`);
  }
  console.log(`   (${rows.length} policies total on this table)`);
};

await client.connect();
console.log(`Connected to ${REF} via ${HOST}`);
console.log(APPLY ? 'MODE: --apply  (changes will be COMMITTED)' : 'MODE: --dry-run (changes will be ROLLED BACK)');

// Report whether the views run with the caller's privileges. If a view is not
// security_invoker it executes as its owner, and base-table RLS may not apply
// to writes made through it.
const { rows: views } = await client.query(
  `SELECT c.relname,
          COALESCE(
            (SELECT option_value FROM pg_options_to_table(c.reloptions)
              WHERE option_name = 'security_invoker'), 'false') AS security_invoker
     FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname='public' AND c.relkind='v' ORDER BY c.relname`
);
console.log('\n--- view security_invoker (affects whether writes through a view respect RLS) ---');
for (const v of views) console.log(`   ${v.relname.padEnd(16)} security_invoker=${v.security_invoker}`);

await showPolicies('BEFORE');

await client.query('BEGIN');
try {
  await client.query(`DROP POLICY IF EXISTS "${POLICY_TO_DROP}" ON public.scouting_reports`);
  await client.query(`DROP POLICY IF EXISTS "${NEW_POLICY}" ON public.scouting_reports`);
  await client.query(`
    CREATE POLICY "${NEW_POLICY}" ON public.scouting_reports
        FOR UPDATE TO authenticated
        USING      (COALESCE(auth.jwt() -> 'app_metadata' -> 'roles', '[]'::jsonb) ? 'mentor')
        WITH CHECK (COALESCE(auth.jwt() -> 'app_metadata' -> 'roles', '[]'::jsonb) ? 'mentor')`);

  await showPolicies('AFTER');

  if (APPLY) {
    await client.query('COMMIT');
    console.log('\nCOMMITTED. The anonymous UPDATE path is closed.');
  } else {
    await client.query('ROLLBACK');
    console.log('\nROLLED BACK. Nothing changed. Re-run with --apply to commit.');
  }
} catch (e) {
  await client.query('ROLLBACK');
  console.error('\nFAILED, rolled back:', e.message);
  await client.end();
  process.exit(1);
}

await client.end();

console.log(`
Next: verify from the outside with the publishable key.

  curl -s -i -X PATCH \
    "https://${REF}.supabase.co/rest/v1/scouting_reports?id=eq.985" \
    -H "apikey: <publishable>" -H "Authorization: Bearer <publishable>" \
    -H "Content-Type: application/json" -H "Prefer: return=representation" \
    -d '{"pit_comments":"rls probe"}'

  BEFORE the fix: the row comes back in the response, modified.
  AFTER  the fix: []  and HTTP 200/204  <-- what you want to see

IMPORTANT -- do NOT expect a 403. A restrictive USING clause makes
non-matching rows INVISIBLE to the UPDATE, so the statement affects zero
rows and succeeds silently. 42501 only appears when WITH CHECK rejects a row
you were already allowed to touch. An empty result IS the refusal.

Sanity check that the row is still readable, which proves the empty result
came from RLS on UPDATE and not from the row being missing:

  curl -s "https://${REF}.supabase.co/rest/v1/scouting_reports?id=eq.985&select=id,pit_comments" \
    -H "apikey: <publishable>" -H "Authorization: Bearer <publishable>"

Then confirm a mentor can still edit a pit report in the app: Robot Data ->
pencil icon -> change a field -> Save.
`);
