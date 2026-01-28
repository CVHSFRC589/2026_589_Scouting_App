# Supabase Triggers and Functions Guide

This guide teaches you how to use PostgreSQL triggers and functions to automatically populate derived tables when scouting reports are submitted. You'll learn how to split data from the unified `scouting_reports` table into your three derived tables: `match_reports`, `pit_reports`, and `teams`.

---

## Table of Contents

1. [Overview: The Derived Tables Pattern](#1-overview-the-derived-tables-pattern)
2. [Understanding Triggers](#2-understanding-triggers)
3. [The NEW and OLD Variables](#3-the-new-and-old-variables)
4. [Setting Up Your Derived Tables](#4-setting-up-your-derived-tables)
5. [Writing Trigger Functions](#5-writing-trigger-functions)
6. [Creating and Attaching Triggers](#6-creating-and-attaching-triggers)
7. [Complete Implementation](#7-complete-implementation)
8. [Testing Your Triggers](#8-testing-your-triggers)
9. [Handling Updates and Deletes](#9-handling-updates-and-deletes)
10. [Debugging and Troubleshooting](#10-debugging-and-troubleshooting)
11. [Best Practices](#11-best-practices)

---

## 1. Overview: The Derived Tables Pattern

### What Are We Building?

When a scout submits a report to `scouting_reports`, we want to automatically:

1. **Extract match data** → insert into `match_reports` table
2. **Extract pit data** → insert into `pit_reports` table
3. **Update team info** → upsert into `teams` table

```
                    ┌─────────────────────────────┐
                    │       scouting_reports       │
                    │    (unified input table)     │
                    └──────────────┬──────────────┘
                                   │
                         TRIGGER FIRES
                                   │
            ┌──────────────────────┼──────────────────────┐
            │                      │                      │
            ▼                      ▼                      ▼
  ┌─────────────────┐   ┌─────────────────┐   ┌─────────────────┐
  │  match_reports  │   │   pit_reports   │   │      teams      │
  │ (if report_type │   │ (if report_type │   │   (always -     │
  │   = 'match')    │   │    = 'pit')     │   │  track teams)   │
  └─────────────────┘   └─────────────────┘   └─────────────────┘
```

### Why Use Triggers?

| Manual Approach | Trigger Approach |
|-----------------|------------------|
| App must insert into multiple tables | App inserts once, database handles the rest |
| Easy to forget a table | Automatic and consistent |
| Network round trips for each insert | Single database transaction |
| Logic duplicated in frontend/backend | Logic lives in one place |

---

## 2. Understanding Triggers

### What Is a Trigger?

A **trigger** is a database instruction that says: "When X happens to this table, automatically do Y."

### Trigger Anatomy

```sql
CREATE TRIGGER trigger_name           -- Name your trigger
    AFTER INSERT                      -- When to fire (timing + event)
    ON scouting_reports               -- Which table to watch
    FOR EACH ROW                      -- Run once per affected row
    EXECUTE FUNCTION function_name(); -- What to do
```

### Timing Options

| Timing | When It Runs | Use Case |
|--------|--------------|----------|
| `BEFORE INSERT` | Before the row is saved | Modify or validate the data first |
| `AFTER INSERT` | After the row is saved | Copy data to other tables (our use case) |
| `BEFORE UPDATE` | Before changes are saved | Validate changes |
| `AFTER UPDATE` | After changes are saved | Sync changes to other tables |
| `AFTER DELETE` | After row is removed | Clean up related data |

### Why AFTER INSERT?

We use `AFTER INSERT` because:
- The row is guaranteed to exist (won't fail mid-process)
- We have access to the auto-generated `id`
- If our trigger fails, the original insert is rolled back (data consistency)

---

## 3. The NEW and OLD Variables

Inside trigger functions, PostgreSQL gives you special variables to access row data:

### The NEW Variable

`NEW` contains the data being inserted or the new values in an update.

```sql
-- If someone inserts: INSERT INTO scouting_reports (team_number, ...) VALUES (589, ...)
-- Then inside the trigger:
NEW.team_number  -- equals 589
NEW.report_type  -- equals 'match' or 'pit'
NEW.id           -- the auto-generated ID
```

### The OLD Variable

`OLD` contains the previous data (only available in UPDATE and DELETE triggers).

```sql
-- If someone updates a row, changing team_number from 589 to 254:
OLD.team_number  -- equals 589 (the old value)
NEW.team_number  -- equals 254 (the new value)
```

### Accessing Fields

You access fields using dot notation:

```sql
-- Common fields you'll use
NEW.id                    -- Auto-generated primary key
NEW.report_type           -- 'match' or 'pit'
NEW.team_number           -- FRC team number
NEW.regional_code         -- Event code
NEW.submitter_username    -- Who submitted
NEW.submitted_at          -- When submitted

-- Match-specific fields
NEW.match_number          -- Match number
NEW.alliance              -- 'red' or 'blue'
NEW.auto_fuel_scored      -- Points in auto
NEW.tele_fuel_scored      -- Points in teleop

-- Pit-specific fields
NEW.vision_system         -- e.g., 'Limelight 3'
NEW.drivetrain_type       -- e.g., 'Swerve'
```

---

## 4. Setting Up Your Derived Tables

Before creating triggers, ensure your derived tables exist. Here are example schemas:

### match_reports Table

```sql
CREATE TABLE IF NOT EXISTS match_reports (
    id SERIAL PRIMARY KEY,

    -- Reference to original report
    scouting_report_id INTEGER REFERENCES scouting_reports(id),

    -- Identification
    team_number INTEGER NOT NULL,
    regional_code TEXT NOT NULL,
    match_number INTEGER NOT NULL,
    alliance TEXT CHECK (alliance IN ('red', 'blue')),

    -- Auto period
    starting_position TEXT,
    auto_fuel_scored INTEGER DEFAULT 0,
    auto_fuel_passed INTEGER DEFAULT 0,
    auto_climb_level1 BOOLEAN DEFAULT FALSE,
    auto_climb_fail BOOLEAN DEFAULT FALSE,

    -- Teleop period
    tele_fuel_scored INTEGER DEFAULT 0,
    tele_fuel_passed INTEGER DEFAULT 0,
    tele_climb_level1 BOOLEAN DEFAULT FALSE,
    tele_climb_level2 BOOLEAN DEFAULT FALSE,
    tele_climb_level3 BOOLEAN DEFAULT FALSE,
    tele_climb_fail1 BOOLEAN DEFAULT FALSE,
    tele_climb_fail2 BOOLEAN DEFAULT FALSE,
    tele_climb_fail3 BOOLEAN DEFAULT FALSE,

    -- Post-game observations
    driver_rating INTEGER CHECK (driver_rating BETWEEN 1 AND 5),
    was_disabled BOOLEAN DEFAULT FALSE,
    was_no_show BOOLEAN DEFAULT FALSE,
    played_defense BOOLEAN DEFAULT FALSE,
    had_malfunction BOOLEAN DEFAULT FALSE,
    match_comments TEXT,

    -- Metadata
    submitter_username TEXT NOT NULL,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Prevent duplicate reports for same team/match
    UNIQUE(team_number, regional_code, match_number)
);

-- Index for common queries
CREATE INDEX IF NOT EXISTS idx_match_reports_team
    ON match_reports(team_number, regional_code);
```

### pit_reports Table

```sql
CREATE TABLE IF NOT EXISTS pit_reports (
    id SERIAL PRIMARY KEY,

    -- Reference to original report
    scouting_report_id INTEGER REFERENCES scouting_reports(id),

    -- Identification
    team_number INTEGER NOT NULL,
    regional_code TEXT NOT NULL,

    -- Robot capabilities
    vision_system TEXT,
    drivetrain_type TEXT,
    fuel_capacity TEXT,
    ground_intake BOOLEAN DEFAULT FALSE,
    outpost_intake BOOLEAN DEFAULT FALSE,

    -- Climbing capabilities
    pit_climb_l1 BOOLEAN DEFAULT FALSE,
    pit_climb_l2 BOOLEAN DEFAULT FALSE,
    pit_climb_l3 BOOLEAN DEFAULT FALSE,
    pit_no_climb BOOLEAN DEFAULT FALSE,

    -- Mobility
    can_bump BOOLEAN DEFAULT FALSE,
    can_trench BOOLEAN DEFAULT FALSE,

    -- Additional info
    pit_comments TEXT,
    robot_photo_url TEXT,

    -- Metadata
    submitter_username TEXT NOT NULL,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- One pit report per team per regional
    UNIQUE(team_number, regional_code)
);

-- Index for lookups
CREATE INDEX IF NOT EXISTS idx_pit_reports_team
    ON pit_reports(team_number, regional_code);
```

### teams Table

```sql
CREATE TABLE IF NOT EXISTS teams (
    team_number INTEGER NOT NULL,
    regional_code TEXT NOT NULL,

    -- Status flags
    has_pit_data BOOLEAN DEFAULT FALSE,
    has_match_data BOOLEAN DEFAULT FALSE,

    -- Aggregated pit info (copied from latest pit report)
    vision_system TEXT,
    drivetrain_type TEXT,
    fuel_capacity TEXT,
    ground_intake BOOLEAN,
    can_climb_l1 BOOLEAN,
    can_climb_l2 BOOLEAN,
    can_climb_l3 BOOLEAN,

    -- Aggregated match statistics
    matches_played INTEGER DEFAULT 0,
    avg_auto_score NUMERIC(6,2) DEFAULT 0,
    avg_tele_score NUMERIC(6,2) DEFAULT 0,
    avg_total_score NUMERIC(6,2) DEFAULT 0,
    avg_driver_rating NUMERIC(3,2) DEFAULT 0,
    climb_success_rate NUMERIC(5,2) DEFAULT 0,

    -- Metadata
    first_seen_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Primary key
    PRIMARY KEY (team_number, regional_code)
);
```

---

## 5. Writing Trigger Functions

### Basic Structure

A trigger function must:
1. Be declared with `RETURNS trigger`
2. Return `NEW` (for INSERT/UPDATE) or `OLD` (for DELETE)

```sql
CREATE OR REPLACE FUNCTION my_trigger_function()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Your logic here

    RETURN NEW;  -- Required for INSERT/UPDATE triggers
END;
$$;
```

### Function: Populate match_reports

This function extracts match data from a scouting report:

```sql
CREATE OR REPLACE FUNCTION populate_match_report()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Only process match reports
    IF NEW.report_type = 'match' THEN
        INSERT INTO match_reports (
            scouting_report_id,
            team_number,
            regional_code,
            match_number,
            alliance,
            starting_position,
            auto_fuel_scored,
            auto_fuel_passed,
            auto_climb_level1,
            auto_climb_fail,
            tele_fuel_scored,
            tele_fuel_passed,
            tele_climb_level1,
            tele_climb_level2,
            tele_climb_level3,
            tele_climb_fail1,
            tele_climb_fail2,
            tele_climb_fail3,
            driver_rating,
            was_disabled,
            was_no_show,
            played_defense,
            had_malfunction,
            match_comments,
            submitter_username,
            submitted_at
        ) VALUES (
            NEW.id,
            NEW.team_number,
            NEW.regional_code,
            NEW.match_number,
            NEW.alliance,
            NEW.starting_position,
            COALESCE(NEW.auto_fuel_scored, 0),
            COALESCE(NEW.auto_fuel_passed, 0),
            COALESCE(NEW.auto_climb_level1, FALSE),
            COALESCE(NEW.auto_climb_fail, FALSE),
            COALESCE(NEW.tele_fuel_scored, 0),
            COALESCE(NEW.tele_fuel_passed, 0),
            COALESCE(NEW.tele_climb_level1, FALSE),
            COALESCE(NEW.tele_climb_level2, FALSE),
            COALESCE(NEW.tele_climb_level3, FALSE),
            COALESCE(NEW.tele_climb_fail1, FALSE),
            COALESCE(NEW.tele_climb_fail2, FALSE),
            COALESCE(NEW.tele_climb_fail3, FALSE),
            NEW.driver_rating,
            COALESCE(NEW.was_disabled, FALSE),
            COALESCE(NEW.was_no_show, FALSE),
            COALESCE(NEW.played_defense, FALSE),
            COALESCE(NEW.had_malfunction, FALSE),
            NEW.match_comments,
            NEW.submitter_username,
            COALESCE(NEW.submitted_at, NOW())
        )
        ON CONFLICT (team_number, regional_code, match_number)
        DO UPDATE SET
            -- Update with newer data if report is resubmitted
            alliance = EXCLUDED.alliance,
            auto_fuel_scored = EXCLUDED.auto_fuel_scored,
            tele_fuel_scored = EXCLUDED.tele_fuel_scored,
            driver_rating = EXCLUDED.driver_rating,
            match_comments = EXCLUDED.match_comments,
            submitted_at = EXCLUDED.submitted_at;
    END IF;

    RETURN NEW;
END;
$$;
```

### Function: Populate pit_reports

This function extracts pit scouting data:

```sql
CREATE OR REPLACE FUNCTION populate_pit_report()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Only process pit reports
    IF NEW.report_type = 'pit' THEN
        INSERT INTO pit_reports (
            scouting_report_id,
            team_number,
            regional_code,
            vision_system,
            drivetrain_type,
            fuel_capacity,
            ground_intake,
            outpost_intake,
            pit_climb_l1,
            pit_climb_l2,
            pit_climb_l3,
            pit_no_climb,
            can_bump,
            can_trench,
            pit_comments,
            robot_photo_url,
            submitter_username,
            submitted_at
        ) VALUES (
            NEW.id,
            NEW.team_number,
            NEW.regional_code,
            NEW.vision_system,
            NEW.drivetrain_type,
            NEW.fuel_capacity,
            COALESCE(NEW.ground_intake, FALSE),
            COALESCE(NEW.outpost_intake, FALSE),
            COALESCE(NEW.pit_climb_l1, FALSE),
            COALESCE(NEW.pit_climb_l2, FALSE),
            COALESCE(NEW.pit_climb_l3, FALSE),
            COALESCE(NEW.pit_no_climb, FALSE),
            COALESCE(NEW.can_bump, FALSE),
            COALESCE(NEW.can_trench, FALSE),
            NEW.pit_comments,
            NEW.robot_photo_url,
            NEW.submitter_username,
            COALESCE(NEW.submitted_at, NOW())
        )
        ON CONFLICT (team_number, regional_code)
        DO UPDATE SET
            -- Update with newer pit data
            vision_system = EXCLUDED.vision_system,
            drivetrain_type = EXCLUDED.drivetrain_type,
            fuel_capacity = EXCLUDED.fuel_capacity,
            ground_intake = EXCLUDED.ground_intake,
            outpost_intake = EXCLUDED.outpost_intake,
            pit_climb_l1 = EXCLUDED.pit_climb_l1,
            pit_climb_l2 = EXCLUDED.pit_climb_l2,
            pit_climb_l3 = EXCLUDED.pit_climb_l3,
            pit_comments = EXCLUDED.pit_comments,
            robot_photo_url = EXCLUDED.robot_photo_url,
            submitted_at = EXCLUDED.submitted_at;
    END IF;

    RETURN NEW;
END;
$$;
```

### Function: Update teams Table

This function maintains the teams summary table:

```sql
CREATE OR REPLACE FUNCTION update_teams_table()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- First, ensure the team exists in the teams table
    INSERT INTO teams (team_number, regional_code)
    VALUES (NEW.team_number, NEW.regional_code)
    ON CONFLICT (team_number, regional_code) DO NOTHING;

    -- Update based on report type
    IF NEW.report_type = 'pit' THEN
        -- Update pit-related fields
        UPDATE teams
        SET
            has_pit_data = TRUE,
            vision_system = NEW.vision_system,
            drivetrain_type = NEW.drivetrain_type,
            fuel_capacity = NEW.fuel_capacity,
            ground_intake = NEW.ground_intake,
            can_climb_l1 = NEW.pit_climb_l1,
            can_climb_l2 = NEW.pit_climb_l2,
            can_climb_l3 = NEW.pit_climb_l3,
            last_updated_at = NOW()
        WHERE team_number = NEW.team_number
          AND regional_code = NEW.regional_code;

    ELSIF NEW.report_type = 'match' THEN
        -- Recalculate match statistics
        UPDATE teams t
        SET
            has_match_data = TRUE,
            matches_played = stats.match_count,
            avg_auto_score = stats.avg_auto,
            avg_tele_score = stats.avg_tele,
            avg_total_score = stats.avg_auto + stats.avg_tele,
            avg_driver_rating = stats.avg_driver,
            climb_success_rate = stats.climb_rate,
            last_updated_at = NOW()
        FROM (
            SELECT
                team_number,
                regional_code,
                COUNT(*) as match_count,
                ROUND(AVG(COALESCE(auto_fuel_scored, 0)), 2) as avg_auto,
                ROUND(AVG(COALESCE(tele_fuel_scored, 0)), 2) as avg_tele,
                ROUND(AVG(COALESCE(driver_rating, 3)), 2) as avg_driver,
                ROUND(
                    100.0 * SUM(
                        CASE WHEN tele_climb_level1 OR tele_climb_level2 OR tele_climb_level3
                        THEN 1 ELSE 0 END
                    )::NUMERIC / NULLIF(COUNT(*), 0),
                    2
                ) as climb_rate
            FROM scouting_reports
            WHERE report_type = 'match'
              AND team_number = NEW.team_number
              AND regional_code = NEW.regional_code
            GROUP BY team_number, regional_code
        ) stats
        WHERE t.team_number = NEW.team_number
          AND t.regional_code = NEW.regional_code;
    END IF;

    RETURN NEW;
END;
$$;
```

---

## 6. Creating and Attaching Triggers

Now we connect our functions to the `scouting_reports` table:

### Create the Triggers

```sql
-- Trigger for match_reports
DROP TRIGGER IF EXISTS trg_populate_match_report ON scouting_reports;
CREATE TRIGGER trg_populate_match_report
    AFTER INSERT ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION populate_match_report();

-- Trigger for pit_reports
DROP TRIGGER IF EXISTS trg_populate_pit_report ON scouting_reports;
CREATE TRIGGER trg_populate_pit_report
    AFTER INSERT ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION populate_pit_report();

-- Trigger for teams
DROP TRIGGER IF EXISTS trg_update_teams ON scouting_reports;
CREATE TRIGGER trg_update_teams
    AFTER INSERT ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION update_teams_table();
```

### Understanding Trigger Order

When you have multiple triggers on the same event, they run in **alphabetical order** by trigger name. Our triggers run as:

1. `trg_populate_match_report`
2. `trg_populate_pit_report`
3. `trg_update_teams`

This doesn't matter for our use case since they operate on different tables, but it's good to know.

---

## 7. Complete Implementation

Here's the complete SQL to set up everything. Run this in the Supabase SQL Editor:

```sql
-- ============================================================
-- PART 1: CREATE DERIVED TABLES
-- ============================================================

-- match_reports table
CREATE TABLE IF NOT EXISTS match_reports (
    id SERIAL PRIMARY KEY,
    scouting_report_id INTEGER REFERENCES scouting_reports(id),
    team_number INTEGER NOT NULL,
    regional_code TEXT NOT NULL,
    match_number INTEGER NOT NULL,
    alliance TEXT CHECK (alliance IN ('red', 'blue')),
    starting_position TEXT,
    auto_fuel_scored INTEGER DEFAULT 0,
    auto_fuel_passed INTEGER DEFAULT 0,
    auto_climb_level1 BOOLEAN DEFAULT FALSE,
    auto_climb_fail BOOLEAN DEFAULT FALSE,
    tele_fuel_scored INTEGER DEFAULT 0,
    tele_fuel_passed INTEGER DEFAULT 0,
    tele_climb_level1 BOOLEAN DEFAULT FALSE,
    tele_climb_level2 BOOLEAN DEFAULT FALSE,
    tele_climb_level3 BOOLEAN DEFAULT FALSE,
    tele_climb_fail1 BOOLEAN DEFAULT FALSE,
    tele_climb_fail2 BOOLEAN DEFAULT FALSE,
    tele_climb_fail3 BOOLEAN DEFAULT FALSE,
    driver_rating INTEGER CHECK (driver_rating BETWEEN 1 AND 5),
    was_disabled BOOLEAN DEFAULT FALSE,
    was_no_show BOOLEAN DEFAULT FALSE,
    played_defense BOOLEAN DEFAULT FALSE,
    had_malfunction BOOLEAN DEFAULT FALSE,
    match_comments TEXT,
    submitter_username TEXT NOT NULL,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(team_number, regional_code, match_number)
);

-- pit_reports table
CREATE TABLE IF NOT EXISTS pit_reports (
    id SERIAL PRIMARY KEY,
    scouting_report_id INTEGER REFERENCES scouting_reports(id),
    team_number INTEGER NOT NULL,
    regional_code TEXT NOT NULL,
    vision_system TEXT,
    drivetrain_type TEXT,
    fuel_capacity TEXT,
    ground_intake BOOLEAN DEFAULT FALSE,
    outpost_intake BOOLEAN DEFAULT FALSE,
    pit_climb_l1 BOOLEAN DEFAULT FALSE,
    pit_climb_l2 BOOLEAN DEFAULT FALSE,
    pit_climb_l3 BOOLEAN DEFAULT FALSE,
    pit_no_climb BOOLEAN DEFAULT FALSE,
    can_bump BOOLEAN DEFAULT FALSE,
    can_trench BOOLEAN DEFAULT FALSE,
    pit_comments TEXT,
    robot_photo_url TEXT,
    submitter_username TEXT NOT NULL,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(team_number, regional_code)
);

-- teams table
CREATE TABLE IF NOT EXISTS teams (
    team_number INTEGER NOT NULL,
    regional_code TEXT NOT NULL,
    has_pit_data BOOLEAN DEFAULT FALSE,
    has_match_data BOOLEAN DEFAULT FALSE,
    vision_system TEXT,
    drivetrain_type TEXT,
    fuel_capacity TEXT,
    ground_intake BOOLEAN,
    can_climb_l1 BOOLEAN,
    can_climb_l2 BOOLEAN,
    can_climb_l3 BOOLEAN,
    matches_played INTEGER DEFAULT 0,
    avg_auto_score NUMERIC(6,2) DEFAULT 0,
    avg_tele_score NUMERIC(6,2) DEFAULT 0,
    avg_total_score NUMERIC(6,2) DEFAULT 0,
    avg_driver_rating NUMERIC(3,2) DEFAULT 0,
    climb_success_rate NUMERIC(5,2) DEFAULT 0,
    first_seen_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (team_number, regional_code)
);

-- ============================================================
-- PART 2: CREATE TRIGGER FUNCTIONS
-- ============================================================

-- Function to populate match_reports
CREATE OR REPLACE FUNCTION populate_match_report()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.report_type = 'match' THEN
        INSERT INTO match_reports (
            scouting_report_id, team_number, regional_code, match_number,
            alliance, starting_position, auto_fuel_scored, auto_fuel_passed,
            auto_climb_level1, auto_climb_fail, tele_fuel_scored, tele_fuel_passed,
            tele_climb_level1, tele_climb_level2, tele_climb_level3,
            tele_climb_fail1, tele_climb_fail2, tele_climb_fail3,
            driver_rating, was_disabled, was_no_show, played_defense,
            had_malfunction, match_comments, submitter_username, submitted_at
        ) VALUES (
            NEW.id, NEW.team_number, NEW.regional_code, NEW.match_number,
            NEW.alliance, NEW.starting_position,
            COALESCE(NEW.auto_fuel_scored, 0), COALESCE(NEW.auto_fuel_passed, 0),
            COALESCE(NEW.auto_climb_level1, FALSE), COALESCE(NEW.auto_climb_fail, FALSE),
            COALESCE(NEW.tele_fuel_scored, 0), COALESCE(NEW.tele_fuel_passed, 0),
            COALESCE(NEW.tele_climb_level1, FALSE), COALESCE(NEW.tele_climb_level2, FALSE),
            COALESCE(NEW.tele_climb_level3, FALSE), COALESCE(NEW.tele_climb_fail1, FALSE),
            COALESCE(NEW.tele_climb_fail2, FALSE), COALESCE(NEW.tele_climb_fail3, FALSE),
            NEW.driver_rating, COALESCE(NEW.was_disabled, FALSE),
            COALESCE(NEW.was_no_show, FALSE), COALESCE(NEW.played_defense, FALSE),
            COALESCE(NEW.had_malfunction, FALSE), NEW.match_comments,
            NEW.submitter_username, COALESCE(NEW.submitted_at, NOW())
        )
        ON CONFLICT (team_number, regional_code, match_number)
        DO UPDATE SET
            alliance = EXCLUDED.alliance,
            auto_fuel_scored = EXCLUDED.auto_fuel_scored,
            tele_fuel_scored = EXCLUDED.tele_fuel_scored,
            driver_rating = EXCLUDED.driver_rating,
            match_comments = EXCLUDED.match_comments,
            submitted_at = EXCLUDED.submitted_at;
    END IF;
    RETURN NEW;
END;
$$;

-- Function to populate pit_reports
CREATE OR REPLACE FUNCTION populate_pit_report()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.report_type = 'pit' THEN
        INSERT INTO pit_reports (
            scouting_report_id, team_number, regional_code,
            vision_system, drivetrain_type, fuel_capacity,
            ground_intake, outpost_intake, pit_climb_l1, pit_climb_l2,
            pit_climb_l3, pit_no_climb, can_bump, can_trench,
            pit_comments, robot_photo_url, submitter_username, submitted_at
        ) VALUES (
            NEW.id, NEW.team_number, NEW.regional_code,
            NEW.vision_system, NEW.drivetrain_type, NEW.fuel_capacity,
            COALESCE(NEW.ground_intake, FALSE), COALESCE(NEW.outpost_intake, FALSE),
            COALESCE(NEW.pit_climb_l1, FALSE), COALESCE(NEW.pit_climb_l2, FALSE),
            COALESCE(NEW.pit_climb_l3, FALSE), COALESCE(NEW.pit_no_climb, FALSE),
            COALESCE(NEW.can_bump, FALSE), COALESCE(NEW.can_trench, FALSE),
            NEW.pit_comments, NEW.robot_photo_url,
            NEW.submitter_username, COALESCE(NEW.submitted_at, NOW())
        )
        ON CONFLICT (team_number, regional_code)
        DO UPDATE SET
            vision_system = EXCLUDED.vision_system,
            drivetrain_type = EXCLUDED.drivetrain_type,
            fuel_capacity = EXCLUDED.fuel_capacity,
            ground_intake = EXCLUDED.ground_intake,
            outpost_intake = EXCLUDED.outpost_intake,
            pit_climb_l1 = EXCLUDED.pit_climb_l1,
            pit_climb_l2 = EXCLUDED.pit_climb_l2,
            pit_climb_l3 = EXCLUDED.pit_climb_l3,
            pit_comments = EXCLUDED.pit_comments,
            robot_photo_url = EXCLUDED.robot_photo_url,
            submitted_at = EXCLUDED.submitted_at;
    END IF;
    RETURN NEW;
END;
$$;

-- Function to update teams table
CREATE OR REPLACE FUNCTION update_teams_table()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Ensure team exists
    INSERT INTO teams (team_number, regional_code)
    VALUES (NEW.team_number, NEW.regional_code)
    ON CONFLICT (team_number, regional_code) DO NOTHING;

    IF NEW.report_type = 'pit' THEN
        UPDATE teams
        SET has_pit_data = TRUE,
            vision_system = NEW.vision_system,
            drivetrain_type = NEW.drivetrain_type,
            fuel_capacity = NEW.fuel_capacity,
            ground_intake = NEW.ground_intake,
            can_climb_l1 = NEW.pit_climb_l1,
            can_climb_l2 = NEW.pit_climb_l2,
            can_climb_l3 = NEW.pit_climb_l3,
            last_updated_at = NOW()
        WHERE team_number = NEW.team_number
          AND regional_code = NEW.regional_code;

    ELSIF NEW.report_type = 'match' THEN
        UPDATE teams t
        SET has_match_data = TRUE,
            matches_played = stats.match_count,
            avg_auto_score = stats.avg_auto,
            avg_tele_score = stats.avg_tele,
            avg_total_score = stats.avg_auto + stats.avg_tele,
            avg_driver_rating = stats.avg_driver,
            climb_success_rate = stats.climb_rate,
            last_updated_at = NOW()
        FROM (
            SELECT team_number, regional_code,
                COUNT(*) as match_count,
                ROUND(AVG(COALESCE(auto_fuel_scored, 0)), 2) as avg_auto,
                ROUND(AVG(COALESCE(tele_fuel_scored, 0)), 2) as avg_tele,
                ROUND(AVG(COALESCE(driver_rating, 3)), 2) as avg_driver,
                ROUND(100.0 * SUM(CASE WHEN tele_climb_level1 OR tele_climb_level2
                    OR tele_climb_level3 THEN 1 ELSE 0 END)::NUMERIC
                    / NULLIF(COUNT(*), 0), 2) as climb_rate
            FROM scouting_reports
            WHERE report_type = 'match'
              AND team_number = NEW.team_number
              AND regional_code = NEW.regional_code
            GROUP BY team_number, regional_code
        ) stats
        WHERE t.team_number = NEW.team_number
          AND t.regional_code = NEW.regional_code;
    END IF;

    RETURN NEW;
END;
$$;

-- ============================================================
-- PART 3: CREATE TRIGGERS
-- ============================================================

DROP TRIGGER IF EXISTS trg_populate_match_report ON scouting_reports;
CREATE TRIGGER trg_populate_match_report
    AFTER INSERT ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION populate_match_report();

DROP TRIGGER IF EXISTS trg_populate_pit_report ON scouting_reports;
CREATE TRIGGER trg_populate_pit_report
    AFTER INSERT ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION populate_pit_report();

DROP TRIGGER IF EXISTS trg_update_teams ON scouting_reports;
CREATE TRIGGER trg_update_teams
    AFTER INSERT ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION update_teams_table();
```

---

## 8. Testing Your Triggers

### Test 1: Insert a Match Report

```sql
-- Insert a match scouting report
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    match_number, alliance, auto_fuel_scored, tele_fuel_scored,
    driver_rating, tele_climb_level2
) VALUES (
    'test_scout', 'match', 589, 'TEST',
    1, 'blue', 3, 12, 4, TRUE
);

-- Check if it appeared in match_reports
SELECT * FROM match_reports WHERE team_number = 589;

-- Check if teams was updated
SELECT * FROM teams WHERE team_number = 589;
```

### Test 2: Insert a Pit Report

```sql
-- Insert a pit scouting report
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    vision_system, drivetrain_type, ground_intake, pit_climb_l2
) VALUES (
    'pit_scout', 'pit', 589, 'TEST',
    'Limelight 3', 'Swerve', TRUE, TRUE
);

-- Check if it appeared in pit_reports
SELECT * FROM pit_reports WHERE team_number = 589;

-- Check if teams was updated with pit data
SELECT team_number, has_pit_data, vision_system, drivetrain_type
FROM teams WHERE team_number = 589;
```

### Test 3: Add More Matches and Check Statistics

```sql
-- Add more matches
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    match_number, alliance, auto_fuel_scored, tele_fuel_scored,
    driver_rating, tele_climb_level2
) VALUES
    ('scout2', 'match', 589, 'TEST', 2, 'red', 4, 15, 5, TRUE),
    ('scout3', 'match', 589, 'TEST', 3, 'blue', 2, 10, 3, FALSE);

-- Check updated statistics
SELECT
    team_number,
    matches_played,
    avg_auto_score,
    avg_tele_score,
    avg_driver_rating,
    climb_success_rate
FROM teams
WHERE team_number = 589;
```

Expected result:
- `matches_played`: 3
- `avg_auto_score`: 3.00 (average of 3, 4, 2)
- `avg_tele_score`: 12.33 (average of 12, 15, 10)
- `avg_driver_rating`: 4.00 (average of 4, 5, 3)
- `climb_success_rate`: 66.67 (2 out of 3 climbed)

---

## 9. Handling Updates and Deletes

### Adding UPDATE Triggers

If you want to keep derived tables in sync when reports are edited:

```sql
-- Update trigger for match_reports
CREATE OR REPLACE FUNCTION handle_match_report_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.report_type = 'match' THEN
        UPDATE match_reports
        SET
            auto_fuel_scored = COALESCE(NEW.auto_fuel_scored, 0),
            tele_fuel_scored = COALESCE(NEW.tele_fuel_scored, 0),
            driver_rating = NEW.driver_rating,
            match_comments = NEW.match_comments
        WHERE scouting_report_id = NEW.id;

        -- Also recalculate team stats
        PERFORM update_teams_table();
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_handle_match_update ON scouting_reports;
CREATE TRIGGER trg_handle_match_update
    AFTER UPDATE ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION handle_match_report_update();
```

### Adding DELETE Triggers

To clean up derived tables when reports are deleted:

```sql
CREATE OR REPLACE FUNCTION handle_report_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Delete from appropriate derived table
    IF OLD.report_type = 'match' THEN
        DELETE FROM match_reports
        WHERE scouting_report_id = OLD.id;
    ELSIF OLD.report_type = 'pit' THEN
        DELETE FROM pit_reports
        WHERE scouting_report_id = OLD.id;
    END IF;

    -- Note: You may want to recalculate team stats here too

    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_handle_report_delete ON scouting_reports;
CREATE TRIGGER trg_handle_report_delete
    AFTER DELETE ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION handle_report_delete();
```

---

## 10. Debugging and Troubleshooting

### Check If Triggers Exist

```sql
SELECT
    trigger_name,
    event_manipulation,
    action_timing,
    action_statement
FROM information_schema.triggers
WHERE event_object_table = 'scouting_reports';
```

### Check If Functions Exist

```sql
SELECT
    proname as function_name,
    prosrc as function_body
FROM pg_proc
WHERE proname IN (
    'populate_match_report',
    'populate_pit_report',
    'update_teams_table'
);
```

### Common Errors and Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| `function does not exist` | Function wasn't created | Run the CREATE FUNCTION statement again |
| `permission denied` | RLS blocking access | Check Row Level Security policies |
| `duplicate key value` | UNIQUE constraint violated | Use ON CONFLICT clause |
| `null value in column` | Required field is NULL | Add COALESCE or check NEW values |
| `trigger function returned null` | Forgot RETURN NEW | Add `RETURN NEW;` at end of function |

### Debug with RAISE NOTICE

Add logging to see what's happening:

```sql
CREATE OR REPLACE FUNCTION populate_match_report()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Debug logging
    RAISE NOTICE 'Processing report: type=%, team=%, match=%',
        NEW.report_type, NEW.team_number, NEW.match_number;

    IF NEW.report_type = 'match' THEN
        RAISE NOTICE 'Inserting into match_reports...';
        -- ... rest of function
    END IF;

    RETURN NEW;
END;
$$;
```

View logs in Supabase Dashboard under **Database > Logs**.

---

## 11. Best Practices

### DO

| Practice | Why |
|----------|-----|
| Use `COALESCE` for nullable fields | Prevents NULL in derived tables |
| Use `ON CONFLICT` for upserts | Handles duplicate submissions gracefully |
| Keep trigger functions focused | One function, one job |
| Test with sample data first | Catch bugs before production |
| Use meaningful trigger names | `trg_populate_match_report` > `trigger1` |

### DON'T

| Anti-Pattern | Why It's Bad |
|--------------|--------------|
| Heavy computation in triggers | Slows down every insert |
| Calling external APIs in triggers | Can timeout or fail |
| Forgetting RETURN NEW | Trigger will fail silently |
| Circular triggers | A triggers B triggers A = infinite loop |

### Performance Tips

1. **Index foreign keys**: Add indexes to `scouting_report_id` columns
2. **Batch updates**: For bulk imports, disable triggers temporarily
3. **Limit calculations**: Only recalculate what changed, not everything

```sql
-- Disable triggers for bulk import
ALTER TABLE scouting_reports DISABLE TRIGGER ALL;

-- ... bulk insert ...

-- Re-enable triggers
ALTER TABLE scouting_reports ENABLE TRIGGER ALL;

-- Manually refresh derived tables after bulk import
SELECT refresh_teams_table();  -- If you have a batch refresh function
```

---

## Quick Reference

### Trigger Function Template

```sql
CREATE OR REPLACE FUNCTION my_trigger_function()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Check report type
    IF NEW.report_type = 'match' THEN
        -- Do something for match reports
    ELSIF NEW.report_type = 'pit' THEN
        -- Do something for pit reports
    END IF;

    RETURN NEW;  -- Don't forget this!
END;
$$;
```

### Create Trigger Template

```sql
DROP TRIGGER IF EXISTS my_trigger ON scouting_reports;
CREATE TRIGGER my_trigger
    AFTER INSERT ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION my_trigger_function();
```

### Useful Queries

```sql
-- List all triggers on a table
SELECT * FROM information_schema.triggers
WHERE event_object_table = 'scouting_reports';

-- List all functions
SELECT proname FROM pg_proc
WHERE pronamespace = 'public'::regnamespace;

-- Test insert
INSERT INTO scouting_reports (...) VALUES (...);

-- Check derived tables
SELECT * FROM match_reports ORDER BY id DESC LIMIT 5;
SELECT * FROM pit_reports ORDER BY id DESC LIMIT 5;
SELECT * FROM teams;
```

---

## Next Steps

After implementing triggers:

1. **Test thoroughly** with sample data
2. **Monitor performance** in the Supabase dashboard
3. **Set up RLS** (Row Level Security) on derived tables
4. **Update frontend** to read from derived tables for faster queries

---

*See also: [SUPABASE_FUNCTIONS_GUIDE.md](./SUPABASE_FUNCTIONS_GUIDE.md) for more on database functions.*

*Questions? Ask a mentor or check the Supabase documentation.*
