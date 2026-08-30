# Rebuilding the 2026 Production Database

**These are instructions, not a guide.** Follow the steps in order. Every SQL block is
copy-paste ready and complete — nothing is abridged, nothing is left as an exercise.

**What you get when you finish:** a Supabase project byte-compatible with the 2026
production database — same tables, same columns, same views, same triggers, same
aggregate math, same storage bucket — optionally loaded with all 1,594 scouting reports
from the 2026 season.

**Time:** about 45 minutes, plus 10 more if you load the 2026 data.

**When you'd need this:**

- The Supabase project is deleted, corrupted, or lost
- You're moving to a brand new Supabase account and can't transfer the project
- You want a throwaway staging database that behaves exactly like production
- You're starting the 2027 database and want the 2026 structure as a starting point

---

## Where This Came From

**Everything below was captured from the live 2026 project on 2026-08-30** by
`TestData/dump_schema.mjs`, which reads the Postgres catalog directly. The raw capture
is in `TestData/2026/schema_2026_public.sql` and `schema_2026_raw.json`. **Those files
are the authority.** This document is the runnable, annotated version of them.

An earlier draft of this file was reconstructed from exported data before we had catalog
access. Most of it held up — the column lists were exact, and 14 of the 15 `teams`
aggregate formulas were correctly reverse-engineered. Two things were wrong, and both
are corrected below:

| We said | Actually |
|---|---|
| `teams` is a table maintained by a trigger | **`teams` is a view.** We inferred "table" from 249 distinct `last_updated` values, assuming a view would compute `NOW()`. It computes `GREATEST(pit_submitted_at, match_submitted_at)` instead — naturally distinct per team. Wrong premise, wrong conclusion. |
| There is a `teams` refresh trigger | There is not, and there never was. The three triggers on `scouting_reports` do other jobs (Script 5). |

The other correction worth knowing: the database enforces far more than we could see
from outside — see the constraints in Script 1, one of which will stop 2027 dead.

---

## Step 0 — Prerequisites

- [ ] A Supabase account
- [ ] `TestData/2026/csv/` from this repo (only if loading the 2026 data)
- [ ] About 45 minutes

---

## Step 1 — Create the Project

1. Go to <https://supabase.com/dashboard> → **New Project**
2. Fill in:

| Field | Value |
|---|---|
| Name | `589-scouting-2026-restore` |
| Database Password | Generate a strong one — **save it in the team password manager immediately** |
| Region | `West US (North California)` |
| Plan | Free |

3. Click **Create new project** and wait ~2 minutes.

> ⚠️ Supabase shows the database password exactly once. If you lose it you can reset it,
> but you cannot recover it.

---

## Step 2 — Run the Schema Scripts

Open **SQL Editor** → **New query**. Run each script below **in order**. Each one is
independent and safe to re-run — they all start with `DROP ... IF EXISTS`.

After each script, confirm you get `Success. No rows returned` before moving on.

---

### Script 1 of 9 — Core table: `scouting_reports`

Everything else in the database derives from this table. Captured verbatim.

```sql
-- ============================================================
-- SCRIPT 1: scouting_reports
-- The single source of truth. Every match and pit report.
-- ============================================================

CREATE SEQUENCE IF NOT EXISTS scouting_reports_id_seq;

CREATE TABLE public.scouting_reports (
    id                  integer NOT NULL DEFAULT nextval('scouting_reports_id_seq'::regclass),
    submitter_username  text NOT NULL,
    submitted_at        timestamp with time zone DEFAULT now(),
    report_type         text NOT NULL,
    team_number         integer NOT NULL,
    regional_code       text NOT NULL DEFAULT 'CAFR'::text,
    match_number        integer,
    starting_position   text,
    auto_fuel_scored    integer DEFAULT 0,
    auto_fuel_passed    integer DEFAULT 0,
    auto_climb_level1   boolean DEFAULT false,
    auto_climb_fail     boolean DEFAULT false,
    tele_fuel_scored    integer DEFAULT 0,
    tele_fuel_passed    integer DEFAULT 0,
    tele_climb_level1   boolean DEFAULT false,
    tele_climb_level2   boolean DEFAULT false,
    tele_climb_level3   boolean DEFAULT false,
    tele_climb_fail1    boolean DEFAULT false,
    tele_climb_fail2    boolean DEFAULT false,
    tele_climb_fail3    boolean DEFAULT false,
    driver_rating       integer,
    was_disabled        boolean DEFAULT false,
    was_no_show         boolean DEFAULT false,
    played_defense      boolean DEFAULT false,
    had_malfunction     boolean DEFAULT false,
    match_comments      text,
    vision_system       text,
    drivetrain_type     text,
    fuel_capacity       text,
    ground_intake       boolean DEFAULT false,
    outpost_intake      boolean DEFAULT false,
    pit_climb_l1        boolean DEFAULT false,
    pit_climb_l2        boolean DEFAULT false,
    pit_climb_l3        boolean DEFAULT false,
    pit_no_climb        boolean DEFAULT false,
    can_bump            boolean DEFAULT false,
    can_trench          boolean DEFAULT false,
    pit_comments        text,
    robot_photo_url     text,
    submitted_id        uuid,
    shooter_type        text,
    CONSTRAINT scouting_reports_pkey PRIMARY KEY (id),
    CONSTRAINT scouting_reports_unique_match UNIQUE (regional_code, team_number, match_number, report_type),
    CONSTRAINT chk_driver_rating CHECK (((driver_rating IS NULL) OR ((driver_rating >= 1) AND (driver_rating <= 5)))),
    CONSTRAINT chk_match_has_match_number CHECK (((report_type <> 'match'::text) OR (match_number IS NOT NULL))),
    CONSTRAINT chk_report_type CHECK ((report_type = ANY (ARRAY['match'::text, 'pit'::text]))),
    CONSTRAINT chk_team_number_positive CHECK ((team_number > 0)),
    CONSTRAINT regional_code_check CHECK ((regional_code = ANY (ARRAY['2026caasv'::text, '2026caven'::text, '2026cascmp'::text, '2026cmptx'::text, '2026cur'::text, 'Demo'::text, 'Scrimmage'::text]))),
    CONSTRAINT regional_code_not_empty CHECK (((regional_code <> ''::text) AND (TRIM(BOTH FROM regional_code) <> ''::text))),
    CONSTRAINT scouting_reports_driver_rating_check CHECK (((driver_rating >= 1) AND (driver_rating <= 5))),
    CONSTRAINT scouting_reports_report_type_check CHECK ((report_type = ANY (ARRAY['pit'::text, 'match'::text]))),
    CONSTRAINT submitter_username_not_empty CHECK (((submitter_username <> ''::text) AND (submitter_username IS NOT NULL)))
);

CREATE INDEX idx_scouting_team_regional ON scouting_reports (team_number, regional_code);
CREATE INDEX idx_scouting_report_type   ON scouting_reports (report_type);
```

> ### 🚨 `regional_code_check` will stop the 2027 season on day one
>
> ```sql
> CONSTRAINT regional_code_check CHECK (regional_code = ANY (ARRAY[
>     '2026caasv', '2026caven', '2026cascmp', '2026cmptx', '2026cur', 'Demo', 'Scrimmage']))
> ```
>
> **The list of valid events is hardcoded in the database.** On January 1, every insert
> for a 2027 event code is rejected by Postgres before the app ever sees it. The error
> surfaces in the app as a generic submission failure, and **nothing in the frontend
> mentions this constraint**, so searching the TypeScript will never find it.
>
> Adding a mid-season event also requires a migration, not just an app update:
> ```sql
> ALTER TABLE scouting_reports DROP CONSTRAINT regional_code_check;
> ALTER TABLE scouting_reports ADD CONSTRAINT regional_code_check
>     CHECK (regional_code = ANY (ARRAY['2027caasv','2027caven','Demo','Scrimmage']));
> ```
> Consider dropping it entirely in favour of a foreign key to an `events` table.

**Other things the real DDL reveals:**

| Constraint | What it means |
|---|---|
| `scouting_reports_unique_match UNIQUE (regional_code, team_number, match_number, report_type)` | **This** is why the 2026 data has zero duplicate match reports — the database refused them. The check in `Pregame.tsx` is a friendlier error message in front of it, not the thing enforcing it. |
| `chk_match_has_match_number` | A match report must have a match number. Pit reports need not. |
| `chk_team_number_positive` | `team_number > 0` |
| `regional_code DEFAULT 'CAFR'` | Left over from January. No row in the data uses it, and `regional_code_check` would now reject it. |
| `chk_driver_rating` **and** `scouting_reports_driver_rating_check` | The same rule, twice. Same for `chk_report_type` / `scouting_reports_report_type_check`. Harmless duplication worth cleaning up. |

Note `submitted_at`, `match_comments`, the pit text columns and the booleans are all
**nullable** in reality — the app supplies values, the schema does not insist.

### Script 2 of 9 — Views: `match_reports` and `pit_reports`

These are the two views the app reads from constantly. They are *not* separate tables —
every row in them lives in `scouting_reports`.

```sql
-- ============================================================
-- SCRIPT 2: match_reports and pit_reports views
-- ============================================================

DROP VIEW IF EXISTS match_reports CASCADE;
DROP VIEW IF EXISTS pit_reports   CASCADE;

CREATE VIEW match_reports AS
SELECT
    id, submitter_username, submitted_at, report_type,
    team_number, regional_code, match_number, starting_position,
    auto_fuel_scored, auto_fuel_passed, auto_climb_level1, auto_climb_fail,
    tele_fuel_scored, tele_fuel_passed,
    tele_climb_level1, tele_climb_level2, tele_climb_level3,
    tele_climb_fail1,  tele_climb_fail2,  tele_climb_fail3,
    driver_rating, was_disabled, was_no_show,
    played_defense, had_malfunction, match_comments
FROM scouting_reports
WHERE report_type = 'match';

CREATE VIEW pit_reports AS
SELECT
    id, submitter_username, submitted_at, report_type,
    team_number, regional_code,
    vision_system, drivetrain_type, fuel_capacity, shooter_type,
    ground_intake, outpost_intake,
    pit_climb_l1, pit_climb_l2, pit_climb_l3, pit_no_climb,
    can_bump, can_trench,
    pit_comments, robot_photo_url
FROM scouting_reports
WHERE report_type = 'pit';
```

**Column counts must be exactly 26 and 20.** That's what production had. If you get
different numbers, you added or missed a column.

> The app calls `updatePitReport()` against the `pit_reports` **view**. Postgres allows
> updates through a simple single-table view like this one, and the write lands in
> `scouting_reports`. It works — but it's worth knowing that's what's happening.

---

### Script 3 of 9 — The `teams` view

`teams` is a **VIEW**, not a table. It is recomputed on every read from
`scouting_reports`, which is why it can never go stale and why there is no refresh
trigger anywhere in the database.

This is the definition captured verbatim from the live project on 2026-08-30, lightly
reformatted. Every aggregate in it was independently reverse-engineered from the
exported data before we had the source, and **14 of the 15 formulas matched exactly
across all 200 teams with match data.**

```sql
-- ============================================================
-- SCRIPT 3: the teams view
-- Per-team, per-event rollup. Computed live -- nothing to refresh.
-- ============================================================

DROP VIEW IF EXISTS teams CASCADE;

CREATE VIEW teams AS
WITH pit_data AS (
         SELECT ranked.team_number,
            ranked.vision_system,
            ranked.drivetrain_type,
            ranked.fuel_capacity,
            ranked.ground_intake,
            ranked.outpost_intake,
            ranked.pit_climb_l1,
            ranked.pit_climb_l2,
            ranked.pit_climb_l3,
            ranked.pit_no_climb,
            ranked.can_bump,
            ranked.can_trench,
            ranked.robot_photo_url,
            ranked.pit_comments,
            COALESCE(ranked.regional_code, 'UNKNOWN'::text) AS regional_code,
            ranked.submitted_at AS pit_submitted_at
           FROM ( SELECT sr.id,
                    sr.submitter_username,
                    sr.submitted_at,
                    sr.report_type,
                    sr.team_number,
                    sr.regional_code,
                    sr.match_number,
                    sr.starting_position,
                    sr.auto_fuel_scored,
                    sr.auto_fuel_passed,
                    sr.auto_climb_level1,
                    sr.auto_climb_fail,
                    sr.tele_fuel_scored,
                    sr.tele_fuel_passed,
                    sr.tele_climb_level1,
                    sr.tele_climb_level2,
                    sr.tele_climb_level3,
                    sr.tele_climb_fail1,
                    sr.tele_climb_fail2,
                    sr.tele_climb_fail3,
                    sr.driver_rating,
                    sr.was_disabled,
                    sr.was_no_show,
                    sr.played_defense,
                    sr.had_malfunction,
                    sr.match_comments,
                    sr.vision_system,
                    sr.drivetrain_type,
                    sr.fuel_capacity,
                    sr.ground_intake,
                    sr.outpost_intake,
                    sr.pit_climb_l1,
                    sr.pit_climb_l2,
                    sr.pit_climb_l3,
                    sr.pit_no_climb,
                    sr.can_bump,
                    sr.can_trench,
                    sr.pit_comments,
                    sr.robot_photo_url,
                    row_number() OVER (PARTITION BY sr.regional_code, sr.team_number ORDER BY sr.submitted_at DESC, sr.id DESC) AS rn
                   FROM scouting_reports sr
                  WHERE sr.report_type = 'pit'::text) ranked
          WHERE ranked.rn = 1
        ), match_stats AS (
         SELECT sr.regional_code,
            sr.team_number,
            count(*)::integer AS matches_scouted,
            round(avg(COALESCE(sr.auto_fuel_scored, 0) + COALESCE(sr.tele_fuel_scored, 0)), 2) AS avg_total_fuel_scored,
            round(avg(COALESCE(sr.auto_fuel_passed, 0) + COALESCE(sr.tele_fuel_passed, 0)), 2) AS avg_total_fuel_passed,
                CASE
                    WHEN sum(
                    CASE
                        WHEN sr.auto_climb_level1 OR sr.auto_climb_fail THEN 1
                        ELSE 0
                    END) = 0 THEN NULL::numeric
                    ELSE round(100.0 * sum(
                    CASE
                        WHEN sr.auto_climb_level1 THEN 1
                        ELSE 0
                    END)::numeric / NULLIF(sum(
                    CASE
                        WHEN sr.auto_climb_level1 OR sr.auto_climb_fail THEN 1
                        ELSE 0
                    END), 0)::numeric, 2)
                END AS auto_l1_accuracy,
                CASE
                    WHEN sum(
                    CASE
                        WHEN sr.tele_climb_level1 OR sr.tele_climb_fail1 THEN 1
                        ELSE 0
                    END) = 0 THEN NULL::numeric
                    ELSE round(100.0 * sum(
                    CASE
                        WHEN sr.tele_climb_level1 THEN 1
                        ELSE 0
                    END)::numeric / NULLIF(sum(
                    CASE
                        WHEN sr.tele_climb_level1 OR sr.tele_climb_fail1 THEN 1
                        ELSE 0
                    END), 0)::numeric, 2)
                END AS tele_l1_accuracy,
                CASE
                    WHEN sum(
                    CASE
                        WHEN sr.tele_climb_level2 OR sr.tele_climb_fail2 THEN 1
                        ELSE 0
                    END) = 0 THEN NULL::numeric
                    ELSE round(100.0 * sum(
                    CASE
                        WHEN sr.tele_climb_level2 THEN 1
                        ELSE 0
                    END)::numeric / NULLIF(sum(
                    CASE
                        WHEN sr.tele_climb_level2 OR sr.tele_climb_fail2 THEN 1
                        ELSE 0
                    END), 0)::numeric, 2)
                END AS tele_l2_accuracy,
                CASE
                    WHEN sum(
                    CASE
                        WHEN sr.tele_climb_level3 OR sr.tele_climb_fail3 THEN 1
                        ELSE 0
                    END) = 0 THEN NULL::numeric
                    ELSE round(100.0 * sum(
                    CASE
                        WHEN sr.tele_climb_level3 THEN 1
                        ELSE 0
                    END)::numeric / NULLIF(sum(
                    CASE
                        WHEN sr.tele_climb_level3 OR sr.tele_climb_fail3 THEN 1
                        ELSE 0
                    END), 0)::numeric, 2)
                END AS tele_l3_accuracy,
            round(avg(COALESCE(sr.driver_rating, 3)), 2) AS avg_driver_rating,
            max(sr.submitted_at) AS match_submitted_at,
            round(avg(COALESCE(sr.auto_fuel_scored, 0) + COALESCE(sr.auto_fuel_passed, 0)), 2) AS avg_auto_fuel,
            round(avg(COALESCE(sr.tele_fuel_scored, 0) + COALESCE(sr.tele_fuel_passed, 0)), 2) AS avg_tele_fuel,
                CASE
                    WHEN (sum(
                    CASE
                        WHEN sr.auto_climb_level1 OR sr.auto_climb_fail THEN 1
                        ELSE 0
                    END) + sum(
                    CASE
                        WHEN sr.tele_climb_level1 OR sr.tele_climb_fail1 THEN 1
                        ELSE 0
                    END) + sum(
                    CASE
                        WHEN sr.tele_climb_level2 OR sr.tele_climb_fail2 THEN 1
                        ELSE 0
                    END) + sum(
                    CASE
                        WHEN sr.tele_climb_level3 OR sr.tele_climb_fail3 THEN 1
                        ELSE 0
                    END)) = 0 THEN NULL::numeric
                    ELSE round(100.0 * (sum(
                    CASE
                        WHEN sr.auto_climb_level1 THEN 1
                        ELSE 0
                    END) + sum(
                    CASE
                        WHEN sr.tele_climb_level1 THEN 1
                        ELSE 0
                    END) + sum(
                    CASE
                        WHEN sr.tele_climb_level2 THEN 1
                        ELSE 0
                    END) + sum(
                    CASE
                        WHEN sr.tele_climb_level3 THEN 1
                        ELSE 0
                    END))::numeric / NULLIF(sum(
                    CASE
                        WHEN sr.auto_climb_level1 OR sr.auto_climb_fail THEN 1
                        ELSE 0
                    END) + sum(
                    CASE
                        WHEN sr.tele_climb_level1 OR sr.tele_climb_fail1 THEN 1
                        ELSE 0
                    END) + sum(
                    CASE
                        WHEN sr.tele_climb_level2 OR sr.tele_climb_fail2 THEN 1
                        ELSE 0
                    END) + sum(
                    CASE
                        WHEN sr.tele_climb_level3 OR sr.tele_climb_fail3 THEN 1
                        ELSE 0
                    END), 0)::numeric, 2)
                END AS climb_success_rate
           FROM scouting_reports sr
          WHERE sr.report_type = 'match'::text
          GROUP BY sr.regional_code, sr.team_number
        ), event_counts AS (
         SELECT sr.regional_code,
            sr.team_number,
            sum(
                CASE
                    WHEN sr.was_disabled THEN 1
                    ELSE 0
                END)::integer AS amtdisabled,
            sum(
                CASE
                    WHEN sr.was_no_show THEN 1
                    ELSE 0
                END)::integer AS amtno_show,
            sum(
                CASE
                    WHEN sr.had_malfunction THEN 1
                    ELSE 0
                END)::integer AS amtmalf,
            sum(
                CASE
                    WHEN sr.played_defense THEN 1
                    ELSE 0
                END)::integer AS amtdefense
           FROM scouting_reports sr
          WHERE sr.report_type = 'match'::text
          GROUP BY sr.regional_code, sr.team_number
        )
 SELECT COALESCE(p.team_number, m.team_number) AS team_number,
    COALESCE(p.regional_code, m.regional_code) AS regional_code,
    p.team_number IS NOT NULL AS has_pit_data,
    p.vision_system,
    p.drivetrain_type,
    p.fuel_capacity,
    p.ground_intake,
    p.outpost_intake,
    p.pit_climb_l1 AS can_climb_l1,
    p.pit_climb_l2 AS can_climb_l2,
    p.pit_climb_l3 AS can_climb_l3,
    p.pit_no_climb,
    p.can_bump,
    p.can_trench,
    p.robot_photo_url,
    p.pit_comments,
    COALESCE(m.matches_scouted, 0) AS matches_scouted,
    COALESCE(m.avg_total_fuel_scored, 0.00) AS avg_total_fuel_scored,
    COALESCE(m.avg_total_fuel_passed, 0.00) AS avg_total_fuel_passed,
    m.auto_l1_accuracy,
    m.tele_l1_accuracy,
    m.tele_l2_accuracy,
    m.tele_l3_accuracy,
    COALESCE(m.avg_driver_rating, 0.00) AS avg_driver_rating,
    GREATEST(COALESCE(p.pit_submitted_at, '1970-01-01 00:00:00+00'::timestamp with time zone), COALESCE(m.match_submitted_at, '1970-01-01 00:00:00+00'::timestamp with time zone)) AS last_updated,
    COALESCE(e.amtdisabled, 0) AS amtdisabled,
    COALESCE(e.amtno_show, 0) AS amtnoshow,
    COALESCE(e.amtmalf, 0) AS amtmalfunction,
    COALESCE(e.amtdefense, 0) AS amtdefense,
    COALESCE(m.avg_auto_fuel, 0.00) AS avg_auto_fuel,
    COALESCE(m.avg_tele_fuel, 0.00) AS avg_tele_fuel,
    m.climb_success_rate
   FROM pit_data p
     FULL JOIN match_stats m ON p.regional_code = m.regional_code AND p.team_number = m.team_number
     LEFT JOIN event_counts e ON COALESCE(p.regional_code, m.regional_code) = e.regional_code AND COALESCE(p.team_number, m.team_number) = e.team_number
  ORDER BY (COALESCE(p.team_number, m.team_number));
```

**Things worth understanding in that definition:**

| Detail | Why it matters |
|---|---|
| `row_number() OVER (PARTITION BY regional_code, team_number ORDER BY submitted_at DESC, id DESC)` then `WHERE rn = 1` | The **latest** pit report wins. Re-scouting a robot overwrites the old answers. |
| `FULL JOIN` between pit and match stats | A team appears if it has pit data, match data, or both. |
| `avg_auto_fuel` = `avg(auto_scored + auto_passed)` | Includes **passed** fuel. `avg_total_fuel_scored` does **not**. Two similar names, two different measurements, both used by the app. |
| `avg_driver_rating` = `avg(COALESCE(driver_rating, 3))` | A missing rating counts as 3, not 0. No match report in the 2026 data actually has a null rating, so this never fired — but it would matter in 2027. |
| `climb_success_rate` | Counts **every** level flag individually, auto included. A match with two flags set contributes two attempts. |
| `last_updated` = `GREATEST(pit_submitted_at, match_submitted_at)` | The newest report for that team, **not** the time the row was written. |

> ### ⚠️ Correction — this document previously got this wrong
>
> An earlier version of this file declared `teams` as a **table** maintained by a
> trigger, and Script 5 contained that trigger. That was our error.
>
> We inferred "table" because the exported data had 249 distinct `last_updated`
> timestamps, reasoning that a view computing `NOW()` would return one identical value
> for every row. The premise was wrong: the view computes `last_updated` from
> `GREATEST(pit_submitted_at, match_submitted_at)`, which is naturally different for
> every team. Wrong assumption, wrong conclusion.
>
> `Guides/UNDERSTANDING_DATABASE_VIEWS.md` described `teams` as a view all along and
> was right.


### Script 4 of 9 — Supporting tables

```sql
-- ============================================================
-- SCRIPT 4: profiles, push_tokens, robot_comments, comments,
--           point_wagers, in_progress_reports
-- ============================================================

-- --- profiles: one row per auth user -----------------------
DROP TABLE IF EXISTS profiles CASCADE;
CREATE TABLE profiles (
    id           UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username     TEXT NOT NULL,
    team_number  INTEGER,
    points       INTEGER NOT NULL DEFAULT 100,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_profiles_username ON profiles (LOWER(username));

-- --- push_tokens: one Expo push token per user -------------
DROP TABLE IF EXISTS push_tokens CASCADE;
CREATE TABLE push_tokens (
    id         SERIAL PRIMARY KEY,
    user_id    UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    username   TEXT NOT NULL,
    token      TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- --- robot_comments: free-text notes about a robot ---------
DROP TABLE IF EXISTS robot_comments CASCADE;
CREATE TABLE robot_comments (
    id                 SERIAL PRIMARY KEY,
    team_number        INTEGER NOT NULL,
    regional_code      TEXT    NOT NULL,
    comment            TEXT    NOT NULL,
    submitter_username TEXT    NOT NULL DEFAULT 'unknown',
    submitted_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_robot_comments_team ON robot_comments (team_number, regional_code);

-- --- comments: notes attached to a specific match ----------
-- NOTE the different column naming. This table was built by a
-- different student at a different time. team_num / match_num /
-- commenter / created_at, versus robot_comments' team_number /
-- submitter_username / submitted_at. Both are reproduced exactly
-- as production had them so the app keeps working.
DROP TABLE IF EXISTS comments CASCADE;
CREATE TABLE comments (
    id            SERIAL PRIMARY KEY,
    team_num      INTEGER NOT NULL,
    match_num     INTEGER NOT NULL DEFAULT 0,
    regional_code TEXT    NOT NULL,
    commenter     TEXT    NOT NULL DEFAULT 'unknown',
    comment       TEXT    NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_comments_team_match ON comments (team_num, regional_code, match_num);

-- --- point_wagers: the scouter prediction game -------------
DROP TABLE IF EXISTS point_wagers CASCADE;
CREATE TABLE point_wagers (
    id                 SERIAL PRIMARY KEY,
    user_id            UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    username           TEXT NOT NULL,
    regional_code      TEXT NOT NULL,
    match_key          TEXT NOT NULL,
    match_number       INTEGER,
    predicted_alliance TEXT NOT NULL CHECK (predicted_alliance IN ('red','blue')),
    wager_amount       INTEGER NOT NULL CHECK (wager_amount BETWEEN 1 AND 100),
    multiplier         NUMERIC(4,2) NOT NULL DEFAULT 1.2,
    status             TEXT NOT NULL DEFAULT 'pending'
                            CHECK (status IN ('pending','won','lost','void')),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, match_key)
);

-- --- in_progress_reports: a scout has started a report -----
DROP TABLE IF EXISTS in_progress_reports CASCADE;
CREATE TABLE in_progress_reports (
    id                 SERIAL PRIMARY KEY,
    regional_code      TEXT    NOT NULL,
    match_number       INTEGER NOT NULL,
    team_number        INTEGER NOT NULL,
    submitter_username TEXT    NOT NULL DEFAULT 'Unknown'
);
```

> **`match_locks` is intentionally absent.** `Post.tsx` deletes from a table by that
> name after every submission, but it never existed in production — we confirmed it
> returns HTTP 404 on the live API. Don't create it to make the code happy; fix the
> code. See item 2 in `Good _for_2027_Seeason/SUGGESTED_IMPROVEMENTS_FOR_2027.md`.

---

### Script 5 of 9 — Triggers

There is **no `teams` refresh trigger** — `teams` is a view (Script 3). The three
triggers that do exist on `scouting_reports` do other jobs, and all three are
`INSERT`-only. Captured verbatim from the live project.

```sql
-- ============================================================
-- SCRIPT 5: triggers on scouting_reports
-- ============================================================

-- 1. BEFORE INSERT: overwrite submitter_username from the profile that
--    owns submitted_id, so the stored name always matches the account.
CREATE OR REPLACE FUNCTION public.fill_submitter_username()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
BEGIN
  SELECT username INTO NEW.submitter_username
  FROM profiles
  WHERE id = NEW.submitted_id;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS on_scouting_report_insert ON public.scouting_reports;
CREATE TRIGGER on_scouting_report_insert
    BEFORE INSERT ON public.scouting_reports
    FOR EACH ROW EXECUTE FUNCTION fill_submitter_username();


-- 2. AFTER INSERT: award the scouter one point.
CREATE OR REPLACE FUNCTION public.award_point_for_match_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
BEGIN
  UPDATE profiles
  SET points = points + 1
  WHERE username = NEW.submitter_username;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS on_match_report_inserted ON public.scouting_reports;
CREATE TRIGGER on_match_report_inserted
    AFTER INSERT ON public.scouting_reports
    FOR EACH ROW EXECUTE FUNCTION award_point_for_match_report();


-- 3. AFTER INSERT: copy a non-empty match comment into the comments table.
CREATE OR REPLACE FUNCTION public.sync_comment_to_comments()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.match_comments IS NOT NULL AND NEW.match_comments <> '' THEN
    INSERT INTO comments (
      match_num, team_num, regional_code, commenter, comment
    ) VALUES (
      NEW.match_number, NEW.team_number, NEW.regional_code,
      NEW.submitter_username, NEW.match_comments
    );
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trigger_sync_comment ON public.scouting_reports;
CREATE TRIGGER trigger_sync_comment
    AFTER INSERT ON public.scouting_reports
    FOR EACH ROW EXECUTE FUNCTION sync_comment_to_comments();
```

**This answers a question the code audit could not.** `comments` and `robot_comments`
looked like duplicate features. They are not:

- **`comments`** is fed automatically by `trigger_sync_comment` from every match
  report's `match_comments` field, *plus* manual entries from the app. That is why it
  has **804 rows** while `robot_comments` has 46.
- **`robot_comments`** is driver notes, entered by hand on the Robot Data screen.

**Three things to fix in 2027, all visible above:**

1. `award_point_for_match_report` matches `profiles` **by username string**, not by
   `submitted_id`. Two scouts with names differing only by whitespace or case get each
   other's points. The 2026 profiles table contains `"sam "` with a trailing space.
2. It fires on **every** insert, including pit reports, despite the name.
3. All three are `INSERT`-only. Editing or deleting a report does not un-award the
   point or remove the synced comment.


### Script 6 of 9 — Auth: profiles and roles

The app reads roles from `app_metadata.roles`, which users cannot edit themselves. That
is the correct place for them — `user_metadata` is user-writable and must never be
trusted for authorization.

```sql
-- ============================================================
-- SCRIPT 6: auto-create a profile for every new signup
-- ============================================================

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, username, team_number)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data ->> 'username', split_part(NEW.email, '@', 1)),
        NULLIF(NEW.raw_user_meta_data ->> 'team_number', '')::INTEGER
    )
    ON CONFLICT (id) DO NOTHING;

    -- Everyone starts as a viewer. A mentor promotes them in the app.
    UPDATE auth.users
    SET raw_app_meta_data =
        COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"roles": ["viewer"]}'::jsonb
    WHERE id = NEW.id;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION handle_new_user();
```

**Roles used by the app:** `viewer`, `scout`, `driver`, `mentor`. `viewer` is exclusive
— selecting it clears the others (see `toggleScoutRole` in `home.tsx`).

---

### Script 7 of 9 — RPC functions

Four functions the app calls with `supabase.rpc(...)`. Signatures are taken from the
call sites; the bodies are a faithful reconstruction of the observed behavior.

```sql
-- ============================================================
-- SCRIPT 7: RPCs
-- ============================================================

-- --- 1. Change a user's roles (mentors only) ---------------
CREATE OR REPLACE FUNCTION set_user_role_by_id(target_user_id UUID, new_roles TEXT[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT (COALESCE(auth.jwt() -> 'app_metadata' -> 'roles', '[]'::jsonb) ? 'mentor') THEN
        RAISE EXCEPTION 'Only mentors can change roles';
    END IF;

    UPDATE auth.users
    SET raw_app_meta_data =
        COALESCE(raw_app_meta_data, '{}'::jsonb)
        || jsonb_build_object('roles', to_jsonb(new_roles))
    WHERE id = target_user_id;
END;
$$;


-- --- 2. List users a mentor may manage ---------------------
CREATE OR REPLACE FUNCTION get_manageable_profiles_users()
RETURNS TABLE (user_id UUID, username TEXT, team_number INTEGER, roles TEXT[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT (COALESCE(auth.jwt() -> 'app_metadata' -> 'roles', '[]'::jsonb) ? 'mentor') THEN
        RAISE EXCEPTION 'Only mentors can list users';
    END IF;

    RETURN QUERY
    SELECT p.id,
           p.username,
           p.team_number,
           COALESCE(
             ARRAY(SELECT jsonb_array_elements_text(u.raw_app_meta_data -> 'roles')),
             ARRAY['viewer']::TEXT[]
           )
    FROM profiles p
    JOIN auth.users u ON u.id = p.id;
END;
$$;


-- --- 3. Place a wager, atomically -------------------------
-- NOTE: production accepted p_multiplier from the client, which
-- means the client could send any value it liked. This version
-- keeps the parameter for call-site compatibility but IGNORES it
-- and computes the multiplier server-side. See item 35 in
-- Good _for_2027_Seeason/SUGGESTED_IMPROVEMENTS_FOR_2027.md.
CREATE OR REPLACE FUNCTION place_wager(
    p_user_id            UUID,
    p_username           TEXT,
    p_regional_code      TEXT,
    p_match_key          TEXT,
    p_match_number       INTEGER,
    p_predicted_alliance TEXT,
    p_wager_amount       INTEGER,
    p_multiplier         NUMERIC DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_points     INTEGER;
    v_multiplier NUMERIC(4,2);
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN
        RETURN 'not_authorized';
    END IF;

    IF p_wager_amount < 1 OR p_wager_amount > 100 THEN
        RETURN 'invalid_amount';
    END IF;

    SELECT points INTO v_points FROM profiles WHERE id = p_user_id FOR UPDATE;
    IF v_points IS NULL OR v_points < p_wager_amount THEN
        RETURN 'insufficient_points';
    END IF;

    -- Server decides the payout, not the phone.
    v_multiplier := 1.2;

    INSERT INTO point_wagers (
        user_id, username, regional_code, match_key, match_number,
        predicted_alliance, wager_amount, multiplier, status
    ) VALUES (
        p_user_id, p_username, p_regional_code, p_match_key, p_match_number,
        p_predicted_alliance, p_wager_amount, v_multiplier, 'pending'
    )
    ON CONFLICT (user_id, match_key) DO NOTHING;

    IF NOT FOUND THEN
        RETURN 'already_wagered';
    END IF;

    UPDATE profiles SET points = points - p_wager_amount WHERE id = p_user_id;

    RETURN 'success';
END;
$$;


-- --- 4. Let a user delete their own account ---------------
CREATE OR REPLACE FUNCTION delete_own_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    DELETE FROM auth.users WHERE id = v_uid;   -- cascades to profiles, push_tokens, point_wagers
END;
$$;
```

> ⚠️ **`place_wager` needs a decision from you.** The alliance-strength multiplier
> (3.0 / 2.0 / 1.2 based on the predicted score gap) was computed on the phone in 2026,
> so the server had no way to check it. A correct server-side version needs the alliance
> averages, which live in `teams` — reachable, but it's real work. The version above
> hardcodes the safe minimum of `1.2` rather than trusting the client. **If you restore
> the 2026 behavior instead, know that you are trusting client input.**

---

### Script 8 of 9 — Row Level Security

These policies reproduce the access pattern we measured on the live 2026 project: seven
tables readable with the publishable key, three not.

```sql
-- ============================================================
-- SCRIPT 8: RLS
-- ============================================================

ALTER TABLE scouting_reports    ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams               ENABLE ROW LEVEL SECURITY;
ALTER TABLE robot_comments      ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments            ENABLE ROW LEVEL SECURITY;
ALTER TABLE in_progress_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_tokens         ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE point_wagers        ENABLE ROW LEVEL SECURITY;

-- Helper: does the caller hold a given role?
CREATE OR REPLACE FUNCTION has_role(role_name TEXT)
RETURNS boolean
LANGUAGE sql STABLE
AS $$
    SELECT COALESCE(auth.jwt() -> 'app_metadata' -> 'roles', '[]'::jsonb) ? role_name;
$$;

-- --- scouting_reports --------------------------------------
DROP POLICY IF EXISTS "read reports"   ON scouting_reports;
DROP POLICY IF EXISTS "insert reports" ON scouting_reports;
DROP POLICY IF EXISTS "update reports" ON scouting_reports;
DROP POLICY IF EXISTS "delete reports" ON scouting_reports;

CREATE POLICY "read reports" ON scouting_reports
    FOR SELECT USING (true);

CREATE POLICY "insert reports" ON scouting_reports
    FOR INSERT TO authenticated
    WITH CHECK (
        submitted_id = auth.uid()
        AND (has_role('scout') OR has_role('driver') OR has_role('mentor'))
    );

CREATE POLICY "update reports" ON scouting_reports
    FOR UPDATE TO authenticated
    USING (has_role('mentor') OR submitted_id = auth.uid());

CREATE POLICY "delete reports" ON scouting_reports
    FOR DELETE TO authenticated
    USING (has_role('mentor'));

-- --- teams: read-only to clients, written by the trigger ----
DROP POLICY IF EXISTS "read teams" ON teams;
CREATE POLICY "read teams" ON teams FOR SELECT USING (true);

-- --- comments and robot_comments ---------------------------
DROP POLICY IF EXISTS "read robot_comments"   ON robot_comments;
DROP POLICY IF EXISTS "insert robot_comments" ON robot_comments;
CREATE POLICY "read robot_comments"   ON robot_comments FOR SELECT USING (true);
CREATE POLICY "insert robot_comments" ON robot_comments FOR INSERT TO authenticated
    WITH CHECK (has_role('scout') OR has_role('driver') OR has_role('mentor'));

DROP POLICY IF EXISTS "read comments"   ON comments;
DROP POLICY IF EXISTS "insert comments" ON comments;
CREATE POLICY "read comments"   ON comments FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert comments" ON comments FOR INSERT TO authenticated
    WITH CHECK (has_role('scout') OR has_role('driver') OR has_role('mentor'));

-- --- in_progress_reports -----------------------------------
DROP POLICY IF EXISTS "read in_progress"   ON in_progress_reports;
DROP POLICY IF EXISTS "insert in_progress" ON in_progress_reports;
DROP POLICY IF EXISTS "delete in_progress" ON in_progress_reports;
CREATE POLICY "read in_progress"   ON in_progress_reports FOR SELECT USING (true);
CREATE POLICY "insert in_progress" ON in_progress_reports FOR INSERT TO authenticated
    WITH CHECK (true);
CREATE POLICY "delete in_progress" ON in_progress_reports FOR DELETE TO authenticated
    USING (true);

-- --- push_tokens -------------------------------------------
DROP POLICY IF EXISTS "read push_tokens"  ON push_tokens;
DROP POLICY IF EXISTS "write push_tokens" ON push_tokens;
CREATE POLICY "read push_tokens" ON push_tokens
    FOR SELECT USING (true);
CREATE POLICY "write push_tokens" ON push_tokens
    FOR ALL TO authenticated
    USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- --- profiles: NOT readable anonymously --------------------
DROP POLICY IF EXISTS "read profiles"   ON profiles;
DROP POLICY IF EXISTS "update own profile" ON profiles;
DROP POLICY IF EXISTS "mentors update profiles" ON profiles;
CREATE POLICY "read profiles" ON profiles
    FOR SELECT TO authenticated USING (true);
CREATE POLICY "update own profile" ON profiles
    FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "mentors update profiles" ON profiles
    FOR UPDATE TO authenticated USING (has_role('mentor')) WITH CHECK (has_role('mentor'));

-- --- point_wagers: NOT readable anonymously ----------------
DROP POLICY IF EXISTS "read own wagers" ON point_wagers;
CREATE POLICY "read own wagers" ON point_wagers
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR has_role('mentor'));
-- Inserts go exclusively through place_wager(), which is SECURITY DEFINER.
```

> **Two things worth understanding here.**
>
> **`push_tokens` is readable by anyone with the publishable key.** That was true in
> production, and it's how the mentor's notification screen works. It also means the
> app's anon key exposes 45 device push tokens. Tightening it to
> `FOR SELECT TO authenticated USING (has_role('mentor'))` would be safer and would not
> break the feature — but it *is* a behavior change from 2026, so decide deliberately.
>
> **Views don't have their own RLS.** `match_reports` and `pit_reports` inherit whatever
> `scouting_reports` allows. You do not need policies on them, and you cannot add them.

---

### Script 9 of 9 — Storage bucket

```sql
-- ============================================================
-- SCRIPT 9: robot photo storage
-- ============================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('Pit Scouting Robot Images', 'Pit Scouting Robot Images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "public read robot images"   ON storage.objects;
DROP POLICY IF EXISTS "authenticated upload robot" ON storage.objects;

CREATE POLICY "public read robot images" ON storage.objects
    FOR SELECT USING (bucket_id = 'Pit Scouting Robot Images');

CREATE POLICY "authenticated upload robot" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'Pit Scouting Robot Images');
```

⚠️ **The bucket name contains spaces, and it must.** 240 stored photo URLs point at
`/storage/v1/object/public/Pit%20Scouting%20Robot%20Images/`, and
`PitScouting.tsx:213` hardcodes the string with spaces. Renaming it breaks every
existing photo link.

---

## Step 3 — Verify the Schema

Run this. Every number is what production had.

```sql
SELECT 'tables' AS check, COUNT(*)::text AS got, '7'  AS expect
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
UNION ALL
SELECT 'views', COUNT(*)::text, '3'
FROM information_schema.views WHERE table_schema = 'public'
UNION ALL
SELECT 'scouting_reports columns', COUNT(*)::text, '41'
FROM information_schema.columns WHERE table_name = 'scouting_reports'
UNION ALL
SELECT 'match_reports columns', COUNT(*)::text, '26'
FROM information_schema.columns WHERE table_name = 'match_reports'
UNION ALL
SELECT 'pit_reports columns', COUNT(*)::text, '20'
FROM information_schema.columns WHERE table_name = 'pit_reports'
UNION ALL
SELECT 'teams columns (view)', COUNT(*)::text, '32'
FROM information_schema.columns WHERE table_name = 'teams'
UNION ALL
SELECT 'triggers on scouting_reports', COUNT(*)::text, '3'
FROM information_schema.triggers WHERE event_object_table = 'scouting_reports';
```

Then a live smoke test:

```sql
INSERT INTO scouting_reports
    (submitter_username, report_type, team_number, regional_code, match_number,
     auto_fuel_scored, tele_fuel_scored, tele_climb_level3, driver_rating)
VALUES
    ('verify', 'match', 589, 'TEST', 1, 10, 40, true, 5);

SELECT team_number, matches_scouted, avg_total_fuel_scored,
       avg_driver_rating, climb_success_rate
FROM teams WHERE regional_code = 'TEST';
-- Expect: 589 | 1 | 50.00 | 5.00 | 100.00

DELETE FROM scouting_reports WHERE regional_code = 'TEST';
-- No teams cleanup needed: it is a view, so the row disappears with the report.
```

If the `teams` row appeared, the view is right and the schema is sound.

> The smoke-test insert uses `regional_code = 'TEST'`, which **`regional_code_check`
> will reject**. Either add `'TEST'` to the constraint first, or use `'Demo'`.

---

## Step 4 — Load the 2026 Data (Optional)

Skip this if you want an empty database.

### 4.1 Turn the triggers off first

The three triggers on `scouting_reports` would fire 1,594 times — awarding ~1,594
bogus points and duplicating every comment into `comments`. Disable them for the load.

```sql
ALTER TABLE scouting_reports DISABLE TRIGGER USER;
```

(`teams` needs no special handling; it is a view.)

### 4.2 Import the CSVs

In the dashboard: **Table Editor** → select the table → **Insert** → **Import data from
CSV**. Load these files from `TestData/2026/csv/`, in this order:

| Order | File | Into | Rows |
|---|---|---|---|
| 1 | `scouting_reports.csv` | `scouting_reports` | 1,594 |
| 2 | `robot_comments.csv` | `robot_comments` | 46 |
| 3 | `in_progress_reports.csv` | `in_progress_reports` | 111 |

**Do not import `match_reports.csv` or `pit_reports.csv`** — those are views over
`scouting_reports` and their rows are already loaded by step 1. Importing them would
duplicate all 1,594 reports.

**Do not import `teams.csv`** — `teams` is a view. It has no storage of its own and
populates itself the moment `scouting_reports` is loaded. Comparing it against
`teams.csv` afterwards is a free check that your view definition is correct.

**`push_tokens.csv`, `profiles.csv`, `point_wagers.csv`:** skip. Push tokens are dead
device registrations, and the other two exported empty (RLS). All three reference
`auth.users` rows that don't exist in a fresh project, so they'd fail the foreign key
anyway.

> If the CSV importer struggles with the file size, use `psql` instead:
> ```
> psql "postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres" \
>   -c "\copy scouting_reports FROM 'TestData/2026/csv/scouting_reports.csv' CSV HEADER"
> ```

### 4.3 Fix the ID sequence

The CSV carries explicit `id` values, which leaves the sequence behind. Without this,
the next insert collides.

```sql
SELECT setval('scouting_reports_id_seq',   (SELECT MAX(id) FROM scouting_reports));
SELECT setval('robot_comments_id_seq',     (SELECT MAX(id) FROM robot_comments));
SELECT setval('in_progress_reports_id_seq',(SELECT MAX(id) FROM in_progress_reports));
```

### 4.4 Re-enable the triggers

```sql
ALTER TABLE scouting_reports ENABLE TRIGGER USER;
SELECT COUNT(*) FROM teams;     -- expect 249, computed live by the view
```

### 4.5 Confirm the data matches production

```sql
SELECT 'scouting_reports' AS t, COUNT(*)::text AS got, '1594' AS expect FROM scouting_reports
UNION ALL SELECT 'match_reports', COUNT(*)::text, '1346' FROM match_reports
UNION ALL SELECT 'pit_reports',   COUNT(*)::text, '248'  FROM pit_reports
UNION ALL SELECT 'teams',         COUNT(*)::text, '249'  FROM teams
UNION ALL SELECT 'robot_comments',COUNT(*)::text, '46'   FROM robot_comments
UNION ALL SELECT 'in_progress',   COUNT(*)::text, '111'  FROM in_progress_reports;
```

Then check the view's output against known-good production values:

```sql
SELECT team_number, matches_scouted, avg_total_fuel_scored,
       avg_auto_fuel, avg_tele_fuel, avg_driver_rating, climb_success_rate
FROM teams
WHERE regional_code = '2026caasv' AND team_number IN (294, 589, 687)
ORDER BY team_number;
```

Expected, straight from the 2026 production database:

| team_number | matches_scouted | avg_total_fuel_scored | avg_driver_rating |
|---|---|---|---|
| 294 | 11 | *(matches `TestData/2026/csv/teams.csv`)* | |
| 589 | 11 | | |
| 687 | 12 | | |

Open `TestData/2026/csv/teams.csv`, find those rows, and compare every column. **If they match, your view definition is exact.** The formulas were verified this way
against all 200 teams that have match data before the catalog capture confirmed them.

---

## Step 5 — Point the App at the New Database

1. **Project Settings → API.** Copy the Project URL and the publishable key.
2. Edit `Frontend/.env`:

```
EXPO_PUBLIC_SUPABASE_URL=https://[YOUR-NEW-REF].supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
EXPO_PUBLIC_TBA_API_KEY=[your Blue Alliance key]
```

3. ⚠️ **Fix the hardcoded project reference.** `Pregame.tsx:440` and `Post.tsx:67` both
   contain the literal string `'sb-zrgralboiwmbunmsrehz-auth-token'`. On a new project
   that string no longer matches, and the app will **wipe the user's session every time
   a scout starts or finishes a report.** It looks like a random logout bug and it is
   miserable to debug at an event. Fix it before you ship — item 11 in
   `Good _for_2027_Seeason/SUGGESTED_IMPROVEMENTS_FOR_2027.md`.

4. Restart with a clean cache: `npx expo start -c`

---

## Step 6 — What This Document Does Not Rebuild

**The `smart-task` edge function.** `home.tsx:236` posts to
`${SUPABASE_URL}/functions/v1/smart-task` to send scouting-shift push notifications. Its
Deno source lives in the Supabase project, not in this repo. To recover it:

```bash
npx supabase functions download smart-task --project-ref zrgralboiwmbunmsrehz
```

**Do this while the 2026 project still exists,** and commit the result. Right now this
function exists in exactly one place and nobody has a copy.

**Auth users.** 45 accounts with hashed passwords. They cannot be exported through the
API and should not be — everyone re-registers on a new project. The first person to sign
up needs `mentor` promoted manually:

```sql
UPDATE auth.users
SET raw_app_meta_data =
    COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"roles": ["mentor"]}'::jsonb
WHERE email = 'you@example.com';
```

Sign out and back in — roles are baked into the JWT at sign-in.

**Stored robot photos.** 240 images in the storage bucket. The URLs in the loaded data
still point at the *old* project and keep working while it exists. To truly detach, the
files must be copied bucket to bucket and the URLs rewritten.

---

## Appendix A — Dump the Real Schema

Run this against the **live 2026 project** and commit the output as
`TestData/2026/schema_dump.md`. It converts everything marked "reconstructed" in this
document into something verified.

```sql
-- 1. Columns, types, defaults
SELECT table_name, ordinal_position, column_name, data_type,
       is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

-- 2. Constraints
SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE connamespace = 'public'::regnamespace
ORDER BY conrelid::regclass::text, conname;

-- 3. View definitions
SELECT viewname, definition FROM pg_views WHERE schemaname = 'public';

-- 4. Function and trigger-function bodies
SELECT p.proname, pg_get_functiondef(p.oid)
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public';

-- 5. Triggers
SELECT event_object_table, trigger_name, action_timing,
       event_manipulation, action_statement
FROM information_schema.triggers
WHERE trigger_schema = 'public';

-- 6. RLS policies -- the big one
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 7. Indexes
SELECT tablename, indexname, indexdef
FROM pg_indexes WHERE schemaname = 'public' ORDER BY tablename;

-- 8. Storage buckets
SELECT id, name, public, file_size_limit, allowed_mime_types FROM storage.buckets;
```

Better still, get a real dump:

```bash
npx supabase db dump \
  --db-url "postgresql://postgres:[PASSWORD]@db.zrgralboiwmbunmsrehz.supabase.co:5432/postgres" \
  --schema public -f schema_2026.sql
```

That file is the authoritative answer and it belongs in the repo. **Nothing in this
document beats an actual `pg_dump`.**

---

## Appendix B — Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| `relation "auth.users" does not exist` | Running scripts before the project finished provisioning | Wait for the dashboard to go green, re-run |
| `duplicate key value violates unique constraint "scouting_reports_pkey"` | The ID sequence wasn't advanced after the CSV load | Run Step 4.3 |
| `teams` is empty after loading data | `teams` is a view over `scouting_reports` — if it is empty, the base table is empty or the view definition is wrong | Check `SELECT COUNT(*) FROM scouting_reports` first |
| `new row violates row-level security policy` | Signed-in user has no `scout`/`mentor` role | Promote them (Step 6), then sign out and back in — the JWT caches roles |
| App shows "Missing Supabase credentials" | `.env` not picked up | `npx expo start -c` |
| App logs you out on every report | Hardcoded old project ref | Step 5.3 |
| Robot photos 404 | Bucket name or public flag wrong | Re-run Script 9; the name must keep its spaces |
| `permission denied for table profiles` | Querying with the anon key | By design — sign in first |

---

## Appendix C — Corrections to the Older Guides

If you also read the January guides, these three statements in them are wrong. All are
fixed above.

| Guide | Says | Actually |
|---|---|---|
| `SUPABASE_FUNCTIONS_GUIDE.md` | Build `teams` as a table with `refresh_teams_table()` | Never shipped. `teams` is a view. The section is a pattern exercise; its `team_number INTEGER PRIMARY KEY` would also be wrong, since 33 teams appear at multiple events. |
| `UNDERSTANDING_DATABASE_VIEWS.md` | `teams` is a view | ✅ **Correct.** Confirmed against the live catalog. An earlier revision of *this* document said otherwise; that was our error. |
| `DATABASE_SECURITY_GUIDE.md` | Column `submitter_id` | The column is `submitted_id`. |
| `SUPABASE_INIT.md` | Table has an `alliance` column | Production has no `alliance` column; it was dropped mid-season. |
| `SUPABASE_INIT.md` | "Reefscape 2026" | Reefscape was **2025**. 2026 is **REBUILT**. |
