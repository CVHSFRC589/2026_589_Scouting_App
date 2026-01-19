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

## What is Supabase?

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

## Creating a Supabase Project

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

4. Click **"Create new project"**
5. Wait 1-2 minutes for the project to provision

> ⚠️ **IMPORTANT**: Write down your database password somewhere safe! You'll need it later and Supabase cannot show it to you again.

---

## Understanding the Dashboard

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

## Database Concepts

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

## Creating Your Schema

Now let's create the initial tables for the scouting app. We'll start with a **minimal schema** that you can expand later.

### Step 1: Open the SQL Editor

1. In your Supabase dashboard, click **"SQL Editor"** in the left sidebar
2. Click **"New query"** to create a new SQL script

### Step 2: Create the Teams Table

Copy and paste this SQL into the editor:

```sql
-- =============================================
-- TEAMS TABLE
-- Stores information about FRC teams
-- =============================================

CREATE TABLE teams (
    id              SERIAL PRIMARY KEY,
    team_number     INTEGER NOT NULL UNIQUE,
    team_name       TEXT,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add a comment describing the table
COMMENT ON TABLE teams IS 'FRC teams participating in the regional';
```

**What this does:**
- `SERIAL PRIMARY KEY` - Auto-incrementing ID (1, 2, 3, ...)
- `NOT NULL` - This field cannot be empty
- `UNIQUE` - No duplicate team numbers allowed
- `DEFAULT NOW()` - Automatically sets the current timestamp

Click **"Run"** (or press Ctrl/Cmd + Enter) to execute.

### Step 3: Create the Matches Table

```sql
-- =============================================
-- MATCHES TABLE
-- Stores match schedule information
-- =============================================

CREATE TABLE matches (
    id              SERIAL PRIMARY KEY,
    regional_code   TEXT NOT NULL,
    match_number    INTEGER NOT NULL,
    match_type      TEXT DEFAULT 'qualification',
    scheduled_time  TIMESTAMP WITH TIME ZONE,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Ensure no duplicate match numbers per regional
    UNIQUE(regional_code, match_number, match_type)
);

COMMENT ON TABLE matches IS 'Match schedule for each regional';
```

Click **"Run"** to execute.

### Step 4: Create the Match Scouting Table

This is the main table where scouting data is recorded:

```sql
-- =============================================
-- MATCH_SCOUTING TABLE
-- Stores scouting data for each team in each match
-- =============================================

CREATE TABLE match_scouting (
    id                  SERIAL PRIMARY KEY,

    -- Match identification
    regional_code       TEXT NOT NULL,
    match_number        INTEGER NOT NULL,
    team_number         INTEGER NOT NULL,
    alliance            TEXT NOT NULL CHECK (alliance IN ('red', 'blue')),

    -- Pre-game
    starting_position   TEXT,

    -- Autonomous period
    auto_coral_l1       INTEGER DEFAULT 0,
    auto_coral_l2       INTEGER DEFAULT 0,
    auto_coral_l3       INTEGER DEFAULT 0,
    auto_coral_l4       INTEGER DEFAULT 0,
    auto_algae_removed  INTEGER DEFAULT 0,
    auto_algae_scored   INTEGER DEFAULT 0,

    -- Teleop period
    tele_coral_l1       INTEGER DEFAULT 0,
    tele_coral_l2       INTEGER DEFAULT 0,
    tele_coral_l3       INTEGER DEFAULT 0,
    tele_coral_l4       INTEGER DEFAULT 0,
    tele_algae_removed  INTEGER DEFAULT 0,
    tele_algae_scored   INTEGER DEFAULT 0,
    tele_net_scored     INTEGER DEFAULT 0,

    -- End game / Post-match
    climb_level         TEXT,
    driver_rating       INTEGER CHECK (driver_rating >= 1 AND driver_rating <= 10),
    defense_rating      INTEGER CHECK (defense_rating >= 1 AND defense_rating <= 10),
    was_disabled        BOOLEAN DEFAULT FALSE,
    was_no_show         BOOLEAN DEFAULT FALSE,
    played_defense      BOOLEAN DEFAULT FALSE,
    comments            TEXT,

    -- Metadata
    scouter_name        TEXT,
    created_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Prevent duplicate entries for same team in same match
    UNIQUE(regional_code, match_number, team_number)
);

COMMENT ON TABLE match_scouting IS 'Individual match scouting data for Reefscape 2026';
```

Click **"Run"** to execute.

### Step 5: Create the Pit Scouting Table

```sql
-- =============================================
-- PIT_SCOUTING TABLE
-- Stores robot specifications from pit visits
-- =============================================

CREATE TABLE pit_scouting (
    id                  SERIAL PRIMARY KEY,
    team_number         INTEGER NOT NULL UNIQUE,
    regional_code       TEXT NOT NULL,

    -- Robot specifications
    drivetrain_type     TEXT,
    can_score_coral     BOOLEAN DEFAULT FALSE,
    max_coral_level     INTEGER CHECK (max_coral_level >= 1 AND max_coral_level <= 4),
    can_remove_algae    BOOLEAN DEFAULT FALSE,
    can_score_algae     BOOLEAN DEFAULT FALSE,
    can_climb           BOOLEAN DEFAULT FALSE,
    climb_type          TEXT,
    has_vision          BOOLEAN DEFAULT FALSE,

    -- Physical specs
    robot_weight        FLOAT,
    robot_height        FLOAT,
    robot_width         FLOAT,
    robot_length        FLOAT,

    -- Media
    robot_photo_url     TEXT,

    -- Notes
    notes               TEXT,
    strengths           TEXT,
    weaknesses          TEXT,

    -- Metadata
    scouter_name        TEXT,
    created_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE pit_scouting IS 'Robot specifications gathered during pit scouting';
```

Click **"Run"** to execute.

### Step 6: Verify Your Tables

1. Click **"Table Editor"** in the left sidebar
2. You should see your four tables listed:
   - `teams`
   - `matches`
   - `match_scouting`
   - `pit_scouting`

If you click on any table, you'll see its columns and can manually add test data.

---

## Getting Your Connection Credentials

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

## Row Level Security (RLS)

Supabase uses **Row Level Security** to control who can read/write data. By default, RLS is enabled but no policies exist, meaning **no one can access your data** through the API.

### For Development: Enable Public Access

During development, you can allow public access. Run this in the SQL Editor:

```sql
-- WARNING: This allows anyone to read/write your data!
-- Only use this during development!

-- Enable RLS on tables
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_scouting ENABLE ROW LEVEL SECURITY;
ALTER TABLE pit_scouting ENABLE ROW LEVEL SECURITY;

-- Create policies that allow all operations (DEVELOPMENT ONLY!)
CREATE POLICY "Allow all access to teams" ON teams FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to matches" ON matches FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to match_scouting" ON match_scouting FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to pit_scouting" ON pit_scouting FOR ALL USING (true) WITH CHECK (true);
```

> ⚠️ **IMPORTANT**: Before going to production or a competition, you should create proper RLS policies that restrict access appropriately. Ask a mentor for help with this!

---

## Testing Your Setup

### Test 1: Insert Sample Data via Dashboard

1. Go to **Table Editor** → **teams**
2. Click **"Insert"** → **"Insert row"**
3. Add a test team:
   - `team_number`: `589`
   - `team_name`: `Falkon Robotics`
4. Click **"Save"**

### Test 2: Query Data via SQL Editor

```sql
-- Retrieve all teams
SELECT * FROM teams;

-- Retrieve specific team
SELECT * FROM teams WHERE team_number = 589;
```

### Test 3: Test the API (Optional)

You can test the auto-generated API using curl or your browser:

```bash
# Replace YOUR_PROJECT_URL and YOUR_ANON_KEY with your actual values
curl 'https://YOUR_PROJECT_URL.supabase.co/rest/v1/teams' \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer YOUR_ANON_KEY"
```

This should return JSON with your teams data.

---

## Common Issues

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

1. **Add seed data** - Insert some test teams and matches
2. **Implement database queries** - Fill in the empty files in `backend/db/`
3. **Connect routes to controllers** - Wire up the API endpoints
4. **Test the full flow** - Frontend → Backend → Database → Response

---

## Quick Reference: Useful SQL Commands

```sql
-- View all tables
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';

-- View columns in a table
SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'match_scouting';

-- Delete all data from a table (keeps structure)
TRUNCATE TABLE table_name;

-- Drop (delete) a table completely
DROP TABLE IF EXISTS table_name;

-- Add a new column to existing table
ALTER TABLE match_scouting ADD COLUMN new_column TEXT;

-- Remove a column
ALTER TABLE match_scouting DROP COLUMN column_name;
```

---

*Questions? Ask your mentors! We're here to help.*
