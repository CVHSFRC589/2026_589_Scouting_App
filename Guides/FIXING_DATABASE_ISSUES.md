# Fixing Database Issues Guide

This guide walks you through fixing constraint issues in the `scouting_reports` table—the source of truth for all your scouting data. Since `match_reports`, `pit_reports`, and `teams` are **views** (not tables), constraints must be applied to the underlying `scouting_reports` table.

---

## Table of Contents

1. [Understanding Your Architecture](#1-understanding-your-architecture)
2. [Why Constraints Matter](#2-why-constraints-matter)
3. [Auditing scouting_reports](#3-auditing-scouting_reports)
4. [Adding a Primary Key](#4-adding-a-primary-key)
5. [Adding NOT NULL Constraints](#5-adding-not-null-constraints)
6. [Adding CHECK Constraints](#6-adding-check-constraints)
7. [Adding Default Values](#7-adding-default-values)
8. [Adding Unique Constraints](#8-adding-unique-constraints)
9. [Complete Fix Script](#9-complete-fix-script)
10. [Performance Optimization: Materialized Views](#10-performance-optimization-materialized-views)
11. [Testing Your Changes](#11-testing-your-changes)

---

## 1. Understanding Your Architecture

Your database uses a **single source table with views** pattern:

```
┌─────────────────────────────────────────────────────────────────┐
│                    scouting_reports                              │
│                     (BASE TABLE)                                 │
│                                                                  │
│   This is where ALL data lives. Constraints go HERE.            │
│                                                                  │
└───────────────────────────┬─────────────────────────────────────┘
                            │
              ┌─────────────┼─────────────┐
              │             │             │
              ▼             ▼             ▼
         ┌────────┐   ┌────────┐   ┌────────┐
         │ VIEW   │   │ VIEW   │   │ VIEW   │
         │match_  │   │pit_    │   │teams   │
         │reports │   │reports │   │        │
         └────────┘   └────────┘   └────────┘
              │             │             │
              │    These are VIEWS -      │
              │    they don't store data  │
              │    and can't have         │
              │    constraints            │
              └─────────────┴─────────────┘
```

### Key Points

| Component | Type | Can Have Constraints? |
|-----------|------|----------------------|
| `scouting_reports` | BASE TABLE | **Yes** - add them here |
| `match_reports` | VIEW | No - just a filtered query |
| `pit_reports` | VIEW | No - just a filtered query |
| `teams` | VIEW | No - aggregated query |

**All constraints must be added to `scouting_reports`** because that's where the data actually lives.

---

## 2. Why Constraints Matter

### Without Constraints

The database accepts anything:

```sql
-- These all succeed (but shouldn't!)
INSERT INTO scouting_reports (team_number) VALUES (NULL);     -- No team!
INSERT INTO scouting_reports (driver_rating) VALUES (999);    -- Invalid rating!
INSERT INTO scouting_reports (report_type) VALUES ('banana'); -- Not a real type!
```

### With Constraints

The database rejects bad data:

```sql
INSERT INTO scouting_reports (team_number) VALUES (NULL);
-- ERROR: null value in column "team_number" violates not-null constraint

INSERT INTO scouting_reports (driver_rating) VALUES (999);
-- ERROR: new row violates check constraint "chk_driver_rating"

INSERT INTO scouting_reports (report_type) VALUES ('banana');
-- ERROR: new row violates check constraint "chk_report_type"
```

### Real-World Impact

| Scenario | Without Constraints | With Constraints |
|----------|--------------------|--------------------|
| Scout forgets team number | NULL saved, analytics break | Error shown, scout fixes it |
| Driver rating typo (47 instead of 4) | Bad data in averages | Rejected, scout re-enters |
| Duplicate match report | Two conflicting records | Second insert blocked |

**Constraints catch errors at the database level** - the last line of defense before bad data corrupts your analytics.

---

## 3. Auditing scouting_reports

First, let's see what constraints already exist:

```sql
-- Check current constraints on scouting_reports
SELECT
    tc.constraint_name,
    tc.constraint_type,
    kcu.column_name
FROM information_schema.table_constraints tc
LEFT JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name
WHERE tc.table_schema = 'public'
  AND tc.table_name = 'scouting_reports'
ORDER BY tc.constraint_type, tc.constraint_name;
```

Check column definitions:

```sql
-- Check columns and their current constraints
SELECT
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'scouting_reports'
ORDER BY ordinal_position;
```

---

## 4. Adding a Primary Key

Every table needs a primary key. If `scouting_reports` doesn't have one:

### Check If Primary Key Exists

```sql
SELECT constraint_name
FROM information_schema.table_constraints
WHERE table_name = 'scouting_reports'
  AND constraint_type = 'PRIMARY KEY';
```

### Add Primary Key (if missing)

```sql
-- If 'id' column exists but isn't a primary key:
ALTER TABLE scouting_reports
ADD CONSTRAINT scouting_reports_pkey PRIMARY KEY (id);

-- If 'id' column doesn't exist:
ALTER TABLE scouting_reports
ADD COLUMN id SERIAL PRIMARY KEY;
```

### Why It Matters

- Uniquely identifies each row
- Creates an automatic index for fast lookups
- Required for foreign key relationships
- Enables reliable UPDATE and DELETE operations

---

## 5. Adding NOT NULL Constraints

Some columns should never be empty. These are the essential fields:

### Required Fields

| Column | Why Required |
|--------|--------------|
| `submitter_username` | Must know who submitted the report |
| `report_type` | Must know if it's 'match' or 'pit' |
| `team_number` | Every report is about a specific team |
| `regional_code` | Must know which competition |
| `submitted_at` | Need timestamp for ordering/filtering |

### Check for Existing NULLs First

Before adding NOT NULL constraints, fix any existing NULL values:

```sql
-- Find rows with NULL in required fields
SELECT id, submitter_username, report_type, team_number, regional_code
FROM scouting_reports
WHERE submitter_username IS NULL
   OR report_type IS NULL
   OR team_number IS NULL
   OR regional_code IS NULL;
```

### Fix Existing NULLs

```sql
-- Option 1: Delete bad rows
DELETE FROM scouting_reports
WHERE team_number IS NULL OR regional_code IS NULL;

-- Option 2: Update with placeholder values
UPDATE scouting_reports
SET submitter_username = 'unknown'
WHERE submitter_username IS NULL;

UPDATE scouting_reports
SET regional_code = 'UNKNOWN'
WHERE regional_code IS NULL;
```

### Add NOT NULL Constraints

```sql
-- Add NOT NULL to required columns
ALTER TABLE scouting_reports
ALTER COLUMN submitter_username SET NOT NULL;

ALTER TABLE scouting_reports
ALTER COLUMN report_type SET NOT NULL;

ALTER TABLE scouting_reports
ALTER COLUMN team_number SET NOT NULL;

ALTER TABLE scouting_reports
ALTER COLUMN regional_code SET NOT NULL;
```

---

## 6. Adding CHECK Constraints

CHECK constraints validate that values meet certain conditions.

### report_type Must Be Valid

```sql
ALTER TABLE scouting_reports
DROP CONSTRAINT IF EXISTS chk_report_type;

ALTER TABLE scouting_reports
ADD CONSTRAINT chk_report_type
CHECK (report_type IN ('match', 'pit'));
```

### driver_rating Must Be 1-5

```sql
ALTER TABLE scouting_reports
DROP CONSTRAINT IF EXISTS chk_driver_rating;

ALTER TABLE scouting_reports
ADD CONSTRAINT chk_driver_rating
CHECK (driver_rating IS NULL OR (driver_rating >= 1 AND driver_rating <= 5));
```

### team_number Must Be Positive

```sql
ALTER TABLE scouting_reports
DROP CONSTRAINT IF EXISTS chk_team_number_positive;

ALTER TABLE scouting_reports
ADD CONSTRAINT chk_team_number_positive
CHECK (team_number > 0 AND team_number < 100000);
```

### match_number Must Be Positive (When Present)

```sql
ALTER TABLE scouting_reports
DROP CONSTRAINT IF EXISTS chk_match_number_positive;

ALTER TABLE scouting_reports
ADD CONSTRAINT chk_match_number_positive
CHECK (match_number IS NULL OR match_number > 0);
```

### Match Reports Must Have match_number

```sql
ALTER TABLE scouting_reports
DROP CONSTRAINT IF EXISTS chk_match_has_match_number;

ALTER TABLE scouting_reports
ADD CONSTRAINT chk_match_has_match_number
CHECK (
    report_type != 'match' OR match_number IS NOT NULL
);
```

This ensures that if `report_type = 'match'`, then `match_number` cannot be NULL.

---

## 7. Adding Default Values

Default values simplify inserts and ensure consistent data:

### Timestamp Default

```sql
ALTER TABLE scouting_reports
ALTER COLUMN submitted_at SET DEFAULT NOW();
```

### Boolean Defaults

```sql
-- Auto period booleans
ALTER TABLE scouting_reports
ALTER COLUMN auto_climb_level1 SET DEFAULT FALSE,
ALTER COLUMN auto_climb_fail SET DEFAULT FALSE;

-- Teleop period booleans
ALTER TABLE scouting_reports
ALTER COLUMN tele_climb_level1 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_level2 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_level3 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_fail1 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_fail2 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_fail3 SET DEFAULT FALSE;

-- Post-game booleans
ALTER TABLE scouting_reports
ALTER COLUMN was_disabled SET DEFAULT FALSE,
ALTER COLUMN was_no_show SET DEFAULT FALSE,
ALTER COLUMN played_defense SET DEFAULT FALSE,
ALTER COLUMN had_malfunction SET DEFAULT FALSE;

-- Pit scouting booleans
ALTER TABLE scouting_reports
ALTER COLUMN ground_intake SET DEFAULT FALSE,
ALTER COLUMN outpost_intake SET DEFAULT FALSE,
ALTER COLUMN pit_climb_l1 SET DEFAULT FALSE,
ALTER COLUMN pit_climb_l2 SET DEFAULT FALSE,
ALTER COLUMN pit_climb_l3 SET DEFAULT FALSE,
ALTER COLUMN pit_no_climb SET DEFAULT FALSE,
ALTER COLUMN can_bump SET DEFAULT FALSE,
ALTER COLUMN can_trench SET DEFAULT FALSE;
```

### Integer Defaults

```sql
ALTER TABLE scouting_reports
ALTER COLUMN auto_fuel_scored SET DEFAULT 0,
ALTER COLUMN auto_fuel_passed SET DEFAULT 0,
ALTER COLUMN tele_fuel_scored SET DEFAULT 0,
ALTER COLUMN tele_fuel_passed SET DEFAULT 0;
```

---

## 8. Adding Unique Constraints

Prevent duplicate reports:

### One Pit Report Per Team Per Regional

```sql
-- Create a partial unique index for pit reports
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pit_report
ON scouting_reports (team_number, regional_code)
WHERE report_type = 'pit';
```

This allows multiple pit reports overall, but only one per team per regional.

### One Match Report Per Team Per Match Per Regional

```sql
-- Create a partial unique index for match reports
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_match_report
ON scouting_reports (team_number, regional_code, match_number)
WHERE report_type = 'match';
```

### Why Partial Unique Indexes?

A regular UNIQUE constraint applies to all rows. A **partial unique index** only applies to rows matching the WHERE clause:

```sql
-- This would fail (can't have different NULL handling for different types):
-- UNIQUE (team_number, regional_code, match_number)

-- Partial index lets us have different uniqueness rules:
-- Pit reports: unique on (team, regional)
-- Match reports: unique on (team, regional, match)
```

---

## 9. Complete Fix Script

Run this in the Supabase SQL Editor to apply all fixes:

```sql
-- ============================================================
-- FIX SCOUTING_REPORTS CONSTRAINTS
-- ============================================================

-- Step 1: Ensure primary key exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'scouting_reports'
          AND constraint_type = 'PRIMARY KEY'
    ) THEN
        -- Add id column if it doesn't exist
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'scouting_reports' AND column_name = 'id'
        ) THEN
            ALTER TABLE scouting_reports ADD COLUMN id SERIAL;
        END IF;

        ALTER TABLE scouting_reports ADD PRIMARY KEY (id);
    END IF;
END $$;

-- Step 2: Fix NULL values in required fields
UPDATE scouting_reports SET submitter_username = 'unknown' WHERE submitter_username IS NULL;
UPDATE scouting_reports SET report_type = 'match' WHERE report_type IS NULL;
UPDATE scouting_reports SET regional_code = 'UNKNOWN' WHERE regional_code IS NULL;
DELETE FROM scouting_reports WHERE team_number IS NULL;

-- Step 3: Add NOT NULL constraints
ALTER TABLE scouting_reports ALTER COLUMN submitter_username SET NOT NULL;
ALTER TABLE scouting_reports ALTER COLUMN report_type SET NOT NULL;
ALTER TABLE scouting_reports ALTER COLUMN team_number SET NOT NULL;
ALTER TABLE scouting_reports ALTER COLUMN regional_code SET NOT NULL;

-- Step 4: Add CHECK constraints
ALTER TABLE scouting_reports DROP CONSTRAINT IF EXISTS chk_report_type;
ALTER TABLE scouting_reports ADD CONSTRAINT chk_report_type
    CHECK (report_type IN ('match', 'pit'));

ALTER TABLE scouting_reports DROP CONSTRAINT IF EXISTS chk_driver_rating;
ALTER TABLE scouting_reports ADD CONSTRAINT chk_driver_rating
    CHECK (driver_rating IS NULL OR (driver_rating >= 1 AND driver_rating <= 5));

ALTER TABLE scouting_reports DROP CONSTRAINT IF EXISTS chk_team_number_positive;
ALTER TABLE scouting_reports ADD CONSTRAINT chk_team_number_positive
    CHECK (team_number > 0 AND team_number < 100000);

ALTER TABLE scouting_reports DROP CONSTRAINT IF EXISTS chk_match_number_positive;
ALTER TABLE scouting_reports ADD CONSTRAINT chk_match_number_positive
    CHECK (match_number IS NULL OR match_number > 0);

ALTER TABLE scouting_reports DROP CONSTRAINT IF EXISTS chk_match_has_match_number;
ALTER TABLE scouting_reports ADD CONSTRAINT chk_match_has_match_number
    CHECK (report_type != 'match' OR match_number IS NOT NULL);

-- Step 5: Add default values
ALTER TABLE scouting_reports ALTER COLUMN submitted_at SET DEFAULT NOW();
ALTER TABLE scouting_reports ALTER COLUMN auto_fuel_scored SET DEFAULT 0;
ALTER TABLE scouting_reports ALTER COLUMN auto_fuel_passed SET DEFAULT 0;
ALTER TABLE scouting_reports ALTER COLUMN tele_fuel_scored SET DEFAULT 0;
ALTER TABLE scouting_reports ALTER COLUMN tele_fuel_passed SET DEFAULT 0;
ALTER TABLE scouting_reports ALTER COLUMN auto_climb_level1 SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN auto_climb_fail SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN tele_climb_level1 SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN tele_climb_level2 SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN tele_climb_level3 SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN tele_climb_fail1 SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN tele_climb_fail2 SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN tele_climb_fail3 SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN was_disabled SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN was_no_show SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN played_defense SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN had_malfunction SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN ground_intake SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN outpost_intake SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN pit_climb_l1 SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN pit_climb_l2 SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN pit_climb_l3 SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN pit_no_climb SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN can_bump SET DEFAULT FALSE;
ALTER TABLE scouting_reports ALTER COLUMN can_trench SET DEFAULT FALSE;

-- Step 6: Add unique indexes to prevent duplicates
DROP INDEX IF EXISTS idx_unique_pit_report;
CREATE UNIQUE INDEX idx_unique_pit_report
ON scouting_reports (team_number, regional_code)
WHERE report_type = 'pit';

DROP INDEX IF EXISTS idx_unique_match_report;
CREATE UNIQUE INDEX idx_unique_match_report
ON scouting_reports (team_number, regional_code, match_number)
WHERE report_type = 'match';

-- Step 7: Add indexes for common queries
CREATE INDEX IF NOT EXISTS idx_scouting_team_regional
ON scouting_reports (team_number, regional_code);

CREATE INDEX IF NOT EXISTS idx_scouting_report_type
ON scouting_reports (report_type);
```

---

## 10. Performance Optimization: Materialized Views

Your current views work well, but if the `teams` view becomes slow with large datasets, you can consider **materialized views**.

### What Is a Materialized View?

A regular view runs its query every time you access it. A **materialized view** stores the query results and only updates when you explicitly refresh it.

```
┌─────────────────────────────────────────────────────────────────┐
│                      REGULAR VIEW                                │
│                                                                  │
│   SELECT * FROM teams  →  Runs full aggregation query           │
│   SELECT * FROM teams  →  Runs full aggregation query again     │
│   SELECT * FROM teams  →  Runs full aggregation query again     │
│                                                                  │
│   Every query = full computation                                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                   MATERIALIZED VIEW                              │
│                                                                  │
│   REFRESH MATERIALIZED VIEW teams  →  Computes & stores results │
│   SELECT * FROM teams  →  Returns stored results (fast!)        │
│   SELECT * FROM teams  →  Returns stored results (fast!)        │
│   SELECT * FROM teams  →  Returns stored results (fast!)        │
│                                                                  │
│   Computation only on REFRESH                                    │
└─────────────────────────────────────────────────────────────────┘
```

### When to Consider Materialized Views

| Scenario | Regular View | Materialized View |
|----------|--------------|-------------------|
| Simple filter (match_reports, pit_reports) | ✅ Perfect | Overkill |
| Complex aggregation (teams) | Fine for small data | Better for large data |
| Need always-fresh data | ✅ Always current | May be stale |
| Need indexed lookups | ❌ Can't index | ✅ Can add indexes |
| ~60 teams, ~500 matches | ✅ Fast enough | Not needed |
| ~500 teams, ~5000 matches | May be slow | ✅ Much faster |

### How to Convert (If Needed Later)

**Don't do this unless you're experiencing performance issues.** Here's how it would work:

```sql
-- Step 1: Drop the regular view
DROP VIEW IF EXISTS teams;

-- Step 2: Create materialized view with same query
CREATE MATERIALIZED VIEW teams AS
-- (paste the existing teams view query here)
WITH pit_data AS (
    -- ... existing query ...
)
SELECT ...;

-- Step 3: Add index for fast lookups
CREATE INDEX idx_teams_team_number ON teams (team_number);

-- Step 4: Refresh after data changes
REFRESH MATERIALIZED VIEW teams;
```

### Refreshing Materialized Views

You'd need to refresh after data changes:

```sql
-- Manual refresh (blocks reads during refresh)
REFRESH MATERIALIZED VIEW teams;

-- Concurrent refresh (allows reads during refresh, requires unique index)
REFRESH MATERIALIZED VIEW CONCURRENTLY teams;
```

You could automate this with a trigger on `scouting_reports`, but that adds complexity. Only pursue this if performance becomes an actual problem.

### Current Recommendation

**Keep your regular views for now.** They're simpler and your data volume is small. Monitor query times and only convert to materialized views if:
- The `teams` view takes more than 1-2 seconds to query
- You notice slowness during competition
- You need to add indexes for specific lookups

---

## 11. Testing Your Changes

### Test NOT NULL Constraints

```sql
-- This should FAIL
INSERT INTO scouting_reports (submitter_username, report_type, regional_code)
VALUES ('test', 'match', 'TEST');
-- Expected: violates not-null constraint on team_number
```

### Test CHECK Constraints

```sql
-- This should FAIL
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code, driver_rating
) VALUES ('test', 'match', 589, 'TEST', 99);
-- Expected: violates check constraint "chk_driver_rating"

-- This should FAIL
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code
) VALUES ('test', 'banana', 589, 'TEST');
-- Expected: violates check constraint "chk_report_type"
```

### Test Unique Constraints

```sql
-- Insert first pit report (should succeed)
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code
) VALUES ('scout1', 'pit', 9999, 'TEST');

-- Insert duplicate pit report (should FAIL)
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code
) VALUES ('scout2', 'pit', 9999, 'TEST');
-- Expected: duplicate key value violates unique constraint

-- Clean up test data
DELETE FROM scouting_reports WHERE team_number = 9999;
```

### Verify All Constraints

```sql
-- List all constraints on scouting_reports
SELECT
    tc.constraint_name,
    tc.constraint_type,
    cc.check_clause
FROM information_schema.table_constraints tc
LEFT JOIN information_schema.check_constraints cc
    ON tc.constraint_name = cc.constraint_name
WHERE tc.table_schema = 'public'
  AND tc.table_name = 'scouting_reports'
ORDER BY tc.constraint_type;
```

---

## Summary

### What We Fixed

| Issue | Solution |
|-------|----------|
| Missing primary key | Added `id SERIAL PRIMARY KEY` |
| Nullable required fields | Added `NOT NULL` on critical columns |
| Invalid data possible | Added `CHECK` constraints |
| No defaults | Added sensible defaults for booleans/integers |
| Duplicate reports possible | Added partial unique indexes |

### Key Takeaways

1. **Constraints go on `scouting_reports`** - not on views
2. **Views inherit data quality** - fix the source, views automatically improve
3. **Start simple** - regular views are fine until proven otherwise
4. **Materialized views are optional** - only use if performance requires it

---

*See also: [UNDERSTANDING_DATABASE_VIEWS.md](./UNDERSTANDING_DATABASE_VIEWS.md) for more on how your views work.*
