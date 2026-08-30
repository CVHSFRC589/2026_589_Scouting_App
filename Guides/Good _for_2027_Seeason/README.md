# Guides That Carry Over to 2027

The `Guides/` folder above has 22 documents written across the 2026 season. Most were
written to solve a specific problem on a specific day — "the TestFlight build is
rejected," "the dependencies won't install after the SDK 54 upgrade." Those were
valuable then. They are history now.

**This folder is the subset that still applies**, rewritten so nothing in it is tied to
the 2026 REBUILT game, the 2026 event codes, or the state the code happened to be in
last February.

---

## Start Here

| Read this | When |
|---|---|
| **[SUGGESTED_IMPROVEMENTS_FOR_2027.md](./SUGGESTED_IMPROVEMENTS_FOR_2027.md)** | **First.** 41 audited findings in the shipped code, each with a file, a line number and a prompt. Your work list. Item 7 is a live security fix awaiting one command. |
| **[SEASON_ROLLOVER_CHECKLIST.md](./SEASON_ROLLOVER_CHECKLIST.md)** | **December, before kickoff.** What to change when the game is announced. |
| [GIT_WORKFLOW.md](./GIT_WORKFLOW.md) | First week, every new programmer |
| [APP_SETUP.md](./APP_SETUP.md) | Getting the app running on your own machine |
| [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) | Designing the 2027 schema, after kickoff |
| [AUTH_AND_SECURITY.md](./AUTH_AND_SECURITY.md) | Before you let anyone outside the team log in |
| [BLUE_ALLIANCE_API.md](./BLUE_ALLIANCE_API.md) | Pulling event schedules, teams, rankings |
| [SHIPPING_TO_APP_STORES.md](./SHIPPING_TO_APP_STORES.md) | Four to six weeks before your first event |

---

## What Happened to the Other Guides

Nothing — they are all still in `Guides/`. This is a curated set, not a replacement.

| Original guide | Status | Where its content went |
|---|---|---|
| `GIT_GUIDE.md` | Generalized | `GIT_WORKFLOW.md` |
| `FRONTEND_CONNECTION_GUIDE.md` | Generalized | `APP_SETUP.md` |
| `FIXING_FRONTEND_DEPENDENCIES.md` | Generalized | `APP_SETUP.md` (the method, not the SDK-54 specifics) |
| `SUBMITTING_TO_SUPABASE.md` | Generalized | `APP_SETUP.md` |
| `SUPABASE_INIT.md` | **Superseded** | `../SUPABASE_2026_DB_INIT.md` — exact 2026 rebuild instructions |
| `DATABASE_SCHEMA_GUIDE.md` | Generalized | `DATABASE_DESIGN.md` |
| `UNDERSTANDING_DATABASE_VIEWS.md` | Generalized | `DATABASE_DESIGN.md` |
| `SUPABASE_TRIGGER_GUIDE.md` | Generalized | `DATABASE_DESIGN.md` |
| `SUPABASE_FUNCTIONS_GUIDE.md` | Generalized | `DATABASE_DESIGN.md` |
| `UNIFYING_SCOUTING_REPORT.md` | Generalized | `DATABASE_DESIGN.md` (the multi-screen form pattern) |
| `AUTHENTICATION_GUIDE.md` | Generalized | `AUTH_AND_SECURITY.md` |
| `DATABASE_SECURITY_GUIDE.md` | Generalized | `AUTH_AND_SECURITY.md` |
| `BLUE_ALLIANCE_API_GUIDE.md` | Generalized | `BLUE_ALLIANCE_API.md` |
| `APPLE_APP_STORE_GUIDE.md` | Consolidated | `SHIPPING_TO_APP_STORES.md` |
| `GOOGLE_PLAY_STORE_GUIDE.md` | Consolidated | `SHIPPING_TO_APP_STORES.md` |
| `PREPARE_FOR_APP_STORES_GUIDE.md` | Consolidated | `SHIPPING_TO_APP_STORES.md` |
| `TESTFLIGHT_TO_APP_STORE_GUIDE.md` | Consolidated | `SHIPPING_TO_APP_STORES.md` |
| `FIX_FOR_TESTFLIGHT_GUIDE.md` | **Archive only** | Point-in-time fix, February 2026 |
| `BUG_FIX_GUIDE.md` | **Archive only** | Point-in-time fixes from usability testing |
| `BUG_FIX_GUIDE_PT2.md` | **Archive only** | Point-in-time fixes |
| `FIXING_DATABASE_ISSUES.md` | **Archive only** | Point-in-time fixes, January 2026 |

**Archive-only guides are still worth skimming once.** Not for the fixes — for the
*shape* of the problems. You will hit new versions of most of them.

---

## Related Documents Outside This Folder

| Document | What it is |
|---|---|
| [`../SUPABASE_2026_DB_INIT.md`](../SUPABASE_2026_DB_INIT.md) | Copy-paste SQL to rebuild the 2026 database from nothing, annotated from the real captured schema. |
| [`../SERVICE_ACCOUNT_TRANSFER_GUIDE.md`](../SERVICE_ACCOUNT_TRANSFER_GUIDE.md) | Moving Apple, Expo and Supabase to team-owned accounts. |
| [`../../TestData/README.md`](../../TestData/README.md) | 1,594 real scouting reports, the captured schema, and both edge functions. Use it for test fixtures. |

### One task is outstanding and worth doing this week

**Item 7** in the improvements document is a live security exposure, not a 2027
problem: an RLS policy lets anyone holding the app's publishable key modify any
scouting report. It was confirmed against the live database with a non-destructive
probe. The fix is written and tested —
`TestData/fix_rls_update_policy.mjs` — and needs one command from a mentor who has the
database password.

---

## One Piece of Advice

The 2026 team built a real, shipped, app-store-approved application that collected 1,594
scouting reports across five events. The code compiles clean under TypeScript `strict`
and lints with five warnings.

You are not starting from a broken thing. You are starting from a good thing that is
shaped like last year's game.

Most of your January work is **subtraction and renaming**, not construction. Resist the
urge to rewrite the app. Change what the game changed, and spend the time you save on
the parts that were never good enough — which the improvements document lists for you.
