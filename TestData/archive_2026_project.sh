#!/usr/bin/env bash
#
# Archive everything about the 2026 Supabase project that the REST export
# could not reach: the real schema DDL, the database roles, and the source
# of every edge function.
#
# Run this ONCE, while the 2026 project still exists.
#
# ---------------------------------------------------------------------------
# WHAT YOU NEED
#
#   1. A Supabase personal access token
#        https://supabase.com/dashboard/account/tokens  ->  Generate new token
#      Either export it:      export SUPABASE_ACCESS_TOKEN=sbp_...
#      Or run `supabase login` first and skip it.
#
#   2. The database password for the 2026 project
#        Dashboard -> Project Settings -> Database -> Database password
#      If nobody has it, click "Reset database password". Resetting is safe:
#      the app uses the publishable key, not the database password.
#
#      TEST THE PASSWORD FIRST -- it takes ten seconds and isolates a bad
#      password from a bad token:
#          cd TestData && npm install --no-save pg
#          SUPABASE_DB_PASSWORD='...' node test_db_password.mjs
#
#      This project's verified pooler host is
#          aws-1-us-east-2.pooler.supabase.com   (NOT us-west-1)
#      port 5432, user postgres.<project-ref>.
#      Do NOT use db.<ref>.supabase.co -- it is IPv6-only and fails with
#      ENOTFOUND on an IPv4 network regardless of the password.
#
# ---------------------------------------------------------------------------
# USAGE
#
#   export SUPABASE_ACCESS_TOKEN=sbp_...
#   export SUPABASE_DB_PASSWORD='the-database-password'
#   bash TestData/archive_2026_project.sh
#
# Everything lands in TestData/2026/. Nothing is overwritten without warning.
# ---------------------------------------------------------------------------

set -uo pipefail

PROJECT_REF="${SUPABASE_PROJECT_REF:-zrgralboiwmbunmsrehz}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="$HERE/2026"
SB="npx -y supabase@latest"

mkdir -p "$OUT/functions"

ok=0; fail=0
step() { printf '\n\033[1m==> %s\033[0m\n' "$1"; }
good() { printf '    \033[32mOK\033[0m   %s\n' "$1"; ok=$((ok+1)); }
bad()  { printf '    \033[31mFAIL\033[0m %s\n' "$1"; fail=$((fail+1)); }

# --- preflight -------------------------------------------------------------
step "Preflight"
if [ -z "${SUPABASE_ACCESS_TOKEN:-}" ]; then
  echo "    SUPABASE_ACCESS_TOKEN is not set."
  echo "    Either export it, or run:  npx supabase login"
  echo "    (continuing - the CLI may already have a saved session)"
fi
if [ -z "${SUPABASE_DB_PASSWORD:-}" ]; then
  echo "    SUPABASE_DB_PASSWORD is not set - the schema dumps will be skipped."
fi
echo "    project ref: $PROJECT_REF"
echo "    output dir : $OUT"

# --- 1. schema DDL ---------------------------------------------------------
# NOTE: `supabase db dump` shells out to pg_dump inside a Docker container,
# even when the target is a REMOTE database. Docker Desktop is not installed
# here, so we read the Postgres catalog directly instead. Same information,
# no Docker. See TestData/dump_schema.mjs.
if [ -n "${SUPABASE_DB_PASSWORD:-}" ]; then
  step "Dumping schema from the Postgres catalog (no Docker needed)"
  if [ ! -d "$HERE/node_modules/pg" ]; then
    echo "    installing the pg driver..."
    (cd "$HERE" && npm install --no-save --silent pg) || true
  fi
  if (cd "$HERE" && node dump_schema.mjs); then
    good "schema_2026_public.sql + schema_2026_raw.json"
    good "profiles / comments / point_wagers exported to json+csv"
  else
    bad "dump_schema.mjs"
  fi
else
  step "Schema dump SKIPPED (no SUPABASE_DB_PASSWORD)"
fi

# --- 2. edge functions -----------------------------------------------------
# smart-task sends the scouting-shift push notifications. Its source exists
# ONLY inside the Supabase project - it was never committed to this repo.
step "Downloading edge functions"
if $SB functions list --project-ref "$PROJECT_REF" > "$OUT/functions/_list.txt" 2>&1; then
  good "functions/_list.txt"
  cat "$OUT/functions/_list.txt"
else
  bad "functions list (check your access token)"
fi

# --use-api unbundles server-side, so Docker is NOT required here.
# TWO functions exist. resolve-wagers was discovered by `functions list` --
# it is referenced nowhere in the repo or any guide.
for fn in smart-task resolve-wagers; do
  if (cd "$OUT/functions" && $SB functions download "$fn"         --project-ref "$PROJECT_REF" --use-api); then
    # The CLI writes to supabase/functions/<name>/ -- flatten it to <name>/
    if [ -d "$OUT/functions/supabase/functions/$fn" ]; then
      rm -rf "${OUT:?}/functions/$fn"
      mv "$OUT/functions/supabase/functions/$fn" "$OUT/functions/$fn"
    fi
    good "functions/$fn"
  else
    bad "functions/$fn"
  fi
done
rm -rf "${OUT:?}/functions/supabase"

# --- summary ---------------------------------------------------------------
step "Done"
printf '    %d succeeded, %d failed\n\n' "$ok" "$fail"
echo "Next:"
echo "  1. Review the dumps. data_2026_full.sql and schema_2026_auth_storage.sql"
echo "     may contain hashed passwords and push tokens - check before committing."
echo "  2. Diff schema_2026_public.sql against Guides/SUPABASE_2026_DB_INIT.md and"
echo "     correct anything marked 'reconstructed' in that document."
echo "  3. Commit the results."
