# Database Schema Guide

This guide documents the Supabase (PostgreSQL) database schema used by the scouting app, including the **tables** where data is stored and the **views** used to read it. All information has been verified against the live database.

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Table: `scouting_reports`](#2-table-scouting_reports)
3. [Table: `profiles`](#3-table-profiles)
4. [View: `match_reports`](#4-view-match_reports)
5. [View: `pit_reports`](#5-view-pit_reports)
6. [View: `teams`](#6-view-teams)
7. [Data Constraints](#7-data-constraints)
8. [Indexes](#8-indexes)
9. [TypeScript Interfaces](#9-typescript-interfaces)
10. [Frontend Integration](#10-frontend-integration)
11. [Common Queries](#11-common-queries)
12. [Error Handling](#12-error-handling)
13. [Best Practices](#13-best-practices)

---

## 1. Architecture Overview

The database uses a **tables + views** pattern:

```
┌──────────────────────────────────────────────────────────────────────┐
│                          TABLES (store data)                         │
│                                                                      │
│   scouting_reports  ── stores ALL match and pit scouting data        │
│   profiles          ── stores user profile data (managed by auth)    │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│                          VIEWS (read-only queries)                   │
│                                                                      │
│   match_reports  ◀── filters scouting_reports to report_type='match' │
│   pit_reports    ◀── filters scouting_reports to report_type='pit'   │
│   teams          ◀── aggregated stats per team + pit data            │
└──────────────────────────────────────────────────────────────────────┘
```

### How Data Flows

```
WRITING (inserts go to the table):
  Match Scouting Screen ──┐
                          ├──▶ scouting_reports TABLE
  Pit Scouting Screen ────┘

READING (queries come from the views):
  TeamData / MatchData screens ──▶ match_reports VIEW
  RobotData screen ──────────────▶ pit_reports VIEW
  Home / Leaderboard screens ────▶ teams VIEW
```

### Tables vs. Views — What's the Difference?

| | Table | View |
|---|-------|------|
| **Stores data?** | Yes — data lives here on disk | No — it's a saved SQL query that runs on demand |
| **Can INSERT into?** | Yes | No (read-only) |
| **Can UPDATE/DELETE?** | Yes | No (read-only) |
| **Use for** | Writing new reports | Reading/displaying data |

---

## 2. Table: `scouting_reports`

This is the **main table** where all scouting data is stored. Both match and pit reports are inserted here.

### Metadata Fields

| Field | Type | Nullable | Default | Description |
|-------|------|----------|---------|-------------|
| `id` | `INTEGER` | NO | Auto-increment | Primary key |
| `submitter_username` | `TEXT` | NO | — | Username of the person submitting |
| `submitted_id` | `UUID` | YES | — | Supabase auth user ID of the submitter |
| `submitted_at` | `TIMESTAMP WITH TIME ZONE` | YES | `now()` | Timestamp (app also sets this explicitly) |
| `report_type` | `TEXT` | NO | — | Must be `'pit'` or `'match'` |

### Common Identification (All Reports)

| Field | Type | Nullable | Default | Description |
|-------|------|----------|---------|-------------|
| `team_number` | `INTEGER` | NO | — | FRC team number (must be > 0) |
| `regional_code` | `TEXT` | NO | `'CAFR'` | Event code — **constrained to allowed values** (see [Constraints](#7-data-constraints)) |

### Match Identification (Match Reports Only)

| Field | Type | Nullable | Default | Description |
|-------|------|----------|---------|-------------|
| `match_number` | `INTEGER` | YES | — | Required for match reports (enforced by CHECK) |
| `starting_position` | `TEXT` | YES | — | Starting position on field |

> **Note:** There is NO `alliance` column in the database. Some TypeScript interfaces reference it, but it does not exist in the table.

### Autonomous Period (Match Reports Only)

| Field | Type | Nullable | Default | Description |
|-------|------|----------|---------|-------------|
| `auto_fuel_scored` | `INTEGER` | YES | `0` | Game pieces scored in auto |
| `auto_fuel_passed` | `INTEGER` | YES | `0` | Game pieces passed in auto |
| `auto_climb_level1` | `BOOLEAN` | YES | `false` | Achieved level 1 climb in auto |
| `auto_climb_fail` | `BOOLEAN` | YES | `false` | Failed climb attempt in auto |

### Teleop Period (Match Reports Only)

| Field | Type | Nullable | Default | Description |
|-------|------|----------|---------|-------------|
| `tele_fuel_scored` | `INTEGER` | YES | `0` | Game pieces scored in teleop |
| `tele_fuel_passed` | `INTEGER` | YES | `0` | Game pieces passed in teleop |
| `tele_climb_level1` | `BOOLEAN` | YES | `false` | Achieved level 1 climb |
| `tele_climb_level2` | `BOOLEAN` | YES | `false` | Achieved level 2 climb |
| `tele_climb_level3` | `BOOLEAN` | YES | `false` | Achieved level 3 climb |
| `tele_climb_fail1` | `BOOLEAN` | YES | `false` | Failed level 1 climb |
| `tele_climb_fail2` | `BOOLEAN` | YES | `false` | Failed level 2 climb |
| `tele_climb_fail3` | `BOOLEAN` | YES | `false` | Failed level 3 climb |

### Post-Game (Match Reports Only)

| Field | Type | Nullable | Default | Description |
|-------|------|----------|---------|-------------|
| `driver_rating` | `INTEGER` | YES | — | Rating 1-5 (enforced by CHECK) |
| `was_disabled` | `BOOLEAN` | YES | `false` | Robot was disabled during match |
| `was_no_show` | `BOOLEAN` | YES | `false` | Robot did not show up |
| `played_defense` | `BOOLEAN` | YES | `false` | Robot played defense |
| `had_malfunction` | `BOOLEAN` | YES | `false` | Robot had a malfunction |
| `match_comments` | `TEXT` | YES | — | Free-form match notes |

### Pit Scouting (Pit Reports Only)

| Field | Type | Nullable | Default | Description |
|-------|------|----------|---------|-------------|
| `vision_system` | `TEXT` | YES | — | e.g., `'Limelight 3'`, `'PhotonVision'` |
| `drivetrain_type` | `TEXT` | YES | — | e.g., `'Swerve'`, `'Tank'`, `'Mecanum'` |
| `fuel_capacity` | `TEXT` | YES | — | Game piece capacity |
| `ground_intake` | `BOOLEAN` | YES | `false` | Can intake from ground |
| `outpost_intake` | `BOOLEAN` | YES | `false` | Can intake from outpost/source |
| `pit_climb_l1` | `BOOLEAN` | YES | `false` | Can climb level 1 |
| `pit_climb_l2` | `BOOLEAN` | YES | `false` | Can climb level 2 |
| `pit_climb_l3` | `BOOLEAN` | YES | `false` | Can climb level 3 |
| `pit_no_climb` | `BOOLEAN` | YES | `false` | Cannot climb |
| `can_bump` | `BOOLEAN` | YES | `false` | Can go over bumps |
| `can_trench` | `BOOLEAN` | YES | `false` | Can go under trench |
| `pit_comments` | `TEXT` | YES | — | Free-form pit notes |
| `robot_photo_url` | `TEXT` | YES | — | URL to robot photo in Supabase storage |

> **Note:** Pit reports also set `driver_rating: 1` as a default value when inserting from the app.

---

## 3. Table: `profiles`

The `profiles` table stores user profile information. It is **not queried directly** by the frontend — the app uses Supabase Auth's `user_metadata` instead (username, team_number, role). This table is likely managed by a database trigger that runs when a new user signs up.

User metadata stored in Supabase Auth (set during sign-up):
- `username` — display name
- `team_number` — FRC team number
- `role` — user role (default: `'viewer'`)

---

## 4. View: `match_reports`

**Used by:** `TeamData.tsx`, `MatchData.tsx`

This view filters `scouting_reports` to only show match reports, selecting only match-relevant columns.

### SQL Definition (verified)

```sql
SELECT id, submitter_username, submitted_at, report_type,
       team_number, regional_code, match_number, starting_position,
       auto_fuel_scored, auto_fuel_passed, auto_climb_level1, auto_climb_fail,
       tele_fuel_scored, tele_fuel_passed,
       tele_climb_level1, tele_climb_level2, tele_climb_level3,
       tele_climb_fail1, tele_climb_fail2, tele_climb_fail3,
       driver_rating, was_disabled, was_no_show,
       played_defense, had_malfunction, match_comments
FROM scouting_reports
WHERE report_type = 'match';
```

### How the app uses it

```typescript
// TeamData.tsx — get all match reports for a team
const { data, error } = await supabase
    .from('match_reports')
    .select('*')
    .eq('team_number', Number(team))
    .eq('regional_code', regional)
    .order('match_number', { ascending: true });
```

---

## 5. View: `pit_reports`

**Used by:** `RobotData.tsx`

This view filters `scouting_reports` to only show pit reports, selecting only pit-relevant columns.

### SQL Definition (verified)

```sql
SELECT id, submitter_username, submitted_at, report_type,
       team_number, regional_code,
       vision_system, drivetrain_type, fuel_capacity,
       ground_intake, outpost_intake,
       pit_climb_l1, pit_climb_l2, pit_climb_l3, pit_no_climb,
       can_bump, can_trench, pit_comments, robot_photo_url
FROM scouting_reports
WHERE report_type = 'pit';
```

### How the app uses it

```typescript
// RobotData.tsx — get pit data for a specific team
const { data, error } = await supabase
    .from('pit_reports')
    .select('*')
    .eq('team_number', Number(team))
    .eq('regional_code', regional)
    .eq('report_type', 'pit')
    .single();
```

---

## 6. View: `teams`

**Used by:** `home.tsx`, `Leaderboard.tsx`, `PitScouting.tsx`

This is an **aggregated view** that combines pit scouting data with calculated match statistics. It uses 4 Common Table Expressions (CTEs) internally.

### Important: Only Teams with Pit Data Appear

The `teams` view joins starting from pit data, so **a team will not appear in this view until it has at least one pit report**. The `has_pit_data` field is always `true`.

### How the View Works Internally

| CTE | Purpose |
|-----|---------|
| `pit_data` | Gets the **most recent** pit report per team per regional (uses `row_number()` to pick the latest by `submitted_at`) |
| `match_stats` | Calculates averages, accuracy percentages, and climb success rates from match reports |
| `event_counts` | Counts occurrences of disabled, no-show, malfunction, and defense events |
| `base` | Gets distinct team + regional combinations |

The final SELECT joins `pit_data` LEFT JOIN `match_stats` LEFT JOIN `event_counts`.

### Fields

#### Team Identification

| Field | Type | Description |
|-------|------|-------------|
| `team_number` | `INTEGER` | FRC team number |
| `regional_code` | `TEXT` | Event code |
| `has_pit_data` | `BOOLEAN` | Always `true` (teams without pit data are excluded) |

#### Pit Data (from most recent pit report)

| Field | Type | Source Column | Description |
|-------|------|---------------|-------------|
| `vision_system` | `TEXT` | `vision_system` | Vision system type |
| `drivetrain_type` | `TEXT` | `drivetrain_type` | Drivetrain type |
| `fuel_capacity` | `TEXT` | `fuel_capacity` | Game piece capacity |
| `ground_intake` | `BOOLEAN` | `ground_intake` | Can intake from ground |
| `outpost_intake` | `BOOLEAN` | `outpost_intake` | Can intake from outpost |
| `can_climb_l1` | `BOOLEAN` | `pit_climb_l1` | **Renamed** from base table |
| `can_climb_l2` | `BOOLEAN` | `pit_climb_l2` | **Renamed** from base table |
| `can_climb_l3` | `BOOLEAN` | `pit_climb_l3` | **Renamed** from base table |
| `pit_no_climb` | `BOOLEAN` | `pit_no_climb` | Cannot climb |
| `can_bump` | `BOOLEAN` | `can_bump` | Can go over bumps |
| `can_trench` | `BOOLEAN` | `can_trench` | Can go under trench |
| `robot_photo_url` | `TEXT` | `robot_photo_url` | Robot photo URL |
| `pit_comments` | `TEXT` | `pit_comments` | Pit notes |

#### Match Statistics (aggregated from match reports)

| Field | Type | Calculation | Description |
|-------|------|-------------|-------------|
| `matches_scouted` | `INTEGER` | `COUNT(*)` | Number of match reports (default 0) |
| `avg_total_fuel_scored` | `NUMERIC` | `AVG(auto_fuel_scored + tele_fuel_scored)` | Average total fuel scored (default 0.00) |
| `avg_total_fuel_passed` | `NUMERIC` | `AVG(auto_fuel_passed + tele_fuel_passed)` | Average total fuel passed (default 0.00) |
| `avg_auto_fuel` | `NUMERIC` | `AVG(auto_fuel_scored + auto_fuel_passed)` | Average auto fuel (scored + passed, default 0.00) |
| `avg_tele_fuel` | `NUMERIC` | `AVG(tele_fuel_scored + tele_fuel_passed)` | Average tele fuel (scored + passed, default 0.00) |
| `avg_driver_rating` | `NUMERIC` | `AVG(COALESCE(driver_rating, 3))` | Average driver rating (**defaults to 3 when null**, default 0.00) |
| `auto_l1_accuracy` | `NUMERIC` | `successes / (successes + failures) * 100` | Auto L1 climb accuracy % (NULL if no attempts) |
| `tele_l1_accuracy` | `NUMERIC` | same formula | Tele L1 climb accuracy % (NULL if no attempts) |
| `tele_l2_accuracy` | `NUMERIC` | same formula | Tele L2 climb accuracy % (NULL if no attempts) |
| `tele_l3_accuracy` | `NUMERIC` | same formula | Tele L3 climb accuracy % (NULL if no attempts) |
| `climb_success_rate` | `NUMERIC` | all successes / all attempts * 100 | Overall climb success % (NULL if no attempts) |

#### Event Counts (from match reports)

| Field | Type | Description |
|-------|------|-------------|
| `amtdisabled` | `INTEGER` | Number of matches where robot was disabled (default 0) |
| `amtnoshow` | `INTEGER` | Number of no-shows (default 0) |
| `amtmalfunction` | `INTEGER` | Number of malfunctions (default 0) |
| `amtdefense` | `INTEGER` | Number of matches playing defense (default 0) |

#### Timestamps

| Field | Type | Description |
|-------|------|-------------|
| `last_updated` | `TIMESTAMP` | The greater of pit report time or most recent match report time |

### How the app uses it

```typescript
// home.tsx — get all teams at a regional with their stats
const { data, error } = await supabase
    .from('teams')
    .select('*')
    .eq('regional_code', regionalCode)
    .in('team_number', teamNumbers);

// Leaderboard.tsx — rank teams by any stat field
const { data, error } = await supabase
    .from('teams')
    .select('*')
    .eq('regional_code', regional)
    .in('team_number', teamNumbers);

// PitScouting.tsx — check which teams exist at a regional
const { data, error } = await supabase
    .from('teams')
    .select('team_number')
    .eq('regional_code', regional);
```

---

## 7. Data Constraints

The `scouting_reports` table enforces these constraints (verified from database):

### CHECK Constraints

| Constraint Name | Rule | Description |
|-----------------|------|-------------|
| `chk_report_type` | `report_type IN ('match', 'pit')` | Report type must be match or pit |
| `chk_driver_rating` | `driver_rating IS NULL OR (driver_rating >= 1 AND driver_rating <= 5)` | Driver rating 1-5 or null |
| `chk_match_has_match_number` | `report_type <> 'match' OR match_number IS NOT NULL` | Match reports **must** have a match number |
| `chk_team_number_positive` | `team_number > 0` | Team number must be positive |
| `regional_code_check` | `regional_code IN ('Demo', '2026caven', '2026caasv')` | **Only these event codes are allowed** |
| `regional_code_not_empty` | `regional_code <> '' AND TRIM(regional_code) <> ''` | Cannot be empty or whitespace |
| `submitter_username_not_empty` | `submitter_username <> '' AND submitter_username IS NOT NULL` | Cannot be empty or null |

> **Important for students:** The `regional_code_check` constraint must be updated in the Supabase SQL Editor when you need to add a new event. See the [Adding a New Regional](#adding-a-new-regional) section below.

### Unique Constraints

| Constraint Name | Columns | Description |
|-----------------|---------|-------------|
| `scouting_reports_pkey` | `id` | Primary key |
| `scouting_reports_unique_match` | `regional_code, team_number, match_number, report_type` | Prevents duplicate reports |

### Adding a New Regional

When attending a new event, you must update the `regional_code_check` constraint:

```sql
-- Run this in the Supabase SQL Editor
-- First, drop the old constraint
ALTER TABLE scouting_reports DROP CONSTRAINT regional_code_check;

-- Then add it back with the new event code included
ALTER TABLE scouting_reports ADD CONSTRAINT regional_code_check
  CHECK (regional_code IN ('Demo', '2026caven', '2026caasv', 'NEW_EVENT_CODE'));
```

Replace `'NEW_EVENT_CODE'` with the actual event code (e.g., `'2026casj'`).

---

## 8. Indexes

The table has the following indexes (verified from database):

| Index Name | Columns | Type | Purpose |
|------------|---------|------|---------|
| `scouting_reports_pkey` | `id` | UNIQUE | Primary key |
| `idx_scouting_team_regional` | `team_number, regional_code` | Regular | Fast team+regional lookups |
| `idx_scouting_reports_team_regional` | `team_number, regional_code` | Regular | Duplicate of above |
| `idx_scouting_report_type` | `report_type` | Regular | Fast report type filtering |
| `idx_scouting_reports_report_type` | `report_type` | Regular | Duplicate of above |
| `idx_scouting_reports_team_type` | `team_number, regional_code, report_type` | Regular | Three-column composite |
| `idx_unique_pit_report` | `team_number, regional_code` WHERE `report_type='pit'` | UNIQUE (partial) | **One pit report per team per regional** |
| `idx_unique_match_report` | `team_number, regional_code, match_number` WHERE `report_type='match'` | UNIQUE (partial) | **One match report per team per match per regional** |
| `scouting_reports_unique_match` | `regional_code, team_number, match_number, report_type` | UNIQUE | Prevents duplicate reports |

> **Note:** There are some duplicate indexes (`idx_scouting_team_regional` / `idx_scouting_reports_team_regional` and the two `report_type` indexes). These are harmless but could be cleaned up.

---

## 9. TypeScript Interfaces

These are the interfaces used in the actual codebase.

### MatchScoutingReport (for inserting match reports)

**File:** `Frontend/services/scoutingService.ts`

```typescript
export interface MatchScoutingReport {
    // Required
    submitter_username: string;
    submitted_id?: string;        // Set automatically from auth user ID
    report_type: 'match';
    team_number: number;
    regional_code: string;
    match_number: number;

    // Optional - auto
    starting_position?: string;
    auto_fuel_scored?: number;
    auto_fuel_passed?: number;
    auto_climb_level1?: boolean;
    auto_climb_fail?: boolean;

    // Optional - tele
    tele_fuel_scored?: number;
    tele_fuel_passed?: number;
    tele_climb_level1?: boolean;
    tele_climb_level2?: boolean;
    tele_climb_level3?: boolean;
    tele_climb_fail1?: boolean;
    tele_climb_fail2?: boolean;
    tele_climb_fail3?: boolean;

    // Optional - post game
    driver_rating?: number;
    was_disabled?: boolean;
    was_no_show?: boolean;
    played_defense?: boolean;
    had_malfunction?: boolean;
    match_comments?: string;
}
```

### SortFieldParams (matches the `teams` view)

**File:** `Frontend/data/types.ts`

```typescript
export interface SortFieldParams {
    team_number: number;
    nickname?: string;
    city?: string | null;
    state_prov?: string | null;
    country?: string | null;
    regional_code?: string;
    has_pit_data?: boolean;
    vision_system?: string | null;
    drivetrain_type?: string | null;
    fuel_capacity?: string | null;
    ground_intake?: boolean | null;
    outpost_intake?: boolean | null;
    can_climb_l1?: boolean | null;
    can_climb_l2?: boolean | null;
    can_climb_l3?: boolean | null;
    can_bump?: boolean | null;
    can_trench?: boolean | null;
    robot_photo_url?: string | null;
    pit_comments?: string | null;
    matches_scouted: number;
    avg_total_fuel_scored?: number;
    avg_total_fuel_passed?: number;
    avg_auto_fuel?: number;
    avg_tele_fuel?: number;
    auto_l1_accuracy?: number | null;
    tele_l1_accuracy?: number | null;
    tele_l2_accuracy?: number | null;
    tele_l3_accuracy?: number | null;
    avg_driver_rating?: number;
    last_updated?: string;
}
```

> **Note:** `SortFieldParams` includes `nickname`, `city`, `state_prov`, and `country` fields that are not in the database `teams` view. These are likely populated from TBA (The Blue Alliance) API data on the frontend side.

### ScoutingReport (flat interface for all fields)

**File:** `Frontend/data/schema.tsx`

```typescript
export interface ScoutingReport {
    submitter_username: string;
    submitted_at: string;
    report_type: string;
    team_number: number;
    regional_code: string;
    match_number: number;
    alliance: string;             // ⚠️ Does NOT exist in database
    starting_position: string;
    auto_fuel_scored: number;
    auto_fuel_passed: number;
    auto_climb_level1: boolean;
    auto_climb_fail: boolean;
    tele_fuel_scored: number;
    tele_fuel_passed: number;
    tele_climb_level1: boolean;
    tele_climb_level2: boolean;
    tele_climb_level3: boolean;
    tele_climb_fail1: boolean;
    tele_climb_fail2: boolean;
    tele_climb_fail3: boolean;
    driver_rating: number;
    was_disabled: boolean;
    was_no_show: boolean;
    played_defense: boolean;
    had_malfunction: boolean;
    match_comments: string;
    vision_system: string;
    drivetrain_type: string;
    fuel_capacity: string;
    ground_intake: boolean;
    outpost_intake: boolean;
    pit_climb_l1: boolean;
    pit_climb_l2: boolean;
    pit_climb_l3: boolean;
    pit_no_climb: boolean;
    can_bump: boolean;
    can_trench: boolean;
    pit_comments: string;
    robot_photo_url: string;
}
```

> **Known issue:** This interface includes `alliance` which does not exist as a database column. It also marks all fields as required (non-optional), but in the database most fields are nullable with defaults.

---

## 10. Frontend Integration

The frontend connects **directly to Supabase** — there is no Express backend or API server. All database access happens through the Supabase JavaScript client.

### Supabase Client Setup

**File:** `Frontend/lib/supabase.ts`

```typescript
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
        storage: AsyncStorage,
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
    },
});
```

> **Important:** The Supabase URL and key are stored in a `.env` file (which is git-ignored). Never hardcode credentials. Get the values from the Scouting Team Lead.

### Submitting a Match Report

**File:** `Frontend/services/scoutingService.ts`

The `submitMatchReport()` function validates required fields, gets the authenticated user's ID, then inserts into the `scouting_reports` **table**:

```typescript
const { data, error } = await supabase
    .from('scouting_reports')       // ← INSERT into the TABLE
    .insert({
        ...report,
        report_type: 'match',
        submitted_at: new Date().toISOString(),
        submitted_id: user.id,      // ← links report to auth user
    })
    .select('id, submitted_at, team_number, match_number, regional_code')
    .single();
```

### Submitting a Pit Report

**File:** `Frontend/app/(login)/(regional)/(Scouting)/PitScouting.tsx`

```typescript
const { error } = await supabase
    .from('scouting_reports')       // ← INSERT into the TABLE
    .insert({
        submitter_username: user?.user_metadata?.username ?? 'test',
        team_number: team,
        regional_code: regional,
        report_type: 'pit',
        submitted_at: new Date().toISOString(),
        submitted_id: user?.id,
        driver_rating: 1,           // ← default value for pit reports
        vision_system: vision,
        drivetrain_type: driveTrain,
        fuel_capacity: fuelCapacity,
        ground_intake: ground_intake,
        outpost_intake: outpost_intake,
        pit_climb_l1: L1,
        pit_climb_l2: L2,
        pit_climb_l3: L3,
        pit_no_climb: no_climb,
        can_bump: bump,
        can_trench: trench,
        pit_comments: comments,
        robot_photo_url: imageUrl,
    })
    .select()
    .single();
```

### Reading Data (Using Views)

```typescript
// Read match data from the match_reports VIEW
const { data } = await supabase
    .from('match_reports')
    .select('*')
    .eq('team_number', teamNumber)
    .eq('regional_code', regional)
    .order('match_number', { ascending: true });

// Read pit data from the pit_reports VIEW
const { data } = await supabase
    .from('pit_reports')
    .select('*')
    .eq('team_number', teamNumber)
    .eq('regional_code', regional)
    .eq('report_type', 'pit')
    .single();

// Read aggregated team stats from the teams VIEW
const { data } = await supabase
    .from('teams')
    .select('*')
    .eq('regional_code', regional)
    .in('team_number', teamNumbers);
```

---

## 11. Common Queries

### Where Each Screen Gets Its Data

| Screen | Reads From | Writes To | Purpose |
|--------|-----------|-----------|---------|
| **Home** | `teams` view | — | Show team list with aggregated stats |
| **Leaderboard** | `teams` view | — | Rank teams by various stats |
| **TeamData** | `match_reports` view | — | Show match-by-match data for a team |
| **MatchData** | `match_reports` view | — | Show detailed match data for a team |
| **RobotData** | `pit_reports` view | — | Show pit scouting data for a team |
| **PitScouting** | `teams` view | `scouting_reports` table | List teams + submit pit reports |
| **Match Scouting** | — | `scouting_reports` table | Submit match reports |

### SQL Examples

#### Get All Teams at a Regional

```sql
SELECT team_number, matches_scouted, avg_total_fuel_scored
FROM teams
WHERE regional_code = '2026caven'
ORDER BY team_number;
```

#### Calculate Average Scores Manually (the `teams` view does this automatically)

```sql
SELECT
    team_number,
    AVG(auto_fuel_scored) as avg_auto,
    AVG(tele_fuel_scored) as avg_tele,
    AVG(driver_rating) as avg_driver_rating,
    COUNT(*) as matches_scouted
FROM scouting_reports
WHERE report_type = 'match'
  AND regional_code = '2026caven'
GROUP BY team_number
ORDER BY avg_tele DESC;
```

#### Check for Duplicate Reports

```sql
SELECT team_number, match_number, regional_code, COUNT(*)
FROM scouting_reports
WHERE report_type = 'match'
GROUP BY team_number, match_number, regional_code
HAVING COUNT(*) > 1;
```

#### Get Teams with Specific Capabilities

```sql
SELECT team_number, vision_system
FROM pit_reports
WHERE regional_code = '2026caven'
  AND drivetrain_type = 'Swerve';
```

---

## 12. Error Handling

### Common Supabase Errors

| Error Code | Meaning | Solution |
|------------|---------|----------|
| `PGRST116` | No rows returned | Handle as empty result, not error |
| `23505` | Unique constraint violation | Duplicate report — already submitted for this team/match |
| `23514` | CHECK constraint violation | Invalid value (bad regional code, driver rating out of range, etc.) |
| `42501` | Permission denied | User not authenticated or RLS policy blocking |

### How the App Handles Errors

The app checks for Row-Level Security (RLS) errors specifically:

```typescript
const errorMsg = error.message?.toLowerCase() || '';
const isPermissionError = errorMsg.includes('row-level') ||
                          errorMsg.includes('unauthorized') ||
                          errorMsg.includes('security policy') ||
                          errorMsg.includes('table');

if (isPermissionError) {
    // Show: "You do not have the permissions to submit a report"
} else {
    // Show: "Submission Error: " + error.message
}
```

---

## 13. Best Practices

### DO

- **Always INSERT into `scouting_reports`**: This is the only writable table
- **Always READ from the views**: Use `match_reports`, `pit_reports`, or `teams` for queries
- **Include `submitted_id`**: Always set this to the authenticated user's ID (`user.id`)
- **Include `submitted_at`**: Set to `new Date().toISOString()` at submission time
- **Use environment variables**: Never hardcode Supabase URL or keys
- **Validate before insert**: Check required fields on the client before sending to the database
- **Update `regional_code_check`**: When attending a new event, add the event code to the constraint

### DON'T

- **Don't query `scouting_reports` directly for reading**: Use the views instead
- **Don't insert into the views**: They are read-only
- **Don't hardcode credentials**: Use `.env` files with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- **Don't insert empty strings**: Use `null` instead of `''` for optional text fields
- **Don't forget `report_type`**: Every insert must specify `'match'` or `'pit'`
- **Don't use `alliance` field**: It does not exist in the database despite appearing in some interfaces

### Field Naming Convention

The database uses `snake_case` for all column names. Always use `snake_case` when interacting with the database:
- `team_number` (not `teamNumber`)
- `regional_code` (not `regionalCode`)
- `auto_fuel_scored` (not `autoFuelScored`)

---

## Quick Reference Card

```
TABLES:
  scouting_reports  ── all scouting data (writes go here)
  profiles          ── user profiles (managed by auth)

VIEWS (read-only):
  match_reports  ── filtered to report_type='match'  → TeamData, MatchData
  pit_reports    ── filtered to report_type='pit'     → RobotData
  teams          ── aggregated stats + pit data       → Home, Leaderboard

REQUIRED FIELDS (all inserts):
  submitter_username  (TEXT, cannot be empty)
  submitted_id        (UUID, from supabase.auth.getUser())
  submitted_at        (TIMESTAMP, new Date().toISOString())
  report_type         ('pit' or 'match')
  team_number         (INTEGER, must be > 0)
  regional_code       (TEXT, must be in allowed list)

ADDITIONAL REQUIRED FOR MATCH:
  match_number        (INTEGER)

ALLOWED REGIONAL CODES:
  'Demo', '2026caven', '2026caasv'
  (update regional_code_check constraint to add more)

KEY CONSTRAINTS:
  One pit report per team per regional (unique index)
  One match report per team per match per regional (unique index)
  driver_rating: 1-5 or NULL

COLUMN THAT DOES NOT EXIST:
  alliance  ← referenced in some TypeScript interfaces but NOT in the database
```

---

*Last verified against live database: February 2026*
*For setup instructions, see [SUPABASE_2026_DB_INIT.md](./SUPABASE_2026_DB_INIT.md)*
