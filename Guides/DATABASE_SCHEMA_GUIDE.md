# Database Schema Guide

This guide provides detailed documentation of the `scouting_reports` database schema and explains how to correctly interact with the Supabase database from both the frontend and backend.

---

## Table of Contents

1. [Schema Overview](#schema-overview)
2. [Field Reference](#field-reference)
3. [Data Constraints](#data-constraints)
4. [TypeScript Interfaces](#typescript-interfaces)
5. [Backend Integration](#backend-integration)
6. [Frontend Integration](#frontend-integration)
7. [Common Queries](#common-queries)
8. [Data Validation](#data-validation)
9. [Error Handling](#error-handling)
10. [Best Practices](#best-practices)

---

## 1. Schema Overview

The scouting app uses a **single unified table** design where all scouting data (pit scouting and match scouting) is stored in one table called `scouting_reports`.

### Why a Single Table?

| Benefit | Explanation |
|---------|-------------|
| **Simpler submissions** | One endpoint handles all report types |
| **Flexible queries** | Easy to filter by `report_type` |
| **Reduced complexity** | No joins needed for basic operations |
| **Null handling** | Fields not applicable to a report type are simply `NULL` |

### Table Structure Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                      scouting_reports                           │
├─────────────────────────────────────────────────────────────────┤
│  METADATA          │ id, submitter_username, submitted_at,     │
│                    │ report_type                                │
├────────────────────┼────────────────────────────────────────────┤
│  COMMON ID         │ team_number, regional_code                 │
├────────────────────┼────────────────────────────────────────────┤
│  MATCH ID          │ match_number, alliance, starting_position  │
│  (match only)      │                                            │
├────────────────────┼────────────────────────────────────────────┤
│  AUTONOMOUS        │ auto_fuel_scored, auto_fuel_passed,        │
│  (match only)      │ auto_climb_level1, auto_climb_fail         │
├────────────────────┼────────────────────────────────────────────┤
│  TELEOP            │ tele_fuel_scored, tele_fuel_passed,        │
│  (match only)      │ tele_climb_level1/2/3, tele_climb_fail1/2/3│
├────────────────────┼────────────────────────────────────────────┤
│  POST-GAME         │ driver_rating, was_disabled, was_no_show,  │
│  (match only)      │ played_defense, had_malfunction,           │
│                    │ match_comments                             │
├────────────────────┼────────────────────────────────────────────┤
│  PIT SCOUTING      │ vision_system, drivetrain_type,            │
│  (pit only)        │ fuel_capacity, ground_intake, etc.         │
└────────────────────┴────────────────────────────────────────────┘
```

---

## 2. Field Reference

### Metadata Fields (All Reports)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | `SERIAL` | Auto | Auto-incrementing primary key |
| `submitter_username` | `TEXT` | Yes | Username of the person submitting |
| `submitted_at` | `TIMESTAMP WITH TIME ZONE` | Auto | Defaults to `NOW()` |
| `report_type` | `TEXT` | Yes | Must be `'pit'` or `'match'` |

### Common Identification (All Reports)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `team_number` | `INTEGER` | Yes | FRC team number (e.g., `589`) |
| `regional_code` | `TEXT` | Yes | Event code (e.g., `'CAFR'`) |

### Match Identification (Match Reports Only)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `match_number` | `INTEGER` | No* | Match number at the event |
| `alliance` | `TEXT` | No* | Must be `'red'` or `'blue'` |
| `starting_position` | `TEXT` | No | Starting position on field |

*Required for match reports, NULL for pit reports

### Autonomous Period (Match Reports Only)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `auto_fuel_scored` | `INTEGER` | No | Game pieces scored in auto |
| `auto_fuel_passed` | `INTEGER` | No | Game pieces passed in auto |
| `auto_climb_level1` | `BOOLEAN` | No | Achieved level 1 climb in auto |
| `auto_climb_fail` | `BOOLEAN` | No | Failed climb attempt in auto |

### Teleop Period (Match Reports Only)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `tele_fuel_scored` | `INTEGER` | No | Game pieces scored in teleop |
| `tele_fuel_passed` | `INTEGER` | No | Game pieces passed in teleop |
| `tele_climb_level1` | `BOOLEAN` | No | Achieved level 1 climb |
| `tele_climb_level2` | `BOOLEAN` | No | Achieved level 2 climb |
| `tele_climb_level3` | `BOOLEAN` | No | Achieved level 3 climb |
| `tele_climb_fail1` | `BOOLEAN` | No | Failed level 1 climb |
| `tele_climb_fail2` | `BOOLEAN` | No | Failed level 2 climb |
| `tele_climb_fail3` | `BOOLEAN` | No | Failed level 3 climb |

### Post-Game (Match Reports Only)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `driver_rating` | `INTEGER` | No | Rating 1-5 (enforced by CHECK) |
| `was_disabled` | `BOOLEAN` | No | Robot was disabled during match |
| `was_no_show` | `BOOLEAN` | No | Robot did not show up |
| `played_defense` | `BOOLEAN` | No | Robot played defense |
| `had_malfunction` | `BOOLEAN` | No | Robot had a malfunction |
| `match_comments` | `TEXT` | No | Free-form match notes |

### Pit Scouting (Pit Reports Only)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `vision_system` | `TEXT` | No | e.g., `'Limelight 3'`, `'PhotonVision'` |
| `drivetrain_type` | `TEXT` | No | e.g., `'Swerve'`, `'Tank'`, `'Mecanum'` |
| `fuel_capacity` | `TEXT` | No | Game piece capacity |
| `ground_intake` | `BOOLEAN` | No | Can intake from ground |
| `outpost_intake` | `BOOLEAN` | No | Can intake from outpost/source |
| `pit_climb_l1` | `BOOLEAN` | No | Can climb level 1 |
| `pit_climb_l2` | `BOOLEAN` | No | Can climb level 2 |
| `pit_climb_l3` | `BOOLEAN` | No | Can climb level 3 |
| `pit_no_climb` | `BOOLEAN` | No | Cannot climb |
| `can_bump` | `BOOLEAN` | No | Can go over bumps |
| `can_trench` | `BOOLEAN` | No | Can go under trench |
| `pit_comments` | `TEXT` | No | Free-form pit notes |
| `robot_photo_url` | `TEXT` | No | URL to robot photo |

---

## 3. Data Constraints

The database enforces these constraints:

### CHECK Constraints

```sql
-- report_type must be 'pit' or 'match'
CHECK (report_type IN ('pit', 'match'))

-- alliance must be 'red' or 'blue' (or NULL)
CHECK (alliance IN ('red', 'blue'))

-- driver_rating must be 1-5 (or NULL)
CHECK (driver_rating >= 1 AND driver_rating <= 5)
```

### NOT NULL Constraints

These fields cannot be NULL:
- `submitter_username`
- `report_type`
- `team_number`
- `regional_code`

### Indexes

The table has indexes for common query patterns:

```sql
-- Fast lookups by team and regional
CREATE INDEX idx_scouting_team_regional ON scouting_reports(team_number, regional_code);

-- Fast filtering by report type
CREATE INDEX idx_scouting_report_type ON scouting_reports(report_type);
```

---

## 4. TypeScript Interfaces

Use these interfaces in your TypeScript code for type safety.

### Base Report Interface

```typescript
interface ScoutingReportBase {
    id?: number;                    // Auto-generated, omit on insert
    submitter_username: string;     // Required
    submitted_at?: string;          // Auto-generated, omit on insert
    report_type: 'pit' | 'match';   // Required
    team_number: number;            // Required
    regional_code: string;          // Required
}
```

### Match Report Interface

```typescript
interface MatchScoutingReport extends ScoutingReportBase {
    report_type: 'match';

    // Match identification
    match_number: number;
    alliance: 'red' | 'blue';
    starting_position?: string | null;

    // Autonomous
    auto_fuel_scored?: number | null;
    auto_fuel_passed?: number | null;
    auto_climb_level1?: boolean | null;
    auto_climb_fail?: boolean | null;

    // Teleop
    tele_fuel_scored?: number | null;
    tele_fuel_passed?: number | null;
    tele_climb_level1?: boolean | null;
    tele_climb_level2?: boolean | null;
    tele_climb_level3?: boolean | null;
    tele_climb_fail1?: boolean | null;
    tele_climb_fail2?: boolean | null;
    tele_climb_fail3?: boolean | null;

    // Post-game
    driver_rating?: number | null;  // 1-5
    was_disabled?: boolean | null;
    was_no_show?: boolean | null;
    played_defense?: boolean | null;
    had_malfunction?: boolean | null;
    match_comments?: string | null;
}
```

### Pit Report Interface

```typescript
interface PitScoutingReport extends ScoutingReportBase {
    report_type: 'pit';

    // Pit scouting fields
    vision_system?: string | null;
    drivetrain_type?: string | null;
    fuel_capacity?: string | null;
    ground_intake?: boolean | null;
    outpost_intake?: boolean | null;
    pit_climb_l1?: boolean | null;
    pit_climb_l2?: boolean | null;
    pit_climb_l3?: boolean | null;
    pit_no_climb?: boolean | null;
    can_bump?: boolean | null;
    can_trench?: boolean | null;
    pit_comments?: string | null;
    robot_photo_url?: string | null;
}
```

### Union Type for All Reports

```typescript
type ScoutingReport = MatchScoutingReport | PitScoutingReport;
```

---

## 5. Backend Integration

### Setting Up the Supabase Client

```typescript
// config/supabase.ts
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_KEY!;

export const supabase = createClient(supabaseUrl, supabaseKey);
```

### Inserting a Report

```typescript
// services/scoutingService.ts
import { supabase } from '../config/supabase';

export async function insertScoutingReport(report: ScoutingReport) {
    const { data, error } = await supabase
        .from('scouting_reports')
        .insert(report)
        .select()
        .single();

    if (error) {
        throw new Error(`Failed to insert report: ${error.message}`);
    }

    return data;
}
```

### Querying Reports

```typescript
// Get all reports for a team at a regional
export async function getTeamReports(teamNumber: number, regionalCode: string) {
    const { data, error } = await supabase
        .from('scouting_reports')
        .select('*')
        .eq('team_number', teamNumber)
        .eq('regional_code', regionalCode);

    if (error) {
        throw new Error(`Failed to fetch reports: ${error.message}`);
    }

    return data;
}

// Get all match reports for a regional
export async function getMatchReports(regionalCode: string) {
    const { data, error } = await supabase
        .from('scouting_reports')
        .select('*')
        .eq('report_type', 'match')
        .eq('regional_code', regionalCode)
        .order('match_number', { ascending: true });

    if (error) {
        throw new Error(`Failed to fetch match reports: ${error.message}`);
    }

    return data;
}

// Get pit scouting report for a specific team
export async function getPitReport(teamNumber: number, regionalCode: string) {
    const { data, error } = await supabase
        .from('scouting_reports')
        .select('*')
        .eq('report_type', 'pit')
        .eq('team_number', teamNumber)
        .eq('regional_code', regionalCode)
        .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        throw new Error(`Failed to fetch pit report: ${error.message}`);
    }

    return data;
}
```

### Express Route Example

```typescript
// routes/scouting.ts
import express from 'express';
import { insertScoutingReport, getTeamReports } from '../services/scoutingService';

const router = express.Router();

// POST /api/scouting/report
router.post('/report', async (req, res) => {
    try {
        const report = req.body;

        // Validate required fields
        if (!report.submitter_username || !report.report_type ||
            !report.team_number || !report.regional_code) {
            return res.status(400).json({
                error: 'Missing required fields'
            });
        }

        const result = await insertScoutingReport(report);
        res.status(201).json(result);
    } catch (error) {
        console.error('Error inserting report:', error);
        res.status(500).json({ error: 'Failed to submit report' });
    }
});

// GET /api/scouting/team/:teamNumber/:regionalCode
router.get('/team/:teamNumber/:regionalCode', async (req, res) => {
    try {
        const teamNumber = parseInt(req.params.teamNumber);
        const regionalCode = req.params.regionalCode;

        const reports = await getTeamReports(teamNumber, regionalCode);
        res.json(reports);
    } catch (error) {
        console.error('Error fetching reports:', error);
        res.status(500).json({ error: 'Failed to fetch reports' });
    }
});

export default router;
```

---

## 6. Frontend Integration

### Direct Supabase Access (Optional)

If your frontend connects directly to Supabase (using the anon key):

```typescript
// lib/supabase.ts
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.https://zrgralboiwmbunmsrehz.supabase.co!;
const supabasePublishableKey = process.env.sb_publishable_jAhPv5RtLmwgz_5VNXLdtg_83DTJKB0!;

export const supabase = createClient(supabaseUrl, supabasePublishableKey);
```

### Submitting a Match Report

```typescript
async function submitMatchReport(report: MatchScoutingReport): Promise<void> {
    const { error } = await supabase
        .from('scouting_reports')
        .insert(report);

    if (error) {
        throw new Error(`Submission failed: ${error.message}`);
    }
}

// Usage in a component
const handleSubmit = async () => {
    const report: MatchScoutingReport = {
        submitter_username: currentUser.username,
        report_type: 'match',
        team_number: selectedTeam,
        regional_code: currentRegional,
        match_number: matchNumber,
        alliance: selectedAlliance,
        auto_fuel_scored: autoScore,
        tele_fuel_scored: teleScore,
        driver_rating: driverRating,
        match_comments: comments,
        // ... other fields
    };

    try {
        await submitMatchReport(report);
        alert('Report submitted successfully!');
    } catch (error) {
        alert('Failed to submit report');
    }
};
```

### Submitting a Pit Report

```typescript
async function submitPitReport(report: PitScoutingReport): Promise<void> {
    const { error } = await supabase
        .from('scouting_reports')
        .insert(report);

    if (error) {
        throw new Error(`Submission failed: ${error.message}`);
    }
}

// Usage
const handlePitSubmit = async () => {
    const report: PitScoutingReport = {
        submitter_username: currentUser.username,
        report_type: 'pit',
        team_number: scoutedTeam,
        regional_code: currentRegional,
        vision_system: visionSystem,
        drivetrain_type: drivetrainType,
        ground_intake: hasGroundIntake,
        pit_climb_l1: canClimbL1,
        pit_climb_l2: canClimbL2,
        pit_comments: notes,
        // ... other fields
    };

    try {
        await submitPitReport(report);
    } catch (error) {
        console.error(error);
    }
};
```

### Fetching Data for Display

```typescript
// Fetch all match data for a team
async function getTeamMatchHistory(teamNumber: number, regionalCode: string) {
    const { data, error } = await supabase
        .from('scouting_reports')
        .select('*')
        .eq('report_type', 'match')
        .eq('team_number', teamNumber)
        .eq('regional_code', regionalCode)
        .order('match_number', { ascending: true });

    if (error) throw error;
    return data as MatchScoutingReport[];
}

// Fetch pit data for a team
async function getTeamPitData(teamNumber: number, regionalCode: string) {
    const { data, error } = await supabase
        .from('scouting_reports')
        .select('*')
        .eq('report_type', 'pit')
        .eq('team_number', teamNumber)
        .eq('regional_code', regionalCode)
        .maybeSingle();  // Returns null if no row found

    if (error) throw error;
    return data as PitScoutingReport | null;
}
```

---

## 7. Common Queries

### Get All Teams at a Regional

```sql
SELECT DISTINCT team_number
FROM scouting_reports
WHERE regional_code = 'CAFR'
ORDER BY team_number;
```

```typescript
const { data } = await supabase
    .from('scouting_reports')
    .select('team_number')
    .eq('regional_code', 'CAFR');

const uniqueTeams = [...new Set(data?.map(r => r.team_number))].sort((a, b) => a - b);
```

### Calculate Average Scores per Team

```sql
SELECT
    team_number,
    AVG(auto_fuel_scored) as avg_auto,
    AVG(tele_fuel_scored) as avg_tele,
    AVG(driver_rating) as avg_driver_rating,
    COUNT(*) as matches_scouted
FROM scouting_reports
WHERE report_type = 'match'
  AND regional_code = 'CAFR'
GROUP BY team_number
ORDER BY avg_tele DESC;
```

### Get Reports by a Specific Scouter

```sql
SELECT * FROM scouting_reports
WHERE submitter_username = 'john_scout'
ORDER BY submitted_at DESC;
```

### Check for Duplicate Reports

```sql
-- Find potential duplicate match reports
SELECT team_number, match_number, regional_code, COUNT(*)
FROM scouting_reports
WHERE report_type = 'match'
GROUP BY team_number, match_number, regional_code
HAVING COUNT(*) > 1;
```

### Get Teams with Specific Capabilities (from pit scouting)

```sql
-- Find all teams with swerve drive
SELECT team_number, vision_system
FROM scouting_reports
WHERE report_type = 'pit'
  AND regional_code = 'CAFR'
  AND drivetrain_type = 'Swerve';
```

---

## 8. Data Validation

### Frontend Validation (Before Submission)

```typescript
function validateMatchReport(report: Partial<MatchScoutingReport>): string[] {
    const errors: string[] = [];

    // Required fields
    if (!report.submitter_username) errors.push('Submitter username is required');
    if (!report.team_number) errors.push('Team number is required');
    if (!report.regional_code) errors.push('Regional code is required');
    if (!report.match_number) errors.push('Match number is required');
    if (!report.alliance) errors.push('Alliance is required');

    // Value constraints
    if (report.alliance && !['red', 'blue'].includes(report.alliance)) {
        errors.push('Alliance must be "red" or "blue"');
    }

    if (report.driver_rating !== undefined && report.driver_rating !== null) {
        if (report.driver_rating < 1 || report.driver_rating > 5) {
            errors.push('Driver rating must be between 1 and 5');
        }
    }

    if (report.team_number && (report.team_number < 1 || report.team_number > 99999)) {
        errors.push('Invalid team number');
    }

    return errors;
}

function validatePitReport(report: Partial<PitScoutingReport>): string[] {
    const errors: string[] = [];

    if (!report.submitter_username) errors.push('Submitter username is required');
    if (!report.team_number) errors.push('Team number is required');
    if (!report.regional_code) errors.push('Regional code is required');

    return errors;
}
```

### Backend Validation

```typescript
// middleware/validateReport.ts
import { Request, Response, NextFunction } from 'express';

export function validateReportMiddleware(req: Request, res: Response, next: NextFunction) {
    const report = req.body;

    // Check required fields
    const required = ['submitter_username', 'report_type', 'team_number', 'regional_code'];
    const missing = required.filter(field => !report[field]);

    if (missing.length > 0) {
        return res.status(400).json({
            error: 'Missing required fields',
            fields: missing
        });
    }

    // Validate report_type
    if (!['pit', 'match'].includes(report.report_type)) {
        return res.status(400).json({
            error: 'report_type must be "pit" or "match"'
        });
    }

    // Validate match-specific fields
    if (report.report_type === 'match') {
        if (!report.match_number) {
            return res.status(400).json({
                error: 'match_number is required for match reports'
            });
        }
        if (report.alliance && !['red', 'blue'].includes(report.alliance)) {
            return res.status(400).json({
                error: 'alliance must be "red" or "blue"'
            });
        }
    }

    // Validate driver_rating range
    if (report.driver_rating !== undefined && report.driver_rating !== null) {
        if (report.driver_rating < 1 || report.driver_rating > 5) {
            return res.status(400).json({
                error: 'driver_rating must be between 1 and 5'
            });
        }
    }

    next();
}
```

---

## 9. Error Handling

### Common Supabase Errors

| Error Code | Meaning | Solution |
|------------|---------|----------|
| `PGRST116` | No rows returned | Handle as empty result, not error |
| `23505` | Unique constraint violation | Record already exists |
| `23503` | Foreign key violation | Referenced record doesn't exist |
| `23514` | CHECK constraint violation | Value fails validation (e.g., bad alliance) |
| `42501` | Permission denied | Check RLS policies |

### Error Handling Pattern

```typescript
async function safeSupabaseCall<T>(
    operation: () => Promise<{ data: T | null; error: any }>
): Promise<T | null> {
    try {
        const { data, error } = await operation();

        if (error) {
            // Log for debugging
            console.error('Supabase error:', error);

            // Handle specific error codes
            switch (error.code) {
                case 'PGRST116':
                    return null; // No rows found is okay
                case '23514':
                    throw new Error('Invalid data: constraint violation');
                case '42501':
                    throw new Error('Permission denied. Check RLS policies.');
                default:
                    throw new Error(error.message);
            }
        }

        return data;
    } catch (err) {
        console.error('Operation failed:', err);
        throw err;
    }
}
```

---

## 10. Best Practices

### DO

- **Validate before insert**: Check required fields and constraints on the client before sending to the database
- **Use TypeScript interfaces**: Keep your types in sync with the database schema
- **Handle NULL appropriately**: Fields not applicable to a report type should be `null`, not empty strings or zeros
- **Use indexes**: Query by `team_number` + `regional_code` or `report_type` for best performance
- **Include context**: Always set `submitter_username` so you can track who submitted what
- **Use transactions for related operations**: If you need to insert multiple related records, use a transaction

### DON'T

- **Don't insert empty strings**: Use `null` instead of `''` for optional text fields
- **Don't bypass validation**: The database CHECK constraints will reject invalid data anyway
- **Don't hardcode regional codes**: Use a configuration or environment variable
- **Don't store sensitive data**: The `scouting_reports` table is for match/pit data only
- **Don't ignore errors**: Always check and handle the `error` object from Supabase calls

### Field Naming Convention

The schema uses `snake_case` for all column names:
- `team_number` (not `teamNumber`)
- `regional_code` (not `regionalCode`)
- `auto_fuel_scored` (not `autoFuelScored`)

When working with JavaScript/TypeScript, you may want to convert to camelCase in your application code, but always use snake_case when interacting with the database.

### Handling Report Updates

If you need to update an existing report (e.g., correcting a mistake):

```typescript
async function updateMatchReport(
    reportId: number,
    updates: Partial<MatchScoutingReport>
) {
    // Remove fields that shouldn't be updated
    const { id, submitted_at, ...allowedUpdates } = updates;

    const { data, error } = await supabase
        .from('scouting_reports')
        .update(allowedUpdates)
        .eq('id', reportId)
        .select()
        .single();

    if (error) throw error;
    return data;
}
```

---

## Quick Reference Card

```
TABLE: scouting_reports

REQUIRED FIELDS (all reports):
  - submitter_username (TEXT)
  - report_type ('pit' | 'match')
  - team_number (INTEGER)
  - regional_code (TEXT)

REQUIRED FOR MATCH:
  - match_number (INTEGER)

CONSTRAINTS:
  - alliance: 'red' | 'blue' | NULL
  - driver_rating: 1-5 | NULL
  - report_type: 'pit' | 'match'

INDEXES:
  - (team_number, regional_code)
  - (report_type)

COMMON QUERY PATTERNS:
  .eq('report_type', 'match')
  .eq('team_number', 589)
  .eq('regional_code', 'CAFR')
  .order('match_number', { ascending: true })
```

---

*For setup instructions, see [SUPABASE_INIT.md](./SUPABASE_INIT.md)*
