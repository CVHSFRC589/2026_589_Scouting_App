# 2026 Season Test Data

A snapshot of the production Supabase database from the 2026 REBUILT season, kept in
the repo so the 2027 team has real data to develop and test against without needing a
live database connection or a competition.

**Exported:** August 30, 2026
**Source project:** `zrgralboiwmbunmsrehz` (2026 production)
**Method:** Supabase REST (PostgREST) via `export_supabase.mjs`

---

## What's Here

```
TestData/
├── README.md                  <- you are here
├── export_supabase.mjs        <- produced the data below; re-runnable
├── test_db_password.mjs       <- checks a DB password in ~10s, changes nothing
├── archive_2026_project.sh    <- NOT YET RUN. Grabs the schema DDL and the
│                                 edge function source. See below.
└── 2026/
    ├── manifest.json          <- row counts + column lists for every table
    ├── json/                  <- one .json array per table
    └── csv/                   <- the same data as .csv, for Excel / Sheets
```

> ## ✅ Archive complete — captured 2026-08-30
>
> Everything that existed only inside the Supabase project is now in this repo:
>
> | | |
> |---|---|
> | `2026/schema_2026_public.sql` | The real schema, read from `pg_catalog`: 7 tables, 3 views, 14 functions, 4 triggers, 22 RLS policies, constraints, indexes, grants, buckets, **and pg_cron schedules** |
> | `2026/schema_2026_raw.json` | The same catalog rows unformatted, for diffing |
> | `2026/functions/smart-task/` | Push notifications via Expo |
> | `2026/functions/resolve-wagers/` | Settles wagers from TBA results — **nobody knew this existed** until `functions list` reported it |
> | `2026/json/` + `csv/` | All ten tables, including the three RLS-protected ones |
>
> `schema_2026_public.sql` is now the **authority** on the 2026 schema.
> `Guides/SUPABASE_2026_DB_INIT.md` is the annotated, runnable version of it.
>
> **Re-run `archive_2026_project.sh` once more** to pick up the pg_cron schedules,
> added after the first capture. They are the only record of what runs on a timer —
> almost certainly the job that invokes `resolve-wagers`.
>
> Three things surfaced in the capture that are not in any source file — see items 6
> and 7 of [`SUGGESTED_IMPROVEMENTS_FOR_2027.md`](../Guides/Good _for_2027_Seeason/SUGGESTED_IMPROVEMENTS_FOR_2027.md):
> a CHECK constraint that will reject every 2027 event code, an RLS policy that lets
> anyone update any report, and a points-awarding trigger that matches scouters by
> username string.

Every table is exported twice — JSON for code, CSV for opening in a spreadsheet. Both
contain identical data.

---

## What's In It

| Table | Rows | What it is |
|---|---:|---|
| `scouting_reports` | **1,594** | The base table. Every match and pit report from the season. |
| `match_reports` | 1,346 | A **view** over `scouting_reports` where `report_type = 'match'` |
| `pit_reports` | 248 | A **view** over `scouting_reports` where `report_type = 'pit'` |
| `teams` | 249 | Per-team aggregates, maintained server-side |
| `in_progress_reports` | 111 | Partially-started reports (see note below) |
| `robot_comments` | 46 | Free-text notes on individual robots |
| `push_tokens` | 45 | Expo push notification tokens |
| `comments` | **804** | Match comments, auto-copied from `scouting_reports` by a trigger, plus manual entries |
| `profiles` | 55 | One per account: username, team number, points |
| `point_wagers` | 117 | The scouter prediction game, all resolved won/lost |

Note that `1,346 + 248 = 1,594` exactly. `match_reports` and `pit_reports` are views,
not separate tables — every row in them also appears in `scouting_reports`. If you're
loading this data into a fresh database, **load `scouting_reports` only** and recreate
the two views.

### Events covered

| Event code | Reports | Event |
|---|---:|---|
| `2026cascmp` | 603 | SoCal District Championship |
| `2026caasv` | 439 | Aerospace District Competition |
| `2026caven` | 313 | Ventura District Competition |
| `2026cur` | 148 | FIRST Championship, Curie Division |
| `Demo` | 88 | Demo mode |
| `Scrimmage` | 3 | Preseason scrimmage |

45 distinct scouters contributed.

---

## How the Three Protected Tables Were Obtained

`profiles`, `comments` and `point_wagers` are protected by Row Level Security, so the
REST export using the app's **publishable key** correctly returned nothing for them.
They were captured later by `dump_schema.mjs`, which connects as the database user and
is not subject to RLS.

That is RLS working exactly as designed — the anon key genuinely cannot read them.

> **Before you do:** `profiles` contains student names and team numbers, and `push_tokens`
> contains device push tokens. This repo is private, which is why the data is stored raw.
> If the repo is ever made public — for a portfolio, a Chairman's submission, or an
> open-source release — **these files must be scrubbed first.** `export_supabase.mjs` is
> easy to extend with a pseudonymization pass if that day comes.

---

## Known Quirks in This Data

This is real production data, warts and all. That is what makes it useful for testing —
but you should know what you're looking at. Each of these is written up properly in
[`SUGGESTED_IMPROVEMENTS_FOR_2027.md`](../Guides/Good _for_2027_Seeason/SUGGESTED_IMPROVEMENTS_FOR_2027.md).

| What you'll see | Why | Write-up |
|---|---|---|
| 14 pit reports have non-zero `auto_fuel_scored`, and `match_number` values like `123` and `64` | Pit submission spread the whole match context into the insert | Item 3 |
| Every pit report has `driver_rating = 1` | Hardcoded in `PitScouting.tsx:519` | Item 3 |
| 111 rows in `in_progress_reports`, none ever cleaned up | The cleanup code targeted a table that doesn't exist | Item 2 |
| Scouters named `test`, `scout`, `spral`, `yuHas`; a `Scrimmage` regional | Test data in the production database | Item 39 |
| Names like `Sophia`, `Sophia K`, `Sophia B`, `Brianna`, `briannazzzz09` | No enforced username uniqueness | Item 20 |

**One thing that is *not* wrong:** we recomputed `teams.matches_scouted` and
`teams.avg_driver_rating` from the raw reports for all 34 teams at `2026caasv` and got an
exact match. The server-side aggregation correctly excludes pit reports from match
averages. The dirty rows above never corrupted a leaderboard.

---

## Using It

### Quick look in a spreadsheet

Open anything in `2026/csv/`. `scouting_reports.csv` is the interesting one.

### In code

```js
const reports = require('./TestData/2026/json/scouting_reports.json');

const matches = reports.filter(r => r.report_type === 'match');
const venturaOnly = matches.filter(r => r.regional_code === '2026caven');
```

### As test fixtures

This is the point. The pure functions listed in item 33 of the improvements document —
`computeAllianceAvg`, `getMultiplier`, `computeClimbStats` — can all be tested against
real reports instead of made-up numbers. 1,594 rows is enough to find edge cases you
would never think to invent: teams with one match scouted, matches with a missing robot,
climb attempts with contradictory flags.

### Seeding a 2027 development database

`scouting_reports` is the only table you need to load; recreate `match_reports` and
`pit_reports` as views over it. The 2027 schema will have different scoring columns, so
expect to map or drop the game-specific fields — which is itself a useful exercise in
seeing how tightly the 2026 schema was coupled to the 2026 game (item 13).

---

## Re-running the Export

```bash
cd TestData
node export_supabase.mjs
```

Environment variables it understands:

| Variable | Default |
|---|---|
| `SUPABASE_URL` | the 2026 production URL |
| `SUPABASE_SECRET_KEY` | *(none)* — set this for a complete export |
| `SUPABASE_PUBLISHABLE_KEY` | the 2026 publishable key |

The script paginates 1,000 rows at a time, so it works regardless of table size, and it
writes `manifest.json` with row counts and column lists so you can diff two exports.

**Heads up:** once the Supabase project moves to the Falkon Robotics organization
account, the URL and keys in the script's defaults will be stale. Pass `SUPABASE_URL`
explicitly, or update the defaults, whichever the team prefers.

---

## Finishing the Archive

🔴 **Mentor task. About five minutes. Do it before the account migration.**

`archive_2026_project.sh` pulls the two things the REST export cannot reach: the real
schema DDL and the edge function source.

### 1. Get a Supabase access token

<https://supabase.com/dashboard/account/tokens> → **Generate new token** → name it
`archive-2026` → copy it. It starts with `sbp_`.

### 2. Get the database password

Dashboard → **Project Settings** → **Database** → *Database password*.

If nobody has it, click **Reset database password**. **Resetting is safe** — the app
authenticates with the publishable key, not this password, so nothing in production
breaks.

> **Note:** the password was reset on 2026-08-30. Any value you find written down from
> before that date is stale. These scripts all read it from `SUPABASE_DB_PASSWORD` at
> run time and none of them store it, so nothing needs updating — just use the current
> one.

### 3. Test the password first — ten seconds

Don't find out the password is wrong halfway through a dump. `test_db_password.mjs`
opens a real Postgres connection, runs a few read-only counts, and changes nothing. It
does **not** need the access token, so it isolates "is the password right" from "is the
token right."

```bash
cd TestData
npm install --no-save pg          # once
SUPABASE_DB_PASSWORD='...' node test_db_password.mjs
```

What it tells you:

| Output | Means |
|---|---|
| `CONNECTED` + a table of counts | Password is good. Go to step 4. |
| `WRONG PASSWORD` | You reached the right server. The password is wrong — reset it (step 2). |
| `not this region` | Right password possibly, wrong host. Paste the URI from **Dashboard → Connect → Session pooler** as an argument. |
| `DNS` / `NETWORK UNREACHABLE` | You're pointed at the IPv6-only direct host — see below. |

> **Connection details for this project, verified by probing:**
>
> | | |
> |---|---|
> | Host | `aws-1-us-east-2.pooler.supabase.com` — **not** us-west-1 |
> | Port | `5432` (session pooler; 6543 is the transaction pooler and won't work for `pg_dump`) |
> | User | `postgres.zrgralboiwmbunmsrehz` — the project ref is part of the username |
> | Database | `postgres` |
>
> **Do not use `db.zrgralboiwmbunmsrehz.supabase.co`.** That host has an AAAA record
> and no A record — it is IPv6-only, and on an IPv4 network it fails with `ENOTFOUND`
> regardless of whether your password is correct. That failure looks exactly like a bad
> password if you don't know to expect it.

### 4. Run the archive

```bash
export SUPABASE_ACCESS_TOKEN='sbp_...'
export SUPABASE_DB_PASSWORD='...'
bash TestData/archive_2026_project.sh
```

Paste the values into the terminal. Don't put them in a file, and don't commit them.

### 5. What you'll get

| File | Contents | Commit it? |
|---|---|---|
| `2026/schema_2026_public.sql` | Every table, view, function, trigger and RLS policy | ✅ Yes — this is the prize |
| `2026/roles_2026.sql` | Database roles | ✅ Yes |
| `2026/functions/smart-task/` | The push-notification edge function source | ✅ Yes |
| `2026/schema_2026_auth_storage.sql` | Auth and storage schema | ⚠️ Review first |
| `2026/data_2026_full.sql` | Full data dump **including `profiles`** | ⚠️ **Review first** — contains user rows and push tokens |

**Look at the last two before committing them.** A full data dump can include hashed
passwords and device tokens. If in doubt, keep them off the repo and store them
wherever the team keeps its backups.

### 6. Then reconcile

Diff `schema_2026_public.sql` against
[`../Guides/SUPABASE_2026_DB_INIT.md`](../Guides/SUPABASE_2026_DB_INIT.md) and correct
anything that document marks as *reconstructed*. The tables and the `teams` aggregate
math are already verified exact; what the dump settles is the RLS policy wording, the
RPC bodies, and the `DEFAULT` clauses.

### If it fails

| Error | Fix |
|---|---|
| `Access token not provided` | `SUPABASE_ACCESS_TOKEN` not exported, or run `npx supabase login` |
| `failed to connect` / timeout | This network is IPv4-only and Supabase's direct host is IPv6-only. `--project-ref` routes through the IPv4 pooler, which is why the script uses it rather than `--db-url`. |
| `Docker not running` on the function download | The script already passes `--use-api` to avoid Docker. If you removed that flag, put it back. |
| Wrong password | Reset it in the dashboard — safe, see step 2 |
