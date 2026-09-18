# Designing the Season Database

**Replaces:** `DATABASE_SCHEMA_GUIDE.md`, `UNDERSTANDING_DATABASE_VIEWS.md`,
`SUPABASE_TRIGGER_GUIDE.md`, `SUPABASE_FUNCTIONS_GUIDE.md`, parts of
`UNIFYING_SCOUTING_REPORT.md`

How to design a scouting database for a game you have not seen yet. For the exact 2026
schema and copy-paste SQL, see [`../SUPABASE_2026_DB_INIT.md`](../SUPABASE_2026_DB_INIT.md).

---

## 1. The Shape That Worked

```
                    scouting_reports
                 ONE table. Every report.
              match reports + pit reports
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼
  match_reports      pit_reports           teams
     (VIEW)            (VIEW)              (VIEW)
  report_type=      report_type=       per-team rollup,
    'match'            'pit'           computed on read
```

**One base table, three views. No stored aggregates at all.** It held 1,594 reports
across five events without trouble. Start here in 2027.

### Why one table instead of separate match and pit tables

Because a scouting report is one submission from one person about one robot. Splitting
it means two insert paths, two sets of permissions, and a join every time you want
"everything we know about team 589."

The cost is columns that are empty for one report type. On a table this size that costs
nothing.

**Where it gets uncomfortable is around 60+ columns**, or when the two types stop having
anything in common. 2026 had 41 columns and it was fine. If 2027's game pushes you past
that, that's the signal to reconsider — not before.

---

## 2. Designing From the Question Backward

Before you write a single `CREATE TABLE`, answer this:

> **What will the strategy team need to know, at 4pm on Saturday, to decide who to
> pick?**

Design backward from that answer.

In 2026 the app collected 41 columns per report. The strategy team used about eight.
That is not wasted work — you cannot know in January which eight — but it is a reminder
that **more fields is not better scouting**. Every extra field is another thing a
15-year-old has to tap correctly while watching a match at speed.

### Field types, and what they cost the scout

| Kind | Example | Cost during a match |
|---|---|---|
| Counter | fuel scored | Low — a button, tapped repeatedly |
| Boolean | played defense | Very low — one tap, or not |
| Level + outcome | climb L1/L2/L3 × success/fail | Medium — think, then tap |
| Rating 1–5 | driver rating | Medium — a judgment call |
| Free text | comments | High — do this after the match, not during |

**Boolean pairs for attempt-and-outcome.** 2026 used `tele_climb_level2` and
`tele_climb_fail2`. Neither true means "never tried," which is genuinely different from
"tried and failed," and you need that distinction to compute an honest accuracy.

Keep counters non-nullable with `DEFAULT 0` and booleans `DEFAULT FALSE`. Then "did not
happen" and "not recorded" don't get confused, and your averages don't need
`COALESCE` everywhere.

---

## 3. Views

A view is a saved query that behaves like a table. It stores no data.

```sql
CREATE VIEW match_reports AS
SELECT id, submitter_username, team_number, match_number, /* … */
FROM scouting_reports
WHERE report_type = 'match';
```

Now `SELECT * FROM match_reports` runs that query. The app never writes
`WHERE report_type = 'match'` again, and it cannot forget to.

**Use a view when:**
- You keep writing the same `WHERE`
- You want to expose a subset of columns without exposing the rest
- Correctness matters more than read speed

**Things to know:**
- Views have no RLS of their own — they inherit it from the underlying table
- A simple single-table view is updatable; writes land in the base table
- Views recompute on every read. That is their virtue and their cost.

---

## 4. Aggregates: View or Table?

You need per-team rollups — matches scouted, average score, climb accuracy. Two ways:

| | **View** | **Trigger-maintained table** |
|---|---|---|
| Freshness | Always correct | Correct if the trigger covers every case |
| Read speed | Recomputes every time | Instant |
| Complexity | One query | A table, a function, and a trigger |
| Failure mode | Slow | **Silently wrong** |

**2026 used a view**, and it was the right call. The whole rollup — latest pit report
per team, match averages, climb accuracies, event counts — is one query over
`scouting_reports`, recomputed on read. It never went stale, never needed a refresh
job, and never had to be reconciled after someone deleted a bad report.

The shape is worth copying: a `pit_data` CTE using `ROW_NUMBER()` to pick the latest pit
report per `(regional_code, team_number)`, a `match_stats` CTE for the aggregates, and a
`FULL JOIN` between them so a team shows up with pit data, match data, or both. The
captured definition is in
[`../SUPABASE_2026_DB_INIT.md`](../SUPABASE_2026_DB_INIT.md), Script 3.

**Recommendation: start with a view, and probably stay there.** It cannot go stale.
Move to a stored table only when you can *measure* that the view is too slow — and when
you do, the trigger must fire on INSERT, UPDATE **and** DELETE, plus you need a
`refresh_all()` function for after bulk loads and data fixes. That is three ways to get
it wrong in exchange for read speed you may not need.

> **A caution about stored rollups, from the same codebase.** The triggers that *do*
> exist on `scouting_reports` are all `INSERT`-only — including one that awards a
> scouter a point per report. Delete a report and the point stays awarded. That is the
> failure mode a stored `teams` table would have had too.

---

## 5. Triggers

A trigger runs a function automatically when a table changes.

The example below is **hypothetical** — it is what a stored `teams` table *would*
need. The 2026 database has no such trigger, because `teams` is a view. Read it for
the mechanics of `NEW`/`OLD`/`TG_OP`, not as a description of the app.

```sql
CREATE OR REPLACE FUNCTION trigger_refresh_team()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM refresh_team_row(OLD.team_number, OLD.regional_code);
        RETURN OLD;
    END IF;
    PERFORM refresh_team_row(NEW.team_number, NEW.regional_code);
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_scouting_report_changed
    AFTER INSERT OR UPDATE OR DELETE ON scouting_reports
    FOR EACH ROW EXECUTE FUNCTION trigger_refresh_team();
```

- `NEW` — the row after the change. Null on DELETE.
- `OLD` — the row before. Null on INSERT.
- `TG_OP` — `'INSERT'`, `'UPDATE'` or `'DELETE'`.
- `BEFORE` can modify `NEW` or block the operation; `AFTER` reacts to a done deal.

**Trigger rules learned the hard way:**

1. **Cover every operation that can invalidate the result.** Usually all three.
2. **Handle the row moving.** If an edit changes `team_number`, the *old* team's rollup
   is now wrong too.
3. **Never let a trigger fail on valid input** — it rolls back the user's insert.
4. **Disable during bulk loads**, then rebuild once:
   ```sql
   ALTER TABLE scouting_reports DISABLE TRIGGER on_scouting_report_changed;
   -- load 1,594 rows
   ALTER TABLE scouting_reports ENABLE TRIGGER on_scouting_report_changed;
   SELECT refresh_all_teams();
   ```

**What 2026 actually used triggers for** — three, all on `scouting_reports`, all
`INSERT`-only:

| Trigger | Does |
|---|---|
| `on_scouting_report_insert` (BEFORE) | Overwrites `submitter_username` from the profile owning `submitted_id`, so the stored name always matches the account |
| `on_match_report_inserted` (AFTER) | Adds 1 to the scouter's `points` |
| `trigger_sync_comment` (AFTER) | Copies a non-empty `match_comments` into the `comments` table |

That third one explains something confusing: `comments` has **804 rows** while
`robot_comments` has 46. `comments` is fed automatically from every match report that
has a comment; `robot_comments` is hand-entered driver notes.

The other big use for triggers: creating a `profiles` row automatically when someone
signs up. See [AUTH_AND_SECURITY.md](./AUTH_AND_SECURITY.md).

---

## 6. Functions and RPCs

A function you can call from the app with `supabase.rpc('name', { args })`.

Use one when an operation must be **atomic** or **trusted**. Placing a wager is the
textbook case: check the balance, insert the wager, deduct the points. As three separate
client calls, a dropped connection between them leaves the user charged for nothing.

```sql
CREATE OR REPLACE FUNCTION place_wager(p_user_id UUID, p_amount INTEGER /* … */)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER            -- runs with the definer's rights, bypassing RLS
SET search_path = public    -- ALWAYS set this on SECURITY DEFINER functions
AS $$
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN RETURN 'not_authorized'; END IF;
    -- … balance check, insert, deduct, all in one transaction …
END;
$$;
```

> ### The rule worth carrying into every project
>
> **Never let the client decide something the server acts on.**
>
> The 2026 `place_wager` took the payout multiplier as a parameter and trusted it. The
> multiplier was computed on the phone. Anyone with the app's key — which ships inside
> the app — could have sent any number.
>
> It was a points game, so the stakes were zero. The principle is not zero. **If a value
> determines an outcome, compute it on the server.**

Two more rules for `SECURITY DEFINER`:
- Always `SET search_path = public`, or a caller can hijack which tables you touch
- Check the caller's permission *inside* the function — RLS is not protecting you there

---

## 7. Indexes

Index the columns you filter and sort on:

```sql
CREATE INDEX idx_scouting_team_regional ON scouting_reports (team_number, regional_code);
CREATE INDEX idx_scouting_report_type   ON scouting_reports (report_type);
```

Column order matters: this index helps `WHERE team_number = 589`, and it helps
`WHERE team_number = 589 AND regional_code = '2027caven'`. It does **not** help
`WHERE regional_code = '2027caven'` alone.

Don't over-index. Each one costs a little on every write. At scouting-app scale a
handful is plenty. `EXPLAIN ANALYZE SELECT …` tells you whether yours is being used.

---

## 8. Keys and Constraints

Let the database enforce what must be true. Every check here is one your app cannot
forget:

```sql
report_type  TEXT NOT NULL CHECK (report_type IN ('pit','match')),
driver_rating INTEGER CHECK (driver_rating BETWEEN 1 AND 5),
submitted_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
PRIMARY KEY (team_number, regional_code)
```

> **Get the primary key right.** The 2026 guide specified
> `team_number INTEGER PRIMARY KEY` for the `teams` table. That says a team can exist at
> exactly one event. In the real data, **33 teams appeared at two or more events** —
> team 589 at six. The shipped schema used the composite key
> `(team_number, regional_code)`.
>
> When you design a table, ask out loud: *what combination of columns uniquely
> identifies one row?* Then write that down as the key.

---

## 9. Naming

Boring rules, real consequences:

- `snake_case` everywhere, and be consistent about it
- Same concept, same name, every table

The 2026 database ended up with two comment tables built by two people at two times:

| `robot_comments` | `comments` |
|---|---|
| `team_number` | `team_num` |
| `submitter_username` | `commenter` |
| `submitted_at` | `created_at` |

Both work. Together they mean nobody can write a query from memory.

**And avoid names that lie.** `avg_auto_fuel` in the 2026 schema includes *passed* fuel;
`avg_total_fuel_scored` does not. Two similar names, two different measurements, both
used by the app. Nobody noticed until we recomputed them from raw data in August.

---

## 10. Test Data

Decide on day one how you will keep test data out of your real numbers.

The 2026 database ended the season with a `Scrimmage` regional, scouters named `test`
and `scout`, and 88 Demo-mode reports interleaved with competition data. Nothing broke —
the regional code partitioned it — but "how many reports did we collect" has no clean
answer.

**Pick one:**

| Approach | Cost | Risk |
|---|---|---|
| `is_test BOOLEAN DEFAULT false` on every table | Every production query must filter it | Someone forgets the filter |
| A separate Supabase project for testing | Two schemas to keep in sync | Someone tests against production |

Either is fine. **Having neither is what produces the mess.**

---

## 11. Migrating Mid-Season

You will change the schema during the season. That's normal. Do it additively:

```sql
-- ✅ Safe: old app versions keep working
ALTER TABLE scouting_reports ADD COLUMN shooter_type TEXT;

-- ⚠️ Breaks every phone still on the old build
ALTER TABLE scouting_reports DROP COLUMN old_field;
ALTER TABLE scouting_reports RENAME COLUMN a TO b;
```

**Phones do not update in lockstep.** Someone at an event is always running last week's
build. Add columns freely; only remove one after every device has updated — which
realistically means the offseason.

**Save every migration as a `.sql` file in the repo.** The 2026 schema evolved through
the dashboard, so there is no record of how it got from January to April. That is why
rebuilding it required reverse-engineering the formulas from exported data.

---

## 12. Checklist for the 2027 Schema

- [ ] `scouting_reports` with the 2027 scoring fields
- [ ] `match_reports` and `pit_reports` views
- [ ] `teams` rollup — **a view**, as in 2026; a table only if measurably too slow
- [ ] If you do use a table: trigger on INSERT **and** UPDATE **and** DELETE, plus a
      `refresh_all()` function for bulk loads
- [ ] `profiles` + a trigger to create rows on signup
- [ ] Indexes on `(team_number, regional_code)` and `report_type`
- [ ] Constraints: `NOT NULL`, `CHECK`, real foreign keys, correct primary key
- [ ] A test-data strategy, chosen and written down
- [ ] RLS on every table — [AUTH_AND_SECURITY.md](./AUTH_AND_SECURITY.md)
- [ ] Types generated from the schema, not hand-written in four files
- [ ] Every migration committed as a `.sql` file
