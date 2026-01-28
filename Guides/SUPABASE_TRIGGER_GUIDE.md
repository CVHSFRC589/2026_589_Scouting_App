# Supabase Triggers Guide

This guide explains database triggers—what they are, how they work, and when to use them. While your current architecture uses views (which don't need triggers), understanding triggers is valuable for future features like audit logs, notifications, or data synchronization.

---

## Table of Contents

1. [What Are Triggers?](#1-what-are-triggers)
2. [Views vs Triggers: When to Use Each](#2-views-vs-triggers-when-to-use-each)
3. [Trigger Anatomy](#3-trigger-anatomy)
4. [The NEW and OLD Variables](#4-the-new-and-old-variables)
5. [Types of Triggers](#5-types-of-triggers)
6. [Writing Trigger Functions](#6-writing-trigger-functions)
7. [Practical Examples](#7-practical-examples)
8. [Managing Triggers](#8-managing-triggers)
9. [Debugging Triggers](#9-debugging-triggers)
10. [Best Practices](#10-best-practices)

---

## 1. What Are Triggers?

A **trigger** is a database instruction that automatically executes code when certain events happen to a table. Think of it as an "if this, then that" rule built into the database.

```
┌─────────────────────────────────────────────────────────────────┐
│                    HOW TRIGGERS WORK                             │
│                                                                  │
│   1. Something happens to a table (INSERT, UPDATE, DELETE)      │
│                         │                                        │
│                         ▼                                        │
│   2. Database checks: "Are there triggers watching this?"       │
│                         │                                        │
│                         ▼                                        │
│   3. If yes, trigger function runs automatically                │
│                         │                                        │
│                         ▼                                        │
│   4. Original operation completes (or is blocked)               │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Real-World Analogies

| Trigger | Real-World Equivalent |
|---------|----------------------|
| AFTER INSERT | Motion sensor turns on lights when you enter a room |
| BEFORE UPDATE | Spell-check runs before you send an email |
| AFTER DELETE | Trash notification when you delete files |

---

## 2. Views vs Triggers: When to Use Each

Your scouting app uses **views** instead of triggers. Here's why that works and when you might use triggers instead:

### Views: Automatic Data Transformation

```
┌─────────────────────────────────────────────────────────────────┐
│                         VIEWS                                    │
│                                                                  │
│   scouting_reports ──────► match_reports (VIEW)                 │
│         │                                                        │
│         │                  Automatically shows filtered data     │
│         │                  Always up-to-date                     │
│         │                  No extra code needed                  │
│         │                                                        │
│         └──────────────► pit_reports (VIEW)                     │
│                                                                  │
│   INSERT INTO scouting_reports → Views update INSTANTLY         │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Triggers: Custom Actions on Data Changes

```
┌─────────────────────────────────────────────────────────────────┐
│                        TRIGGERS                                  │
│                                                                  │
│   scouting_reports ──────► TRIGGER fires                        │
│                               │                                  │
│                               ├──► Send notification            │
│                               ├──► Write to audit log           │
│                               ├──► Update another table         │
│                               └──► Call external service        │
│                                                                  │
│   INSERT INTO scouting_reports → Custom code runs               │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Comparison

| Feature | Views | Triggers |
|---------|-------|----------|
| Filter data | ✅ Perfect | Not needed |
| Aggregate data | ✅ Perfect | Not needed |
| Stay in sync | ✅ Automatic | Manual code |
| Custom side effects | ❌ Can't | ✅ Perfect |
| Send notifications | ❌ Can't | ✅ Can do |
| Audit logging | ❌ Can't | ✅ Can do |
| Modify data before save | ❌ Can't | ✅ Can do |
| Complexity | Simple | More complex |

### When to Use Each

| Use Case | Best Choice |
|----------|-------------|
| Show match reports only | VIEW |
| Calculate team statistics | VIEW |
| Log all changes to a history table | TRIGGER |
| Send Slack notification on new report | TRIGGER |
| Auto-fill timestamp on update | TRIGGER |
| Validate complex business rules | TRIGGER |
| Sync data to external system | TRIGGER |

**Your current views are the right choice** for filtering and aggregating scouting data. Consider triggers for future features like audit logs or notifications.

---

## 3. Trigger Anatomy

A trigger has two parts: the **trigger definition** and the **trigger function**.

### Trigger Definition

```sql
CREATE TRIGGER trigger_name        -- Name your trigger
    AFTER INSERT                   -- When to fire
    ON scouting_reports            -- Which table to watch
    FOR EACH ROW                   -- Run once per row
    EXECUTE FUNCTION my_function(); -- What function to call
```

### Trigger Function

```sql
CREATE OR REPLACE FUNCTION my_function()
RETURNS trigger                    -- Must return 'trigger' type
LANGUAGE plpgsql                   -- Using PostgreSQL procedural language
AS $$
BEGIN
    -- Your code here
    RETURN NEW;                    -- Required for INSERT/UPDATE
END;
$$;
```

### The Connection

```
┌─────────────────────┐         ┌─────────────────────┐
│   TRIGGER           │         │   FUNCTION          │
│   (the watcher)     │────────►│   (the action)      │
├─────────────────────┤         ├─────────────────────┤
│ • What table?       │         │ • What to do?       │
│ • What event?       │         │ • How to do it?     │
│ • When to fire?     │         │ • What to return?   │
└─────────────────────┘         └─────────────────────┘
```

---

## 4. The NEW and OLD Variables

Inside trigger functions, you have access to special variables that contain the row data:

### NEW Variable

Contains the new data being inserted or the updated values:

```sql
-- When inserting: INSERT INTO scouting_reports (team_number, ...) VALUES (589, ...)
NEW.team_number  -- 589
NEW.report_type  -- 'match'
NEW.id           -- auto-generated ID

-- When updating: UPDATE scouting_reports SET driver_rating = 5 WHERE id = 1
NEW.driver_rating  -- 5 (the new value)
```

### OLD Variable

Contains the previous data (only in UPDATE and DELETE triggers):

```sql
-- When updating: UPDATE scouting_reports SET driver_rating = 5 WHERE id = 1
OLD.driver_rating  -- 3 (the old value)
NEW.driver_rating  -- 5 (the new value)

-- When deleting: DELETE FROM scouting_reports WHERE id = 1
OLD.team_number    -- The deleted row's team number
OLD.id             -- The deleted row's ID
-- NEW is not available in DELETE triggers
```

### Availability by Trigger Type

| Trigger Event | NEW | OLD |
|---------------|-----|-----|
| INSERT | ✅ Yes | ❌ No |
| UPDATE | ✅ Yes (new values) | ✅ Yes (old values) |
| DELETE | ❌ No | ✅ Yes |

### Modifying NEW in BEFORE Triggers

In `BEFORE` triggers, you can modify `NEW` to change what gets saved:

```sql
CREATE OR REPLACE FUNCTION auto_uppercase_regional()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Automatically uppercase the regional code
    NEW.regional_code = UPPER(NEW.regional_code);
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_uppercase_regional
    BEFORE INSERT OR UPDATE ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION auto_uppercase_regional();

-- Now: INSERT ... VALUES ('cafr') → saves as 'CAFR'
```

---

## 5. Types of Triggers

### By Timing: BEFORE vs AFTER

| Timing | When It Runs | Common Uses |
|--------|--------------|-------------|
| `BEFORE` | Before the row is saved | Validate, modify, or block the operation |
| `AFTER` | After the row is saved | Log, notify, or update other tables |

```sql
-- BEFORE: Can modify or reject the data
CREATE TRIGGER check_before_insert
    BEFORE INSERT ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION validate_report();

-- AFTER: React to completed changes
CREATE TRIGGER log_after_insert
    AFTER INSERT ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION log_new_report();
```

### By Event: INSERT, UPDATE, DELETE

```sql
-- Fire on INSERT only
CREATE TRIGGER on_insert
    AFTER INSERT ON scouting_reports ...

-- Fire on UPDATE only
CREATE TRIGGER on_update
    AFTER UPDATE ON scouting_reports ...

-- Fire on DELETE only
CREATE TRIGGER on_delete
    AFTER DELETE ON scouting_reports ...

-- Fire on multiple events
CREATE TRIGGER on_change
    AFTER INSERT OR UPDATE OR DELETE ON scouting_reports ...
```

### By Scope: FOR EACH ROW vs FOR EACH STATEMENT

| Scope | Behavior |
|-------|----------|
| `FOR EACH ROW` | Runs once per affected row |
| `FOR EACH STATEMENT` | Runs once per SQL statement |

```sql
-- If you INSERT 10 rows:
-- FOR EACH ROW → function runs 10 times
-- FOR EACH STATEMENT → function runs 1 time

CREATE TRIGGER per_row
    AFTER INSERT ON scouting_reports
    FOR EACH ROW  -- Runs for each inserted row
    EXECUTE FUNCTION handle_single_report();

CREATE TRIGGER per_statement
    AFTER INSERT ON scouting_reports
    FOR EACH STATEMENT  -- Runs once after all inserts
    EXECUTE FUNCTION handle_batch_complete();
```

Most triggers use `FOR EACH ROW` because you usually want to process each row individually.

---

## 6. Writing Trigger Functions

### Basic Template

```sql
CREATE OR REPLACE FUNCTION my_trigger_function()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Your logic here

    -- For INSERT/UPDATE triggers, return NEW
    -- For DELETE triggers, return OLD
    RETURN NEW;
END;
$$;
```

### Return Values

| Trigger Type | What to Return | Effect |
|--------------|----------------|--------|
| BEFORE INSERT/UPDATE | `NEW` | Saves the (possibly modified) row |
| BEFORE INSERT/UPDATE | `NULL` | Cancels the operation (row not saved) |
| BEFORE DELETE | `OLD` | Proceeds with delete |
| BEFORE DELETE | `NULL` | Cancels the delete |
| AFTER (any) | `NEW` or `OLD` | Return value is ignored |

### Example: Validation Function

```sql
CREATE OR REPLACE FUNCTION validate_scouting_report()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Check team number is reasonable
    IF NEW.team_number < 1 OR NEW.team_number > 99999 THEN
        RAISE EXCEPTION 'Invalid team number: %', NEW.team_number;
    END IF;

    -- Check driver rating is valid
    IF NEW.driver_rating IS NOT NULL AND
       (NEW.driver_rating < 1 OR NEW.driver_rating > 5) THEN
        RAISE EXCEPTION 'Driver rating must be 1-5, got: %', NEW.driver_rating;
    END IF;

    -- All checks passed, allow the insert/update
    RETURN NEW;
END;
$$;
```

### Example: Auto-Fill Function

```sql
CREATE OR REPLACE FUNCTION auto_fill_timestamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Set submitted_at if not provided
    IF NEW.submitted_at IS NULL THEN
        NEW.submitted_at = NOW();
    END IF;

    -- For updates, track when modified
    IF TG_OP = 'UPDATE' THEN
        NEW.updated_at = NOW();
    END IF;

    RETURN NEW;
END;
$$;
```

### Using TG_ Variables

Inside trigger functions, special `TG_` variables provide context:

| Variable | Contains |
|----------|----------|
| `TG_OP` | Operation: 'INSERT', 'UPDATE', or 'DELETE' |
| `TG_TABLE_NAME` | Name of the table that triggered |
| `TG_WHEN` | 'BEFORE' or 'AFTER' |
| `TG_LEVEL` | 'ROW' or 'STATEMENT' |

```sql
CREATE OR REPLACE FUNCTION multi_purpose_trigger()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        -- Handle insert
        RAISE NOTICE 'New row inserted into %', TG_TABLE_NAME;
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        -- Handle update
        RAISE NOTICE 'Row updated in %', TG_TABLE_NAME;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        -- Handle delete
        RAISE NOTICE 'Row deleted from %', TG_TABLE_NAME;
        RETURN OLD;
    END IF;
END;
$$;
```

---

## 7. Practical Examples

### Example 1: Audit Log

Track all changes to scouting reports:

```sql
-- Create audit table
CREATE TABLE IF NOT EXISTS scouting_audit_log (
    id SERIAL PRIMARY KEY,
    action TEXT NOT NULL,
    table_name TEXT NOT NULL,
    record_id INTEGER,
    old_data JSONB,
    new_data JSONB,
    changed_by TEXT,
    changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create audit function
CREATE OR REPLACE FUNCTION log_scouting_changes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO scouting_audit_log (action, table_name, record_id, new_data, changed_by)
        VALUES ('INSERT', TG_TABLE_NAME, NEW.id, to_jsonb(NEW), NEW.submitter_username);
        RETURN NEW;

    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO scouting_audit_log (action, table_name, record_id, old_data, new_data, changed_by)
        VALUES ('UPDATE', TG_TABLE_NAME, NEW.id, to_jsonb(OLD), to_jsonb(NEW), NEW.submitter_username);
        RETURN NEW;

    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO scouting_audit_log (action, table_name, record_id, old_data, changed_by)
        VALUES ('DELETE', TG_TABLE_NAME, OLD.id, to_jsonb(OLD), OLD.submitter_username);
        RETURN OLD;
    END IF;
END;
$$;

-- Attach trigger
CREATE TRIGGER trg_audit_scouting
    AFTER INSERT OR UPDATE OR DELETE ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION log_scouting_changes();
```

### Example 2: Auto-Calculate Field

Automatically calculate total fuel scored:

```sql
-- Add column for total
ALTER TABLE scouting_reports
ADD COLUMN IF NOT EXISTS total_fuel_scored INTEGER;

-- Create calculation function
CREATE OR REPLACE FUNCTION calc_total_fuel()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.total_fuel_scored = COALESCE(NEW.auto_fuel_scored, 0)
                          + COALESCE(NEW.tele_fuel_scored, 0);
    RETURN NEW;
END;
$$;

-- Attach trigger
CREATE TRIGGER trg_calc_total_fuel
    BEFORE INSERT OR UPDATE ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION calc_total_fuel();
```

### Example 3: Prevent Deletion of Recent Reports

```sql
CREATE OR REPLACE FUNCTION prevent_recent_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Prevent deletion of reports less than 1 hour old
    IF OLD.submitted_at > NOW() - INTERVAL '1 hour' THEN
        RAISE EXCEPTION 'Cannot delete reports less than 1 hour old';
    END IF;

    RETURN OLD;
END;
$$;

CREATE TRIGGER trg_prevent_recent_delete
    BEFORE DELETE ON scouting_reports
    FOR EACH ROW
    EXECUTE FUNCTION prevent_recent_delete();
```

---

## 8. Managing Triggers

### View Existing Triggers

```sql
-- List all triggers on a table
SELECT
    trigger_name,
    event_manipulation,
    action_timing,
    action_statement
FROM information_schema.triggers
WHERE event_object_table = 'scouting_reports';
```

### Disable/Enable Triggers

```sql
-- Disable a specific trigger
ALTER TABLE scouting_reports DISABLE TRIGGER trg_audit_scouting;

-- Enable a specific trigger
ALTER TABLE scouting_reports ENABLE TRIGGER trg_audit_scouting;

-- Disable ALL triggers on a table (useful for bulk imports)
ALTER TABLE scouting_reports DISABLE TRIGGER ALL;

-- Re-enable ALL triggers
ALTER TABLE scouting_reports ENABLE TRIGGER ALL;
```

### Drop Triggers

```sql
-- Drop a specific trigger
DROP TRIGGER IF EXISTS trg_audit_scouting ON scouting_reports;

-- Note: This only removes the trigger, not the function
-- To also remove the function:
DROP FUNCTION IF EXISTS log_scouting_changes();
```

### Modify Triggers

You can't directly modify a trigger. Instead, drop and recreate it:

```sql
-- Drop old trigger
DROP TRIGGER IF EXISTS trg_audit_scouting ON scouting_reports;

-- Create updated trigger
CREATE TRIGGER trg_audit_scouting
    AFTER INSERT OR UPDATE ON scouting_reports  -- Changed: removed DELETE
    FOR EACH ROW
    EXECUTE FUNCTION log_scouting_changes();
```

---

## 9. Debugging Triggers

### Using RAISE NOTICE

Add debug output to your trigger functions:

```sql
CREATE OR REPLACE FUNCTION debug_trigger()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE NOTICE 'Trigger fired: % on %', TG_OP, TG_TABLE_NAME;
    RAISE NOTICE 'NEW.team_number: %', NEW.team_number;
    RAISE NOTICE 'NEW.report_type: %', NEW.report_type;

    RETURN NEW;
END;
$$;
```

View notices in:
- Supabase Dashboard → Database → Logs
- SQL Editor output

### Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| "trigger function returned null" | Forgot `RETURN NEW` | Add `RETURN NEW;` or `RETURN OLD;` |
| "record 'new' has no field" | Wrong column name | Check column spelling |
| "permission denied" | RLS blocking trigger | Use `SECURITY DEFINER` |
| "infinite recursion" | Trigger modifies same table triggering itself | Add condition to prevent loop |

### Preventing Infinite Loops

If a trigger updates the same table it's watching:

```sql
CREATE OR REPLACE FUNCTION safe_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Prevent infinite loop: only run if this isn't a recursive call
    IF NEW.total_fuel_scored IS DISTINCT FROM
       (COALESCE(NEW.auto_fuel_scored, 0) + COALESCE(NEW.tele_fuel_scored, 0)) THEN

        NEW.total_fuel_scored = COALESCE(NEW.auto_fuel_scored, 0)
                              + COALESCE(NEW.tele_fuel_scored, 0);
    END IF;

    RETURN NEW;
END;
$$;
```

---

## 10. Best Practices

### DO

| Practice | Why |
|----------|-----|
| Use meaningful trigger names | `trg_audit_scouting` > `trigger1` |
| Keep trigger functions focused | One function, one job |
| Use AFTER for logging/side effects | Data is guaranteed saved |
| Use BEFORE for validation/modification | Can reject or change data |
| Test triggers with sample data | Catch bugs before production |
| Document what triggers do | Future you will thank you |

### DON'T

| Anti-Pattern | Why It's Bad |
|--------------|--------------|
| Heavy computation in triggers | Slows every insert/update |
| Calling external APIs | Can timeout, fail, or slow down |
| Modifying many other tables | Hard to debug, unexpected side effects |
| Forgetting RETURN statement | Trigger silently fails |
| Triggering infinite loops | Database locks up |

### Performance Considerations

1. **Keep triggers fast** - They run on every affected row
2. **Avoid SELECT inside triggers** - Use NEW/OLD instead
3. **Disable triggers for bulk imports** - Re-enable after
4. **Index audit tables** - They grow quickly

### When NOT to Use Triggers

| Situation | Better Alternative |
|-----------|-------------------|
| Simple data filtering | Use a VIEW |
| Computed columns | Use a VIEW or generated column |
| Complex application logic | Keep in application code |
| External API calls | Use application code or background job |

---

## Summary

### Quick Reference

```sql
-- Create a trigger function
CREATE OR REPLACE FUNCTION my_function()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    -- Your code
    RETURN NEW;  -- or RETURN OLD for DELETE
END;
$$;

-- Attach trigger to table
CREATE TRIGGER my_trigger
    AFTER INSERT ON my_table
    FOR EACH ROW
    EXECUTE FUNCTION my_function();

-- List triggers
SELECT * FROM information_schema.triggers
WHERE event_object_table = 'my_table';

-- Drop trigger
DROP TRIGGER my_trigger ON my_table;
```

### Your Current Architecture

Your scouting app uses **views**, not triggers:

- `match_reports` - VIEW (auto-updates)
- `pit_reports` - VIEW (auto-updates)
- `teams` - VIEW (auto-updates)

**Views are the right choice** for your filtering and aggregation needs. Consider adding triggers in the future for:
- Audit logging
- Notifications
- Data validation beyond CHECK constraints

---

*See also: [UNDERSTANDING_DATABASE_VIEWS.md](./UNDERSTANDING_DATABASE_VIEWS.md) for how your views work.*
