# Suggested Improvements for the 2027 Season

**Audit date:** August 30, 2026
**Audited:** `main` branch, production code as shipped (v2.1.1, iOS build 8 / Android versionCode 51)
**Scope:** 15,721 lines of TypeScript across 37 files in `Frontend/`

---

## How to Use This Document

This is **not** a guide. It's a punch list. Each item has four parts:

| Part | What it is |
|---|---|
| **Where** | The exact file and line so you can go look at it |
| **What's wrong** | The problem, stated plainly |
| **Recommendation** | What to do about it |
| **Prompt to get started** | Copy-paste this into Claude Code to begin |

Work top-down. P0 items are real defects in shipped code. P1 items are things that
are hardcoded to the 2026 game and **will** break when the 2027 game is announced on
January 1. P2 is speed. P3 is cleanup.

**Before you start any item:** make a branch. You all got very good at this last
season — keep doing it.

---

## First, What Went Right

Read this part. It matters, because a list of 38 problems out of 15,000 lines of
shipped, app-store-approved code is a *good* result, and you should know which of
your instincts to keep.

- **The TypeScript compiles clean under `strict: true`.** Zero errors. That is rare
  and it is not an accident.
- **ESLint reports 5 warnings and 0 errors** across the whole codebase.
- **Zero duplicate match reports** in 1,346 submitted reports — enforced by a
  `UNIQUE (regional_code, team_number, match_number, report_type)` constraint in the
  database. The check in `Pregame.tsx` is a friendly error message in front of it. Good
  layering: the app explains, the database guarantees.
- **Zero reports with a missing scouter name.** Your submission validation held.
- **The server-side aggregation is correct.** We recomputed `teams.matches_scouted`
  and `teams.avg_driver_rating` from the raw 1,594 reports for every team at
  `2026caasv` and got an exact match on all 34 teams — including correctly excluding
  pit reports from match averages. The database layer is genuinely solid.
- **The context-based scouting flow** (Pregame → Auto → Tele → Post) was the right
  architecture, and it survived a full season.
- **Views instead of denormalized tables** (`match_reports` and `pit_reports` over
  `scouting_reports`) was the right call and it still is.

The problems below are almost all in one of three buckets: things hardcoded to the
2026 game, copy-paste that never got factored out, and features that were
half-removed instead of fully removed. Those are the normal scars of a season under
deadline.

---

## Table of Contents

**[P0 — Real defects](#p0--real-defects)**
1. [`Post.tsx` re-reads storage on every single render](#1-posttsx-re-reads-storage-on-every-single-render)
2. [The `match_locks` table does not exist](#2-the-match_locks-table-does-not-exist)
3. [Pit reports inherit the whole match report](#3-pit-reports-inherit-the-whole-match-report)
4. [Total Score Prediction bolds the wrong alliance](#4-total-score-prediction-bolds-the-wrong-alliance)
5. [Live API keys are committed to git](#5-live-api-keys-are-committed-to-git)

6. [The database rejects every 2027 event code](#6-the-database-rejects-every-2027-event-code)
7. [Anyone with the app's key can rewrite any report](#7-anyone-with-the-apps-key-can-rewrite-any-report)

**[P1 — 2027 rollover blockers](#p1--2027-rollover-blockers)**

8. [The competition list is a hardcoded if/else chain](#8-the-competition-list-is-a-hardcoded-ifelse-chain)
9. [`INTERNAL_REGIONALS` is a hardcoded 2026 array](#9-internal_regionals-is-a-hardcoded-2026-array)
10. [The TBA avatar year is hardcoded in five places](#10-the-tba-avatar-year-is-hardcoded-in-five-places)
11. [The Supabase project ID is hardcoded in a storage key](#11-the-supabase-project-id-is-hardcoded-in-a-storage-key)
12. [Two competing `app.json` / `eas.json` pairs](#12-two-competing-appjson--easjson-pairs)
13. [Game-specific field names are baked into the schema](#13-game-specific-field-names-are-baked-into-the-schema)

**[P2 — Efficiency](#p2--efficiency)**

14. [The same `teams` query runs twice in a row](#14-the-same-teams-query-runs-twice-in-a-row)
15. [No caching on Blue Alliance responses](#15-no-caching-on-blue-alliance-responses)
16. [Robot photos upload one at a time](#16-robot-photos-upload-one-at-a-time)
17. [`select('*')` in 14 places](#17-select-in-14-places)
18. [Fonts are loaded six separate times](#18-fonts-are-loaded-six-separate-times)
19. [The wager panel polls every 10 seconds, forever](#19-the-wager-panel-polls-every-10-seconds-forever)
20. [Reports are joined to profiles by lowercased username](#20-reports-are-joined-to-profiles-by-lowercased-username)
21. [Every cold start is padded with 2.5 seconds of splash](#21-every-cold-start-is-padded-with-25-seconds-of-splash)

**[P3 — Dead code and cleanup](#p3--dead-code-and-cleanup)**

22. [Two back buttons that are the same back button](#22-two-back-buttons-that-are-the-same-back-button)
23. [Unused dependencies](#23-unused-dependencies)
24. [Broken npm scripts](#24-broken-npm-scripts)
25. [A second, conflicting `package.json` at the repo root](#25-a-second-conflicting-packagejson-at-the-repo-root)
26. [Write-only state and unread variables](#26-write-only-state-and-unread-variables)
27. [A search box with no search box](#27-a-search-box-with-no-search-box)
28. [The counter buttons are copy-pasted six times](#28-the-counter-buttons-are-copy-pasted-six-times)
29. [`Post.tsx` keeps every answer twice](#29-posttsx-keeps-every-answer-twice)
30. [`loadStreage`](#30-loadstreage)
31. [Magic AsyncStorage key strings](#31-magic-asyncstorage-key-strings)
32. [Two tables for comments](#32-two-tables-for-comments)
33. [There are no tests](#33-there-are-no-tests)
34. [ESLint isn't checking hook dependencies](#34-eslint-isnt-checking-hook-dependencies)
35. [The wager multiplier is calculated on the phone](#35-the-wager-multiplier-is-calculated-on-the-phone)
36. [Push token registration fails silently](#36-push-token-registration-fails-silently)
37. [`predictedNotAuto` is inverted twice](#37-predictednotauto-is-inverted-twice)
38. [Duplicate lock logic in WagerPanel](#38-duplicate-lock-logic-in-wagerpanel)
39. [Test data in the production database](#39-test-data-in-the-production-database)
40. [`app/` contains files that aren't screens](#40-app-contains-files-that-arent-screens)
41. [The wager cron job is disabled, and used to run every minute](#41-the-wager-cron-job-is-disabled-and-used-to-run-every-minute)

---
---

# P0 — Real defects

These are bugs in code that shipped. Fix these first.

---

## 1. `Post.tsx` re-reads storage on every single render

**Where:** `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Post.tsx:110-112`

**What's wrong:**

```tsx
useEffect(() => {
  loadStreage();
})          // <-- no dependency array
```

A `useEffect` with no second argument runs after **every** render. `loadStreage()`
does six `AsyncStorage.getItem` calls and then calls six `setState` functions. Each
of those setStates can trigger another render, which fires the effect again, which
does six more disk reads.

It settles down (React bails out when a setState value is unchanged), but it means
that every keystroke in the match-comments box kicks off six asynchronous disk reads.
On the post-game screen. During a match. On a phone that is also uploading.

This is the only `useEffect` in the entire codebase missing its dependency array — we
checked all of them programmatically. Every other one is correct.

**Recommendation:** Change it to `useEffect(() => { loadStreage(); }, [])` so it runs
once on mount. If you need it to re-run when the screen regains focus (which is what
`Auto.tsx` correctly does), use `useFocusEffect(useCallback(() => { loadStreage(); }, []))`
instead — copy the pattern from `Auto.tsx:76-80`.

**Prompt to get started:**
> In `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Post.tsx`, the useEffect at line 110 has no dependency array, so `loadStreage()` runs on every render and performs six AsyncStorage reads each time. Compare it to how `Auto.tsx` uses `useFocusEffect` for the same job. Explain the difference between the two approaches, then fix `Post.tsx` to match the correct pattern. Don't change anything else.

---

## 2. The `match_locks` table does not exist

**Where:** `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Post.tsx:174-180`
and `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame.tsx:459-467`

**What's wrong:** After a successful submission, `Post.tsx` does this:

```tsx
// 🔓 Delete the lock after successful submission
await supabase
  .from('match_locks')
  .delete()
  .eq('team_number', scoutingReport.team_number)
  ...
```

We queried the live database. **`match_locks` returns HTTP 404 — the table doesn't
exist.** It is referenced exactly once in the whole codebase, and only to delete from
it. There is no code anywhere that ever creates a row in it.

The Supabase client returns errors in the `{ error }` field rather than throwing, and
this call ignores the return value entirely, so every submission all season quietly
failed this step and nobody noticed.

Meanwhile, the table that *is* real — `in_progress_reports` — gets a row inserted in
`Pregame.tsx` when a scout starts a report, and **is never deleted from anywhere**.

The evidence is sitting in the database: `in_progress_reports` currently holds
**111 orphaned rows**, one for roughly every report that was ever started.

Someone renamed this feature partway through the season and only half the rename
landed.

**Recommendation:** Decide which one you want, then commit to it. Either:

- Point the cleanup at `in_progress_reports` (the table that exists), and check the
  returned `error` instead of ignoring it; or
- Delete the whole block, and add a scheduled Supabase function that clears
  `in_progress_reports` rows older than a few hours.

Either way, **check the error.** Every Supabase call that you `await` without looking
at `.error` is a place where a failure becomes invisible.

**Prompt to get started:**
> In our Supabase database, the table `match_locks` does not exist, but `Post.tsx:174` tries to delete from it after every submission, and the error is ignored. Meanwhile `Pregame.tsx:459` inserts into `in_progress_reports` and nothing ever deletes those rows — we have 111 orphans. Help me understand what this feature was supposed to do, then propose two options: (a) fix the cleanup to target `in_progress_reports` with proper error handling, or (b) remove the client-side cleanup and write a scheduled Supabase function instead. Show me the tradeoffs before we pick one.

---

## 3. Pit reports inherit the whole match report

**Where:** `Frontend/app/(login)/(regional)/(Scouting)/PitScouting.tsx:528-536`

**What's wrong:**

```tsx
const { error } = await supabase
  .from('scouting_reports')
  .insert({
      ...scoutingReport,   // <-- the ENTIRE shared context object
      ...reportData,
      submitted_id: user?.id
  })
```

`scoutingReport` is the shared context from `_ScoutingReportContext.tsx`. It holds
all 38 fields — every match counter, the match number, the starting position — and it
is **not reset between screens**. Spreading it into a pit report drags along whatever
match data happens to be sitting in memory.

We checked the real data. Of the 248 pit reports collected in 2026:

- **14 carry non-zero `auto_fuel_scored`** — leftover match counters on a pit report
- `match_number` on pit rows contains junk: `0`, `null`, `4`, `6`, `64`, `68`, `123`
- `driver_rating` is hardcoded to `1` on every pit report (line 519)

**The good news, and this is important:** we recomputed the `teams` aggregates from
the raw reports and the server-side aggregation *correctly* filters by `report_type`.
Your leaderboards and team averages were never wrong. This is dirty rows, not wrong
answers.

**Recommendation:** Build the pit report from an explicit object literal instead of
spreading the match context. Don't send fields a pit report doesn't have. Consider
calling `resetScoutingReport()` when entering the pit scouting flow — it already
exists in the context and is never called.

**Prompt to get started:**
> In `Frontend/app/(login)/(regional)/(Scouting)/PitScouting.tsx` around line 528, we insert a pit report by spreading the entire shared `scoutingReport` context, which drags leftover match data into pit rows. 14 of our 248 pit reports have stray match counters and junk match numbers because of this. Refactor the insert to build an explicit object with only the fields a pit report actually needs. Also, `resetScoutingReport()` exists in `_ScoutingReportContext.tsx` but is never called anywhere — show me where it should be called.

---

## 4. Total Score Prediction bolds the wrong alliance

**Where:** `Frontend/app/(login)/home.tsx:1360-1387`

**What's wrong:** The "Total Score Prediction" block displays `tele + auto` for both
alliances, but decides which one to bold using **teleop only**:

```tsx
{blueAllianceTeleAverage+blueAllianceAutoAverage === redAllianceTeleAverage+redAllianceAutoAverage ? (
  ... tie ...
) : blueAllianceTeleAverage < redAllianceTeleAverage ? (   // <-- auto is missing here
```

Any match where one alliance is stronger in auto and the other is stronger in teleop
displays the correct numbers with the **wrong** one highlighted as the predicted
winner. The Teleop block directly above it (line 1336) uses the same comparison, and
there it is correct — this is a copy-paste that didn't get updated.

**Recommendation:** Compare the same quantity you display. Pull the totals into two
named variables above the JSX and compare those.

**Prompt to get started:**
> In `Frontend/app/(login)/home.tsx`, the "Total Score Prediction" block at line 1360 displays `tele + auto` totals but decides which alliance to bold using only `blueAllianceTeleAverage < redAllianceTeleAverage`, ignoring auto. Fix it to compare the same totals it displays. While you're there, extract `blueTotal` and `redTotal` into named constants above the JSX so this can't drift again.

---

## 5. Live API keys are committed to git

**Where:** `Frontend/.env.local` and `Frontend/credentials.json` — both tracked in git

**What's wrong:** `Frontend/.gitignore` correctly lists `.env.local`, but the file was
committed *before* that rule was added, and `.gitignore` does not untrack a file that
is already tracked. It contains:

- A live **Blue Alliance API key**
- The Supabase **anon JWT**

`Frontend/credentials.json` is also tracked and contains the Apple Team ID, App Store
Connect key ID, and issuer ID.

The repo is private, which limits the blast radius — but it is about to be shared with
more people as part of the account handover, and these keys are in the git *history*,
so simply deleting the files does not remove them.

> ### STATUS, August 2026
>
> **Deferred to the 2027 offseason by decision, not oversight.** Rotating the TBA key
> breaks the shipped v2.1.1 app until a new build reaches every device, so it is not
> something to do between seasons of active use. The repo is private, which bounds the
> exposure.
>
> **Do it as part of the 2027 rollover**, before the first build of the new season —
> that is the moment when a forced app update costs nothing. It is on the December list
> in [SEASON_ROLLOVER_CHECKLIST.md](./SEASON_ROLLOVER_CHECKLIST.md).

**Recommendation — this one is a mentor task, not a student task:**

1. Rotate the TBA key at <https://www.thebluealliance.com/account>. **Note:** the
   current key is compiled into the shipped app, so rotating it breaks v2.1.1 until a
   new build ships. Do this during the offseason, not at an event.
2. `git rm --cached Frontend/.env.local Frontend/credentials.json`
3. Confirm both are matched by `.gitignore`, then commit.
4. The anon/publishable key is *designed* to be public and is protected by RLS — it
   does not need rotating, but the RLS policies protecting it do need a review.

**Prompt to get started (for the mentor, after rotating the key):**
> `Frontend/.env.local` and `Frontend/credentials.json` are tracked in git and contain a TBA API key and Apple credentials. I have already rotated the TBA key. Untrack both files without deleting them from my working directory, verify `.gitignore` covers them, and tell me exactly what remains exposed in git history so I can decide whether history rewriting is worth it.

---

## 6. The database rejects every 2027 event code

**Where:** `scouting_reports`, constraint `regional_code_check` — **not in any source file**

**What's wrong:**

```sql
CONSTRAINT regional_code_check CHECK (regional_code = ANY (ARRAY[
    '2026caasv', '2026caven', '2026cascmp', '2026cmptx', '2026cur', 'Demo', 'Scrimmage']))
```

The list of permitted events is hardcoded **in the database**. On January 1, every
insert carrying a 2027 event code is rejected by Postgres before the app is involved.
The scout sees a generic submission failure.

This is the nastiest item in this document, because **nothing in the TypeScript
mentions it**. You can grep the entire frontend and never find it. It was discovered by
dumping the live schema in August 2026.

It also means adding a late event mid-season needs a database migration, not just an app
update — which is a second, independent copy of the problem in item 8's `EVENTS` array.

> ### STATUS, August 2026
>
> **Assigned to the students as a 2027 task.** It is a good one to own: the failure is
> invisible from the app code, the diagnosis requires reading the database rather than
> the TypeScript, and the fix is a real design decision rather than a rename.
>
> **It must be done before the first 2027 event or no report can be submitted at all.**
> Whoever takes it should read the constraint in
> [`../../TestData/2026/schema_2026_public.sql`](../../TestData/2026/schema_2026_public.sql)
> first.

**Recommendation:** replace the CHECK with a foreign key to an `events` table, so adding
an event is an INSERT rather than a schema change. If you keep the constraint, put it in
a committed migration file so it is visible in the repo.

```sql
ALTER TABLE scouting_reports DROP CONSTRAINT regional_code_check;
ALTER TABLE scouting_reports ADD CONSTRAINT regional_code_check
    CHECK (regional_code = ANY (ARRAY['2027caasv','2027caven','Demo','Scrimmage']));
```

**Prompt to get started:**
> Our Supabase `scouting_reports` table has a CHECK constraint `regional_code_check` that hardcodes the 2026 event codes, so no 2027 event can be inserted until it is changed. It is not referenced anywhere in our TypeScript. Read `../../TestData/2026/schema_2026_public.sql` for the current definition, then show me two options: (a) update the constraint for 2027, (b) replace it with a foreign key to a new `events` table that also feeds the login dropdown. Include the migration SQL for whichever you recommend, and explain how to keep this from being invisible next time.

---

## 7. Anyone with the app's key can rewrite any report

> ### ✅ STATUS: FIXED — applied to production 2026-08-30
>
> This was the only item in this document that was an **active exposure** rather than a
> 2027 problem. It is closed. The write-up is kept in full because the mistake is an
> easy one to repeat, and because the verification method is worth learning.

**Where:** `scouting_reports`, RLS policy `"Allow updates for service role"`

### What's wrong

Despite the name, this policy is granted to `public` — which includes anonymous
requests using the publishable key that ships inside the app:

```
policy   Allow updates for service role
cmd      UPDATE
roles    {public}
USING    true
CHECK    true
```

`USING (true) WITH CHECK (true)` for `public` means **any UPDATE on any row is allowed,
by anyone**, without signing in. The name suggests the author believed it applied only
to the service role. It does not — the service role **bypasses RLS entirely** and never
needed a policy at all.

The `anon` role also holds the table-level `UPDATE` grant, so nothing else stands in
the way:

```
GRANTS on scouting_reports
  anon           DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
```

### How we confirmed it, without touching any data

A permissive policy is harmless if the role lacks the grant, so we tested rather than
assumed. The probe sets `regional_code` to a value the `regional_code_check` constraint
forbids. The constraint aborts the write either way, so **no row is ever modified** —
but the error code tells you which layer stopped it:

| Response | Meaning |
|---|---|
| `42501` / HTTP 403 | RLS refused the write. Safe. |
| `23514` / HTTP 400 | RLS **allowed** it; only the CHECK constraint stopped it. Exposed. |

```bash
curl -s -X PATCH "https://<ref>.supabase.co/rest/v1/scouting_reports?id=eq.985"   -H "apikey: <publishable>" -H "Authorization: Bearer <publishable>"   -H "Content-Type: application/json" -d '{"regional_code":"ZZZ_RLS_PROBE"}'
```

Run on 2026-08-30 it returned:

```json
{"code":"23514","message":"new row for relation \"scouting_reports\" violates check constraint \"regional_code_check\""}
```

**`23514`. RLS let it through.** The same probe against the `pit_reports` view gave the
same result — the view writes to the same base table, so it is not a separate hole, but
it is a second route to the same one. The target row was verified unchanged afterwards.

Any value that satisfies the CHECK constraints would have been written. That includes
every scoring number, every comment, and the scouter's name on any of the 1,594 reports.

### The Fix

`../../TestData/fix_rls_update_policy.mjs` drops the bad policy and replaces it with one that
matches what the app actually needs. The only client-side update path is
`updatePitReport()`, called from the pit-report edit button in `RobotData.tsx` — and
that button is already gated behind `isMentor` in the UI. So the policy simply enforces
in the database what the interface already assumes:

```sql
DROP POLICY "Allow updates for service role" ON public.scouting_reports;

CREATE POLICY "mentors can update reports" ON public.scouting_reports
    FOR UPDATE TO authenticated
    USING      (COALESCE(auth.jwt() -> 'app_metadata' -> 'roles', '[]'::jsonb) ? 'mentor')
    WITH CHECK (COALESCE(auth.jwt() -> 'app_metadata' -> 'roles', '[]'::jsonb) ? 'mentor');
```

**Applied 2026-08-30** with:

```bash
cd TestData
npm install --no-save pg                                    # once
SUPABASE_DB_PASSWORD='...' node fix_rls_update_policy.mjs --dry-run
SUPABASE_DB_PASSWORD='...' node fix_rls_update_policy.mjs --apply
```

`--dry-run` runs the whole change inside a transaction and rolls back, printing the
before and after policy lists. Neither mode touches scouting data — only policies.

The run also confirmed something worth knowing: all three views report
`security_invoker=on`, so writes through `pit_reports` are evaluated with the caller's
privileges and obey base-table RLS. Had they been `off`, the view would have executed
as its owner and this fix would not have covered that route.

### Verifying it — and a trap in how RLS refuses

**Do not expect a 403.** We originally wrote that down, and it was wrong.

A restrictive `USING` clause makes non-matching rows **invisible** to the UPDATE. The
statement then affects zero rows and **succeeds silently**. `42501` only appears when
`WITH CHECK` rejects a row you were already permitted to touch. So:

| Attempt | Before the fix | After the fix |
|---|---|---|
| Anonymous PATCH | Row is updated | **Zero rows affected** |
| With `Prefer: return=representation` | `[{...}]` — the modified row | **`[]`** |
| HTTP status | 200 / 204 | 200 / 204 — *unchanged* |

**The status code does not move. The empty result set is the refusal.** Ask for the
rows back, or you cannot tell success from silent no-op:

```bash
curl -s -i -X PATCH "https://<ref>.supabase.co/rest/v1/scouting_reports?id=eq.985"   -H "apikey: <publishable>" -H "Authorization: Bearer <publishable>"   -H "Content-Type: application/json" -H "Prefer: return=representation"   -d '{"pit_comments":"rls probe"}'
```

Then prove the empty result came from RLS and not from a missing row, by reading it
back — a `SELECT` still returns it, because the read policy is unchanged:

```bash
curl -s "https://<ref>.supabase.co/rest/v1/scouting_reports?id=eq.985&select=id,pit_comments"   -H "apikey: <publishable>" -H "Authorization: Bearer <publishable>"
```

**Results on 2026-08-30, after applying:**

```
anonymous PATCH  (base table)   -> []   row unchanged
anonymous PATCH  (pit_reports)  -> []   row unchanged
anonymous DELETE                -> []   row unchanged
anonymous SELECT                -> [{"id":985,"pit_comments":"testing usernames"}]
scouting_reports GET            -> 200
teams GET                       -> 200
```

Writes refused, reads intact.

### Closed out — the real workflow was never on this path

The obvious worry with narrowing an UPDATE policy is breaking a legitimate edit. It
does not apply here, for a reason worth writing down:

**Mentors do not edit submitted reports. A bad report is deleted and re-scouted** — and
even that is rare. That workflow uses two policies, and the fix touched **neither**:

| Step | Policy | Changed? |
|---|---|---|
| Mentor deletes the bad report | `Allow mentors to delete scouting reports` — DELETE, `authenticated`, mentor-only | ❌ untouched |
| Scout resubmits | `Scouts and mentors can insert2` — INSERT, `authenticated` | ❌ untouched |

The fix ran exactly two statements: `DROP POLICY` on the old UPDATE policy and
`CREATE POLICY ... FOR UPDATE`. Nothing else on the table was modified — the count went
from five policies to five.

Verified from the outside after the fix: an anonymous DELETE returns `[]` and the row
survives, so the mentor-only delete rule is intact and still enforced.

**The pit-report edit button in `RobotData.tsx` is therefore untested against the new
policy, and that is a deliberate, accepted risk.** If someone tries to use it in 2027
and it fails, the fix is a one-line policy change — the mentor role check is already
written, it just has never been exercised. Do not let that unknown talk you into
re-widening the policy.

### Two related things the fix deliberately leaves alone

**The `anon` role holds `INSERT`, `DELETE`, `TRUNCATE` and `UPDATE` grants** on every
public table. That is Supabase's default for tables created through the dashboard, not
something the team did. RLS is what actually gates those, and `TRUNCATE` is not
reachable through PostgREST at all. Revoking the write grants from `anon` would be
sound defence-in-depth — but it is a wider change than closing this hole, so it belongs
in a deliberate hardening pass with a full app test after it, not in a same-day fix.

**The other tables were checked and are fine.** `profiles` allows UPDATE only to the
row's owner or a mentor. `push_tokens` restricts writes to `auth.uid() = user_id`.
`point_wagers` has no INSERT policy at all — writes go exclusively through the
`place_wager` function. This policy was the outlier.

### The lesson worth keeping

**A policy's name is a comment. It enforces nothing.** "Allow updates for service role"
described an intention that the SQL underneath contradicted, and it sat in production
for a season because nobody read past the name.

When you write RLS, say the role out loud — `TO authenticated`, not the default
`TO public` — and write a test that proves the policy refuses what it should refuse. A
policy nobody has attacked is a policy nobody has tested.

**Prompt to get started:**
> Read `../../TestData/fix_rls_update_policy.mjs` and explain, line by line, what the old policy allowed and why `TO public` with `USING (true)` is dangerous when the anon key ships inside a mobile app. Then explain why the service role never needed a policy in the first place. Finally, go through every remaining policy in `../../TestData/2026/schema_2026_public.sql` and tell me which ones use the default `TO public` where they should name a role.

---
---

# P1 — 2027 rollover blockers

The 2027 game is announced January 1. These are the things that are welded to the
2026 game and will not survive contact with it. **Do these in December**, before
kickoff, so that on January 1 you are writing game logic and not hunting for
hardcoded strings.

---

## 8. The competition list is a hardcoded if/else chain

**Where:** `Frontend/app/index.tsx:33` and `:59-79`

**What's wrong:** The login screen has a human-readable list of competitions in one
place and a mapping to event codes in another:

```tsx
const secondOptions: string[] = [ 'FIRST Championship Curie Division',
  'Socal District Championship','Ventura District Competition',
  'Aerospace District Competition',];
```

```tsx
if (value === "FIRST Championship Curie Division") { setRegional('2026cur') }
else if (value === "Socal District Championship")  { setRegional('2026cascmp') }
else if (value === "Aerospace District Competition") { setRegional('2026caasv') }
else if (value === "Ventura District Competition") { setRegional('2026caven') }
// else if (value === "San Francisco") { setRegional('2026casnf') }
// else if (value === "East Bay") { setRegional('2026caetb') }
// else if (value === "Demo") { setRegional('Demo') }
```

Two lists that have to be edited in lockstep, plus three commented-out branches
including the **Demo** option — which means the entire Demo mode that `home.tsx`,
`Leaderboard.tsx` and `Pregame.tsx` all have special handling for is currently
unreachable from the login screen.

**Recommendation:** One array of objects, in one file:

```ts
export const EVENTS = [
  { code: '2027cur',    label: 'FIRST Championship Curie Division' },
  { code: '2027cascmp', label: 'Socal District Championship' },
  { code: 'Demo',       label: 'Demo Mode' },
];
```

Then the dropdown maps over it and the handler is `setRegional(event.code)`. Next
season is a one-file edit. Better still, put the list in a Supabase table so you can
add an event mid-season without shipping a build — that would have saved you a release
last year.

**Prompt to get started:**
> `Frontend/app/index.tsx` has the competition list split across two places: a `secondOptions` string array at line 33 and an if/else chain at line 59 that maps those labels to 2026 event codes. Three options are commented out, including Demo mode. Refactor this into a single exported array of `{ code, label }` objects in a new `Frontend/data/events.ts`, update the dropdown to map over it, and re-enable the Demo option. Then show me what it would take to load this list from Supabase instead so we don't need an app release to add an event.

---

## 9. `INTERNAL_REGIONALS` is a hardcoded 2026 array

**Where:** `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame.tsx:399`

```tsx
const INTERNAL_REGIONALS = ['Demo', '2026caven', '2026caasv', '2026cacmp', '2026cascmp', '2026cur'];
```

This gates who is allowed to submit where — 589 scouts can only submit to internal
events, public scouts can only submit to external ones. On January 1 every code in
this array becomes wrong, and the failure mode is that **589 scouts cannot submit
reports at all** until someone finds this line.

Note it also lists `2026cacmp`, which does not appear in the login dropdown, and is
declared *inside* the `nextButton` function so it is rebuilt on every call.

**Recommendation:** Move it next to the `EVENTS` array from item 8 — make it a flag on
each event (`{ code, label, internal: true }`) so there's exactly one list of events in
the codebase.

**Prompt to get started:**
> `Pregame.tsx:399` has a hardcoded `INTERNAL_REGIONALS` array of 2026 event codes that controls who can submit reports where. Combine it with the events refactor from `Frontend/data/events.ts` by adding an `internal: boolean` flag to each event, and update `nextButton` to use it. Explain what breaks at kickoff if we don't do this.

---

## 10. The TBA avatar year is hardcoded in five places

**Where:**

- `Frontend/app/(login)/home.tsx:855` and `:1245`
- `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame.tsx:270`
- `Frontend/app/(login)/(regional)/(Scouting)/PitScouting.tsx:291`
- `Frontend/components/StatsAccordion.tsx:136`

```tsx
`https://www.thebluealliance.com/avatar/2026/frc${team.team_number}.png`
```

In 2027 all five return 404 and every team avatar silently falls back to the FIRST
icon. Not fatal, but it looks broken and it's five separate edits to fix.

**Recommendation:** Add `SEASON_YEAR` to `Frontend/data/events.ts` and a helper
`teamAvatarUrl(teamNumber)` in `tbaService.ts`. One constant, one function, five call
sites replaced.

**Prompt to get started:**
> The Blue Alliance avatar URL has the year 2026 hardcoded in five files: `home.tsx` (lines 855 and 1245), `Pregame.tsx:270`, `PitScouting.tsx:291`, and `StatsAccordion.tsx:136`. Add a `SEASON_YEAR` constant and a `teamAvatarUrl(teamNumber)` helper to `Frontend/data/tbaService.ts`, then replace all five call sites. Search the codebase for any other hardcoded "2026" I might have missed.

---

## 11. The Supabase project ID is hardcoded in a storage key

**Where:** `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame.tsx:440`
and `.../Post.tsx:67`

```tsx
const keys = await AsyncStorage.getAllKeys();
for (const a of keys) {
    if (!(a === 'sb-zrgralboiwmbunmsrehz-auth-token' || a === 'app_cache_data'))
        await AsyncStorage.removeItem(a);
}
```

This wipes all local storage *except* two keys, one of which is the Supabase session
token — identified by a string containing the project reference `zrgralboiwmbunmsrehz`.

**This one matters right now.** We are moving Supabase to a Falkon Robotics
organization account this offseason. If that move is done as a **project transfer**,
the project reference stays `zrgralboiwmbunmsrehz` and nothing breaks. If it is done
by **creating a new project** and migrating the data — which is the fallback plan if
the transfer is blocked — the reference changes, this string stops matching, and **the
app logs the user out every time a scout starts or finishes a match report.** It would
look like a random, un-debuggable auth bug at the first event of 2027.

Fix it either way. Don't leave a landmine whose safety depends on which path the
account migration happens to take. See `../SERVICE_ACCOUNT_TRANSFER_GUIDE.md`,
Part 3.

There's a second problem: "delete everything except two keys" also destroys
`favorited_teams` and any other key added later. It's a shotgun where a scalpel
belongs.

**Recommendation:** Never hardcode the token key. Derive it, or better, invert the
logic — keep an explicit list of the draft keys you own and remove only those.

**Prompt to get started:**
> `Pregame.tsx:440` and `Post.tsx:67` both clear AsyncStorage by deleting every key except a hardcoded Supabase auth token key `'sb-zrgralboiwmbunmsrehz-auth-token'`. We are about to migrate the Supabase project to an organization account, which will change that project reference and silently break this. Refactor both to use an explicit allowlist of the draft keys the scouting flow owns (`tM`, `mN`, `sTP`, `aFS`, `aFP`, `aL1`, `aF1`, and the Tele/Post equivalents — find them all), and delete only those. Put the key names in one shared constants file.

---

## 12. Two competing `app.json` / `eas.json` pairs

**Where:** repo root vs `Frontend/`

|  | root `app.json` | `Frontend/app.json` |
|---|---|---|
| EAS `projectId` | `8ddd1f51-9b49-4840-b2d2-60918599575f` | `772e3ca8-8051-41f9-bc01-91845f8556ca` |
| `owner` | *(absent)* | `bcooke` |

|  | root `eas.json` | `Frontend/eas.json` |
|---|---|---|
| `appVersionSource` | `remote` | `local` |
| `requireCommit` | *(absent)* | `true` |
| CLI version | `>= 18.0.1` | `>= 15.0.12` |
| `submit` config | empty | full iOS + Android config |

Two different EAS projects. Running `eas build` from the repo root instead of
`Frontend/` targets the wrong project with the wrong versioning strategy. The
`Frontend/` pair is the real one — it's the one with the submit configuration and the
`ascAppId`.

`"owner": "bcooke"` is a personal Expo account, which is exactly what the account
transfer is meant to fix. See `../SERVICE_ACCOUNT_TRANSFER_GUIDE.md`.

**Recommendation:** Delete the root `app.json` and `eas.json`. They are leftovers from
an early project layout. Root `package.json` should go with them (see item 25).

**Prompt to get started:**
> This repo has two `app.json` files and two `eas.json` files — one pair at the root and one in `Frontend/`. They point at two different EAS project IDs and use different `appVersionSource` settings. Confirm which pair is actually used by our production builds by checking `eas.json`'s submit config and the git history of both files, then remove the unused pair. Explain how you determined which was which before deleting anything.

---

## 13. Game-specific field names are baked into the schema

**Where:** `scouting_reports` (41 columns), `Frontend/data/schema.tsx`,
`Frontend/app/_ScoutingReportContext.tsx`, `Frontend/data/types.ts`

**What's wrong:** Nothing, exactly — this was a reasonable design for one season. But
`auto_fuel_scored`, `tele_climb_level3`, `can_trench`, `outpost_intake` are 2026
REBUILT concepts. The 2027 game will have different scoring elements, and the same
field list is currently written out by hand in **four separate places** that must
agree:

| File | What it declares |
|---|---|
| `data/schema.tsx` | `ScoutingReport` interface, 38 fields |
| `app/_ScoutingReportContext.tsx` | The same 38 fields, **again**, plus defaults |
| `data/types.ts` | `TeamMatchResponse`, `SortFieldParams` — overlapping subsets |
| `services/scoutingService.ts` | `MatchScoutingReport`, another overlapping subset |

`data/types.ts` has already drifted — it contains `gorund_intake` and `can_tench`
(typos), and `fuel_capacity?: boolean` where the database column is text.

**Recommendation:** This is the single biggest architectural decision for 2027 and it
deserves a real discussion in December, not a rushed call in January. Two options:

- **Option A — regenerate types from the database.** Supabase can generate TypeScript
  types directly from your schema (`supabase gen types typescript`). One source of
  truth: the database. Changing a column regenerates everything.
- **Option B — a generic scoring schema.** Keep identity columns fixed
  (`team_number`, `match_number`, `regional_code`, `report_type`, scouter) and move
  scoring into a JSONB column with a per-season field definition. More work up front,
  but the 2028 team changes a config file instead of a schema.

Option A is the safer, faster choice and it fixes the drift problem immediately.
Option B is the more interesting one. Talk about it as a team.

**Prompt to get started:**
> Our scouting report field list is written out by hand in four places that must agree: `Frontend/data/schema.tsx`, `Frontend/app/_ScoutingReportContext.tsx`, `Frontend/data/types.ts`, and `Frontend/services/scoutingService.ts`. They have already drifted — `types.ts` has `gorund_intake` and `can_tench` typos and types `fuel_capacity` as boolean when the DB column is text. All the field names are specific to the 2026 game and the 2027 game is announced January 1. Walk me through two options — (A) generating types from the Supabase schema, (B) moving scoring into a JSONB column with a per-season field config — with the real tradeoffs of each for a high school team that has six weeks between kickoff and our first event. Don't write code yet, I want to decide first.

---
---

# P2 — Efficiency

None of these break anything. All of them cost battery and bandwidth in a gym with bad
wifi, which is exactly where the app has to work.

---

## 14. The same `teams` query runs twice in a row

**Where:** `Frontend/app/(login)/home.tsx:505-512` and `:545-549`

`loadTeamStatsForMatch` queries the `teams` table for
`climb_success_rate, amtdisabled, amtdefense`, builds `statsMap`, and then
**immediately queries the same table again for the same columns** and overwrites the
same three fields with identical values.

Two round trips where one does. This runs every time you tap an upcoming match.

**Recommendation:** Delete the second query and the loop that follows it. The first
query already selects all three columns.

**Prompt to get started:**
> In `Frontend/app/(login)/home.tsx`, `loadTeamStatsForMatch` queries the `teams` table at line 505 and then queries it again at line 545 for columns it already fetched, overwriting `statsMap` with identical values. Remove the redundant second query and its loop. Verify by reading both `select()` calls that the first one really does cover everything the second one uses.

---

## 15. No caching on Blue Alliance responses

**Where:** `Frontend/data/tbaService.ts` — every method

`getEventTeams()` and `getEventMatches()` are called from `home.tsx`, `Pregame.tsx`,
`TeamData.tsx`, `MatchData.tsx` and `Leaderboard.tsx`. Every screen navigation
re-downloads the full team list and match schedule for the event. The event roster does
not change during a competition.

Worse, in `TeamData.tsx:245` the effect that fetches TBA matches and OPRs has
`matchReports` in its dependency array — an array whose identity changes on every load
— so it refetches from TBA every time the reports reload.

**Recommendation:** Add a small in-memory cache in `tbaService.ts` keyed by endpoint
with a TTL. Five minutes for matches and rankings, an hour for the team list. TBA also
supports `ETag` / `If-Modified-Since` headers, which is the properly polite way to do
it and is genuinely worth learning.

**Prompt to get started:**
> `Frontend/data/tbaService.ts` has no caching — `getEventTeams` and `getEventMatches` are called from five different screens and refetch the full event roster on every navigation. Add an in-memory cache keyed by endpoint with a configurable TTL (5 min for matches/rankings, 60 min for team lists). Then show me separately how TBA's ETag / `If-Modified-Since` support works and what it would take to use it instead — I want to understand both approaches.

---

## 16. Robot photos upload one at a time

**Where:** `Frontend/app/(login)/(regional)/(Scouting)/PitScouting.tsx:488-491` and
`Frontend/app/(login)/(regional)/(TeamInfo)/(tabs)/RobotData.tsx:470-473`

```tsx
for (const photoUri of photos) {
    const url = await uploadImageToSupabase(photoUri, team);
    uploadedUrls.push(url);
}
```

`await` inside a `for` loop means photo 2 doesn't start until photo 1 finishes. Five
robot photos on pit-scouting wifi is five sequential uploads.

**Recommendation:** `await Promise.all(photos.map(p => uploadImageToSupabase(p, team)))`.
`Promise.all` also preserves order, so `uploadedUrls` comes back in the right sequence
for the comma-joined `robot_photo_url`. Add a per-photo progress indicator while you're
in there — and consider whether a failure partway through should abort or submit what
succeeded.

**Prompt to get started:**
> `PitScouting.tsx:488` and `RobotData.tsx:470` both upload robot photos sequentially using `await` inside a for loop. Convert both to `Promise.all` so uploads run in parallel, confirming that result order is preserved. Then tell me what should happen if one photo out of five fails — right now the whole submission throws.

---

## 17. `select('*')` in 14 places

**Where:** `RobotData.tsx` (3), `TeamData.tsx` (2), `Leaderboard.tsx` (3),
`MatchData.tsx` (2), `home.tsx` (2), `WagerPanel.tsx` (1), `scoutingService.ts` (1)

`scouting_reports` has 41 columns. `TeamData.tsx:237` pulls every match report for the
whole event with `select("*")` — at `2026cascmp` that's 603 rows × 41 columns to render
a chart that needs about six of them.

The worst one: **`Leaderboard.tsx:78` fetches the entire `teams` table with no
`regional_code` filter at all** — all 249 teams across all five events — on the fallback
path where no regional is set.

**Recommendation:** List the columns you actually use. `MatchReportsModal.tsx:64`
already does this correctly — use it as the model. Add the missing
`.eq('regional_code', ...)` filter in `Leaderboard.tsx`.

**Prompt to get started:**
> We use `select('*')` in 14 places against tables with up to 41 columns. `MatchReportsModal.tsx:64` does it correctly by listing columns explicitly. Go through each `select('*')` call, work out which columns the component actually reads, and replace them with explicit column lists. Start with `TeamData.tsx:237` (fetches 603 rows × 41 columns for a chart) and `Leaderboard.tsx:78` (fetches all 249 teams with no regional filter — that one looks like a bug, check it).

---

## 18. Fonts are loaded six separate times

**Where:** `index.tsx:87`, `PitScouting.tsx:31`, `RobotData.tsx:59`, `TeamData.tsx:109`,
`MatchData.tsx:58`, `StatsAccordion.tsx:96`

Every one of these calls `useFonts({ Koulen, InterBold, InterExtraBold })` and then
blocks its own render on `if (!fontLoaded) return <Text>Loading...</Text>`.

That's six copies of the same three-font declaration, and six screens that can each
flash a "Loading fonts..." placeholder.

**Recommendation:** Load fonts once in `app/_layout.tsx` — which already gates the whole
tree behind a splash screen — and delete the other five. `expo-font` caches across the
app, so the later calls resolve fast, but the duplicated declarations are five more
places to edit if a font ever changes.

**Prompt to get started:**
> Six components call `useFonts` with the same three fonts and each gates its own render on a "Loading fonts" placeholder: `index.tsx`, `PitScouting.tsx`, `RobotData.tsx`, `TeamData.tsx`, `MatchData.tsx`, `StatsAccordion.tsx`. Move font loading into `app/_layout.tsx`, which already has a splash gate, and remove it from all six. Make sure no screen renders text before the fonts resolve.

---

## 19. The wager panel polls every 10 seconds, forever

**Where:** `Frontend/components/WagerPanel.tsx:139-150`

```tsx
const interval = setInterval(() => { loadWagerData(); }, 10000);
return () => clearInterval(interval);
}, [hasFinalScores, existingWager?.status, existingWager, loadWagerData]);
```

Two problems:

1. `existingWager` is in the dependency array, and `loadWagerData` **sets**
   `existingWager` to a brand-new object every poll. So every 10 seconds the effect
   tears down its interval and builds a new one. It works, but it's churn.
2. The only exit condition is `existingWager.status === "won" || "lost"`. If the
   backend never writes that status, this polls **forever** while the panel is mounted
   — two Supabase queries every 10 seconds, on cellular, at a competition.

**Recommendation:** Depend on `existingWager?.id` and `existingWager?.status` rather
than the whole object. Add a hard stop — give up after N polls or M minutes. Better:
Supabase Realtime can push you the update instead of you asking 360 times an hour.

**Prompt to get started:**
> `Frontend/components/WagerPanel.tsx:139` sets up a 10-second polling interval whose dependency array includes `existingWager`, an object that `loadWagerData` replaces on every poll — so the interval is destroyed and recreated every tick. It also has no maximum retry count. First fix the dependencies and add a hard stop after 5 minutes. Then show me how Supabase Realtime subscriptions would replace polling here entirely, and what the tradeoffs are.

---

## 20. Reports are joined to profiles by lowercased username

**Where:** `Frontend/components/MatchReportsModal.tsx:63-88`

The modal fetches **every row of `profiles`**, builds a lookup keyed by
`username.toLowerCase().trim()`, and matches match reports against it by string.

But `scouting_reports` already has **`submitted_id`** — the scouter's actual user UUID,
written on every insert by `scoutingService.ts:83`. There is a real foreign key sitting
right there.

The string join breaks on any username collision or rename. Our 2026 scouter list
includes both `Sophia`, `Sophia K` and `Sophia B`, and both `Brianna` and
`briannazzzz09` — so this was one accidental rename away from misattributing reports.

**Recommendation:** Join on `submitted_id`. Better still, let PostgREST do it —
Supabase supports embedded resource selection:
`.select('id, match_number, profiles!submitted_id(username, team_number)')`, which is
one query instead of two and no client-side join at all.

**Prompt to get started:**
> `Frontend/components/MatchReportsModal.tsx:63` fetches the entire `profiles` table and joins it to match reports client-side by lowercased username. But `scouting_reports.submitted_id` already holds the scouter's user UUID. Rewrite this to use a single Supabase embedded select that joins on the real foreign key. Show me the PostgREST syntax for embedded resources and explain how it maps to a SQL join.

---

## 21. Every cold start is padded with 2.5 seconds of splash

**Where:** `Frontend/app/_layout.tsx:26-45`

```tsx
await SplashScreen.hideAsync();
setTimeout(() => setShowSplash(false), 2500);
```

The native splash is hidden immediately and replaced by a hand-rolled 2.5-second GIF.
It's a fixed delay, not a "wait until ready" — the app is idle for those 2.5 seconds.

And because `<AuthProvider>` is *inside* the splash gate, session restoration doesn't
even begin until the timer fires. The delay isn't hiding work; it's adding to it.

The `setTimeout` is also never cleared on unmount.

**Recommendation:** Mount `<AuthProvider>` outside the splash gate so the session
restores *during* the animation, then hide the splash when the session resolves — capped
at 2.5s so it never hangs. Same animation, app is ready when it ends.

**Prompt to get started:**
> `Frontend/app/_layout.tsx` shows a GIF splash for a fixed 2.5 seconds via `setTimeout`, and `<AuthProvider>` is mounted inside that gate so session restore doesn't start until the timer finishes. Restructure it so `AuthProvider` mounts immediately and the splash hides when auth resolves or 2.5s elapses, whichever is later — so the animation covers real work instead of adding to it. Also clear the timeout on unmount.

---
---

# P3 — Dead code and cleanup

Small stuff. Good first tasks for newer programmers, and good practice at reading code
you didn't write.

---

## 22. Two back buttons that are the same back button

**Where:** `Frontend/app/backButton.tsx` (58 lines), `Frontend/app/backButton2.tsx` (73 lines)

`backButton2` is `backButton` plus one optional `comment` prop. Both contain:

- A `buttonName` prop that is **never used** — it's passed as `"Home Page"` at eight
  call sites and read nowhere.
- `isHome="!true"` — a **string** containing the characters `!true`, compared with
  `props.isHome === "!true"`. This is a boolean wearing a disguise.
- `backButton2` has an empty `else { }` block.
- Both misspell `saveStorage` as `saveStreage`.

**Recommendation:** One `BackButton` with `comment?: string`, delete the second file,
delete the `buttonName` prop, change `isHome` to a real boolean.

**Prompt to get started:**
> `Frontend/app/backButton.tsx` and `Frontend/app/backButton2.tsx` are near-duplicates — the second just adds an optional comment prop. Both have an unused `buttonName` prop and use a string `"!true"` as a boolean. Merge them into one component in `Frontend/components/BackButton.tsx` with a proper `comment?: string` prop and a real `isHome: boolean`, then update all call sites. Explain why a string `"!true"` is worse than a boolean even though it currently works.

---

## 23. Unused dependencies

We checked every dependency against actual imports.

**Safe to remove — nothing imports them:**

| Package | Why it's dead |
|---|---|
| `react-native-chart-kit` | You wrote custom SVG charts in `TeamData.tsx` and `MatchData.tsx` instead. Nothing imports chart-kit. |
| `react-native-keyboard-aware-scroll-view` | You used `KeyboardAvoidingView` instead. |
| `expo-web-browser` | No imports. |
| `react-native-worklets-core` | Reanimated 4 uses `react-native-worklets`, not `-core`. |
| `jest`, `ts-jest`, `@types/jest`, `react-test-renderer`, `@types/react-test-renderer` | There are no tests (see item 33). |

**Check before removing** — these are peer dependencies of `expo-router` /
`react-native-reanimated` and may be required at runtime even with no direct import:
`@react-navigation/native`, `react-native-screens`, `react-native-gesture-handler`,
`react-native-reanimated`, `react-native-worklets`, `expo-constants`, `expo-linking`,
`expo-status-bar`, `expo-system-ui`.

**Recommendation:** Remove the first group. For the second group run
`npx expo-doctor`, which knows which packages Expo requires. **Do a real build after
this, not just `expo start`** — a missing native peer dependency shows up at build
time, not in Metro.

**Prompt to get started:**
> These packages are in `Frontend/package.json` but nothing imports them: `react-native-chart-kit`, `react-native-keyboard-aware-scroll-view`, `expo-web-browser`, `react-native-worklets-core`, plus the jest toolchain (`jest`, `ts-jest`, `@types/jest`, `react-test-renderer`, `@types/react-test-renderer`) since we have no tests. Verify each one really is unused by searching for its imports, then remove them. Separately, run `npx expo-doctor` and tell me which of `@react-navigation/native`, `react-native-screens`, `react-native-gesture-handler`, `expo-constants`, `expo-linking`, `expo-status-bar`, `expo-system-ui` are required peer deps that must stay even without direct imports.

---

## 24. Broken npm scripts

**Where:** `Frontend/package.json`

```json
"reset-project": "node ./scripts/reset-project.js",
"testAPI": "jest '/Users/christiankantchev/Documents/ReefscapeScoutingApp/Scouting-App-2025/Reefscape-Scouting-App/data/tests/processing.tests.tsx'"
```

`Frontend/scripts/` does not exist. And `testAPI` points at an absolute path on a 2025
team member's Mac, referencing the **2025 Reefscape** app. It has been dead for a full
season.

**Recommendation:** Delete both.

**Prompt to get started:**
> `Frontend/package.json` has two dead scripts: `reset-project` points at `./scripts/reset-project.js` which doesn't exist, and `testAPI` points at an absolute path on a former team member's Mac referencing the 2025 Reefscape app. Remove both. Then check whether the remaining scripts (`start`, `android`, `ios`, `web`, `test`, `lint`) all actually work.

---

## 25. A second, conflicting `package.json` at the repo root

**Where:** repo root `package.json`

| | root | `Frontend/` |
|---|---|---|
| `expo` | `^55.0.8` | `^54.0.0` |
| extras | `express-rate-limit`, `@types/express` | — |

The root file declares a **different major version of Expo** than the app actually
builds with, plus two Express dependencies left over from the `backend/` folder (which
is gitignored and no longer part of the app). It also drags a 463 KB
`package-lock.json` along with it.

Combined with the duplicate `app.json`/`eas.json` (item 12), the repo root looks like a
second, half-built copy of the project. That is genuinely confusing for a new student
trying to work out where to run `npm install`.

**Recommendation:** Delete root `package.json`, `package-lock.json`, `app.json`,
`eas.json`. Add a root `README.md` that says "the app lives in `Frontend/`, run
everything from there."

**Prompt to get started:**
> The repo root has a `package.json` declaring Expo `^55.0.8` plus Express dependencies from a deleted backend, while `Frontend/package.json` declares Expo `^54.0.0` and is what actually builds. The root also has duplicate `app.json` and `eas.json` pointing at a different EAS project. Confirm from git history and the EAS build config that the root files are unused leftovers, then remove them and write a short root `README.md` explaining the repo layout to a new team member.

---

## 26. Write-only state and unread variables

| Where | What |
|---|---|
| `Pregame.tsx:13` | `let nextButtonClicked = false` — assigned twice, never read. ESLint flags it. |
| `index.tsx:26-27` | `const [, setText]` and `const [, setSelectedValue]` — values discarded |
| `Post.tsx:24,26` | `const [, setReceipt]` and `const [, setSubmitError]` — the receipt is fetched, stored, and never displayed |
| `home.tsx:88` | `const [, setScoutTeamNumber]` |
| `home.tsx:412`, `AuthContext.tsx:49`, `tbaService.ts:100,108` | caught errors that are never used |

The `Post.tsx` ones are the interesting case: `setSubmitError(error.message)` stores the
*real* error and then a **separate** state holds a friendly message. The real error is
written and never read — so when submission fails, the actual cause is invisible to
everyone including you.

**Recommendation:** Delete the unused ones. For `Post.tsx`, either surface the real
error somewhere (a "details" expander for mentors) or stop storing it.

**Prompt to get started:**
> Find every piece of React state in `Frontend/` that is written but never read — start with `Pregame.tsx:13`, `index.tsx:26-27`, `Post.tsx:24,26`, and `home.tsx:88`. Remove the dead ones. For `Post.tsx`'s `setSubmitError`, note that it stores the real error message but only a generic friendly message is ever shown — suggest how we could surface the real error to mentors for debugging without confusing scouts.

---

## 27. A search box with no search box

**Where:** `Frontend/app/index.tsx:29, 55, 189-197`

`searchSecondQuery` is declared, reset to `''` in `toggleSecondDropdown`, and used to
filter the competition dropdown:

```tsx
secondOptions.filter(option =>
  option.toLowerCase().includes(searchSecondQuery.toLowerCase()))
```

There is **no `TextInput` bound to it anywhere.** It is always `''`, so the filter
always passes everything, and the "No results found" branch is unreachable.

Related: `Pregame.tsx:283` has `showSoftInputOnFocus={false}` on the match search input,
which prevents the keyboard from appearing — so `handleMatchSearch` can never be
triggered by typing either.

**Recommendation:** Either wire up the search input or delete the filter. With four
competitions in the list, delete it.

**Prompt to get started:**
> In `Frontend/app/index.tsx`, `searchSecondQuery` filters the competition dropdown but no TextInput is ever bound to it, so it's always empty and the filter is a no-op. Separately, in `Pregame.tsx:283` the match search input has `showSoftInputOnFocus={false}`, which stops the keyboard appearing so `handleMatchSearch` can never fire from typing. For each one, tell me whether the fix is to wire up the missing input or delete the dead filter, and why.

---

## 28. The counter buttons are copy-pasted six times

**Where:** `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Auto.tsx:119-290`
and `Tele.tsx`

The `-1 / +1 / count / -5 / +5` control block is written out in full for Fuel Scored and
again for Fuel Passed in `Auto.tsx`, and again in `Tele.tsx`. Each copy is ~85 lines of
nearly identical JSX with its own four `Animated.Value` refs.

That's roughly 500 lines of JSX doing one thing.

**This is the highest-leverage refactor on the list for 2027**, because a new game means
new counters, and right now adding one means copy-pasting 85 lines and carefully
renaming eight things.

**Recommendation:** One `<CounterControl label value onChange step={[1,5]} />` component
in `components/`. `Auto.tsx` drops from 541 lines to maybe 200, and adding a 2027
scoring element becomes a three-line change.

**Prompt to get started:**
> `Auto.tsx` and `Tele.tsx` contain the same `-1/+1/count/-5/+5` counter block copy-pasted about six times, roughly 85 lines of JSX each with its own Animated.Value refs. Extract a single reusable `<CounterControl>` component into `Frontend/components/`, with props for label, value, onChange, and step sizes, preserving the press animation and haptics. Refactor `Auto.tsx` to use it first so I can review one screen before you do `Tele.tsx`.

---

## 29. `Post.tsx` keeps every answer twice

**Where:** `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Post.tsx:47-58, 117-134`

Every quick tag is stored as **both** a number and a boolean, kept in sync by four
separate `useEffect`s:

```tsx
const [disabled, set_disabled] = useState<boolean>(false);
const [dis, setDis] = useState<number>(0);
...
useEffect(() => { set_disabled(dis === 1); }, [dis])
useEffect(() => { set_noshow(nS === 1); }, [nS])
useEffect(() => { set_defense(def === 1); }, [def])
useEffect(() => { set_malfunction(mal === 1); }, [mal])
```

Eight state variables and four effects for four yes/no questions. The number version
exists only because `BackButton`'s `datas` prop is typed `{key: string, value: number}[]`.

**Recommendation:** Keep the boolean. Convert at the boundary —
`{ key: 'dis', value: disabled ? 1 : 0 }` — right where you build the `datas` array.
Four state variables, zero effects.

**Prompt to get started:**
> `Post.tsx` stores each quick tag twice — as a number (`dis`, `nS`, `def`, `mal`) and as a boolean (`disabled`, `noshow`, `defense`, `malfunction`) — kept in sync by four separate useEffects, all because `BackButton`'s `datas` prop wants numbers. Collapse each pair to a single boolean and convert to a number only where the `datas` array is built. Explain why syncing two pieces of state with useEffect is usually a sign that one of them shouldn't exist.

---

## 30. `loadStreage`

**Where:** `Pregame.tsx:66`, `Auto.tsx:52`, `Post.tsx:76`, `Tele.tsx`,
`backButton.tsx:17`, `backButton2.tsx:18`

`loadStreage` and `saveStreage` — "Storage" misspelled, consistently, in six places
across four files.

It works fine. But you will all read this code again in January, and consistent
misspellings are how a codebase starts feeling like someone else's.

**Recommendation:** Rename to `loadStorage` / `saveStorage`. This is a good first pull
request for a new programmer — low risk, touches several files, teaches the repo layout.

**Prompt to get started:**
> `loadStreage` and `saveStreage` are misspelled in `Pregame.tsx`, `Auto.tsx`, `Tele.tsx`, `Post.tsx`, `backButton.tsx` and `backButton2.tsx`. Rename them all to `loadStorage`/`saveStorage`. Search the whole `Frontend/` directory to make sure you catch every reference, and confirm `npx tsc --noEmit` still passes afterward.

---

## 31. Magic AsyncStorage key strings

**Where:** everywhere in the scouting flow

Keys like `'tM'`, `'mN'`, `'sTP'`, `'aFS'`, `'aFP'`, `'aL1'`, `'aF1'`, `'dr'`, `'cm'`,
`'dis'`, `'nS'`, `'mal'`, `'def'` are typed as raw strings across five files. A typo in
any one of them silently loses a scout's draft — no error, the value just never comes
back.

**Recommendation:** One `Frontend/data/storageKeys.ts` exporting a frozen object.
Autocomplete finds them, TypeScript catches typos, and item 11's allowlist fix needs this
file to exist anyway.

**Prompt to get started:**
> The scouting flow uses raw string keys for AsyncStorage — `'tM'`, `'mN'`, `'sTP'`, `'aFS'`, `'aFP'`, `'aL1'`, `'aF1'`, `'dr'`, `'cm'`, `'dis'`, `'nS'`, `'mal'`, `'def'` — scattered across `Pregame.tsx`, `Auto.tsx`, `Tele.tsx`, `Post.tsx`, and the back buttons. Create `Frontend/data/storageKeys.ts` with a single frozen, typed object of all of them (find any I missed), and replace every raw string. This also sets up the fix for the hardcoded-project-ref problem in `Pregame.tsx:440`.

---

## 32. Two tables for comments

**Where:** `RobotData.tsx:207, 227, 359, 402`, `MatchData.tsx:153, 556`

The app reads and writes **both** a `comments` table and a `robot_comments` table.
`RobotData.tsx` touches both, in the same component, four times.

`robot_comments` has 46 rows. `comments` is behind RLS and we couldn't read it with the
app's key.

**Recommendation:** Work out what the difference is meant to be. If it's driver notes vs.
scouting notes, rename them so the distinction is obvious (`driver_notes` /
`robot_comments`). If there's no real difference, merge them.

**Prompt to get started:**
> `Frontend/app/(login)/(regional)/(TeamInfo)/(tabs)/RobotData.tsx` reads and writes both a `comments` table and a `robot_comments` table — at lines 207, 227, 359 and 402. `MatchData.tsx` also uses `comments`. Read all six call sites and work out what the intended difference between the two tables is. Then recommend either renaming them so the distinction is obvious, or merging them into one table with a `type` column.

---

## 33. There are no tests

**Where:** the whole repo

`Frontend/package.json` has `jest`, `ts-jest`, `react-test-renderer` and `@types/jest`
installed, a `"test": "jest --watchAll"` script, and a jest preset configured.
`Frontend/tsconfig.json` even lists `"data/__tests__"` in its `include` array.

That directory does not exist. There are zero test files in the repository.

**Recommendation:** You do not need to test the UI. But there are pure functions in this
codebase that decide real things and would be genuinely worth testing:

| Function | Where | Why it matters |
|---|---|---|
| `computeAllianceAvg` / `computeAllianceTotalAvg` | `home.tsx:571-579` | These are named "Avg" but return a **sum**, and they skip teams with no data — so an alliance with one scouted robot is compared against an alliance with three. Worth a test *and* a conversation. |
| `getMultiplier` | `WagerPanel.tsx:25` | Pure, three branches, trivially testable |
| `isMatchLocked` | `WagerPanel.tsx:32` | Time-based logic, easy to get wrong |
| `computeClimbStats` | `TeamData.tsx:290` | Percentage math with a `|| 1` divide-by-zero guard |

And you now have **1,594 real scouting reports** committed in `../../TestData/2026/` to test
them against.

**Prompt to get started:**
> We have jest, ts-jest and react-test-renderer installed in `Frontend/package.json` but zero test files. I don't want UI tests — I want tests for the pure functions that compute things. Start with `computeAllianceAvg` and `computeAllianceTotalAvg` in `home.tsx:571`: extract them into a testable module and write tests using the real data in `../../TestData/2026/json/`. Note these functions are named "Avg" but actually return a sum, and they exclude teams with zero matches scouted — before writing tests, tell me whether you think that's a bug or intentional.

---

## 34. ESLint isn't checking hook dependencies

**Where:** `Frontend/eslint.config.js`

The config is just `expoConfig` plus an ignore rule. It does not enable
`react-hooks/exhaustive-deps`.

That rule would have caught **item 1** — the missing dependency array that causes six
disk reads per render — automatically, the first time it was written.

**Recommendation:** Turn it on as a warning:

```js
rules: { 'react-hooks/exhaustive-deps': 'warn' }
```

Expect a batch of warnings on first run. Work through them in one sitting; several will
point at real staleness bugs.

**Prompt to get started:**
> `Frontend/eslint.config.js` only extends `eslint-config-expo` and doesn't enable `react-hooks/exhaustive-deps`. Turn that rule on as a warning, run `npx eslint .`, and give me a categorized summary of what it finds — which warnings are real bugs, which are intentional, and which need a comment explaining why the dependency is omitted. Don't fix them yet, just triage.

---

## 35. The wager multiplier is calculated on the phone

**Where:** `Frontend/components/WagerPanel.tsx:25-30, 178-187`

```tsx
const multiplier = ... getMultiplier(redAvg, blueAvg);
...
await supabase.rpc("place_wager", { ..., p_multiplier: multiplier });
```

The payout multiplier is computed in the app and passed to the server, which trusts it.
Anyone who can call the RPC — and the anon key is in the shipped app — can pass whatever
multiplier they like.

It's a points game, not banking. But it's a clean, small example of a real security
principle: **never let the client decide something the server will act on.**

**Recommendation:** Move `getMultiplier` into the `place_wager` SQL function and compute
it server-side from the same alliance averages. Drop `p_multiplier` from the signature.

**Prompt to get started:**
> `WagerPanel.tsx` computes the wager payout multiplier on the client and passes it to the `place_wager` Supabase RPC, which trusts it — so anyone with our anon key could send any multiplier. Show me how to move that calculation into the SQL function itself, and explain the general principle about client-supplied values that a server acts on. This is a good teaching example for the rest of the team.

---

## 36. Push token registration fails silently

**Where:** `Frontend/contexts/AuthContext.tsx:36-51`

```tsx
const tokenData = await Notifications.getExpoPushTokenAsync({
  projectId: process.env.EXPO_PUBLIC_PROJECT_ID!,
});
...
} catch (err) {
  //console.error('getExpoPushTokenAsync failed:', err);
}
```

Two problems:

1. **`EXPO_PUBLIC_PROJECT_ID` is not defined in any `.env` file** in the repo — not
   `.env`, not `.env.local`, not `.env.example`. The `!` tells TypeScript to stop
   worrying, but at runtime this is `undefined`.
2. The `catch` block is **empty** — the `console.error` is commented out. If this
   throws, absolutely nothing happens.

We have 45 rows in `push_tokens`, so it clearly works for some builds (EAS injects the
project ID at build time). But it likely fails in local development, and when it does,
it fails invisibly.

**Recommendation:** Read the project ID from `expo-constants`
(`Constants.expoConfig?.extra?.eas?.projectId`), which works in every environment.
Uncomment the error log. Empty catch blocks are how a bug hides for a season.

**Prompt to get started:**
> `Frontend/contexts/AuthContext.tsx:37` reads `process.env.EXPO_PUBLIC_PROJECT_ID` for push notification registration, but that variable isn't defined in any of our `.env` files — and the catch block that would report the failure is commented out. Change it to read the project ID from `expo-constants` instead, which works in dev and in EAS builds, and restore proper error logging. Then find every other empty or commented-out catch block in the codebase and list them for me.

---

## 37. `predictedNotAuto` is inverted twice

**Where:** `Frontend/app/(login)/home.tsx:625-630` and `:1294-1320`

```tsx
setPredictedNotAuto(blueAvg >= redAvg ? "red" : "blue");   // blue winning -> "red"
...
) : predictedNotAuto === "blue" ? ( ...bold RED... )       // "blue" -> bold red
```

The setter stores the **losing** alliance, and the renderer treats the stored value as
the loser too. **The two inversions cancel and the output is correct** — we traced it.
This is not a bug.

But it took three passes to be sure of that, and the variable name (`predictedNotAuto` —
"predicted not auto"?) doesn't help. Code that is right by accident-looking means is code
someone will "fix" and break.

**Recommendation:** Store the *winner*, name it `predictedAutoWinner`, and invert the
render conditions to match. Same output, obvious on first read.

**Prompt to get started:**
> In `Frontend/app/(login)/home.tsx`, `predictedNotAuto` is set to the *losing* alliance at line 628 and the JSX at line 1303 also treats it as the loser, so the two inversions cancel out and the display is actually correct. Rename it to `predictedAutoWinner`, store the winning alliance instead, and flip the render conditions to match. Verify the rendered output is identical before and after — this is a refactor, not a fix.

---

## 38. Duplicate lock logic in WagerPanel

**Where:** `Frontend/components/WagerPanel.tsx:32-50` and `:88-93`

`isMatchLocked(match)` and the inline `hasStarted` constant implement the same "has this
match started?" rule twice, with slightly different code, in the same component. Both
results are used.

**Recommendation:** Keep one. `hasStarted` reuses `hasFinalScores`, so it's the tidier of
the two — delete `isMatchLocked` and use `hasStarted` everywhere `locked` is currently
used.

**Prompt to get started:**
> `Frontend/components/WagerPanel.tsx` has two implementations of "has this match started" — the `isMatchLocked` function at line 32 and the inline `hasStarted` constant at line 88. Confirm they're equivalent by comparing them condition by condition, then delete one and use the other everywhere. Tell me if you find any case where they'd actually disagree.

---

## 39. Test data in the production database

**Where:** the `scouting_reports` table

From the 2026 data we just exported:

- A regional code **`"Scrimmage"`** with 3 reports — not a real event key
- Scouter names **`test`**, **`scout`**, **`spral`**, **`yuHas`** — not people
- 88 reports under the `Demo` regional, mixed in with real competition data

None of this broke anything, because the regional code partitions it. But it means "how
many reports did we collect in 2026" has no single clean answer.

**Recommendation:** For 2027, decide the rule up front: either a separate Supabase
project for testing, or an `is_test` boolean column that every query filters on. The
second is less work and easier to get right.

**Prompt to get started:**
> Our 2026 production database has test data mixed in with real data — a "Scrimmage" regional with 3 rows, scouter names like "test" and "scout", and 88 Demo-mode reports. Compare two approaches for 2027: a separate Supabase project for testing, versus an `is_test` boolean column on `scouting_reports` that all production queries filter on. Consider cost, how easy each is to get wrong, and how a scout would accidentally end up in the wrong one.

---

## 40. `app/` contains files that aren't screens

**Where:** `Frontend/app/backButton.tsx`, `Frontend/app/backButton2.tsx`

Expo Router turns **every** file in `app/` into a route, unless the filename starts with
`_`. So `/backButton` and `/backButton2` are currently navigable routes in the shipped
app that render a lone back arrow on a blank screen.

`app/_ScoutingReportContext.tsx` gets this right — the underscore keeps it out of the
router.

**Recommendation:** Move both to `Frontend/components/` (where they belong anyway) as
part of the merge in item 22.

**Prompt to get started:**
> Expo Router treats every non-underscore file in `app/` as a route, which means `Frontend/app/backButton.tsx` and `backButton2.tsx` are navigable screens in our shipped app. Move them to `Frontend/components/` and update all imports. Then check the rest of `Frontend/app/` for any other file that isn't meant to be a screen, and explain the underscore convention that `_ScoutingReportContext.tsx` and `_layout.tsx` are using.

---

## 41. The wager cron job is disabled, and used to run every minute

**Where:** the `cron` schema — **not in the repo, not in the app, not in any guide**

**What's wrong:** The wager feature has a server-side half nobody documented. The
`resolve-wagers` edge function reads pending wagers, asks The Blue Alliance who won, and
calls a `resolve_match_wagers` RPC to settle them. It was driven by a pg_cron job:

```
job 8  "resolve-wagers-cron"   schedule: * * * * *   active: FALSE
    select extensions.http_post(
      'https://<project>.supabase.co/functions/v1/resolve-wagers',
      '{}'::varchar, 'application/json'::varchar);
```

Three separate problems:

**1. It is switched off.** `active: false`. All 117 wagers from 2026 did resolve, so it
worked during the season — but if 2027 reuses the feature, **nobody will notice it is
disabled** until scouts complain that their predictions never settle. There is no
alert, and nothing in the app can tell.

**2. `* * * * *` is every minute.** That's 1,440 invocations a day, each making a TBA
API call per unresolved match. The captured run history shows it firing every 60 seconds
on 2026-07-12 — **72 days after the last scouting report of the season**. It ran for
months against a database with nothing to do. Once every 5 or 10 minutes during
competition weekends is plenty.

**3. The call is unauthenticated.** No `Authorization` header, which means the function
has JWT verification turned off — anyone who knows the URL can invoke it. It is
close to harmless (it only settles matches TBA has already scored), but it is an open
endpoint nobody knew existed.

Also worth knowing: `return_message` is `"1 row"` on every run. That is the result of
the SQL `http_post` call, **not** the HTTP status of the function. A run recorded as
`succeeded` proves the request was sent, not that anything worked.

**Recommendation:** decide whether the wager game exists in 2027. If yes: re-enable the
job at a sane interval, add auth, and check the response. If no: delete the job, the two
functions, and the `point_wagers` table rather than leaving them switched off.

**Prompt to get started:**
> Our Supabase project has a pg_cron job `resolve-wagers-cron` that calls the `resolve-wagers` edge function every minute, and it is currently disabled. The captured definition is in `../../TestData/2026/schema_2026_public.sql` under SCHEDULED JOBS, and the function source is in `TestData/2026/functions/resolve-wagers/`. Read both, then: (1) explain what breaks if we ship the wager feature in 2027 without re-enabling this, (2) propose a sensible schedule instead of `* * * * *`, (3) show me how to add an Authorization header so the endpoint is not publicly invokable, and (4) show how to check the HTTP status rather than treating "1 row" as success.

---
---

## Suggested Order of Attack

**December (before kickoff)** — clear the runway so January is spent on the new game:

1. Item 5 — rotate and untrack the keys *(mentor)*
2. Items 10, 9, 10, 11 — everything hardcoded to 2026
3. Items 14, 25 — delete the duplicate root project files
4. Item 13 — **decide** the schema strategy (discussion, not code)
5. Item 28 — extract `<CounterControl>`, so new game elements are cheap

**January (kickoff week)** — the new game logic lands on clean ground.

**Between events** — P0 items 1-4, then P2 as time allows. P3 items are ideal first
tasks for new programmers: small, safe, and they force you to read the codebase.

---

## A Note on Working With Claude

Last season you learned that Claude is fast. The most useful thing to add this season is
the habit of making it **explain before it edits**.

Several prompts above deliberately ask for an explanation or a comparison *first*. That
is not padding. The difference between a team that uses AI well and one that doesn't is
whether you can still answer "why is it written this way?" at your next competition,
with a laptop and twenty minutes before your match.

Two habits worth keeping:

- **Ask it to prove its claim.** When Claude says "this is unused," ask it to show you
  the search it ran. We found real dead code in this audit and we also found code that
  *looked* dead and wasn't (item 37 — two bugs cancelling out). The difference only
  showed up because we traced it by hand.
- **One item per branch.** These are 38 separate changes. They are not one change.

Good luck in 2027. This was a genuinely well-built app.
