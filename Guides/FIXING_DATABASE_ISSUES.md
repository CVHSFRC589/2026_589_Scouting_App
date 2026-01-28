# Fixing Database Issues Guide

This guide walks you through fixing structural issues in the `match_reports`, `pit_reports`, and `teams` tables. You'll learn about primary keys, foreign keys, constraints, and how to secure your derived tables so they can only be modified by trigger functions.

---

## Table of Contents

1. [Overview: What's Wrong and Why It Matters](#1-overview-whats-wrong-and-why-it-matters)
2. [Understanding Primary Keys](#2-understanding-primary-keys)
3. [Understanding Foreign Keys](#3-understanding-foreign-keys)
4. [Adding NOT NULL Constraints](#4-adding-not-null-constraints)
5. [Adding CHECK Constraints](#5-adding-check-constraints)
6. [Adding Default Values](#6-adding-default-values)
7. [Removing Redundant Columns](#7-removing-redundant-columns)
8. [Complete Fix Script](#8-complete-fix-script)
9. [Securing Derived Tables](#9-securing-derived-tables)
10. [Testing Your Changes](#10-testing-your-changes)
11. [Summary Checklist](#11-summary-checklist)

---

## 1. Overview: What's Wrong and Why It Matters

### Current Problems

After auditing your tables, we found these issues:

| Issue | Why It's a Problem |
|-------|-------------------|
| **No PRIMARY KEYs** | Can't uniquely identify rows; can't create relationships |
| **All columns nullable** | Can insert garbage data with missing required fields |
| **No NOT NULL constraints** | Team number could be NULL - that's meaningless data |
| **No CHECK constraints** | Driver rating could be 999 instead of 1-5 |
| **No default values** | Booleans could be NULL instead of FALSE |
| **No foreign keys** | No link between derived tables and source data |
| **Redundant columns** | `report_type` in `match_reports` is always 'match' - wasteful |

### Why This Matters

Imagine you're at a competition and someone accidentally submits:
- A match report with no team number
- A driver rating of 47
- A pit report that doesn't link back to anything

Without constraints, the database accepts all of this. Your analytics become unreliable, your leaderboards show wrong data, and debugging becomes a nightmare.

**Constraints are your safety net.** They make the database reject bad data before it causes problems.

---

## 2. Understanding Primary Keys

### What Is a Primary Key?

A **primary key** is a column (or combination of columns) that uniquely identifies each row in a table. Think of it like a student ID number - no two students have the same one.

```
┌─────────────────────────────────────────────────────────┐
│                    match_reports                         │
├────────┬─────────────┬───────────────┬─────────────────┤
│   id   │ team_number │ match_number  │ tele_fuel_scored│
│  (PK)  │             │               │                 │
├────────┼─────────────┼───────────────┼─────────────────┤
│   1    │     589     │      1        │       12        │
│   2    │     589     │      2        │       15        │
│   3    │     254     │      1        │       20        │
│   4    │     254     │      2        │       18        │
└────────┴─────────────┴───────────────┴─────────────────┘
         ▲
         │
    Primary Key: Each row has a unique 'id'
```

### Why Primary Keys Matter

| Without Primary Key | With Primary Key |
|--------------------|------------------|
| Can have duplicate rows | Each row is unique |
| Can't reliably update a specific row | UPDATE WHERE id = 3 always works |
| Can't create foreign key relationships | Other tables can reference this one |
| Slower queries (no index) | Automatic index for fast lookups |

### Types of Primary Keys

**Single-column primary key:**
```sql
CREATE TABLE match_reports (
    id SERIAL PRIMARY KEY,  -- Auto-incrementing integer
    ...
);
```

**Composite primary key** (multiple columns together):
```sql
CREATE TABLE teams (
    team_number INTEGER,
    regional_code TEXT,
    ...
    PRIMARY KEY (team_number, regional_code)  -- Combination must be unique
);
```

### Fix: Add Primary Keys to Your Tables

```sql
-- For match_reports: Add auto-incrementing primary key
ALTER TABLE match_reports
ADD COLUMN IF NOT EXISTS id SERIAL PRIMARY KEY;

-- For pit_reports: Add auto-incrementing primary key
ALTER TABLE pit_reports
ADD COLUMN IF NOT EXISTS id SERIAL PRIMARY KEY;

-- For teams: Add composite primary key
-- First, we need to ensure the columns exist and have no duplicates
ALTER TABLE teams
ADD PRIMARY KEY (team_number, regional_code);
```

**Note:** If you already have an `id` column but it's not a primary key:

```sql
-- Make existing id column the primary key
ALTER TABLE match_reports
ADD CONSTRAINT match_reports_pkey PRIMARY KEY (id);

-- Make it auto-increment if it isn't already
CREATE SEQUENCE IF NOT EXISTS match_reports_id_seq;
ALTER TABLE match_reports
ALTER COLUMN id SET DEFAULT nextval('match_reports_id_seq');
```

---

## 3. Understanding Foreign Keys

### What Is a Foreign Key?

A **foreign key** is a column that references the primary key of another table. It creates a link between tables, ensuring data integrity.

Think of it like this: If you have a match report, it should reference a real scouting report that actually exists. A foreign key enforces this.

```
┌─────────────────────────┐         ┌─────────────────────────┐
│    scouting_reports     │         │     match_reports       │
├─────────────────────────┤         ├─────────────────────────┤
│ id (PK)                 │◄────────│ scouting_report_id (FK) │
│ team_number             │         │ id (PK)                 │
│ report_type             │         │ team_number             │
│ ...                     │         │ ...                     │
└─────────────────────────┘         └─────────────────────────┘

The arrow shows: match_reports.scouting_report_id
                 REFERENCES scouting_reports.id
```

### Why Foreign Keys Matter

#### Problem: Orphaned Records

Without a foreign key, you could have:

```sql
-- This match_report claims to come from scouting_report #999
-- But scouting_report #999 doesn't exist!
INSERT INTO match_reports (scouting_report_id, team_number, ...)
VALUES (999, 589, ...);  -- BAD: Creates an orphaned record
```

This is called an **orphaned record** - it references something that doesn't exist. Your data becomes inconsistent.

#### Solution: Foreign Key Constraint

With a foreign key, the database rejects invalid references:

```sql
-- With foreign key constraint:
INSERT INTO match_reports (scouting_report_id, team_number, ...)
VALUES (999, 589, ...);

-- ERROR: insert or update on table "match_reports" violates
-- foreign key constraint "match_reports_scouting_report_id_fkey"
-- Key (scouting_report_id)=(999) is not present in table "scouting_reports"
```

### Foreign Key Benefits

| Benefit | Explanation |
|---------|-------------|
| **Data integrity** | Can't reference non-existent records |
| **Automatic cleanup** | Can delete related records automatically (CASCADE) |
| **Documentation** | Schema shows table relationships clearly |
| **Query optimization** | Database can optimize JOINs |
| **Prevents bugs** | Catches errors at database level, not in app code |

### Fix: Add Foreign Keys to Derived Tables

First, add a column to store the reference:

```sql
-- Add the foreign key column if it doesn't exist
ALTER TABLE match_reports
ADD COLUMN IF NOT EXISTS scouting_report_id INTEGER;

ALTER TABLE pit_reports
ADD COLUMN IF NOT EXISTS scouting_report_id INTEGER;
```

Then add the foreign key constraint:

```sql
-- Link match_reports to scouting_reports
ALTER TABLE match_reports
ADD CONSTRAINT fk_match_reports_scouting_report
FOREIGN KEY (scouting_report_id)
REFERENCES scouting_reports(id)
ON DELETE CASCADE;  -- If source is deleted, delete the derived record too

-- Link pit_reports to scouting_reports
ALTER TABLE pit_reports
ADD CONSTRAINT fk_pit_reports_scouting_report
FOREIGN KEY (scouting_report_id)
REFERENCES scouting_reports(id)
ON DELETE CASCADE;
```

### Understanding ON DELETE Options

When the referenced row is deleted, what should happen?

| Option | Behavior | Use Case |
|--------|----------|----------|
| `ON DELETE CASCADE` | Delete the referencing row too | Derived tables (our case) |
| `ON DELETE SET NULL` | Set the foreign key to NULL | Optional relationships |
| `ON DELETE RESTRICT` | Prevent deletion if references exist | Protect important data |
| `ON DELETE NO ACTION` | Same as RESTRICT (default) | Default behavior |

For derived tables, `CASCADE` makes sense: if the original scouting report is deleted, the derived match_report should be deleted too.

### Visualizing the Relationships

After adding foreign keys, your schema looks like this:

```
┌─────────────────────────────────────────────────────────────────┐
│                      scouting_reports                            │
│                         (source)                                 │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │ id (PK) │ report_type │ team_number │ regional_code │...│    │
│  └─────────────────────────────────────────────────────────┘    │
└───────────────────────────┬─────────────────────────────────────┘
                            │
              ┌─────────────┴─────────────┐
              │                           │
              ▼                           ▼
┌─────────────────────────┐   ┌─────────────────────────┐
│     match_reports       │   │      pit_reports        │
│      (derived)          │   │       (derived)         │
├─────────────────────────┤   ├─────────────────────────┤
│ id (PK)                 │   │ id (PK)                 │
│ scouting_report_id (FK) │   │ scouting_report_id (FK) │
│ team_number             │   │ team_number             │
│ ...                     │   │ ...                     │
└─────────────────────────┘   └─────────────────────────┘
              │                           │
              └─────────────┬─────────────┘
                            │
                            ▼
              ┌─────────────────────────┐
              │         teams           │
              │    (aggregated data)    │
              ├─────────────────────────┤
              │ team_number (PK)        │
              │ regional_code (PK)      │
              │ matches_scouted         │
              │ avg_driver_rating       │
              │ ...                     │
              └─────────────────────────┘
```

---

## 4. Adding NOT NULL Constraints

### What Is NOT NULL?

A `NOT NULL` constraint prevents a column from having NULL (empty) values. Some columns should always have data.

### Which Columns Should Be NOT NULL?

| Table | Column | Why NOT NULL? |
|-------|--------|---------------|
| match_reports | team_number | Every report must be about a team |
| match_reports | regional_code | Must know which event |
| match_reports | match_number | Must know which match |
| match_reports | submitter_username | Must know who submitted |
| pit_reports | team_number | Every report must be about a team |
| pit_reports | regional_code | Must know which event |
| pit_reports | submitter_username | Must know who submitted |
| teams | team_number | Primary identifier |
| teams | regional_code | Primary identifier |

### Fix: Add NOT NULL Constraints

```sql
-- match_reports: Make critical columns NOT NULL
ALTER TABLE match_reports
ALTER COLUMN team_number SET NOT NULL,
ALTER COLUMN regional_code SET NOT NULL,
ALTER COLUMN match_number SET NOT NULL,
ALTER COLUMN submitter_username SET NOT NULL;

-- pit_reports: Make critical columns NOT NULL
ALTER TABLE pit_reports
ALTER COLUMN team_number SET NOT NULL,
ALTER COLUMN regional_code SET NOT NULL,
ALTER COLUMN submitter_username SET NOT NULL;

-- teams: Make primary key columns NOT NULL
ALTER TABLE teams
ALTER COLUMN team_number SET NOT NULL,
ALTER COLUMN regional_code SET NOT NULL;
```

**Important:** If you have existing NULL values, you must fix them first:

```sql
-- Check for NULLs before adding constraint
SELECT * FROM match_reports WHERE team_number IS NULL;

-- Fix any NULLs (delete bad data or update it)
DELETE FROM match_reports WHERE team_number IS NULL;

-- Now add the constraint
ALTER TABLE match_reports ALTER COLUMN team_number SET NOT NULL;
```

---

## 5. Adding CHECK Constraints

### What Is a CHECK Constraint?

A `CHECK` constraint validates that data meets certain conditions before allowing it into the database.

### Examples of Useful CHECK Constraints

```sql
-- driver_rating must be between 1 and 5
ALTER TABLE match_reports
ADD CONSTRAINT chk_driver_rating
CHECK (driver_rating IS NULL OR (driver_rating >= 1 AND driver_rating <= 5));

-- team_number must be positive
ALTER TABLE match_reports
ADD CONSTRAINT chk_team_number_positive
CHECK (team_number > 0);

ALTER TABLE pit_reports
ADD CONSTRAINT chk_pit_team_number_positive
CHECK (team_number > 0);

ALTER TABLE teams
ADD CONSTRAINT chk_teams_team_number_positive
CHECK (team_number > 0);

-- match_number must be positive
ALTER TABLE match_reports
ADD CONSTRAINT chk_match_number_positive
CHECK (match_number > 0);

-- Accuracy percentages should be 0-100 (or NULL)
ALTER TABLE teams
ADD CONSTRAINT chk_accuracy_range
CHECK (
    (auto_l1_accuracy IS NULL OR (auto_l1_accuracy >= 0 AND auto_l1_accuracy <= 100)) AND
    (tele_l1_accuracy IS NULL OR (tele_l1_accuracy >= 0 AND tele_l1_accuracy <= 100)) AND
    (tele_l2_accuracy IS NULL OR (tele_l2_accuracy >= 0 AND tele_l2_accuracy <= 100)) AND
    (tele_l3_accuracy IS NULL OR (tele_l3_accuracy >= 0 AND tele_l3_accuracy <= 100))
);
```

---

## 6. Adding Default Values

### Why Use Defaults?

Default values simplify inserts and ensure consistent data:

```sql
-- Without defaults:
INSERT INTO match_reports (team_number, was_disabled, was_no_show, ...)
VALUES (589, FALSE, FALSE, ...);  -- Must specify every boolean

-- With defaults:
INSERT INTO match_reports (team_number, ...)
VALUES (589, ...);  -- Booleans default to FALSE automatically
```

### Fix: Add Default Values

```sql
-- match_reports: Boolean defaults
ALTER TABLE match_reports
ALTER COLUMN auto_climb_level1 SET DEFAULT FALSE,
ALTER COLUMN auto_climb_fail SET DEFAULT FALSE,
ALTER COLUMN tele_climb_level1 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_level2 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_level3 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_fail1 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_fail2 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_fail3 SET DEFAULT FALSE,
ALTER COLUMN was_disabled SET DEFAULT FALSE,
ALTER COLUMN was_no_show SET DEFAULT FALSE,
ALTER COLUMN played_defense SET DEFAULT FALSE,
ALTER COLUMN had_malfunction SET DEFAULT FALSE;

-- match_reports: Integer defaults
ALTER TABLE match_reports
ALTER COLUMN auto_fuel_scored SET DEFAULT 0,
ALTER COLUMN auto_fuel_passed SET DEFAULT 0,
ALTER COLUMN tele_fuel_scored SET DEFAULT 0,
ALTER COLUMN tele_fuel_passed SET DEFAULT 0;

-- match_reports: Timestamp default
ALTER TABLE match_reports
ALTER COLUMN submitted_at SET DEFAULT NOW();

-- pit_reports: Boolean defaults
ALTER TABLE pit_reports
ALTER COLUMN ground_intake SET DEFAULT FALSE,
ALTER COLUMN outpost_intake SET DEFAULT FALSE,
ALTER COLUMN pit_climb_l1 SET DEFAULT FALSE,
ALTER COLUMN pit_climb_l2 SET DEFAULT FALSE,
ALTER COLUMN pit_climb_l3 SET DEFAULT FALSE,
ALTER COLUMN pit_no_climb SET DEFAULT FALSE,
ALTER COLUMN can_bump SET DEFAULT FALSE,
ALTER COLUMN can_trench SET DEFAULT FALSE;

ALTER TABLE pit_reports
ALTER COLUMN submitted_at SET DEFAULT NOW();

-- teams: Defaults for aggregated fields
ALTER TABLE teams
ALTER COLUMN has_pit_data SET DEFAULT FALSE,
ALTER COLUMN matches_scouted SET DEFAULT 0,
ALTER COLUMN avg_total_fuel_scored SET DEFAULT 0,
ALTER COLUMN avg_total_fuel_passed SET DEFAULT 0,
ALTER COLUMN avg_driver_rating SET DEFAULT 0,
ALTER COLUMN last_updated SET DEFAULT NOW();
```

---

## 7. Removing Redundant Columns

### The Problem

Your `match_reports` and `pit_reports` tables have a `report_type` column. But:
- `match_reports` will always have `report_type = 'match'`
- `pit_reports` will always have `report_type = 'pit'`

This is redundant - the table name already tells us the type!

### Fix: Remove Redundant Columns

```sql
-- Remove redundant report_type columns
ALTER TABLE match_reports DROP COLUMN IF EXISTS report_type;
ALTER TABLE pit_reports DROP COLUMN IF EXISTS report_type;
```

**Note:** Only do this if you're not using `report_type` anywhere in your code. Check your trigger functions first!

---

## 8. Complete Fix Script

Here's everything in one script. **Run this in the Supabase SQL Editor:**

```sql
-- ============================================================
-- COMPLETE DATABASE FIX SCRIPT
-- Run this to fix all structural issues
-- ============================================================

-- ============================================================
-- PART 1: FIX match_reports TABLE
-- ============================================================

-- Ensure id column exists and is primary key
DO $$
BEGIN
    -- Add id column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'match_reports' AND column_name = 'id'
    ) THEN
        ALTER TABLE match_reports ADD COLUMN id SERIAL;
    END IF;

    -- Add primary key if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'match_reports' AND constraint_type = 'PRIMARY KEY'
    ) THEN
        ALTER TABLE match_reports ADD PRIMARY KEY (id);
    END IF;
END $$;

-- Add foreign key column
ALTER TABLE match_reports
ADD COLUMN IF NOT EXISTS scouting_report_id INTEGER;

-- Add foreign key constraint (drop first if exists)
ALTER TABLE match_reports
DROP CONSTRAINT IF EXISTS fk_match_reports_scouting_report;

ALTER TABLE match_reports
ADD CONSTRAINT fk_match_reports_scouting_report
FOREIGN KEY (scouting_report_id)
REFERENCES scouting_reports(id)
ON DELETE CASCADE;

-- Fix NULL values before adding NOT NULL constraints
UPDATE match_reports SET team_number = 0 WHERE team_number IS NULL;
UPDATE match_reports SET regional_code = 'UNKNOWN' WHERE regional_code IS NULL;
UPDATE match_reports SET match_number = 0 WHERE match_number IS NULL;
UPDATE match_reports SET submitter_username = 'unknown' WHERE submitter_username IS NULL;

-- Add NOT NULL constraints
ALTER TABLE match_reports
ALTER COLUMN team_number SET NOT NULL,
ALTER COLUMN regional_code SET NOT NULL,
ALTER COLUMN match_number SET NOT NULL,
ALTER COLUMN submitter_username SET NOT NULL;

-- Add CHECK constraints
ALTER TABLE match_reports
DROP CONSTRAINT IF EXISTS chk_driver_rating;
ALTER TABLE match_reports
ADD CONSTRAINT chk_driver_rating
CHECK (driver_rating IS NULL OR (driver_rating >= 1 AND driver_rating <= 5));

ALTER TABLE match_reports
DROP CONSTRAINT IF EXISTS chk_team_number_positive;
ALTER TABLE match_reports
ADD CONSTRAINT chk_team_number_positive CHECK (team_number > 0);

ALTER TABLE match_reports
DROP CONSTRAINT IF EXISTS chk_match_number_positive;
ALTER TABLE match_reports
ADD CONSTRAINT chk_match_number_positive CHECK (match_number > 0);

-- Add default values
ALTER TABLE match_reports
ALTER COLUMN auto_fuel_scored SET DEFAULT 0,
ALTER COLUMN auto_fuel_passed SET DEFAULT 0,
ALTER COLUMN tele_fuel_scored SET DEFAULT 0,
ALTER COLUMN tele_fuel_passed SET DEFAULT 0,
ALTER COLUMN auto_climb_level1 SET DEFAULT FALSE,
ALTER COLUMN auto_climb_fail SET DEFAULT FALSE,
ALTER COLUMN tele_climb_level1 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_level2 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_level3 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_fail1 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_fail2 SET DEFAULT FALSE,
ALTER COLUMN tele_climb_fail3 SET DEFAULT FALSE,
ALTER COLUMN was_disabled SET DEFAULT FALSE,
ALTER COLUMN was_no_show SET DEFAULT FALSE,
ALTER COLUMN played_defense SET DEFAULT FALSE,
ALTER COLUMN had_malfunction SET DEFAULT FALSE,
ALTER COLUMN submitted_at SET DEFAULT NOW();

-- Add unique constraint for team/regional/match combination
ALTER TABLE match_reports
DROP CONSTRAINT IF EXISTS match_reports_unique_team_match;
ALTER TABLE match_reports
ADD CONSTRAINT match_reports_unique_team_match
UNIQUE (team_number, regional_code, match_number);

-- ============================================================
-- PART 2: FIX pit_reports TABLE
-- ============================================================

-- Ensure id column exists and is primary key
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'pit_reports' AND column_name = 'id'
    ) THEN
        ALTER TABLE pit_reports ADD COLUMN id SERIAL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'pit_reports' AND constraint_type = 'PRIMARY KEY'
    ) THEN
        ALTER TABLE pit_reports ADD PRIMARY KEY (id);
    END IF;
END $$;

-- Add foreign key column
ALTER TABLE pit_reports
ADD COLUMN IF NOT EXISTS scouting_report_id INTEGER;

-- Add foreign key constraint
ALTER TABLE pit_reports
DROP CONSTRAINT IF EXISTS fk_pit_reports_scouting_report;

ALTER TABLE pit_reports
ADD CONSTRAINT fk_pit_reports_scouting_report
FOREIGN KEY (scouting_report_id)
REFERENCES scouting_reports(id)
ON DELETE CASCADE;

-- Fix NULL values
UPDATE pit_reports SET team_number = 0 WHERE team_number IS NULL;
UPDATE pit_reports SET regional_code = 'UNKNOWN' WHERE regional_code IS NULL;
UPDATE pit_reports SET submitter_username = 'unknown' WHERE submitter_username IS NULL;

-- Add NOT NULL constraints
ALTER TABLE pit_reports
ALTER COLUMN team_number SET NOT NULL,
ALTER COLUMN regional_code SET NOT NULL,
ALTER COLUMN submitter_username SET NOT NULL;

-- Add CHECK constraint
ALTER TABLE pit_reports
DROP CONSTRAINT IF EXISTS chk_pit_team_number_positive;
ALTER TABLE pit_reports
ADD CONSTRAINT chk_pit_team_number_positive CHECK (team_number > 0);

-- Add default values
ALTER TABLE pit_reports
ALTER COLUMN ground_intake SET DEFAULT FALSE,
ALTER COLUMN outpost_intake SET DEFAULT FALSE,
ALTER COLUMN pit_climb_l1 SET DEFAULT FALSE,
ALTER COLUMN pit_climb_l2 SET DEFAULT FALSE,
ALTER COLUMN pit_climb_l3 SET DEFAULT FALSE,
ALTER COLUMN pit_no_climb SET DEFAULT FALSE,
ALTER COLUMN can_bump SET DEFAULT FALSE,
ALTER COLUMN can_trench SET DEFAULT FALSE,
ALTER COLUMN submitted_at SET DEFAULT NOW();

-- Add unique constraint for one pit report per team per regional
ALTER TABLE pit_reports
DROP CONSTRAINT IF EXISTS pit_reports_unique_team;
ALTER TABLE pit_reports
ADD CONSTRAINT pit_reports_unique_team
UNIQUE (team_number, regional_code);

-- ============================================================
-- PART 3: FIX teams TABLE
-- ============================================================

-- Fix NULL values in primary key columns
UPDATE teams SET team_number = 0 WHERE team_number IS NULL;
UPDATE teams SET regional_code = 'UNKNOWN' WHERE regional_code IS NULL;

-- Add NOT NULL constraints
ALTER TABLE teams
ALTER COLUMN team_number SET NOT NULL,
ALTER COLUMN regional_code SET NOT NULL;

-- Add primary key if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'teams' AND constraint_type = 'PRIMARY KEY'
    ) THEN
        ALTER TABLE teams ADD PRIMARY KEY (team_number, regional_code);
    END IF;
END $$;

-- Add CHECK constraints
ALTER TABLE teams
DROP CONSTRAINT IF EXISTS chk_teams_team_number_positive;
ALTER TABLE teams
ADD CONSTRAINT chk_teams_team_number_positive CHECK (team_number > 0);

-- Add default values
ALTER TABLE teams
ALTER COLUMN has_pit_data SET DEFAULT FALSE,
ALTER COLUMN matches_scouted SET DEFAULT 0,
ALTER COLUMN avg_total_fuel_scored SET DEFAULT 0,
ALTER COLUMN avg_total_fuel_passed SET DEFAULT 0,
ALTER COLUMN avg_driver_rating SET DEFAULT 0,
ALTER COLUMN last_updated SET DEFAULT NOW();

-- Add has_match_data column if missing
ALTER TABLE teams
ADD COLUMN IF NOT EXISTS has_match_data BOOLEAN DEFAULT FALSE;

-- ============================================================
-- PART 4: CREATE INDEXES FOR PERFORMANCE
-- ============================================================

-- Index on foreign keys (for JOIN performance)
CREATE INDEX IF NOT EXISTS idx_match_reports_scouting_report_id
ON match_reports(scouting_report_id);

CREATE INDEX IF NOT EXISTS idx_pit_reports_scouting_report_id
ON pit_reports(scouting_report_id);

-- Index on commonly queried columns
CREATE INDEX IF NOT EXISTS idx_match_reports_team_regional
ON match_reports(team_number, regional_code);

CREATE INDEX IF NOT EXISTS idx_pit_reports_team_regional
ON pit_reports(team_number, regional_code);

-- ============================================================
-- DONE! Run the verification queries below to confirm.
-- ============================================================
```

---

## 9. Securing Derived Tables

### The Problem

Your derived tables (`match_reports`, `pit_reports`, `teams`) should **only** be modified by trigger functions. You don't want:
- Users directly inserting into derived tables
- Users updating or deleting derived data
- Bypassing the trigger system

### Solution: Row Level Security (RLS)

Supabase uses PostgreSQL's **Row Level Security** to control who can do what with table data.

### How RLS Works

```
┌─────────────────────────────────────────────────────────────────┐
│                      Without RLS                                 │
│                                                                  │
│   User ─────► INSERT INTO match_reports ─────► Data inserted    │
│               (Anyone can do this!)                              │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                       With RLS                                   │
│                                                                  │
│   User ─────► INSERT INTO match_reports                         │
│                        │                                         │
│                        ▼                                         │
│               ┌─────────────────┐                               │
│               │  RLS Policy     │                               │
│               │  Check: Is this │──── NO ────► DENIED           │
│               │  allowed?       │                               │
│               └────────┬────────┘                               │
│                        │ YES                                     │
│                        ▼                                         │
│                  Data inserted                                   │
└─────────────────────────────────────────────────────────────────┘
```

### Step 1: Enable RLS on Derived Tables

```sql
-- Enable Row Level Security
ALTER TABLE match_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE pit_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
```

### Step 2: Create Read-Only Policies for Users

We want users to **read** data but not modify it directly:

```sql
-- match_reports: Anyone can read, no one can write directly
CREATE POLICY "Allow read access to match_reports"
ON match_reports
FOR SELECT
TO authenticated, anon
USING (true);  -- Everyone can read

-- No INSERT/UPDATE/DELETE policies = no direct modifications allowed

-- pit_reports: Anyone can read, no one can write directly
CREATE POLICY "Allow read access to pit_reports"
ON pit_reports
FOR SELECT
TO authenticated, anon
USING (true);

-- teams: Anyone can read, no one can write directly
CREATE POLICY "Allow read access to teams"
ON teams
FOR SELECT
TO authenticated, anon
USING (true);
```

### Step 3: Allow Trigger Functions to Bypass RLS

Trigger functions run with the permissions of the table owner (usually the `postgres` superuser), so they automatically bypass RLS. However, to be explicit and safe, we can use `SECURITY DEFINER`:

```sql
-- Update your trigger functions to use SECURITY DEFINER
-- This makes them run with elevated privileges

CREATE OR REPLACE FUNCTION populate_match_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER  -- Run with owner's privileges, bypassing RLS
SET search_path = public  -- Security best practice
AS $$
BEGIN
    -- ... existing function code ...
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION populate_pit_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- ... existing function code ...
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION update_teams_table()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- ... existing function code ...
    RETURN NEW;
END;
$$;
```

### Understanding SECURITY DEFINER

| Mode | Behavior |
|------|----------|
| `SECURITY INVOKER` (default) | Function runs with caller's permissions |
| `SECURITY DEFINER` | Function runs with creator's permissions |

Since the database owner created the trigger functions, they have full access to all tables, even with RLS enabled.

### Step 4: Complete RLS Setup Script

```sql
-- ============================================================
-- SECURE DERIVED TABLES WITH RLS
-- ============================================================

-- Enable RLS on all derived tables
ALTER TABLE match_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE pit_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;

-- Force RLS for table owners too (extra security)
ALTER TABLE match_reports FORCE ROW LEVEL SECURITY;
ALTER TABLE pit_reports FORCE ROW LEVEL SECURITY;
ALTER TABLE teams FORCE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Allow read access to match_reports" ON match_reports;
DROP POLICY IF EXISTS "Allow read access to pit_reports" ON pit_reports;
DROP POLICY IF EXISTS "Allow read access to teams" ON teams;

-- Create read-only policies
CREATE POLICY "Allow read access to match_reports"
ON match_reports FOR SELECT
TO authenticated, anon
USING (true);

CREATE POLICY "Allow read access to pit_reports"
ON pit_reports FOR SELECT
TO authenticated, anon
USING (true);

CREATE POLICY "Allow read access to teams"
ON teams FOR SELECT
TO authenticated, anon
USING (true);

-- Verify RLS is enabled
SELECT
    tablename,
    rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('match_reports', 'pit_reports', 'teams');
```

### Testing RLS Protection

After enabling RLS, test that direct modifications are blocked:

```sql
-- This should FAIL (no INSERT policy)
INSERT INTO match_reports (team_number, regional_code, match_number, submitter_username)
VALUES (589, 'TEST', 99, 'hacker');
-- Expected error: "new row violates row-level security policy"

-- This should SUCCEED (goes through trigger)
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    match_number, alliance
) VALUES (
    'scout', 'match', 589, 'TEST', 99, 'blue'
);

-- Verify it was inserted via trigger
SELECT * FROM match_reports WHERE team_number = 589 AND match_number = 99;
```

### RLS Summary

| Table | SELECT | INSERT | UPDATE | DELETE |
|-------|--------|--------|--------|--------|
| scouting_reports | Yes | Yes | Yes | Yes |
| match_reports | Yes | **Trigger only** | **Trigger only** | **Trigger only** |
| pit_reports | Yes | **Trigger only** | **Trigger only** | **Trigger only** |
| teams | Yes | **Trigger only** | **Trigger only** | **Trigger only** |

---

## 10. Testing Your Changes

### Verify Constraints

```sql
-- Check all constraints
SELECT
    tc.table_name,
    tc.constraint_name,
    tc.constraint_type,
    kcu.column_name
FROM information_schema.table_constraints tc
LEFT JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name
WHERE tc.table_schema = 'public'
  AND tc.table_name IN ('match_reports', 'pit_reports', 'teams')
ORDER BY tc.table_name, tc.constraint_type;
```

### Test Primary Keys

```sql
-- Try to insert duplicate (should fail)
INSERT INTO teams (team_number, regional_code) VALUES (589, 'TEST');
INSERT INTO teams (team_number, regional_code) VALUES (589, 'TEST');
-- Expected: "duplicate key value violates unique constraint"
```

### Test Foreign Keys

```sql
-- Try to insert with non-existent scouting_report_id (should fail)
INSERT INTO match_reports (
    scouting_report_id, team_number, regional_code, match_number, submitter_username
) VALUES (
    999999, 589, 'TEST', 1, 'test'
);
-- Expected: "violates foreign key constraint"
```

### Test CHECK Constraints

```sql
-- Try to insert invalid driver_rating (should fail)
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    match_number, alliance, driver_rating
) VALUES (
    'test', 'match', 589, 'TEST', 1, 'blue', 99
);
-- Expected: "violates check constraint"
```

### Test RLS

```sql
-- Try direct insert to protected table (should fail if RLS is on)
INSERT INTO match_reports (team_number, regional_code, match_number, submitter_username)
VALUES (999, 'TEST', 1, 'direct_insert');
-- Expected: "violates row-level security policy"
```

---

## 11. Summary Checklist

Use this checklist to verify all fixes are in place:

### match_reports
- [ ] Has `id` column as PRIMARY KEY
- [ ] Has `scouting_report_id` FOREIGN KEY to scouting_reports
- [ ] `team_number` is NOT NULL
- [ ] `regional_code` is NOT NULL
- [ ] `match_number` is NOT NULL
- [ ] `submitter_username` is NOT NULL
- [ ] `driver_rating` has CHECK (1-5)
- [ ] Boolean fields have DEFAULT FALSE
- [ ] Integer fields have DEFAULT 0
- [ ] UNIQUE constraint on (team_number, regional_code, match_number)
- [ ] RLS enabled with read-only policy

### pit_reports
- [ ] Has `id` column as PRIMARY KEY
- [ ] Has `scouting_report_id` FOREIGN KEY to scouting_reports
- [ ] `team_number` is NOT NULL
- [ ] `regional_code` is NOT NULL
- [ ] `submitter_username` is NOT NULL
- [ ] Boolean fields have DEFAULT FALSE
- [ ] UNIQUE constraint on (team_number, regional_code)
- [ ] RLS enabled with read-only policy

### teams
- [ ] Has composite PRIMARY KEY (team_number, regional_code)
- [ ] `team_number` is NOT NULL
- [ ] `regional_code` is NOT NULL
- [ ] `has_pit_data` has DEFAULT FALSE
- [ ] `has_match_data` column exists with DEFAULT FALSE
- [ ] `matches_scouted` has DEFAULT 0
- [ ] Numeric fields have DEFAULT 0
- [ ] RLS enabled with read-only policy

### Trigger Functions
- [ ] All trigger functions use SECURITY DEFINER
- [ ] All trigger functions set search_path = public
- [ ] Triggers are properly attached to scouting_reports

---

## Quick Reference: Key SQL Commands

```sql
-- Add primary key
ALTER TABLE table_name ADD PRIMARY KEY (column_name);

-- Add foreign key
ALTER TABLE child_table
ADD CONSTRAINT fk_name
FOREIGN KEY (column_name) REFERENCES parent_table(column_name)
ON DELETE CASCADE;

-- Add NOT NULL
ALTER TABLE table_name ALTER COLUMN column_name SET NOT NULL;

-- Add CHECK constraint
ALTER TABLE table_name ADD CONSTRAINT chk_name CHECK (condition);

-- Add default value
ALTER TABLE table_name ALTER COLUMN column_name SET DEFAULT value;

-- Enable RLS
ALTER TABLE table_name ENABLE ROW LEVEL SECURITY;

-- Create read-only policy
CREATE POLICY "name" ON table_name FOR SELECT USING (true);

-- Make function bypass RLS
CREATE OR REPLACE FUNCTION func_name()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$ ... $$;
```

---

*Questions? Ask a mentor or check the [Supabase documentation](https://supabase.com/docs).*

*See also: [SUPABASE_TRIGGER_FUNCTION_GUIDE.md](./SUPABASE_TRIGGER_FUNCTION_GUIDE.md) for trigger implementation details.*
