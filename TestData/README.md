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
├── README.md              <- you are here
├── export_supabase.mjs    <- the script that produced this; re-runnable
└── 2026/
    ├── manifest.json      <- row counts + column lists for every table
    ├── json/              <- one .json array per table
    └── csv/               <- the same data as .csv, for Excel / Sheets
```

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
| `profiles` | **0** | *Not exported* — see "What's Missing" |
| `comments` | **0** | *Not exported* — see "What's Missing" |
| `point_wagers` | **0** | *Not exported* — see "What's Missing" |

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

## What's Missing, and Why

Three tables came back empty. They are protected by Row Level Security, and the export
ran with the app's **publishable (anon) key**, which by design cannot read them:

- `profiles` — usernames, points, team numbers, role assignments
- `comments`
- `point_wagers`

This is RLS working correctly, not a bug. To include them you need the project's
**secret key**, which is a mentor-level credential and is deliberately not in this repo.

**To complete the export** (mentor task — see step 6 of
`Guides/SERVICE_ACCOUNT_TRANSFER_GUIDE.md`):

```bash
cd TestData
SUPABASE_SECRET_KEY=sb_secret_... node export_supabase.mjs
```

The script overwrites the existing files and updates `manifest.json`. Everything already
exported will come back identical; the three empty tables will fill in.

> **Before you do:** `profiles` contains student names and team numbers, and `push_tokens`
> contains device push tokens. This repo is private, which is why the data is stored raw.
> If the repo is ever made public — for a portfolio, a Chairman's submission, or an
> open-source release — **these files must be scrubbed first.** `export_supabase.mjs` is
> easy to extend with a pseudonymization pass if that day comes.

---

## Known Quirks in This Data

This is real production data, warts and all. That is what makes it useful for testing —
but you should know what you're looking at. Each of these is written up properly in
[`SUGGESTED_IMPROVEMENTS_FOR_2027.md`](../SUGGESTED_IMPROVEMENTS_FOR_2027.md).

| What you'll see | Why | Write-up |
|---|---|---|
| 14 pit reports have non-zero `auto_fuel_scored`, and `match_number` values like `123` and `64` | Pit submission spread the whole match context into the insert | Item 3 |
| Every pit report has `driver_rating = 1` | Hardcoded in `PitScouting.tsx:519` | Item 3 |
| 111 rows in `in_progress_reports`, none ever cleaned up | The cleanup code targeted a table that doesn't exist | Item 2 |
| Scouters named `test`, `scout`, `spral`, `yuHas`; a `Scrimmage` regional | Test data in the production database | Item 37 |
| Names like `Sophia`, `Sophia K`, `Sophia B`, `Brianna`, `briannazzzz09` | No enforced username uniqueness | Item 18 |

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

This is the point. The pure functions listed in item 31 of the improvements document —
`computeAllianceAvg`, `getMultiplier`, `computeClimbStats` — can all be tested against
real reports instead of made-up numbers. 1,594 rows is enough to find edge cases you
would never think to invent: teams with one match scouted, matches with a missing robot,
climb attempts with contradictory flags.

### Seeding a 2027 development database

`scouting_reports` is the only table you need to load; recreate `match_reports` and
`pit_reports` as views over it. The 2027 schema will have different scoring columns, so
expect to map or drop the game-specific fields — which is itself a useful exercise in
seeing how tightly the 2026 schema was coupled to the 2026 game (item 11).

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
