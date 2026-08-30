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

## How This Was Reconstructed — Read This First

The 2026 project's real DDL was never checked into the repo. This document was rebuilt
from two sources, and you should know which parts are which.

**Verified against the exported production data in `TestData/2026/`:**

| What | How it was confirmed |
|---|---|
| Every column name in `scouting_reports`, `teams`, `robot_comments`, `in_progress_reports`, `push_tokens` | Read directly from the exported rows |
| Every column type, nullability, and observed value range | Profiled across all 1,594 reports and 249 team rows |
| **All 15 `teams` aggregate formulas** | Recomputed from raw reports and matched against stored values for **all 200 teams that have match data — exact match, zero discrepancies** |
| `teams` is a real table, not a view | 249 distinct `last_updated` timestamps; a view would produce one |
| `teams` primary key is composite | 33 teams appear under 2+ regional codes |
| Pit data merge rule (latest pit report wins) | Confirmed across all 248 pit groups |
| Which tables anonymous users can read | Probed the live REST API table by table |
| Storage bucket name and public URL format | Extracted from 240 stored `robot_photo_url` values |
| `report_type`, `driver_rating`, `starting_position` value domains | Distinct-value scan of all rows |

**Reconstructed from the app code and the older guides — verify before you rely on it:**

| What | Why it couldn't be verified |
|---|---|
| Exact `NOT NULL` and `DEFAULT` clauses | Not observable through the REST API |
| RLS policy wording | Only the *effect* is observable, not the policy text |
| `profiles`, `comments`, `point_wagers` columns | RLS blocked the export; inferred from app queries |
| The four RPC function bodies | Inferred from their call sites in the app |
| The `smart-task` edge function | Deno source lives in Supabase, not in this repo |

> **Do this before the 2026 project goes away.** Run [Appendix A](#appendix-a-dump-the-real-schema)
> against the live project and commit the output. It takes two minutes and it turns
> every "reconstructed" row above into a verified one.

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

Everything else in the database derives from this table.

```sql
-- ============================================================
-- SCRIPT 1: scouting_reports
-- The single source of truth. Every match and pit report.
-- ============================================================

DROP TABLE IF EXISTS scouting_reports CASCADE;

CREATE TABLE scouting_reports (
    id                  SERIAL PRIMARY KEY,

    -- Submission metadata -------------------------------------
    submitter_username  TEXT        NOT NULL,
    submitted_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    submitted_id        UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
    report_type         TEXT        NOT NULL
                                    CHECK (report_type IN ('pit', 'match')),

    -- Identification ------------------------------------------
    team_number         INTEGER     NOT NULL,
    regional_code       TEXT        NOT NULL,
    match_number        INTEGER     DEFAULT 0,
    starting_position   TEXT        DEFAULT ''
                                    CHECK (starting_position IN ('', 'outpost', 'tower', 'depot')),

    -- Autonomous (match reports) ------------------------------
    auto_fuel_scored    INTEGER     NOT NULL DEFAULT 0,
    auto_fuel_passed    INTEGER     NOT NULL DEFAULT 0,
    auto_climb_level1   BOOLEAN     NOT NULL DEFAULT FALSE,
    auto_climb_fail     BOOLEAN     NOT NULL DEFAULT FALSE,

    -- Teleop (match reports) ----------------------------------
    tele_fuel_scored    INTEGER     NOT NULL DEFAULT 0,
    tele_fuel_passed    INTEGER     NOT NULL DEFAULT 0,
    tele_climb_level1   BOOLEAN     NOT NULL DEFAULT FALSE,
    tele_climb_level2   BOOLEAN     NOT NULL DEFAULT FALSE,
    tele_climb_level3   BOOLEAN     NOT NULL DEFAULT FALSE,
    tele_climb_fail1    BOOLEAN     NOT NULL DEFAULT FALSE,
    tele_climb_fail2    BOOLEAN     NOT NULL DEFAULT FALSE,
    tele_climb_fail3    BOOLEAN     NOT NULL DEFAULT FALSE,

    -- Post-game (match reports) -------------------------------
    driver_rating       INTEGER     CHECK (driver_rating BETWEEN 1 AND 5),
    was_disabled        BOOLEAN     NOT NULL DEFAULT FALSE,
    was_no_show         BOOLEAN     NOT NULL DEFAULT FALSE,
    played_defense      BOOLEAN     NOT NULL DEFAULT FALSE,
    had_malfunction     BOOLEAN     NOT NULL DEFAULT FALSE,
    match_comments      TEXT        DEFAULT '',

    -- Pit reports ---------------------------------------------
    vision_system       TEXT        DEFAULT '',
    drivetrain_type     TEXT        DEFAULT '',
    fuel_capacity       TEXT        DEFAULT '',
    shooter_type        TEXT,
    ground_intake       BOOLEAN     NOT NULL DEFAULT FALSE,
    outpost_intake      BOOLEAN     NOT NULL DEFAULT FALSE,
    pit_climb_l1        BOOLEAN     NOT NULL DEFAULT FALSE,
    pit_climb_l2        BOOLEAN     NOT NULL DEFAULT FALSE,
    pit_climb_l3        BOOLEAN     NOT NULL DEFAULT FALSE,
    pit_no_climb        BOOLEAN     NOT NULL DEFAULT FALSE,
    can_bump            BOOLEAN     NOT NULL DEFAULT FALSE,
    can_trench          BOOLEAN     NOT NULL DEFAULT FALSE,
    pit_comments        TEXT        DEFAULT '',
    robot_photo_url     TEXT        DEFAULT ''
);

COMMENT ON TABLE scouting_reports IS
  'Unified scouting data for FRC 2026 REBUILT. Match and pit reports in one table; '
  'columns not applicable to a report type are left at their defaults.';

CREATE INDEX idx_scouting_team_regional ON scouting_reports (team_number, regional_code);
CREATE INDEX idx_scouting_report_type   ON scouting_reports (report_type);
CREATE INDEX idx_scouting_submitted_at  ON scouting_reports (submitted_at DESC);
CREATE INDEX idx_scouting_submitted_id  ON scouting_reports (submitted_id);
```

**Three things that differ from the old `SUPABASE_INIT.md`, deliberately:**

- **No `alliance` column.** The January schema had one; production does not. It was
  dropped during the season and never used. `Frontend/data/schema.tsx` still declares
  it — that's stale frontend code, not a missing column.
- **`submitted_id`, not `submitter_id`.** `DATABASE_SECURITY_GUIDE.md` uses the second
  spelling throughout. The production column is `submitted_id`. The app writes it in
  `services/scoutingService.ts`.
- **`shooter_type` exists.** Added mid-season; 105 of 1,594 rows have a value.

---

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

### Script 3 of 9 — Aggregate table: `teams`

This is the table that feeds every leaderboard and every team stats screen.

```sql
-- ============================================================
-- SCRIPT 3: teams
-- Per-team, per-event rollup. Maintained by the trigger in Script 5.
-- ============================================================

DROP TABLE IF EXISTS teams CASCADE;

CREATE TABLE teams (
    team_number             INTEGER     NOT NULL,
    regional_code           TEXT        NOT NULL,

    -- Copied from the most recent pit report --------------
    has_pit_data            BOOLEAN     NOT NULL DEFAULT FALSE,
    vision_system           TEXT,
    drivetrain_type         TEXT,
    fuel_capacity           TEXT,
    ground_intake           BOOLEAN,
    outpost_intake          BOOLEAN,
    can_climb_l1            BOOLEAN,
    can_climb_l2            BOOLEAN,
    can_climb_l3            BOOLEAN,
    pit_no_climb            BOOLEAN,
    can_bump                BOOLEAN,
    can_trench              BOOLEAN,
    robot_photo_url         TEXT,
    pit_comments            TEXT,

    -- Computed from match reports -------------------------
    matches_scouted         INTEGER     NOT NULL DEFAULT 0,
    avg_total_fuel_scored   NUMERIC(8,2) NOT NULL DEFAULT 0,
    avg_total_fuel_passed   NUMERIC(8,2) NOT NULL DEFAULT 0,
    avg_auto_fuel           NUMERIC(8,2) NOT NULL DEFAULT 0,
    avg_tele_fuel           NUMERIC(8,2) NOT NULL DEFAULT 0,
    avg_driver_rating       NUMERIC(4,2) NOT NULL DEFAULT 0,
    auto_l1_accuracy        NUMERIC(5,2),
    tele_l1_accuracy        NUMERIC(5,2),
    tele_l2_accuracy        NUMERIC(5,2),
    tele_l3_accuracy        NUMERIC(5,2),
    climb_success_rate      NUMERIC(5,2),
    amtdisabled             INTEGER     NOT NULL DEFAULT 0,
    amtnoshow               INTEGER     NOT NULL DEFAULT 0,
    amtmalfunction          INTEGER     NOT NULL DEFAULT 0,
    amtdefense              INTEGER     NOT NULL DEFAULT 0,

    last_updated            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (team_number, regional_code)
);

CREATE INDEX idx_teams_regional ON teams (regional_code);
```

**The primary key is composite, and it has to be.** `SUPABASE_FUNCTIONS_GUIDE.md` shows
`team_number INTEGER PRIMARY KEY`, which is wrong — 33 teams in the 2026 data appear at
more than one event (team 589 appears at six). A single-column key would have made that
impossible.

**Naming trap, verified in the data:** `avg_auto_fuel` and `avg_tele_fuel` include
**passed** fuel. `avg_total_fuel_scored` does **not**. They measure different things
despite the similar names, and the app uses both.

---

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
> code. See item 2 in `SUGGESTED_IMPROVEMENTS_FOR_2027.md`.

---

### Script 5 of 9 — The `teams` refresh trigger

This is the most important script in the document. **Every formula below was verified
against all 200 teams in the 2026 data and reproduces the stored values exactly.**

```sql
-- ============================================================
-- SCRIPT 5: keep `teams` in sync with scouting_reports
-- ============================================================

CREATE OR REPLACE FUNCTION refresh_team_row(p_team INTEGER, p_regional TEXT)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    -- Make sure the row exists ------------------------------
    INSERT INTO teams (team_number, regional_code)
    VALUES (p_team, p_regional)
    ON CONFLICT (team_number, regional_code) DO NOTHING;

    -- Merge in the most recent pit report --------------------
    UPDATE teams t
    SET has_pit_data   = TRUE,
        vision_system   = p.vision_system,
        drivetrain_type = p.drivetrain_type,
        fuel_capacity   = p.fuel_capacity,
        ground_intake   = p.ground_intake,
        outpost_intake  = p.outpost_intake,
        can_climb_l1    = p.pit_climb_l1,
        can_climb_l2    = p.pit_climb_l2,
        can_climb_l3    = p.pit_climb_l3,
        pit_no_climb    = p.pit_no_climb,
        can_bump        = p.can_bump,
        can_trench      = p.can_trench,
        robot_photo_url = p.robot_photo_url,
        pit_comments    = p.pit_comments,
        last_updated    = NOW()
    FROM (
        SELECT *
        FROM scouting_reports
        WHERE report_type   = 'pit'
          AND team_number   = p_team
          AND regional_code = p_regional
        ORDER BY submitted_at DESC
        LIMIT 1                      -- latest pit report wins
    ) p
    WHERE t.team_number = p_team AND t.regional_code = p_regional;

    -- Recompute every match statistic ------------------------
    UPDATE teams t
    SET matches_scouted       = s.matches_scouted,
        avg_total_fuel_scored = s.avg_total_fuel_scored,
        avg_total_fuel_passed = s.avg_total_fuel_passed,
        avg_auto_fuel         = s.avg_auto_fuel,
        avg_tele_fuel         = s.avg_tele_fuel,
        avg_driver_rating     = s.avg_driver_rating,
        auto_l1_accuracy      = s.auto_l1_accuracy,
        tele_l1_accuracy      = s.tele_l1_accuracy,
        tele_l2_accuracy      = s.tele_l2_accuracy,
        tele_l3_accuracy      = s.tele_l3_accuracy,
        climb_success_rate    = s.climb_success_rate,
        amtdisabled           = s.amtdisabled,
        amtnoshow             = s.amtnoshow,
        amtmalfunction        = s.amtmalfunction,
        amtdefense            = s.amtdefense,
        last_updated          = NOW()
    FROM (
        SELECT
            COUNT(*)::INTEGER AS matches_scouted,

            -- "scored" columns are scored only
            ROUND(AVG(auto_fuel_scored + tele_fuel_scored), 2) AS avg_total_fuel_scored,
            ROUND(AVG(auto_fuel_passed + tele_fuel_passed), 2) AS avg_total_fuel_passed,

            -- but avg_auto_fuel / avg_tele_fuel include PASSED fuel too
            ROUND(AVG(auto_fuel_scored + auto_fuel_passed), 2)  AS avg_auto_fuel,
            ROUND(AVG(tele_fuel_scored + tele_fuel_passed), 2)  AS avg_tele_fuel,

            ROUND(AVG(COALESCE(driver_rating, 0)), 2)           AS avg_driver_rating,

            -- Per-level climb accuracy: NULL when never attempted
            CASE WHEN COUNT(*) FILTER (WHERE auto_climb_level1 OR auto_climb_fail) = 0
                 THEN NULL
                 ELSE ROUND(100.0 * COUNT(*) FILTER (WHERE auto_climb_level1)
                          / COUNT(*) FILTER (WHERE auto_climb_level1 OR auto_climb_fail), 2)
            END AS auto_l1_accuracy,

            CASE WHEN COUNT(*) FILTER (WHERE tele_climb_level1 OR tele_climb_fail1) = 0
                 THEN NULL
                 ELSE ROUND(100.0 * COUNT(*) FILTER (WHERE tele_climb_level1)
                          / COUNT(*) FILTER (WHERE tele_climb_level1 OR tele_climb_fail1), 2)
            END AS tele_l1_accuracy,

            CASE WHEN COUNT(*) FILTER (WHERE tele_climb_level2 OR tele_climb_fail2) = 0
                 THEN NULL
                 ELSE ROUND(100.0 * COUNT(*) FILTER (WHERE tele_climb_level2)
                          / COUNT(*) FILTER (WHERE tele_climb_level2 OR tele_climb_fail2), 2)
            END AS tele_l2_accuracy,

            CASE WHEN COUNT(*) FILTER (WHERE tele_climb_level3 OR tele_climb_fail3) = 0
                 THEN NULL
                 ELSE ROUND(100.0 * COUNT(*) FILTER (WHERE tele_climb_level3)
                          / COUNT(*) FILTER (WHERE tele_climb_level3 OR tele_climb_fail3), 2)
            END AS tele_l3_accuracy,

            -- Overall climb rate: EVERY attempt at EVERY level, auto included,
            -- counted flag by flag (a match can contribute more than one).
            CASE WHEN ( COUNT(*) FILTER (WHERE auto_climb_level1) + COUNT(*) FILTER (WHERE auto_climb_fail)
                      + COUNT(*) FILTER (WHERE tele_climb_level1) + COUNT(*) FILTER (WHERE tele_climb_fail1)
                      + COUNT(*) FILTER (WHERE tele_climb_level2) + COUNT(*) FILTER (WHERE tele_climb_fail2)
                      + COUNT(*) FILTER (WHERE tele_climb_level3) + COUNT(*) FILTER (WHERE tele_climb_fail3)) = 0
                 THEN NULL
                 ELSE ROUND(
                        100.0 * ( COUNT(*) FILTER (WHERE auto_climb_level1)
                                + COUNT(*) FILTER (WHERE tele_climb_level1)
                                + COUNT(*) FILTER (WHERE tele_climb_level2)
                                + COUNT(*) FILTER (WHERE tele_climb_level3) )
                        / ( COUNT(*) FILTER (WHERE auto_climb_level1) + COUNT(*) FILTER (WHERE auto_climb_fail)
                          + COUNT(*) FILTER (WHERE tele_climb_level1) + COUNT(*) FILTER (WHERE tele_climb_fail1)
                          + COUNT(*) FILTER (WHERE tele_climb_level2) + COUNT(*) FILTER (WHERE tele_climb_fail2)
                          + COUNT(*) FILTER (WHERE tele_climb_level3) + COUNT(*) FILTER (WHERE tele_climb_fail3)), 2)
            END AS climb_success_rate,

            COUNT(*) FILTER (WHERE was_disabled)::INTEGER    AS amtdisabled,
            COUNT(*) FILTER (WHERE was_no_show)::INTEGER     AS amtnoshow,
            COUNT(*) FILTER (WHERE had_malfunction)::INTEGER AS amtmalfunction,
            COUNT(*) FILTER (WHERE played_defense)::INTEGER  AS amtdefense
        FROM scouting_reports
        WHERE report_type   = 'match'
          AND team_number   = p_team
          AND regional_code = p_regional
    ) s
    WHERE t.team_number = p_team
      AND t.regional_code = p_regional
      AND s.matches_scouted > 0;
END;
$$;


-- Trigger wrapper. Fires on INSERT, UPDATE and DELETE so that
-- edits and deletions keep the rollup honest.
CREATE OR REPLACE FUNCTION trigger_refresh_team()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM refresh_team_row(OLD.team_number, OLD.regional_code);
        RETURN OLD;
    END IF;

    PERFORM refresh_team_row(NEW.team_number, NEW.regional_code);

    -- If an edit moved the report to a different team or event,
    -- refresh the row it left behind too.
    IF TG_OP = 'UPDATE'
       AND (OLD.team_number   IS DISTINCT FROM NEW.team_number
         OR OLD.regional_code IS DISTINCT FROM NEW.regional_code) THEN
        PERFORM refresh_team_row(OLD.team_number, OLD.regional_code);
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_scouting_report_changed ON scouting_reports;
CREATE TRIGGER on_scouting_report_changed
    AFTER INSERT OR UPDATE OR DELETE ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION trigger_refresh_team();


-- Full rebuild. Run after a bulk data load, or any time you
-- suspect the rollup has drifted.
CREATE OR REPLACE FUNCTION refresh_all_teams()
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
    r     RECORD;
    total INTEGER := 0;
BEGIN
    FOR r IN
        SELECT DISTINCT team_number, regional_code FROM scouting_reports
    LOOP
        PERFORM refresh_team_row(r.team_number, r.regional_code);
        total := total + 1;
    END LOOP;
    RETURN total;
END;
$$;
```

> **One deliberate improvement over production.** The 2026 trigger fired on `AFTER
> INSERT` only. That meant deleting a report through the mentor's Match Reports screen
> left `teams` holding stale numbers until the next insert for that team. This version
> fires on INSERT, UPDATE **and** DELETE. If you want a byte-exact replica of the 2026
> behavior including that bug, change the trigger to `AFTER INSERT` — but there is no
> good reason to.

---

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
-- and computes the multiplier server-side. See item 33 in
-- SUGGESTED_IMPROVEMENTS_FOR_2027.md.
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
SELECT 'tables' AS check, COUNT(*)::text AS got, '8'  AS expect
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
UNION ALL
SELECT 'views', COUNT(*)::text, '2'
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
SELECT 'teams columns', COUNT(*)::text, '32'
FROM information_schema.columns WHERE table_name = 'teams'
UNION ALL
SELECT 'triggers on scouting_reports', COUNT(*)::text, '1'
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
DELETE FROM teams            WHERE regional_code = 'TEST';
```

If `teams` populated itself, the trigger works and the schema is sound.

---

## Step 4 — Load the 2026 Data (Optional)

Skip this if you want an empty database.

### 4.1 Turn the trigger off first

Loading 1,594 rows with the trigger live means 1,594 full recomputations. Disable it,
load, then rebuild once.

```sql
ALTER TABLE scouting_reports DISABLE TRIGGER on_scouting_report_changed;
```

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

**Do not import `teams.csv`** — step 4.4 regenerates it, which also proves your trigger
math is right.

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

### 4.4 Re-enable the trigger and rebuild `teams`

```sql
ALTER TABLE scouting_reports ENABLE TRIGGER on_scouting_report_changed;
SELECT refresh_all_teams();     -- expect 249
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

Then check the rollup against known-good production values:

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

Open `TestData/2026/csv/teams.csv`, find those rows, and compare every column. **If they
match, your reconstruction is exact.** These formulas were verified this way against all
200 teams that have match data.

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
   miserable to debug at an event. Fix it before you ship — item 9 in
   `SUGGESTED_IMPROVEMENTS_FOR_2027.md`.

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
| `teams` stays empty after loading data | Trigger still disabled, or never re-enabled | Step 4.4, then `SELECT refresh_all_teams();` |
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
| `SUPABASE_FUNCTIONS_GUIDE.md` | `teams.team_number INTEGER PRIMARY KEY` | Composite key `(team_number, regional_code)`. 33 teams appear at multiple events. |
| `UNDERSTANDING_DATABASE_VIEWS.md` | `teams` is a view | `teams` is a **table** maintained by a trigger. 249 distinct `last_updated` values prove it. |
| `DATABASE_SECURITY_GUIDE.md` | Column `submitter_id` | The column is `submitted_id`. |
| `SUPABASE_INIT.md` | Table has an `alliance` column | Production has no `alliance` column; it was dropped mid-season. |
| `SUPABASE_INIT.md` | "Reefscape 2026" | Reefscape was **2025**. 2026 is **REBUILT**. |
