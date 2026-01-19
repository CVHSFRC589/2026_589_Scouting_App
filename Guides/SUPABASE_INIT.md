# Supabase Setup Guide for 589 Scouting App

This guide walks through setting up a Supabase project and creating the initial database schema for our scouting application.

---

## Table of Contents
1. [What is Supabase?](#what-is-supabase)
2. [Creating a Supabase Project](#creating-a-supabase-project)
3. [Understanding the Dashboard](#understanding-the-dashboard)
4. [Database Concepts](#database-concepts)
5. [Creating Your Schema](#creating-your-schema)
6. [Getting Your Connection Credentials](#getting-your-connection-credentials)
7. [Row Level Security (RLS)](#row-level-security-rls)
8. [Testing Your Setup](#testing-your-setup)
9. [Common Issues](#common-issues)

---

## 1. What is Supabase?

Supabase is a "Backend as a Service" (BaaS) that provides:
- **PostgreSQL Database**: A powerful, industry-standard relational database
- **Auto-generated API**: Instant REST and GraphQL APIs for your tables
- **Authentication**: Built-in user management
- **Real-time subscriptions**: Live data updates
- **Storage**: File/image storage

**Why we use it:**
- Free tier is generous for development
- No server management needed
- Built-in security features
- Easy to use dashboard for learning SQL

---

## 2. Creating a Supabase Project

### Step 1: Create an Account

1. Go to [https://supabase.com](https://supabase.com)
2. Click **"Start your project"** or **"Sign Up"**
3. Sign up with GitHub (recommended) or email
4. Verify your email if required

### Step 2: Create a New Project

1. Once logged in, click **"New Project"**
2. Select your organization (or create one - can be named "589 Falkon Robotics")
3. Fill in the project details:

| Field | Value | Notes |
|-------|-------|-------|
| **Name** | `589-scouting-app` | Use lowercase and hyphens |
| **Database Password** | (create a strong password) | **SAVE THIS! You cannot recover it later!** |
| **Region** | Choose closest to your location | US West if in California |
| **Pricing Plan** | Free | Sufficient for development |

4. You can expand **"Advanced Settings"** to see additional options - the defaults are fine:

| Advanced Setting | Default | Why Keep It |
|------------------|---------|-------------|
| **Postgres Version** | Latest (e.g., 15.x) | Newest stable version with best features |
| **Instance Size** | Micro | Adequate for development; can upgrade later |
| **Connection Pooling** | Enabled | Improves performance for multiple connections |

> 💡 **Note**: These advanced settings are configured for typical use cases. You don't need to change them unless you have specific requirements (which is rare for a scouting app).

5. Click **"Create new project"**
6. Wait 1-2 minutes for the project to provision

> ⚠️ **IMPORTANT**: Write down your database password somewhere safe! You'll need it later and Supabase cannot show it to you again.

---

## 3. Understanding the Dashboard

Once your project is created, you'll see the Supabase dashboard. Here are the key sections:

```
┌─────────────────────────────────────────────────────────────┐
│  SUPABASE DASHBOARD                                         │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  📊 Table Editor    - View/edit your database tables        │
│                       (like a spreadsheet view)             │
│                                                             │
│  📝 SQL Editor      - Write and run SQL queries             │
│                       (where you'll create tables)          │
│                                                             │
│  🔐 Authentication  - Manage users and login settings       │
│                                                             │
│  📁 Storage         - Upload and manage files               │
│                                                             │
│  ⚡ Edge Functions  - Serverless functions (advanced)       │
│                                                             │
│  📖 API Docs        - Auto-generated API documentation      │
│                                                             │
│  ⚙️ Project Settings - API keys, database settings          │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

**For this guide, we'll mainly use:**
- **SQL Editor** - To create our tables
- **Table Editor** - To view and manually add test data
- **Project Settings** - To get our API credentials

---

## 4. Database Concepts

Before creating tables, let's understand some key concepts:

### Tables
A table is like a spreadsheet with rows and columns. Each table stores one type of data.

```
TEAMS table:
┌─────┬─────────────┬────────────────┐
│ id  │ team_number │ team_name      │
├─────┼─────────────┼────────────────┤
│ 1   │ 589         │ Falkon Robotics│
│ 2   │ 254         │ Cheesy Poofs   │
│ 3   │ 1678        │ Citrus Circuits│
└─────┴─────────────┴────────────────┘
```

### Columns and Data Types
Each column has a specific data type:

| Type | Description | Example |
|------|-------------|---------|
| `int4` / `integer` | Whole numbers | `589`, `42`, `-10` |
| `text` | Text strings | `"Falkon Robotics"` |
| `boolean` | True/False | `true`, `false` |
| `float8` / `double` | Decimal numbers | `3.14`, `98.6` |
| `timestamp` | Date and time | `2026-01-15 14:30:00` |
| `uuid` | Unique identifier | `a1b2c3d4-...` |
| `jsonb` | JSON data | `{"key": "value"}` |

### Primary Keys
Every table needs a **primary key** - a column that uniquely identifies each row. Usually this is an `id` column.

### Foreign Keys
A **foreign key** links one table to another. For example, a `match_data` table might have a `team_id` column that references the `teams` table.

```
TEAMS                          MATCH_DATA
┌─────┬─────────────┐          ┌─────┬─────────┬───────┐
│ id  │ team_number │          │ id  │ team_id │ score │
├─────┼─────────────┤          ├─────┼─────────┼───────┤
│ 1   │ 589         │◄─────────│ 1   │ 1       │ 45    │
│ 2   │ 254         │◄─────────│ 2   │ 2       │ 52    │
└─────┴─────────────┘          │ 3   │ 1       │ 38    │
                               └─────┴─────────┴───────┘
```

---

## 5. Creating Your Schema

For the 2026 scouting app, we use a **simplified single-table design**. All scouting data (pit scouting and match scouting) is submitted to one table called `scouting_reports`. This approach:

- **Simplifies submissions** - The frontend sends one report object containing all collected data
- **Allows null values** - Fields that don't apply to a report type are simply left null (e.g., pit scouting reports have null match fields)
- **Enables flexible queries** - Supabase functions can filter and aggregate data into derived statistics later

### Step 1: Open the SQL Editor

1. In your Supabase dashboard, click **"SQL Editor"** in the left sidebar
2. Click **"New query"** to create a new SQL script

### Step 2: Create the Scouting Reports Table

Copy and paste this SQL into the editor:

```sql
-- ⚠️⚠️⚠️ WARNING ⚠️⚠️⚠️
-- This script will DELETE the existing scouting_reports table
-- and ALL DATA it contains! Only run this for initialization
-- or when you intentionally want to reset the database.
-- ⚠️⚠️⚠️ WARNING ⚠️⚠️⚠️

-- Drop existing table if it exists (CASCADE removes dependent indexes/policies)
DROP TABLE IF EXISTS scouting_reports CASCADE;

-- =============================================
-- SCOUTING_REPORTS TABLE
-- Single unified table for all scouting submissions
-- Both pit scouting and match scouting data go here
-- Fields not applicable to a report type will be NULL
-- =============================================

CREATE TABLE scouting_reports (
    id                  SERIAL PRIMARY KEY,

    -- ==================
    -- SUBMISSION METADATA
    -- ==================
    submitter_username  TEXT NOT NULL,
    submitted_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    report_type         TEXT NOT NULL CHECK (report_type IN ('pit', 'match')),

    -- ==================
    -- COMMON IDENTIFICATION
    -- ==================
    team_number         INTEGER NOT NULL,
    regional_code       TEXT NOT NULL,

    -- ==================
    -- MATCH IDENTIFICATION (null for pit scouting)
    -- ==================
    match_number        INTEGER,
    alliance            TEXT CHECK (alliance IN ('red', 'blue')),
    starting_position   TEXT,

    -- ==================
    -- AUTONOMOUS PERIOD (match scouting only)
    -- ==================
    auto_fuel_scored    INTEGER,
    auto_fuel_passed    INTEGER,
    auto_climb_level1   BOOLEAN,
    auto_climb_fail     BOOLEAN,

    -- ==================
    -- TELEOP PERIOD (match scouting only)
    -- ==================
    tele_fuel_scored    INTEGER,
    tele_fuel_passed    INTEGER,
    tele_climb_level1   BOOLEAN,
    tele_climb_level2   BOOLEAN,
    tele_climb_level3   BOOLEAN,
    tele_climb_fail1    BOOLEAN,
    tele_climb_fail2    BOOLEAN,
    tele_climb_fail3    BOOLEAN,

    -- ==================
    -- POST-GAME (match scouting only)
    -- ==================
    driver_rating       INTEGER CHECK (driver_rating >= 1 AND driver_rating <= 5),
    was_disabled        BOOLEAN,
    was_no_show         BOOLEAN,
    played_defense      BOOLEAN,
    had_malfunction     BOOLEAN,
    match_comments      TEXT,

    -- ==================
    -- PIT SCOUTING (null for match scouting)
    -- ==================
    vision_system       TEXT,
    drivetrain_type     TEXT,
    fuel_capacity       TEXT,
    ground_intake       BOOLEAN,
    outpost_intake      BOOLEAN,
    pit_climb_l1        BOOLEAN,
    pit_climb_l2        BOOLEAN,
    pit_climb_l3        BOOLEAN,
    pit_no_climb        BOOLEAN,
    can_bump            BOOLEAN,
    can_trench          BOOLEAN,
    pit_comments        TEXT,
    robot_photo_url     TEXT
);

-- Add a comment describing the table
COMMENT ON TABLE scouting_reports IS 'Unified scouting data for Reefscape 2026 - contains both pit and match scouting submissions';

-- Create an index for faster queries by team and regional
CREATE INDEX idx_scouting_team_regional ON scouting_reports(team_number, regional_code);

-- Create an index for faster queries by report type
CREATE INDEX idx_scouting_report_type ON scouting_reports(report_type);
```

Click **"Run"** (or press Ctrl/Cmd + Enter) to execute.

**What this does:**
- `SERIAL PRIMARY KEY` - Auto-incrementing ID (1, 2, 3, ...)
- `NOT NULL` - Required fields that cannot be empty
- `CHECK` - Validates that values are within allowed options
- `DEFAULT NOW()` - Automatically sets the submission timestamp
- `CREATE INDEX` - Speeds up common queries

### Step 3: Understanding the Table Structure

The table is organized into logical sections:

| Section | Fields | Used By |
|---------|--------|---------|
| **Submission Metadata** | submitter_username, submitted_at, report_type | All reports |
| **Common ID** | team_number, regional_code | All reports |
| **Match ID** | match_number, alliance, starting_position | Match scouting only |
| **Autonomous** | auto_fuel_scored, auto_fuel_passed, auto_climb_* | Match scouting only |
| **Teleop** | tele_fuel_scored, tele_fuel_passed, tele_climb_* | Match scouting only |
| **Post-Game** | driver_rating, was_disabled, was_no_show, etc. | Match scouting only |
| **Pit Scouting** | vision_system, drivetrain_type, climb capabilities, etc. | Pit scouting only |

### Step 4: Example Submissions

**Pit Scouting Report:**
```sql
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    vision_system, drivetrain_type, fuel_capacity,
    ground_intake, outpost_intake,
    pit_climb_l1, pit_climb_l2, pit_climb_l3, pit_no_climb,
    can_bump, can_trench, pit_comments
) VALUES (
    'john_scout', 'pit', 589, 'CAFR',
    'Limelight 3', 'Swerve', '6 balls',
    true, false,
    true, true, false, false,
    true, true, 'Very solid robot, good drivers'
);
-- Note: All match-related fields (match_number, auto_*, tele_*, etc.) are automatically NULL
```

**Match Scouting Report:**
```sql
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    match_number, alliance, starting_position,
    auto_fuel_scored, auto_fuel_passed, auto_climb_level1, auto_climb_fail,
    tele_fuel_scored, tele_fuel_passed,
    tele_climb_level1, tele_climb_level2, tele_climb_level3,
    driver_rating, was_disabled, was_no_show, played_defense, had_malfunction,
    match_comments
) VALUES (
    'jane_scout', 'match', 254, 'CAFR',
    42, 'blue', 'Tower',
    12, 3, true, false,
    45, 8,
    false, true, false,
    5, false, false, false, false,
    'Amazing autonomous routine!'
);
-- Note: All pit scouting fields (vision_system, drivetrain_type, etc.) are automatically NULL
```

### Step 5: Verify Your Table

1. Click **"Table Editor"** in the left sidebar
2. You should see the `scouting_reports` table listed
3. Click on the table to see all its columns

> 💡 **Note**: Derived tables for statistics and rankings will be created later using Supabase functions that query and aggregate data from this table.

---

## 6. Getting Your Connection Credentials

Your backend needs credentials to connect to Supabase.

### Step 1: Find Your API Settings

1. Click **"Project Settings"** (gear icon) in the left sidebar
2. Click **"API"** in the settings menu

### Step 2: Copy Your Credentials

You'll need two values:

| Credential | Where to Find | What It's For |
|------------|---------------|---------------|
| **Project URL** | Under "Project URL" | The base URL for API requests |
| **anon/public key** | Under "Project API keys" | Public key for client-side requests |
| **service_role key** | Under "Project API keys" | **SECRET** - Server-side only! |

> ⚠️ **SECURITY WARNING**:
> - The `anon` key is safe to use in frontend code
> - The `service_role` key is **SECRET** - never expose it in frontend code or commit it to Git!

### Step 3: Update Your Backend .env File

Open `backend/.env` and update these values:

```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_KEY=your-anon-key-here
```

For server-side operations that need elevated permissions, you might also add:

```env
SUPABASE_SERVICE_KEY=your-service-role-key-here
```

> **Remember**: The `.env` file should already be in `.gitignore` so it won't be committed!

---

## 7. Row Level Security (RLS)

Supabase uses **Row Level Security** to control who can read/write data. By default, RLS is enabled but no policies exist, meaning **no one can access your data** through the API.

### For Development: Enable Public Access

During development, you can allow public access. Run this in the SQL Editor:

```sql
-- WARNING: This allows anyone to read/write your data!
-- Only use this during development!

-- Enable RLS on the scouting_reports table
ALTER TABLE scouting_reports ENABLE ROW LEVEL SECURITY;

-- Create a policy that allows all operations (DEVELOPMENT ONLY!)
CREATE POLICY "Allow all access to scouting_reports" ON scouting_reports FOR ALL USING (true) WITH CHECK (true);
```

> ⚠️ **IMPORTANT**: Before going to production or a competition, you should create proper RLS policies that restrict access appropriately. Ask a mentor for help with this!

---

## 8. Testing Your Setup

### Test 1: Insert Sample Data via SQL Editor

Run this SQL to insert a test pit scouting report:

```sql
INSERT INTO scouting_reports (
    submitter_username, report_type, team_number, regional_code,
    vision_system, drivetrain_type, pit_comments
) VALUES (
    'test_user', 'pit', 589, 'CAFR',
    'Limelight', 'Swerve', 'Test pit scouting entry'
);
```

### Test 2: Query Data via SQL Editor

```sql
-- Retrieve all scouting reports
SELECT * FROM scouting_reports;

-- Retrieve only pit scouting reports
SELECT * FROM scouting_reports WHERE report_type = 'pit';

-- Retrieve all reports for team 589
SELECT * FROM scouting_reports WHERE team_number = 589;

-- Retrieve match scouting reports for a specific regional
SELECT * FROM scouting_reports
WHERE report_type = 'match' AND regional_code = 'CAFR';
```

### Test 3: Test the API (Optional)

You can test the auto-generated API using curl or your browser:

```bash
# Replace YOUR_PROJECT_URL and YOUR_ANON_KEY with your actual values
curl 'https://YOUR_PROJECT_URL.supabase.co/rest/v1/scouting_reports' \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer YOUR_ANON_KEY"
```

This should return JSON with your scouting reports data.

---

## 9. Common Issues

### "Permission denied" or Empty Results

**Cause**: Row Level Security is blocking access.

**Solution**: Make sure you've created RLS policies (see [Row Level Security](#row-level-security-rls) section).

### "Relation does not exist"

**Cause**: The table wasn't created or you're in the wrong schema.

**Solution**:
1. Check the SQL Editor for errors when you ran the CREATE TABLE statement
2. Make sure you're querying the `public` schema (default)

### "Duplicate key value violates unique constraint"

**Cause**: You're trying to insert data that already exists (e.g., same team_number).

**Solution**:
- Use `INSERT ... ON CONFLICT` for upserts
- Or delete the existing row first

### "Invalid API key"

**Cause**: Wrong API key or URL in your `.env` file.

**Solution**:
1. Double-check the values in Project Settings → API
2. Make sure there are no extra spaces or quotes
3. Restart your backend server after changing `.env`

### Backend Not Connecting

**Checklist**:
1. Is the Supabase project URL correct?
2. Is the API key correct?
3. Is the `.env` file in the right location (`backend/.env`)?
4. Did you restart the server after changing `.env`?
5. Is your Supabase project active (not paused)?

---

## Next Steps

Once your schema is set up:

1. **Add seed data** - Insert some test scouting reports
2. **Connect frontend to Supabase** - Update the app to submit reports to the database
3. **Create Supabase functions** - Build functions to aggregate data into statistics and rankings
4. **Test the full flow** - Frontend → Supabase → Query results

---

## Quick Reference: Useful SQL Commands

```sql
-- View all tables
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';

-- View columns in the scouting_reports table
SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'scouting_reports';

-- Delete all data from a table (keeps structure)
TRUNCATE TABLE scouting_reports;

-- Drop (delete) a table completely
DROP TABLE IF EXISTS scouting_reports;

-- Add a new column to existing table
ALTER TABLE scouting_reports ADD COLUMN new_column TEXT;

-- Remove a column
ALTER TABLE scouting_reports DROP COLUMN column_name;

-- Count reports by type
SELECT report_type, COUNT(*) FROM scouting_reports GROUP BY report_type;

-- Get average driver rating by team
SELECT team_number, AVG(driver_rating) as avg_rating
FROM scouting_reports
WHERE report_type = 'match' AND driver_rating IS NOT NULL
GROUP BY team_number
ORDER BY avg_rating DESC;
```

---

*Questions? Ask your mentors! We're here to help.*
