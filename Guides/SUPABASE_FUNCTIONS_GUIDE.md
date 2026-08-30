# Supabase Functions Guide

This guide explains Supabase database functions—what they are, where they live, how they work, and how to use them to create derived tables. You'll learn by building a `teams` table that automatically extracts team data from your `scouting_reports` table.

---

## Table of Contents

1. [What Are Supabase Functions?](#1-what-are-supabase-functions)
2. [Where Do Functions Live?](#2-where-do-functions-live)
3. [How Functions Work](#3-how-functions-work)
4. [Types of Functions](#4-types-of-functions)
5. [Creating Your First Function](#5-creating-your-first-function)
6. [Walkthrough: Building the Teams Derived Table](#6-walkthrough-building-the-teams-derived-table)
7. [Testing Your Function](#7-testing-your-function)
8. [Automating with Triggers](#8-automating-with-triggers)
9. [Troubleshooting](#9-troubleshooting)
10. [Key Concepts Summary](#10-key-concepts-summary)

---

## 1. What Are Supabase Functions?

Supabase functions are **PostgreSQL functions** that run directly inside your database. Think of them as reusable chunks of code that live in the database itself, not in your app.

### Why Use Database Functions?

| Benefit | Explanation |
|---------|-------------|
| **Speed** | Data doesn't travel over the network—processing happens right where the data lives |
| **Consistency** | Logic runs the same way no matter which app or user triggers it |
| **Automation** | Functions can run automatically when data changes (via triggers) |
| **Security** | Sensitive logic stays in the database, not exposed in client code |
| **Reusability** | Write once, call from anywhere (frontend, backend, SQL editor) |

### Real-World Analogy

Imagine you have a filing cabinet (your database) and you hire an assistant to organize files.

- **Without functions**: Every time you need files reorganized, you pull them out, sort them at your desk, and put them back.
- **With functions**: You give the assistant instructions once. Now you just say "reorganize!" and they do it right there at the cabinet.

The assistant (function) lives at the cabinet (database) and knows how to do the job without you micromanaging.

---

## 2. Where Do Functions Live?

Functions are stored **inside your Supabase PostgreSQL database**. They're not separate servers or services—they're part of the database itself.

### Location Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                     SUPABASE PROJECT                            │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                    PostgreSQL Database                     │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │  │
│  │  │   TABLES    │  │  FUNCTIONS  │  │  TRIGGERS   │        │  │
│  │  │             │  │             │  │             │        │  │
│  │  │ scouting_   │  │ refresh_    │  │ on_report_  │        │  │
│  │  │ reports     │  │ teams()     │  │ inserted    │        │  │
│  │  │             │  │             │  │             │        │  │
│  │  │ teams       │  │ calculate_  │  │ on_report_  │        │  │
│  │  │             │  │ averages()  │  │ updated     │        │  │
│  │  └─────────────┘  └─────────────┘  └─────────────┘        │  │
│  │                                                            │  │
│  └───────────────────────────────────────────────────────────┘  │
│                              ▲                                   │
│                              │                                   │
│                    ┌─────────┴─────────┐                        │
│                    │   Supabase API    │                        │
│                    │  (REST/Realtime)  │                        │
│                    └───────────────────┘                        │
└─────────────────────────────────────────────────────────────────┘
                               ▲
                               │
              ┌────────────────┼────────────────┐
              │                │                │
        ┌─────┴─────┐   ┌─────┴─────┐   ┌─────┴─────┐
        │  Frontend │   │  Backend  │   │ SQL Editor│
        │    App    │   │   API     │   │           │
        └───────────┘   └───────────┘   └───────────┘
```

### How to Access Functions in Supabase

1. Go to your Supabase project dashboard
2. Click **Database** in the left sidebar
3. Click **Functions** to see all your functions

Or use the **SQL Editor** to create and manage functions directly.

---

## 3. How Functions Work

A PostgreSQL function has four main parts:

```sql
CREATE OR REPLACE FUNCTION function_name()      -- 1. Name
RETURNS return_type                              -- 2. What it gives back
LANGUAGE plpgsql                                 -- 3. Language
AS $$                                            -- 4. Body (the code)
BEGIN
    -- Your code here
END;
$$;
```

### Breaking It Down

| Part | Purpose | Example |
|------|---------|---------|
| **Name** | How you call the function | `refresh_teams()` |
| **Returns** | What type of data comes back | `void`, `integer`, `TABLE(...)` |
| **Language** | What syntax the body uses | `plpgsql` (PostgreSQL's procedural language) |
| **Body** | The actual instructions | SQL statements between `BEGIN` and `END` |

### Simple Example

Here's a function that counts how many teams we've scouted:

```sql
CREATE OR REPLACE FUNCTION count_scouted_teams()
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
    team_count integer;
BEGIN
    SELECT COUNT(DISTINCT team_number)
    INTO team_count
    FROM scouting_reports;

    RETURN team_count;
END;
$$;
```

### Calling a Function

Once created, you can call it like this:

```sql
-- In SQL
SELECT count_scouted_teams();

-- Result: 42
```

---

## 4. Types of Functions

### Type 1: Action Functions (RETURNS void)

Do something but don't return data. Like pressing a button.

```sql
CREATE OR REPLACE FUNCTION clear_old_reports()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    DELETE FROM scouting_reports
    WHERE submitted_at < NOW() - INTERVAL '1 year';
END;
$$;
```

### Type 2: Value Functions (RETURNS single value)

Calculate and return one piece of data.

```sql
CREATE OR REPLACE FUNCTION get_average_score(p_team_number integer)
RETURNS numeric
LANGUAGE plpgsql
AS $$
DECLARE
    avg_score numeric;
BEGIN
    SELECT AVG(tele_fuel_scored)
    INTO avg_score
    FROM scouting_reports
    WHERE team_number = p_team_number
      AND report_type = 'match';

    RETURN COALESCE(avg_score, 0);
END;
$$;
```

### Type 3: Table Functions (RETURNS TABLE)

Return multiple rows, like a query result.

```sql
CREATE OR REPLACE FUNCTION get_top_teams(limit_count integer)
RETURNS TABLE(team_number integer, total_score bigint)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT sr.team_number, SUM(sr.tele_fuel_scored)::bigint as total_score
    FROM scouting_reports sr
    WHERE sr.report_type = 'match'
    GROUP BY sr.team_number
    ORDER BY total_score DESC
    LIMIT limit_count;
END;
$$;
```

### Type 4: Trigger Functions (RETURNS trigger)

Run automatically when data changes. More on this in [Section 8](#8-automating-with-triggers).

---

## 5. Creating Your First Function

Let's create a simple function in Supabase step by step.

### Step 1: Open the SQL Editor

1. Go to your Supabase project
2. Click **SQL Editor** in the left sidebar
3. Click **New query**

### Step 2: Write the Function

Copy and paste this code:

```sql
-- A simple function that returns a greeting
CREATE OR REPLACE FUNCTION hello_scouting()
RETURNS text
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN 'Hello from Team 589 Scouting Database!';
END;
$$;
```

### Step 3: Run the Query

Click the **Run** button (or press Ctrl+Enter / Cmd+Enter)

You should see: `Success. No rows returned`

### Step 4: Test the Function

Create a new query and run:

```sql
SELECT hello_scouting();
```

You should see:

| hello_scouting |
|----------------|
| Hello from Team 589 Scouting Database! |

Congratulations! You've created your first Supabase function.

---

## 6. Walkthrough: Building the Teams Derived Table

Now let's build something useful: a `teams` table that extracts and summarizes team information from `scouting_reports`.

### What Is a Derived Table?

A **derived table** contains data computed from another table. Instead of storing raw scouting reports, we derive summary information about each team.

```
┌─────────────────────────┐           ┌─────────────────────────┐
│    scouting_reports     │           │        teams            │
│    (raw data)           │  ──────►  │    (derived data)       │
├─────────────────────────┤           ├─────────────────────────┤
│ Team 589, Match 1       │           │ Team 589                │
│ Team 589, Match 2       │   func    │   avg_score: 45         │
│ Team 589, Match 3       │  ──────►  │   matches_played: 5     │
│ Team 254, Match 1       │           │   has_pit_data: true    │
│ Team 254, Match 2       │           │                         │
│ Team 589, Pit Scout     │           │ Team 254                │
│ Team 254, Pit Scout     │           │   avg_score: 67         │
│ ...                     │           │   matches_played: 4     │
└─────────────────────────┘           └─────────────────────────┘
```

### Step 1: Create the Teams Table

First, we need a table to hold our derived data. Run this in the SQL Editor:

```sql
-- Create the teams derived table
-- ⚠️ CORRECTED August 2026 -- see the note below this code block.
-- The original version of this guide declared:
--     team_number INTEGER PRIMARY KEY,
-- which is wrong: it allows a team to exist at only ONE event.
-- The shipped 2026 schema uses a composite primary key.
CREATE TABLE IF NOT EXISTS teams (
    -- Primary identification
    team_number INTEGER NOT NULL,
    regional_code TEXT NOT NULL,

    -- Pit scouting data (copied from pit reports)
    has_pit_data BOOLEAN DEFAULT FALSE,
    vision_system TEXT,
    drivetrain_type TEXT,
    fuel_capacity TEXT,
    ground_intake BOOLEAN,
    outpost_intake BOOLEAN,
    can_climb_l1 BOOLEAN,
    can_climb_l2 BOOLEAN,
    can_climb_l3 BOOLEAN,
    can_bump BOOLEAN,
    can_trench BOOLEAN,
    robot_photo_url TEXT,
    pit_comments TEXT,

    -- Match statistics (calculated from match reports)
    matches_scouted INTEGER DEFAULT 0,
    avg_auto_fuel NUMERIC(5,2) DEFAULT 0,
    avg_tele_fuel NUMERIC(5,2) DEFAULT 0,
    avg_driver_rating NUMERIC(3,2) DEFAULT 0,
    climb_success_rate NUMERIC(5,2) DEFAULT 0,

    -- Metadata
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- A team can appear at several events, so the key is the PAIR
    PRIMARY KEY (team_number, regional_code)
);

-- Add an index for faster lookups by regional
CREATE INDEX IF NOT EXISTS idx_teams_regional ON teams(regional_code);
```

> **⚠️ Note — August 2026: this section was never shipped.**
>
> We captured the live 2026 schema and there is **no `teams` table and no
> `refresh_teams_table` function** in the database. `teams` was built as a **view**
> instead — see [UNDERSTANDING_DATABASE_VIEWS.md](./UNDERSTANDING_DATABASE_VIEWS.md)
> and [SUPABASE_2026_DB_INIT.md](./SUPABASE_2026_DB_INIT.md) Script 3.
>
> That makes this section a **teaching exercise in the pattern**, not a description of
> the app. It is still worth reading — `INSERT ... ON CONFLICT ... DO UPDATE`, and the
> trade-off between a stored rollup and a computed one, are both real and useful. Just
> don't expect to find these objects in the database.
>
> Two things to fix if you ever do build it this way:
>
> **1. `team_number INTEGER PRIMARY KEY` is wrong.** It allows a team to exist at
> exactly one event. In the 2026 data, **33 teams appear at two or more events** — team
> 589 at six. It needs to be `PRIMARY KEY (team_number, regional_code)`, which is also
> what every `ON CONFLICT (team_number, regional_code)` clause below assumes.
>
> **2. The real rollup has 32 columns, not the 20 here** — including
> `auto_l1_accuracy`, the three `tele_l*_accuracy` columns, and the four `amt*` counts.
>
> And a genuine trap in the shipped view: **`avg_auto_fuel` and `avg_tele_fuel` include
> *passed* fuel, while `avg_total_fuel_scored` does not.** Similar names, different
> measurements, and the app uses both.

### Step 2: Create the Refresh Function

Now we create a function that populates the `teams` table from `scouting_reports`:

```sql
-- Function to refresh the teams table from scouting_reports
CREATE OR REPLACE FUNCTION refresh_teams_table(p_regional_code TEXT DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    -- Step 1: Insert or update teams from pit scouting reports
    INSERT INTO teams (
        team_number,
        regional_code,
        has_pit_data,
        vision_system,
        drivetrain_type,
        fuel_capacity,
        ground_intake,
        outpost_intake,
        can_climb_l1,
        can_climb_l2,
        can_climb_l3,
        can_bump,
        can_trench,
        robot_photo_url,
        pit_comments,
        last_updated
    )
    SELECT
        sr.team_number,
        sr.regional_code,
        TRUE as has_pit_data,
        sr.vision_system,
        sr.drivetrain_type,
        sr.fuel_capacity,
        sr.ground_intake,
        sr.outpost_intake,
        sr.pit_climb_l1,
        sr.pit_climb_l2,
        sr.pit_climb_l3,
        sr.can_bump,
        sr.can_trench,
        sr.robot_photo_url,
        sr.pit_comments,
        NOW()
    FROM scouting_reports sr
    WHERE sr.report_type = 'pit'
      AND (p_regional_code IS NULL OR sr.regional_code = p_regional_code)
    ON CONFLICT (team_number, regional_code)
    DO UPDATE SET
        has_pit_data = TRUE,
        vision_system = EXCLUDED.vision_system,
        drivetrain_type = EXCLUDED.drivetrain_type,
        fuel_capacity = EXCLUDED.fuel_capacity,
        ground_intake = EXCLUDED.ground_intake,
        outpost_intake = EXCLUDED.outpost_intake,
        can_climb_l1 = EXCLUDED.can_climb_l1,
        can_climb_l2 = EXCLUDED.can_climb_l2,
        can_climb_l3 = EXCLUDED.can_climb_l3,
        can_bump = EXCLUDED.can_bump,
        can_trench = EXCLUDED.can_trench,
        robot_photo_url = EXCLUDED.robot_photo_url,
        pit_comments = EXCLUDED.pit_comments,
        last_updated = NOW();

    -- Step 2: Insert teams that only have match data (no pit scouting yet)
    INSERT INTO teams (team_number, regional_code, has_pit_data)
    SELECT DISTINCT
        sr.team_number,
        sr.regional_code,
        FALSE
    FROM scouting_reports sr
    WHERE sr.report_type = 'match'
      AND (p_regional_code IS NULL OR sr.regional_code = p_regional_code)
    ON CONFLICT (team_number, regional_code) DO NOTHING;

    -- Step 3: Calculate match statistics for all teams
    UPDATE teams t
    SET
        matches_scouted = stats.match_count,
        avg_auto_fuel = stats.avg_auto,
        avg_tele_fuel = stats.avg_tele,
        avg_driver_rating = stats.avg_driver,
        climb_success_rate = stats.climb_rate,
        last_updated = NOW()
    FROM (
        SELECT
            sr.team_number,
            sr.regional_code,
            COUNT(*)::INTEGER as match_count,
            ROUND(AVG(COALESCE(sr.auto_fuel_scored, 0)), 2) as avg_auto,
            ROUND(AVG(COALESCE(sr.tele_fuel_scored, 0)), 2) as avg_tele,
            ROUND(AVG(COALESCE(sr.driver_rating, 3)), 2) as avg_driver,
            ROUND(
                100.0 * SUM(
                    CASE WHEN sr.tele_climb_level1 OR sr.tele_climb_level2 OR sr.tele_climb_level3
                    THEN 1 ELSE 0 END
                )::NUMERIC / NULLIF(COUNT(*), 0),
                2
            ) as climb_rate
        FROM scouting_reports sr
        WHERE sr.report_type = 'match'
          AND (p_regional_code IS NULL OR sr.regional_code = p_regional_code)
        GROUP BY sr.team_number, sr.regional_code
    ) stats
    WHERE t.team_number = stats.team_number
      AND t.regional_code = stats.regional_code;

    -- Log completion (optional - remove in production)
    RAISE NOTICE 'Teams table refreshed successfully';
END;
$$;
```

### Understanding the Function

Let's break down what this function does:

#### Part 1: Insert Pit Scouting Data

```sql
INSERT INTO teams (...)
SELECT ... FROM scouting_reports WHERE report_type = 'pit'
ON CONFLICT ... DO UPDATE SET ...
```

This finds all pit scouting reports and either:
- **Inserts** a new team if they don't exist
- **Updates** the existing team if they do (using `ON CONFLICT`)

#### Part 2: Insert Match-Only Teams

```sql
INSERT INTO teams (team_number, regional_code, has_pit_data)
SELECT DISTINCT team_number, regional_code, FALSE
FROM scouting_reports WHERE report_type = 'match'
ON CONFLICT DO NOTHING
```

This ensures teams appear in the `teams` table even if we only have match data for them (no pit scouting yet).

#### Part 3: Calculate Statistics

```sql
UPDATE teams t
SET matches_scouted = stats.match_count, ...
FROM (
    SELECT team_number, COUNT(*), AVG(...), ...
    FROM scouting_reports
    GROUP BY team_number
) stats
WHERE t.team_number = stats.team_number
```

This calculates averages and counts from all match reports and updates the teams table.

### Step 3: Understanding the Optional Parameter

Notice the function takes an optional parameter:

```sql
FUNCTION refresh_teams_table(p_regional_code TEXT DEFAULT NULL)
```

| Call | Behavior |
|------|----------|
| `SELECT refresh_teams_table()` | Refreshes ALL regionals |
| `SELECT refresh_teams_table('CAFR')` | Only refreshes teams from CAFR |

This lets you refresh just one event at a time for better performance.

---

## 7. Testing Your Function

### Test 1: Check the Empty Table

```sql
-- Should return 0 rows initially
SELECT * FROM teams;
```

### Test 2: Insert Some Test Data

If you don't have real scouting data yet, add some test data:

```sql
-- Insert a pit scouting report
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    vision_system, drivetrain_type, ground_intake, pit_climb_l1
) VALUES (
    'test_scout', 'pit', 589, 'CAFR',
    'Limelight 3', 'Swerve', true, true
);

-- Insert some match reports
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    match_number, alliance, auto_fuel_scored, tele_fuel_scored,
    driver_rating, tele_climb_level1
) VALUES
    ('scout1', 'match', 589, 'CAFR', 1, 'red', 3, 10, 4, true),
    ('scout2', 'match', 589, 'CAFR', 2, 'blue', 2, 12, 5, true),
    ('scout3', 'match', 589, 'CAFR', 3, 'red', 4, 8, 3, false);

-- Insert another team with only match data
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    match_number, alliance, auto_fuel_scored, tele_fuel_scored, driver_rating
) VALUES
    ('scout1', 'match', 254, 'CAFR', 1, 'blue', 5, 15, 5),
    ('scout2', 'match', 254, 'CAFR', 2, 'red', 4, 14, 4);
```

### Test 3: Run the Refresh Function

```sql
SELECT refresh_teams_table('CAFR');
```

### Test 4: View the Results

```sql
SELECT
    team_number,
    regional_code,
    has_pit_data,
    drivetrain_type,
    matches_scouted,
    avg_auto_fuel,
    avg_tele_fuel,
    avg_driver_rating,
    climb_success_rate
FROM teams
ORDER BY team_number;
```

Expected output:

| team_number | regional_code | has_pit_data | drivetrain_type | matches_scouted | avg_auto_fuel | avg_tele_fuel | avg_driver_rating | climb_success_rate |
|-------------|---------------|--------------|-----------------|-----------------|---------------|---------------|-------------------|-------------------|
| 254 | CAFR | false | NULL | 2 | 4.50 | 14.50 | 4.50 | 0.00 |
| 589 | CAFR | true | Swerve | 3 | 3.00 | 10.00 | 4.00 | 66.67 |

Notice:
- Team 589 has `has_pit_data = true` and shows drivetrain
- Team 254 has `has_pit_data = false` (only match data)
- Statistics are calculated from match reports

---

## 8. Automating with Triggers

Instead of manually calling `refresh_teams_table()`, we can make it run automatically whenever a scouting report is submitted.

### What Is a Trigger?

A **trigger** is a special function that runs automatically when something happens in the database.

```
┌──────────────────┐         ┌──────────────────┐         ┌──────────────────┐
│   App inserts    │         │     Trigger      │         │   teams table    │
│ scouting_report  │ ──────► │    fires and     │ ──────► │    updates       │
│                  │         │  calls function  │         │   automatically  │
└──────────────────┘         └──────────────────┘         └──────────────────┘
```

### Step 1: Create a Trigger Function

Trigger functions are special—they must return `trigger` type:

```sql
-- Trigger function that refreshes a single team
CREATE OR REPLACE FUNCTION trigger_refresh_team()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Only process if we have a valid team number
    IF NEW.team_number IS NOT NULL THEN
        -- For pit reports: upsert the team with pit data
        IF NEW.report_type = 'pit' THEN
            INSERT INTO teams (
                team_number,
                regional_code,
                has_pit_data,
                vision_system,
                drivetrain_type,
                fuel_capacity,
                ground_intake,
                outpost_intake,
                can_climb_l1,
                can_climb_l2,
                can_climb_l3,
                can_bump,
                can_trench,
                robot_photo_url,
                pit_comments,
                last_updated
            ) VALUES (
                NEW.team_number,
                NEW.regional_code,
                TRUE,
                NEW.vision_system,
                NEW.drivetrain_type,
                NEW.fuel_capacity,
                NEW.ground_intake,
                NEW.outpost_intake,
                NEW.pit_climb_l1,
                NEW.pit_climb_l2,
                NEW.pit_climb_l3,
                NEW.can_bump,
                NEW.can_trench,
                NEW.robot_photo_url,
                NEW.pit_comments,
                NOW()
            )
            ON CONFLICT (team_number, regional_code)
            DO UPDATE SET
                has_pit_data = TRUE,
                vision_system = EXCLUDED.vision_system,
                drivetrain_type = EXCLUDED.drivetrain_type,
                fuel_capacity = EXCLUDED.fuel_capacity,
                ground_intake = EXCLUDED.ground_intake,
                outpost_intake = EXCLUDED.outpost_intake,
                can_climb_l1 = EXCLUDED.can_climb_l1,
                can_climb_l2 = EXCLUDED.can_climb_l2,
                can_climb_l3 = EXCLUDED.can_climb_l3,
                can_bump = EXCLUDED.can_bump,
                can_trench = EXCLUDED.can_trench,
                robot_photo_url = EXCLUDED.robot_photo_url,
                pit_comments = EXCLUDED.pit_comments,
                last_updated = NOW();
        END IF;

        -- For match reports: ensure team exists and update stats
        IF NEW.report_type = 'match' THEN
            -- First ensure the team exists
            INSERT INTO teams (team_number, regional_code, has_pit_data)
            VALUES (NEW.team_number, NEW.regional_code, FALSE)
            ON CONFLICT (team_number, regional_code) DO NOTHING;

            -- Then update statistics for this team
            UPDATE teams t
            SET
                matches_scouted = stats.match_count,
                avg_auto_fuel = stats.avg_auto,
                avg_tele_fuel = stats.avg_tele,
                avg_driver_rating = stats.avg_driver,
                climb_success_rate = stats.climb_rate,
                last_updated = NOW()
            FROM (
                SELECT
                    sr.team_number,
                    sr.regional_code,
                    COUNT(*)::INTEGER as match_count,
                    ROUND(AVG(COALESCE(sr.auto_fuel_scored, 0)), 2) as avg_auto,
                    ROUND(AVG(COALESCE(sr.tele_fuel_scored, 0)), 2) as avg_tele,
                    ROUND(AVG(COALESCE(sr.driver_rating, 3)), 2) as avg_driver,
                    ROUND(
                        100.0 * SUM(
                            CASE WHEN sr.tele_climb_level1 OR sr.tele_climb_level2 OR sr.tele_climb_level3
                            THEN 1 ELSE 0 END
                        )::NUMERIC / NULLIF(COUNT(*), 0),
                        2
                    ) as climb_rate
                FROM scouting_reports sr
                WHERE sr.report_type = 'match'
                  AND sr.team_number = NEW.team_number
                  AND sr.regional_code = NEW.regional_code
                GROUP BY sr.team_number, sr.regional_code
            ) stats
            WHERE t.team_number = NEW.team_number
              AND t.regional_code = NEW.regional_code;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;
```

### Understanding NEW

In trigger functions, `NEW` refers to the row being inserted or updated:

| Variable | Meaning |
|----------|---------|
| `NEW` | The new row data (for INSERT/UPDATE) |
| `OLD` | The old row data (for UPDATE/DELETE) |
| `NEW.team_number` | The team_number from the inserted row |

### Step 2: Create the Trigger

Now we attach the function to the `scouting_reports` table:

```sql
-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS on_scouting_report_inserted ON scouting_reports;

-- Create the trigger
CREATE TRIGGER on_scouting_report_inserted
    AFTER INSERT ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION trigger_refresh_team();
```

### Trigger Breakdown

| Part | Meaning |
|------|---------|
| `AFTER INSERT` | Run after the row is inserted |
| `ON scouting_reports` | Watch this table |
| `FOR EACH ROW` | Run once per inserted row |
| `EXECUTE FUNCTION` | Call this function |

### Step 3: Test the Trigger

Now when you insert a scouting report, the `teams` table updates automatically:

```sql
-- Clear previous test data
DELETE FROM teams;

-- Insert a new report
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    match_number, alliance, tele_fuel_scored, driver_rating
) VALUES (
    'auto_test', 'match', 1234, 'TEST', 1, 'red', 20, 5
);

-- Check teams table - should have team 1234 now!
SELECT * FROM teams WHERE team_number = 1234;
```

---

## 9. Troubleshooting

### "function does not exist"

**Cause**: Function wasn't created or has a typo in the name.

**Fix**:
1. Check the SQL Editor for errors when creating
2. Verify the function exists: `SELECT proname FROM pg_proc WHERE proname = 'refresh_teams_table';`

### "permission denied for table"

**Cause**: The function doesn't have permission to modify tables.

**Fix**: Functions run with the permissions of the user who calls them. Make sure your Supabase role has INSERT/UPDATE permissions on the `teams` table.

### "duplicate key value violates unique constraint"

**Cause**: Trying to insert a team that already exists without using `ON CONFLICT`.

**Fix**: Use `ON CONFLICT DO UPDATE` or `ON CONFLICT DO NOTHING` in your INSERT statements.

### Trigger not firing

**Cause**: Trigger might not be attached correctly.

**Fix**: Check if trigger exists:
```sql
SELECT trigger_name, event_manipulation, action_statement
FROM information_schema.triggers
WHERE event_object_table = 'scouting_reports';
```

### Statistics show 0 or NULL

**Cause**: No match reports exist for that team, or COALESCE not used.

**Fix**: Use `COALESCE(value, 0)` to handle NULL values, and verify match reports exist:
```sql
SELECT COUNT(*) FROM scouting_reports
WHERE report_type = 'match' AND team_number = 589;
```

---

## 10. Key Concepts Summary

### Functions Cheat Sheet

| Concept | Syntax | Example |
|---------|--------|---------|
| Create function | `CREATE OR REPLACE FUNCTION name()` | `CREATE OR REPLACE FUNCTION refresh_teams()` |
| Return nothing | `RETURNS void` | Action functions |
| Return value | `RETURNS integer` | Calculation functions |
| Return rows | `RETURNS TABLE(...)` | Query functions |
| Call function | `SELECT function_name()` | `SELECT refresh_teams_table()` |
| With parameter | `function_name(param TYPE)` | `refresh_teams_table(p_regional TEXT)` |
| Default parameter | `param TYPE DEFAULT value` | `p_regional TEXT DEFAULT NULL` |

### Trigger Cheat Sheet

| Event | When It Fires |
|-------|---------------|
| `AFTER INSERT` | After a new row is added |
| `AFTER UPDATE` | After a row is modified |
| `AFTER DELETE` | After a row is removed |
| `BEFORE INSERT` | Before a new row is added (can modify NEW) |

### The Teams Derived Table Pattern

```
┌─────────────────────────────────────────────────────────────────┐
│                     DATA FLOW                                    │
│                                                                  │
│   scouting_reports ──┬──► trigger_refresh_team() ──► teams      │
│   (raw reports)      │    (automatic)                (derived)  │
│                      │                                           │
│                      └──► refresh_teams_table()  ──► teams      │
│                           (manual batch refresh)                 │
└─────────────────────────────────────────────────────────────────┘
```

### Quick Reference: Complete SQL

To set up everything from scratch, run these in order:

1. Create the `teams` table (Step 1 in Section 6)
2. Create `refresh_teams_table()` function (Step 2 in Section 6)
3. Create `trigger_refresh_team()` function (Step 1 in Section 8)
4. Create the trigger (Step 2 in Section 8)

---

## Next Steps

Now that you have a `teams` derived table that automatically updates, you can:

- Query it for leaderboard data
- Add more calculated fields (total points, ranking, etc.)
- Create additional derived tables for match statistics
- Build API endpoints to serve this data

*See the companion guide on returning derived table data to the frontend and backend for next steps.*

---

*Questions? Ask a mentor or check the other guides in this folder.*

---

## Official Documentation References

For more detailed information, refer to these sections of the official Supabase and PostgreSQL documentation:

### Supabase Documentation

| Topic | Link | Description |
|-------|------|-------------|
| **Database Functions** | [supabase.com/docs/guides/database/functions](https://supabase.com/docs/guides/database/functions) | Official guide to creating and using database functions in Supabase |
| **SQL Editor** | [supabase.com/docs/guides/database/overview](https://supabase.com/docs/guides/database/overview) | How to use the Supabase SQL Editor interface |
| **Database Triggers** | [supabase.com/docs/guides/database/postgres/triggers](https://supabase.com/docs/guides/database/postgres/triggers) | Creating triggers that fire automatically |
| **Row Level Security** | [supabase.com/docs/guides/database/postgres/row-level-security](https://supabase.com/docs/guides/database/postgres/row-level-security) | Securing your tables and functions |

### PostgreSQL Documentation

Since Supabase uses PostgreSQL, the official PostgreSQL docs are also valuable:

| Topic | Link | Description |
|-------|------|-------------|
| **CREATE FUNCTION** | [postgresql.org/docs/current/sql-createfunction.html](https://www.postgresql.org/docs/current/sql-createfunction.html) | Complete syntax reference for creating functions |
| **PL/pgSQL Language** | [postgresql.org/docs/current/plpgsql.html](https://www.postgresql.org/docs/current/plpgsql.html) | The procedural language used in our functions |
| **CREATE TRIGGER** | [postgresql.org/docs/current/sql-createtrigger.html](https://www.postgresql.org/docs/current/sql-createtrigger.html) | Complete syntax reference for triggers |
| **Trigger Functions** | [postgresql.org/docs/current/plpgsql-trigger.html](https://www.postgresql.org/docs/current/plpgsql-trigger.html) | Writing trigger functions in PL/pgSQL |
| **INSERT ON CONFLICT** | [postgresql.org/docs/current/sql-insert.html](https://www.postgresql.org/docs/current/sql-insert.html) | The "upsert" pattern we use for derived tables |

### Video Tutorials

Supabase has a YouTube channel with helpful videos:

- **Supabase YouTube**: [youtube.com/@Supabase](https://www.youtube.com/@Supabase) - Official tutorials and deep dives
- Search for "Supabase database functions" or "PostgreSQL triggers" for relevant content

### Community Resources

- **Supabase Discord**: [discord.supabase.com](https://discord.supabase.com) - Ask questions and get help from the community
- **Supabase GitHub Discussions**: [github.com/supabase/supabase/discussions](https://github.com/supabase/supabase/discussions) - Browse common questions and answers
