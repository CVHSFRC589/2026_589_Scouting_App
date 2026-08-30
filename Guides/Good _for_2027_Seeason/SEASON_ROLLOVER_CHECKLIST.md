# Season Rollover Checklist

**What to change when a new game is announced.**

The 2027 game is revealed January 1. This document is the list of everything in the app
that is tied to a specific season, so you can find it all in an afternoon instead of
discovering it one bug at a time in March.

Work through Part 1 in **December**, before you know anything about the new game. All of
it is game-independent. Then Part 2 on kickoff weekend.

---

## Part 1 — December (before kickoff)

None of this depends on knowing the game. Doing it early means January is spent on
robot scoring logic, not on hunting for hardcoded strings.

### 1.1 Accounts and access

- [ ] Apple, Expo and Supabase moved to team accounts — see [`../SERVICE_ACCOUNT_TRANSFER_GUIDE.md`](../SERVICE_ACCOUNT_TRANSFER_GUIDE.md)
- [ ] Every returning programmer can pull, branch and push
- [ ] Every returning programmer can run `eas build --profile preview`
- [ ] **Rotate the Blue Alliance API key** and untrack `Frontend/.env.local`
      (improvements item 5). Deliberately deferred from August 2026 — rotating it
      breaks the shipped app until every device updates, which costs nothing at
      kickoff and a lot mid-season. **Do it before the first 2027 build.**

### 1.2 Make the season a variable, not a constant

This is the heart of it. Create `Frontend/data/season.ts`:

```ts
export const SEASON_YEAR = 2027;

export const EVENTS = [
  { code: '2027caven',  label: 'Ventura District Competition',      internal: true  },
  { code: '2027caasv',  label: 'Aerospace District Competition',    internal: true  },
  { code: 'Demo',       label: 'Demo Mode',                         internal: true  },
] as const;

export const teamAvatarUrl = (teamNumber: number) =>
  `https://www.thebluealliance.com/avatar/${SEASON_YEAR}/frc${teamNumber}.png`;
```

Then replace every hardcoded season value. In the 2026 code these were:

| What | Where it was hardcoded | Count |
|---|---|---|
| Event list, as two lists that had to agree | `app/index.tsx:33` and `:59` | 2 places |
| `INTERNAL_REGIONALS` submission gate | `Pregame.tsx:399` | 1 |
| TBA avatar year | `home.tsx` ×2, `Pregame.tsx`, `PitScouting.tsx`, `StatsAccordion.tsx` | 5 |

> **Consider loading `EVENTS` from Supabase instead.** In 2026 adding a late event
> required shipping an app update through Apple review. A table read at login would have
> made it a 30-second database edit. This is a small change with a large payoff.

### 1.3 Kill the things that will bite you

From [`./SUGGESTED_IMPROVEMENTS_FOR_2027.md`](./SUGGESTED_IMPROVEMENTS_FOR_2027.md),
these specifically matter at rollover time:

- [ ] **Item 6 (assigned to the students)** — the `regional_code_check` constraint in the *database* hardcodes the
      2026 event codes. Until it is changed, Postgres rejects every 2027 report. Nothing
      in the TypeScript mentions it, so nobody will find it by searching the app.
- [ ] **Item 11** — the hardcoded Supabase project ref in `Pregame.tsx:440` and
      `Post.tsx:67`. If the database moves, this silently logs scouts out mid-report.
- [ ] **Items 12 & 25** — delete the duplicate root `package.json`, `app.json`, `eas.json`
- [ ] **Item 28** — extract a `<CounterControl>` component. A new game means new
      counters; right now adding one means copy-pasting 85 lines of JSX.
- [ ] **Item 13** — decide the schema strategy (see 2.2 below). Decide in December,
      implement in January.

### 1.4 Archive the season that just ended

- [ ] Export the production database — `TestData/README.md` has the script
- [ ] Download any edge functions: `npx supabase functions download <name>`
- [ ] Run `TestData/archive_2026_project.sh` — schema, edge functions and cron schedules
- [ ] Tag the final shipped commit: `git tag v2026-final && git push --tags`
- [ ] Screenshot the store listings before you replace them

### 1.5 Get the tooling current

- [ ] Upgrade Expo SDK: `npx expo install --fix`, then `npx expo-doctor`
- [ ] **Do a real build**, not just `expo start`. Native breakage only shows up in a build.
- [ ] Do this in December. Never in February.

---

## Part 2 — Kickoff Weekend

### 2.1 Watch the game reveal with a spreadsheet open

Before touching code, answer these as a team:

| Question | Why it decides the schema |
|---|---|
| What game pieces score, and where? | Becomes your counter fields |
| Is scoring different in auto vs teleop? | Decides whether you need parallel field sets |
| Is there an endgame? Does it have levels? | Levels usually mean success/fail pairs per level |
| What can go wrong? (disabled, no-show, fouls) | Becomes your quick tags |
| What does a pit scout ask that a match scout can't see? | Becomes your pit-only fields |
| **What decides alliance selection for this game?** | This is the whole point. Design backward from it. |

**Write the alliance-selection question down and pin it up.** In 2026 the app collected
41 columns per report. The strategy team used maybe eight of them. That is not a
failure, but it is a lesson: the fields that matter are the ones that change who you
pick.

### 2.2 Choose your schema strategy

You decided this in December. Now execute it.

**Option A — Rename the 2026 columns.** Fastest. Copy
`../SUPABASE_2026_DB_INIT.md` Script 1, change `auto_fuel_scored` to whatever 2027
scores, keep the structure. You'll be collecting data within a week.

**Option B — Generic scoring schema.** Keep identity columns fixed (`team_number`,
`match_number`, `regional_code`, `report_type`, scouter) and move scoring into a `JSONB`
column with a per-season field definition. More work in January; the 2028 team changes a
config file instead of a schema.

**Recommendation for a six-week build season: Option A.** Option B is the better
engineering answer and a genuinely interesting project — but do it in the offseason,
when a mistake costs a weekend instead of an event.

Either way, generate your TypeScript types from the database
(`supabase gen types typescript`) rather than hand-writing them in four files. The 2026
code declared the same field list in four places and they had already drifted apart.

### 2.3 The rename checklist

When the field names change, these all change together:

- [ ] `scouting_reports` columns (SQL migration)
- [ ] `match_reports` / `pit_reports` views
- [ ] The `teams` **view** definition — its CTEs name every scoring column
- [ ] `Frontend/data/schema.tsx`
- [ ] `Frontend/app/_ScoutingReportContext.tsx` (interface **and** defaults)
- [ ] `Frontend/data/types.ts`
- [ ] `Frontend/services/scoutingService.ts`
- [ ] The Auto / Tele / Post / PitScouting screens
- [ ] Every stat display: `TeamData`, `RobotData`, `MatchData`, `Leaderboard`, `home`

**Nine places.** That is the argument for generating types from the database.

### 2.4 Update the season assets

- [ ] Game-specific icons in `Frontend/assets/images/` (2026 had `coral.png`,
      `algae.png`, `Climb4x.png`, `fuel capacity 4x.png` …)
- [ ] Store screenshots
- [ ] Store listing text in `store-listing-content.txt`
- [ ] App version: bump `version` in `Frontend/app.json` to `3.0.0`

---

## Part 3 — Before Your First Event

- [ ] Real event codes in `EVENTS`, verified against The Blue Alliance
- [ ] Demo mode works, so new scouts can practice
- [ ] Two people other than the author have submitted a report end to end
- [ ] Push notifications tested **on a real phone**, not a simulator
- [ ] The app works on the venue's wifi, or without it
- [ ] A mentor can delete a bad report
- [ ] Someone who is not the lead programmer can ship a build

### The test that actually matters

Hand a phone to a student who has never seen the app, give them 60 seconds of
explanation, and have them scout a practice match. Watch without helping.

Everything you learn in that minute is worth more than a week of code review.

---

## What Doesn't Change

Reassuring, and true:

- Auth, roles and RLS — game-independent
- The Blue Alliance integration — same API, different year
- Navigation, login, profile, the mentor tools
- The scouting flow shape: Pregame → Auto → Tele → Post
- Build and release pipeline
- Git workflow

**Roughly 70% of the 2026 app is season-independent.** You are changing the scoring
fields and the things that reference them. That is a two-week job done carefully, not a
rewrite.

---

## Traps From Last Season

Recorded so you don't rediscover them.

| Trap | What happened | Prevention |
|---|---|---|
| Test data in production | `test`, `scout`, `spral` as scouter names; a `Scrimmage` regional | Add an `is_test` column on day one, or use a separate project |
| Shared form state leaked between report types | Pit reports inherited match counters — 14 rows have stray data | Reset shared context when switching flows |
| Half-removed features | `match_locks` deleted from a table that never existed; 111 orphan rows resulted | Delete features completely, and check `.error` on every Supabase call |
| Aggregates that go stale | The `teams` trigger fired on INSERT only, so deletes left bad numbers | Fire on INSERT, UPDATE **and** DELETE |
| A key compiled into the app | The TBA key is in a shipped binary; rotating it breaks the live app until a rebuild | Rotate in the offseason, never at an event |
| Two lists that must agree | Event labels and event codes drifted apart in `index.tsx` | One array of objects, one source of truth |

---

## The One-Page Version

**December:** move accounts, make the season a variable, delete the duplicate root
project files, upgrade Expo and do a real build, archive last season.

**January 1:** watch the reveal, ask what decides alliance selection, rename the scoring
fields in all nine places, generate types from the database.

**February:** demo mode, real event codes, put it in the hands of someone who's never
seen it.

**Never:** upgrade the SDK, rotate a key, or refactor the schema during a competition
week.
