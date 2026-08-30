# Understanding Database Views

This guide explains how your scouting app's database views work. You'll learn what views are, how yours are designed, and why they're a great choice for this application.

---

> ## ⚠️ Correction — August 2026
>
> **`teams` is not a view. It is a regular table, kept up to date by a trigger.**
>
> This guide was written in January 2026, when `teams` was planned as a view. The
> implementation went a different way, and the guide was never updated. Section 3,
> "How the teams View Works," describes a design that was never shipped.
>
> **How we know:** the production `teams` table has 249 rows with **249 distinct
> `last_updated` timestamps**, spread across February, March and April. A view
> computing `NOW()` would return the same timestamp for every row, at query time. Only
> a stored table can hold 249 different ones.
>
> **What is actually true:**
>
> | | Real implementation |
> |---|---|
> | `match_reports` | ✅ A view over `scouting_reports WHERE report_type = 'match'` — this guide is correct |
> | `pit_reports` | ✅ A view over `scouting_reports WHERE report_type = 'pit'` — this guide is correct |
> | `teams` | ❌ A **table**, written by the `trigger_refresh_team()` trigger on every insert |
>
> Everything this guide teaches about what views are, how they work, when to use them,
> and the CTE and window-function patterns in Section 3 is still worth reading — those
> are real techniques and the `pit_data` / `match_stats` shape is genuinely how you'd
> build this as a view. Just don't go looking for a `teams` view in the database,
> because there isn't one.
>
> For the actual `teams` table definition and the exact aggregate formulas — all fifteen
> of them verified against the 2026 production data — see
> [SUPABASE_2026_DB_INIT.md](./SUPABASE_2026_DB_INIT.md), Scripts 3 and 5.
>
> **Which design is better is a genuinely good question**, and a good one to argue about
> before the 2027 season. A view is always correct and never goes stale, but recomputes
> on every read. A trigger-maintained table reads instantly but goes stale if the
> trigger misses an event — which is exactly what happened in 2026, where the trigger
> fired only on `INSERT`, so deleting a report left the rollup wrong.

---

## Table of Contents

1. [What Is a View?](#1-what-is-a-view)
2. [Your Views Explained](#2-your-views-explained)
3. [How the teams View Works](#3-how-the-teams-view-works)
4. [Views vs Tables](#4-views-vs-tables)
5. [Querying Views](#5-querying-views)
6. [Modifying View Data](#6-modifying-view-data)
7. [Performance Considerations](#7-performance-considerations)
8. [Managing Views](#8-managing-views)
9. [Common Patterns](#9-common-patterns)
10. [Your Architecture Summary](#10-your-architecture-summary)

---

## 1. What Is a View?

A **view** is a saved SQL query that acts like a virtual table. It doesn't store data—instead, it runs its query every time you access it.

### The Filing Cabinet Analogy

Imagine your data is in a big filing cabinet (`scouting_reports`):

```
┌─────────────────────────────────────────────────────────────────┐
│                    FILING CABINET                                │
│                  (scouting_reports)                              │
│                                                                  │
│   ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐              │
│   │ Match   │ │ Pit     │ │ Match   │ │ Match   │  ...         │
│   │ Report  │ │ Report  │ │ Report  │ │ Report  │              │
│   │ Team 589│ │ Team 254│ │ Team 254│ │ Team 589│              │
│   └─────────┘ └─────────┘ └─────────┘ └─────────┘              │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

A **view** is like a window that shows only certain files:

```
┌─────────────────────┐        ┌─────────────────────┐
│   MATCH REPORTS     │        │    PIT REPORTS      │
│      (VIEW)         │        │      (VIEW)         │
│                     │        │                     │
│   Shows only files  │        │   Shows only files  │
│   labeled "Match"   │        │   labeled "Pit"     │
│                     │        │                     │
│   ┌─────────┐       │        │   ┌─────────┐       │
│   │ Match   │       │        │   │ Pit     │       │
│   │ Report  │       │        │   │ Report  │       │
│   └─────────┘       │        │   └─────────┘       │
│   ┌─────────┐       │        │                     │
│   │ Match   │       │        │                     │
│   │ Report  │       │        │                     │
│   └─────────┘       │        │                     │
└─────────────────────┘        └─────────────────────┘
```

The files never move—the view just shows you a filtered perspective.

### Key Concept

```sql
-- When you query:
SELECT * FROM match_reports;

-- The database actually runs:
SELECT * FROM scouting_reports WHERE report_type = 'match';
```

You write simple queries, but the view handles the filtering automatically.

---

## 2. Your Views Explained

Your scouting app has three views:

### match_reports View

**Purpose:** Show only match scouting reports

```sql
-- What the view does:
SELECT
    id, submitter_username, submitted_at, report_type,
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

**What it gives you:**
- Only match-related columns (no pit scouting fields)
- Automatically filtered to `report_type = 'match'`

### pit_reports View

**Purpose:** Show only pit scouting reports

```sql
-- What the view does:
SELECT
    id, submitter_username, submitted_at, report_type,
    team_number, regional_code,
    vision_system, drivetrain_type, fuel_capacity,
    ground_intake, outpost_intake,
    pit_climb_l1, pit_climb_l2, pit_climb_l3, pit_no_climb,
    can_bump, can_trench,
    pit_comments, robot_photo_url
FROM scouting_reports
WHERE report_type = 'pit';
```

**What it gives you:**
- Only pit-related columns (no match scouting fields)
- Automatically filtered to `report_type = 'pit'`

### teams View

**Purpose:** Aggregate team statistics from all reports

This is your most sophisticated view—it combines pit data with match statistics. See [Section 3](#3-how-the-teams-view-works) for details.

---

## 3. How the teams View Works

The `teams` view uses advanced SQL techniques to create a summary of each team. Let's break it down:

### The Big Picture

```
┌─────────────────────────────────────────────────────────────────┐
│                      teams VIEW                                  │
│                                                                  │
│   ┌───────────────────┐      ┌───────────────────┐              │
│   │     pit_data      │      │    match_stats    │              │
│   │      (CTE)        │      │       (CTE)       │              │
│   ├───────────────────┤      ├───────────────────┤              │
│   │ Gets LATEST pit   │      │ Calculates:       │              │
│   │ report for each   │      │ • Match count     │              │
│   │ team              │      │ • Avg fuel scored │              │
│   │                   │      │ • Climb accuracy  │              │
│   │ Uses ROW_NUMBER   │      │ • Driver rating   │              │
│   │ window function   │      │                   │              │
│   └─────────┬─────────┘      └─────────┬─────────┘              │
│             │                          │                         │
│             └────────────┬─────────────┘                         │
│                          │                                       │
│                          ▼                                       │
│                    LEFT JOIN                                     │
│             (combine pit + match data)                           │
│                          │                                       │
│                          ▼                                       │
│              Final team summary row                              │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Part 1: pit_data CTE

A **CTE (Common Table Expression)** is a temporary named result set. Think of it as a mini-view inside the query.

```sql
WITH pit_data AS (
    SELECT ...
    FROM (
        SELECT *,
            ROW_NUMBER() OVER (
                PARTITION BY team_number
                ORDER BY submitted_at DESC
            ) AS rn
        FROM scouting_reports
        WHERE report_type = 'pit'
    ) ranked
    WHERE rn = 1  -- Only keep the latest pit report
)
```

**What this does:**

1. Gets all pit reports
2. Numbers them per team (1 = newest, 2 = second newest, etc.)
3. Keeps only the newest one (`rn = 1`)

**Why?** Teams might have multiple pit reports if someone re-scouts them. We want the latest info.

### Understanding ROW_NUMBER()

```
Team 589's pit reports before ROW_NUMBER:
┌────────────┬─────────────────────┐
│ team_number│ submitted_at        │
├────────────┼─────────────────────┤
│ 589        │ 2025-03-15 10:00:00 │
│ 589        │ 2025-03-15 14:30:00 │  ← Newer
│ 589        │ 2025-03-14 09:00:00 │
└────────────┴─────────────────────┘

After ROW_NUMBER() OVER (PARTITION BY team_number ORDER BY submitted_at DESC):
┌────────────┬─────────────────────┬────┐
│ team_number│ submitted_at        │ rn │
├────────────┼─────────────────────┼────┤
│ 589        │ 2025-03-15 14:30:00 │ 1  │  ← Keep this one
│ 589        │ 2025-03-15 10:00:00 │ 2  │
│ 589        │ 2025-03-14 09:00:00 │ 3  │
└────────────┴─────────────────────┴────┘

WHERE rn = 1  →  Only the newest pit report for team 589
```

### Part 2: match_stats CTE

```sql
match_stats AS (
    SELECT
        team_number,
        COUNT(*) AS matches_scouted,
        ROUND(AVG(auto_fuel_scored + tele_fuel_scored), 2) AS avg_total_fuel_scored,
        ROUND(AVG(driver_rating), 2) AS avg_driver_rating,
        -- ... accuracy calculations ...
    FROM scouting_reports
    WHERE report_type = 'match'
    GROUP BY team_number
)
```

**What this does:**

1. Groups all match reports by team
2. Calculates aggregates: COUNT, AVG
3. Computes accuracy percentages for climbing

### Part 3: The JOIN

```sql
SELECT
    p.team_number,
    p.vision_system,      -- From pit data
    p.drivetrain_type,    -- From pit data
    m.matches_scouted,    -- From match stats
    m.avg_driver_rating,  -- From match stats
    ...
FROM pit_data p
LEFT JOIN match_stats m ON p.team_number = m.team_number
```

**Why LEFT JOIN?** A team might have pit data but no match data yet. LEFT JOIN keeps all teams from pit_data, even if they have no matches.

### The Accuracy Calculation

This is clever math:

```sql
CASE
    WHEN SUM(CASE WHEN (climb_success OR climb_fail) THEN 1 ELSE 0 END) = 0
    THEN NULL  -- No attempts = NULL (not 0%)
    ELSE ROUND(100.0 * successes / attempts, 2)
END AS climb_accuracy
```

| Scenario | Result |
|----------|--------|
| 3 attempts, 2 successes | 66.67% |
| 0 attempts | NULL (not shown) |
| 5 attempts, 5 successes | 100.00% |

This avoids showing misleading 0% for teams that never attempted climbing.

---

## 4. Views vs Tables

### Key Differences

| Feature | View | Table |
|---------|------|-------|
| Stores data | No (query only) | Yes (actual rows) |
| Disk space | None | Grows with data |
| Always current | Yes | Only if synced |
| Can add constraints | No | Yes |
| Can add indexes | No | Yes |
| Performance | Runs query each time | Data ready to read |

### When Each Is Better

| Scenario | Best Choice |
|----------|-------------|
| Simple filtering (match vs pit) | VIEW |
| Aggregating data (team stats) | VIEW (or materialized view if slow) |
| Need constraints | TABLE |
| Need maximum query speed | TABLE (with indexes) |
| Data changes frequently | VIEW (auto-updates) |
| Complex transformations | VIEW |

### Your Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    scouting_reports                              │
│                      (TABLE)                                     │
│                                                                  │
│   • Stores all actual data                                      │
│   • Has constraints (PK, NOT NULL, CHECK)                       │
│   • Single source of truth                                      │
│                                                                  │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            │ Views read from this
                            │
              ┌─────────────┼─────────────┐
              │             │             │
              ▼             ▼             ▼
         ┌────────┐   ┌────────┐   ┌────────┐
         │ VIEW   │   │ VIEW   │   │ VIEW   │
         │match_  │   │pit_    │   │teams   │
         │reports │   │reports │   │        │
         └────────┘   └────────┘   └────────┘
```

**This is a good design because:**
- One place to insert data
- Constraints on the source table protect all views
- Views auto-update when source changes
- Simple to understand and maintain

---

## 5. Querying Views

### Views Act Like Tables

You query a view exactly like a table:

```sql
-- Simple query
SELECT * FROM match_reports;

-- With filtering
SELECT * FROM match_reports
WHERE team_number = 589;

-- With ordering
SELECT * FROM teams
ORDER BY avg_driver_rating DESC;

-- With limits
SELECT * FROM teams
ORDER BY matches_scouted DESC
LIMIT 10;
```

### Joining Views

You can join views with other views or tables:

```sql
-- Join match_reports with teams
SELECT
    m.team_number,
    m.match_number,
    m.tele_fuel_scored,
    t.avg_total_fuel_scored,
    t.drivetrain_type
FROM match_reports m
JOIN teams t ON m.team_number = t.team_number;
```

### From TypeScript/JavaScript

Using Supabase client:

```typescript
// Query match_reports view
const { data: matches } = await supabase
    .from('match_reports')
    .select('*')
    .eq('team_number', 589);

// Query teams view with ordering
const { data: topTeams } = await supabase
    .from('teams')
    .select('*')
    .order('avg_driver_rating', { ascending: false })
    .limit(10);

// Query with specific columns
const { data: teamStats } = await supabase
    .from('teams')
    .select('team_number, matches_scouted, avg_total_fuel_scored')
    .eq('regional_code', 'CAFR');
```

---

## 6. Modifying View Data

### Can You Insert/Update/Delete Through Views?

**It depends.** PostgreSQL allows modifications through "simple" views:

| View Type | Can Modify? |
|-----------|-------------|
| Simple view (one table, no aggregation) | Yes |
| View with JOIN | Usually no |
| View with aggregation (GROUP BY, AVG, etc.) | No |
| View with DISTINCT | No |

### Your Views

| View | Can Modify? | Why |
|------|-------------|-----|
| `match_reports` | **Yes** | Simple filter, one table |
| `pit_reports` | **Yes** | Simple filter, one table |
| `teams` | **No** | Uses CTEs, JOINs, aggregation |

### Inserting Through match_reports

```sql
-- This actually inserts into scouting_reports!
INSERT INTO match_reports (
    submitter_username, report_type, team_number, regional_code,
    match_number, alliance, tele_fuel_scored
) VALUES (
    'scout1', 'match', 589, 'CAFR', 1, 'blue', 15
);

-- The row appears in both:
-- • scouting_reports (actual storage)
-- • match_reports (view)
```

### Best Practice

Even though you *can* insert through simple views, it's clearer to insert directly into the source table:

```sql
-- Recommended: Insert into the actual table
INSERT INTO scouting_reports (...) VALUES (...);

-- The views automatically reflect the new data
```

---

## 7. Performance Considerations

### How View Performance Works

Every time you query a view, the database:
1. Runs the view's underlying query
2. Applies any additional filters you added
3. Returns the results

```sql
-- Your query:
SELECT * FROM teams WHERE team_number = 589;

-- What actually runs:
SELECT * FROM (
    -- The entire teams view query runs here
    WITH pit_data AS (...),
         match_stats AS (...)
    SELECT ... FROM pit_data LEFT JOIN match_stats ...
) AS teams
WHERE team_number = 589;
```

### Performance Tips

**For match_reports and pit_reports:**
- Simple views with a WHERE clause
- Very fast—PostgreSQL optimizes well
- No concerns at typical FRC scale

**For teams view:**
- More complex with CTEs, JOINs, aggregations
- Fine for ~60 teams, ~500 matches
- If slow, consider a [materialized view](./FIXING_DATABASE_ISSUES.md#10-performance-optimization-materialized-views)

### Monitoring Performance

```sql
-- See how long a query takes
EXPLAIN ANALYZE SELECT * FROM teams;

-- Check if indexes are being used
EXPLAIN SELECT * FROM match_reports WHERE team_number = 589;
```

### Adding Indexes (on the Source Table)

Views use indexes from their source table:

```sql
-- This index helps match_reports view
CREATE INDEX idx_scouting_report_type
ON scouting_reports(report_type);

-- This index helps filtering by team
CREATE INDEX idx_scouting_team_regional
ON scouting_reports(team_number, regional_code);
```

---

## 8. Managing Views

### View Existing Views

```sql
-- List all views
SELECT viewname, definition
FROM pg_views
WHERE schemaname = 'public';

-- See a specific view's definition
SELECT definition
FROM pg_views
WHERE viewname = 'teams';
```

### Create a View

```sql
CREATE VIEW my_view AS
SELECT column1, column2
FROM some_table
WHERE condition;
```

### Modify a View

You can't edit a view directly. Drop and recreate it:

```sql
-- Option 1: DROP and CREATE
DROP VIEW IF EXISTS match_reports;
CREATE VIEW match_reports AS
SELECT ... -- new definition

-- Option 2: CREATE OR REPLACE (preserves dependencies)
CREATE OR REPLACE VIEW match_reports AS
SELECT ... -- new definition
```

### Drop a View

```sql
DROP VIEW IF EXISTS my_view;

-- If other views depend on it:
DROP VIEW IF EXISTS my_view CASCADE;
```

### Check View Dependencies

```sql
-- See what depends on a view
SELECT
    dependent.relname AS dependent_view,
    source.relname AS source_view
FROM pg_depend d
JOIN pg_class dependent ON d.objid = dependent.oid
JOIN pg_class source ON d.refobjid = source.oid
WHERE source.relname = 'scouting_reports'
  AND dependent.relkind = 'v';
```

---

## 9. Common Patterns

### Pattern 1: Filter View

Show a subset of rows:

```sql
CREATE VIEW active_reports AS
SELECT * FROM scouting_reports
WHERE submitted_at > NOW() - INTERVAL '7 days';
```

### Pattern 2: Column Selection View

Hide sensitive or irrelevant columns:

```sql
CREATE VIEW public_team_stats AS
SELECT
    team_number,
    regional_code,
    matches_scouted,
    avg_driver_rating
    -- Hides: submitter_username, comments, etc.
FROM teams;
```

### Pattern 3: Calculated Column View

Add computed fields:

```sql
CREATE VIEW match_scores AS
SELECT
    *,
    auto_fuel_scored + tele_fuel_scored AS total_fuel,
    CASE
        WHEN tele_climb_level3 THEN 'L3'
        WHEN tele_climb_level2 THEN 'L2'
        WHEN tele_climb_level1 THEN 'L1'
        ELSE 'None'
    END AS final_climb
FROM match_reports;
```

### Pattern 4: Aggregation View

Summarize data:

```sql
CREATE VIEW regional_summary AS
SELECT
    regional_code,
    COUNT(DISTINCT team_number) AS teams_scouted,
    COUNT(*) FILTER (WHERE report_type = 'match') AS match_reports,
    COUNT(*) FILTER (WHERE report_type = 'pit') AS pit_reports
FROM scouting_reports
GROUP BY regional_code;
```

### Pattern 5: Latest Record View

Get the most recent record per group (used in your teams view):

```sql
CREATE VIEW latest_pit_reports AS
SELECT * FROM (
    SELECT *,
        ROW_NUMBER() OVER (
            PARTITION BY team_number
            ORDER BY submitted_at DESC
        ) AS rn
    FROM scouting_reports
    WHERE report_type = 'pit'
) ranked
WHERE rn = 1;
```

---

## 10. Your Architecture Summary

### What You Have

```
┌─────────────────────────────────────────────────────────────────┐
│                        YOUR DATABASE                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   TABLE: scouting_reports                                       │
│   ├── All data lives here                                       │
│   ├── Constraints protect data quality                          │
│   └── Single point of insertion                                 │
│                                                                  │
│   VIEW: match_reports                                           │
│   ├── Filters: report_type = 'match'                           │
│   ├── Shows only match-related columns                         │
│   └── Auto-updates when source changes                         │
│                                                                  │
│   VIEW: pit_reports                                             │
│   ├── Filters: report_type = 'pit'                             │
│   ├── Shows only pit-related columns                           │
│   └── Auto-updates when source changes                         │
│                                                                  │
│   VIEW: teams                                                   │
│   ├── Aggregates data per team                                 │
│   ├── Combines latest pit data + match statistics              │
│   ├── Calculates averages and accuracy                         │
│   └── Auto-updates when source changes                         │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Why This Design Works

| Benefit | Explanation |
|---------|-------------|
| **Single source of truth** | All data in `scouting_reports`—no sync issues |
| **Auto-updating views** | Insert once, views reflect immediately |
| **Clean separation** | Match data separate from pit data |
| **Sophisticated stats** | `teams` view handles complex calculations |
| **Simple queries** | `SELECT * FROM teams` gives you everything |
| **Maintainable** | Change view logic without touching app code |

### Data Flow

```
┌─────────────┐      ┌─────────────────┐      ┌─────────────┐
│   Scout     │      │ scouting_       │      │   Views     │
│   submits   │─────►│ reports         │◄─────│   query     │
│   report    │      │ (TABLE)         │      │   from      │
└─────────────┘      └─────────────────┘      └─────────────┘
                              │
                              │ Views read from here
                              │
              ┌───────────────┼───────────────┐
              │               │               │
              ▼               ▼               ▼
      ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
      │match_reports│ │ pit_reports │ │   teams     │
      │   (VIEW)    │ │   (VIEW)    │ │   (VIEW)    │
      └─────────────┘ └─────────────┘ └─────────────┘
              │               │               │
              └───────────────┼───────────────┘
                              │
                              ▼
                      ┌─────────────┐
                      │  Frontend   │
                      │  displays   │
                      │    data     │
                      └─────────────┘
```

### What's Next?

1. **Add constraints** to `scouting_reports` — See [FIXING_DATABASE_ISSUES.md](./FIXING_DATABASE_ISSUES.md)
2. **Monitor performance** — If `teams` view is slow, consider materialized view
3. **Add more views** — As needed for new features

---

## Quick Reference

```sql
-- Query a view (just like a table)
SELECT * FROM teams WHERE team_number = 589;

-- See view definition
SELECT definition FROM pg_views WHERE viewname = 'teams';

-- Create a simple view
CREATE VIEW my_view AS
SELECT * FROM table WHERE condition;

-- Update a view
CREATE OR REPLACE VIEW my_view AS
SELECT * FROM table WHERE new_condition;

-- Drop a view
DROP VIEW IF EXISTS my_view;

-- List all views
SELECT viewname FROM pg_views WHERE schemaname = 'public';
```

---

*See also:*
- *[FIXING_DATABASE_ISSUES.md](./FIXING_DATABASE_ISSUES.md) — Adding constraints to scouting_reports*
- *[SUPABASE_TRIGGER_GUIDE.md](./SUPABASE_TRIGGER_GUIDE.md) — When you need triggers instead of views*
