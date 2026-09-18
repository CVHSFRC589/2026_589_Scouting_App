# How the 589 Scouting App Works

**An introduction for new scouting team members.**

Welcome. You're joining a project that has already shipped: the Falkon Scouting app is
live on both the Apple App Store and Google Play, and last season it collected **1,594
scouting reports across five competitions**. Alliance selection decisions were made with
data this app gathered.

This guide explains how it is built — properly, not a simplified version. By the end you
should be able to open any file in the repo and know roughly what it does and why it sits
where it does.

**You do not need to know all of this before you can help.** Read section 1, skim the
diagram in section 2, then jump to whichever path in section 3 covers the thing you have
been asked to work on. Come back for the rest when you need it.

**A note on vocabulary.** Technical words are **bolded and defined** the first time they
appear. If you hit one that isn't, that's a bug in this document — tell someone and we'll
fix it.

---

## Table of Contents

1. [What the App Actually Does](#1-what-the-app-actually-does)
2. [The Stack: What We Build With](#2-the-stack-what-we-build-with)
3. [The Layers: How the Code Is Organised](#3-the-layers-how-the-code-is-organised)
4. [The Seven Data Paths](#4-the-seven-data-paths)
5. [Three Places Data Lives](#5-three-places-data-lives)
6. [Who Does the Work: App or Database?](#6-who-does-the-work-app-or-database)
7. [What Held Up, and What Didn't](#7-what-held-up-and-what-didnt)
8. [Building It Again for a New Game](#8-building-it-again-for-a-new-game)
9. [Where to Start](#9-where-to-start)

---

## 1. What the App Actually Does

Strip away the code and there are three jobs:

1. **Capture.** A scout in the stands watches one robot for one match and records what it
   did — how much it scored, whether it climbed, whether it broke down. Another scout
   visits the pits and records what each robot *can* do.
2. **Store.** Those reports go to a shared database so the whole team sees the same
   numbers, not forty phones each holding a different fragment.
3. **Answer questions.** At 4pm on Saturday, someone has to decide which two teams to
   pick for our alliance. The app turns 1,594 individual observations into an answer.

Everything in the architecture exists to serve one of those three. When you're deciding
how to build something, ask which job it belongs to — it usually settles the question.

---

## 2. The Stack: What We Build With

A **stack** is just the set of technologies a project is built on, named from the user's
screen down to the database.

| Layer | What we use | What it does | Why this one |
|---|---|---|---|
| **App / UI** | React Native 0.81 + Expo SDK 54 | Everything you see on the phone | One codebase runs on both iPhone and Android. A robotics team cannot maintain two separate apps. |
| **Routing** | `expo-router` 6 | Decides which screen you're on | The folder structure *is* the navigation. No separate config to fall out of sync. |
| **Language** | TypeScript 5.9 (`strict` mode) | JavaScript that checks types before it runs | Catches mistakes at your desk instead of at a competition. |
| **Backend** | Supabase | Database, API, logins, file storage, scheduled jobs | One service covers everything, so there is no server we have to run ourselves. |
| **Database** | PostgreSQL (inside Supabase) | Where every report is permanently stored | Industry-standard, and it can do far more of the work than most people expect. |
| **On-device storage** | AsyncStorage | Saves work-in-progress on the phone | So a crash mid-match doesn't lose the report. |
| **Event data** | The Blue Alliance API v3 | Team lists, match schedules, rankings | Free, official, and saves typing in 40 team numbers. |
| **Builds** | EAS Build / Submit / Update | Turns our code into installable apps | Builds in the cloud — you don't need a Mac to ship to iPhone. |
| **Notifications** | `expo-notifications` + Expo push | "Your scouting shift starts in 5 minutes" | Works on both platforms without dealing with Apple's and Google's systems directly. |

### Terms you'll meet constantly

- **API** *(Application Programming Interface)* — a way for one program to ask another
  program for something over the internet. When the app fetches the match schedule, it
  calls The Blue Alliance's API.
- **Backend** — the part that runs on a server rather than on the phone. Ours is Supabase.
- **Client** — the app on the phone. When you read "the client cannot be trusted," it means
  the phone, because anyone can inspect or modify what runs on their own device.
- **SQL** — the language you use to ask a database questions. `SELECT * FROM teams` is SQL.

### The one decision that shaped everything else

**We did not write a backend server.** The app talks to the database almost directly,
through a Supabase component called **PostgREST** (it turns database tables into a web
API automatically).

That has a consequence you have to take seriously:

> **Every rule that matters lives in the database, not the app.**

If the only thing stopping a bad write is an `if` statement in a React component, there is
nothing stopping it at all — because anyone can call the API directly, using the key that
ships inside our published app. Someone did exactly that in testing and confirmed it.

This is still the right trade for a team our size. It removes an entire piece of software
we'd otherwise have to write, host, secure and debug. But it means the database's security
rules have to be correct. That's covered in
[AUTH_AND_SECURITY.md](./AUTH_AND_SECURITY.md).

---

## 3. The Layers: How the Code Is Organised

Everything lives under `Frontend/`. Each layer only talks to the one below it.

```
┌──────────────────────────────────────────────────────────────────────┐
│  SCREENS            app/                                             │
│  what you see       index (login) · home                             │
│                     Pregame → Auto → Tele → Post   (match scouting)  │
│                     PitScouting                                      │
│                     TeamData · RobotData · MatchData · Leaderboard   │
├──────────────────────────────────────────────────────────────────────┤
│  COMPONENTS         components/                                      │
│  reusable pieces    modals · panels · progress bar · accordions      │
├──────────────────────────────────────────────────────────────────────┤
│  CONTEXTS           contexts/AuthContext · app/_ScoutingReportContext │
│  shared memory      who am I  ·  what have I collected so far        │
├──────────────────────────────────────────────────────────────────────┤
│  SERVICES           services/ · data/                                │
│  the only code      scoutingService (saves reports)                  │
│  that talks out     tbaService (fetches event data)                  │
│                     cache · favorites (phone storage)                │
├──────────────────────────────────────────────────────────────────────┤
│  CLIENT             lib/supabase.ts   one configured connection      │
└──────────────────────────────────────────────────────────────────────┘
                                    │
                ┌───────────────────┴───────────────────┐
                ▼                                       ▼
   ┌────────────────────────┐              ┌────────────────────────┐
   │  SUPABASE              │              │  THE BLUE ALLIANCE     │
   │  PostgreSQL database   │              │  event team lists      │
   │  security rules (RLS)  │              │  match schedules       │
   │  views · triggers      │              │  rankings · OPRs       │
   │  logins · file storage │              │  (read-only, theirs)   │
   │  scheduled jobs        │              └────────────────────────┘
   └────────────────────────┘
```

### What a "context" is

A **context** is React's way of sharing data between screens without passing it down
through every screen in between. We have two:

- **`AuthContext`** — who is signed in, and what they're allowed to do.
- **`ScoutingReportContext`** — the report being filled in right now. The match scouting
  flow is four screens, and each adds its part to the same shared object. The last screen
  submits the whole thing.

### The rule that keeps this tidy

**A screen should never talk to the network directly.** It calls a service, and the
service owns the request, the error handling, and the shape of what comes back.

We follow this for *saving* reports and for The Blue Alliance. We broke it for *reading* —
screens call the database inline in about fourteen places. That's the clearest difference
between the parts of this codebase that are pleasant to change and the parts that aren't.
When the schema changes in January, fourteen places have to change instead of one.

### How routing works

`expo-router` turns files into screens. Folder names in parentheses group screens together
without showing up in the address:

```
app/(login)/(regional)/(Scouting)/(MatchScouting)/Auto.tsx   →   /Auto
```

Those groups are how the app says structurally *"you must be logged in"* and *"you must
have picked an event"*, instead of repeating a check in every screen.

> ⚠️ **Every file in `app/` becomes a screen unless its name starts with `_`.** In 2026 a
> shared button component lived in `app/`, which accidentally made `/backButton` a real
> navigable screen in the shipped app. Components belong in `components/`.

---

## 4. The Seven Data Paths

This is the core of the guide. Everything the app does is one of these seven journeys.

---

### Path 1 — Capturing a scouting report

The one that must never lose data.

```
scout taps a counter
      │
      ▼
React state in the screen ──────────► AsyncStorage      (saved immediately)
      │                                    │
      │                                    └─ survives a crash, an accidental
      │                                       back-tap, a dropped phone
      ▼
ScoutingReportContext            builds up across Pregame → Auto → Tele → Post
      │
      ▼
scoutingService.submitMatchReport()      checks it's complete, stamps who sent it
      │
      ▼
supabase.from('scouting_reports').insert()
      │
      ▼
security check → row inserted → triggers fire → saved
      │
      ▼
receipt comes back to the phone       only NOW is it safe to clear the local draft
```

**Why three stages before it ever hits the network:** a match lasts about two and a half
minutes and you get exactly one shot at it. The scout is watching a robot, not the screen.
Losing a report to a crash is unrecoverable in a way that losing almost anything else
isn't.

**The ordering rule:** clear the local draft *after* the server confirms, never before.
Getting that backwards loses data on a bad connection — which is exactly when you're most
likely to be on one.

---

### Path 2 — Reading statistics

```
screen ──► supabase.from('teams' | 'match_reports' | 'pit_reports')
                    │
                    ▼
        security rules filter out rows you're not allowed to see
                    │
                    ▼
        the VIEW runs its query against the real table
                    │
                    ▼
        JSON back to the phone → drawn as tables and charts
```

**A view is a saved query that behaves like a table.** It stores no data of its own — it
re-runs its query every time you read it. We have three:

| View | What it gives you |
|---|---|
| `match_reports` | Only match reports, only the match columns |
| `pit_reports` | Only pit reports, only the pit columns |
| `teams` | One row per team per event, with all the averages computed |

Screens read from views, never from the underlying table. The view owns the filter and
the maths, so no screen can forget it or get it subtly different from the other four.

`teams` computes fifteen statistics per team, including some genuinely fiddly ones —
climb accuracy counts every attempt at every level, so a match where a robot tried twice
counts as two attempts. Writing that correctly in TypeScript five times over is not
realistic. Writing it once in SQL is.

---

### Path 3 — Event data from The Blue Alliance

```
screen ──► tbaService ──► thebluealliance.com/api/v3/...
                                │
                                ▼
              team list · match schedule · rankings · OPRs
                                │
                                ▼
            combined in memory with our own scouting stats
```

**Two sources on one screen, and a clear rule about which wins:**

- **The Blue Alliance is right about the event** — who's playing, in which match, at what
  time, what the official score was.
- **Our database is right about our observations** — how well they played, what their
  robot can do.

Never copy Blue Alliance data into our tables as though we'd observed it. Fetch it fresh
and combine in memory. Then when they correct a schedule, we're correct too, with nothing
to migrate.

*(**OPR** — Offensive Power Rating — is a statistical estimate of how many points a team
contributes, calculated from match scores alone. It's a useful sanity check against our
own scouting.)*

---

### Path 4 — Robot photos

```
camera ──► expo-image-picker ──► image data ──► Supabase Storage
                                                     │
                                                     ▼
                                             public URL returned
                                                     │
                                                     ▼
                                    saved in the report row as text
```

The database stores a **link**, not the image itself. File storage is a separate service
with its own access rules — databases are bad at holding large binary files.

> The 2026 app stored several photos as one comma-separated string in a single column. It
> works, and it is not what you'd design on purpose. One row per photo in its own table is
> the honest shape if you rework this.

---

### Path 5 — Push notifications

```
app starts ──► registers the device ──► push token ──► push_tokens table
                                                             │
mentor sends a shift reminder                                │
      │                                                      │
      ▼                                                      ▼
Edge Function ──────────────► Expo push service ───────► the phone
```

An **Edge Function** is a small program that runs on Supabase's servers rather than on the
phone. This one exists for a security reason: sending a notification to everyone requires
a credential we must never put in the app. An app that can notify one person could be made
to notify all of them.

---

### Path 6 — Scheduled work

```
pg_cron (a scheduler inside PostgreSQL)
      │  on a timer
      ▼
calls an Edge Function ──► checks The Blue Alliance ──► updates rows
```

Work that must happen whether or not anyone has the app open. In 2026 this settled the
scouter prediction game once official match results were published.

> **This path is invisible from the app code.** Nothing in the TypeScript mentions it. If
> you're ever staring at a column that changes and cannot find what changes it, look here.
> And if you add something like this, write it down where the next person will find it.

---

### Path 7 — Logging in

```
email + password ──► Supabase Auth ──► JWT  { who you are, what roles you have }
                                         │
                                         ▼
                       attached to every request the app makes
                                         │
                                         ▼
                    the database checks it on every row, every time
```

A **JWT** (JSON Web Token) is a signed piece of data proving who you are. Signed means the
server can tell if it's been tampered with. The app stores it and sends it with everything.

Our four roles: `viewer` (read only), `scout` (submit reports), `driver` (submit driver
notes), `mentor` (everything, plus delete reports and manage roles).

Two things that trip people up:

- **Roles are stored where users can't edit them.** Supabase has `user_metadata` (the user
  can change it) and `app_metadata` (only the server can). Roles live in `app_metadata`. A
  role in the wrong one is a role anyone can grant themselves.
- **The token is issued at sign-in and doesn't update.** Change someone's role and nothing
  happens until they sign out and back in. Somebody loses an hour to this every season.
  It's not a bug.

---

## 5. Three Places Data Lives

| Where | Holds | How long | Use it for |
|---|---|---|---|
| **React state** | What's on screen right now | Until you leave the screen | Anything the user watches change |
| **AsyncStorage** | Drafts, login token | Until the app is deleted | Work in progress that must survive a crash |
| **PostgreSQL** | Submitted reports, profiles | Permanently | Anything anyone else needs to see |

**The common mistake is skipping the middle one.** A form that only lives in React state
loses everything on a crash. A form that saves to the server on every keystroke is unusable
on competition wifi. Local drafts are the compromise, and they're why the scouting flow
survives a real event.

Two rules we learned the hard way:

- **Keep storage keys in one file.** 2026 used bare strings — `'aFS'`, `'tM'`, `'sTP'` —
  scattered across five files. One typo silently loses a scout's draft, with no error
  message at all.
- **Never clear storage with a "delete everything except" list.** 2026 deleted every key
  except two named ones, so any key added later was destroyed by code that knew nothing
  about it. Keep a list of the keys you own and delete only those.

---

## 6. Who Does the Work: App or Database?

The most important architectural question, and the 2026 app mostly got it right.

```
┌───────────────────────────────────────────────────────────────┐
│  DO IT IN THE DATABASE                                        │
│                                                               │
│  · filtering by report type              → views              │
│  · averages and per-team statistics      → views              │
│  · who may read or write which rows      → RLS policies       │
│  · bookkeeping when a row is inserted    → triggers           │
│  · anything that must happen all-or-     → RPC functions      │
│    nothing                                                    │
│  · anything the phone must not be        → RPC functions      │
│    trusted to calculate                                       │
└───────────────────────────────────────────────────────────────┘
┌───────────────────────────────────────────────────────────────┐
│  DO IT IN THE APP                                             │
│                                                               │
│  · how things look on screen                                  │
│  · combining our data with Blue Alliance data                 │
│  · anything a scout is actively editing                       │
└───────────────────────────────────────────────────────────────┘
```

**Three database features worth knowing by name:**

- **RLS (Row Level Security)** — a rule attached to a table saying which *rows* each user
  may see or change. It runs inside the database, so it applies no matter what the app
  does, including an app with a bug.
- **Trigger** — code that runs automatically when a row is inserted, updated or deleted.
  Ours fill in the scouter's username, award a point for submitting, and copy match
  comments into a comments table.
- **RPC function** — a function stored in the database that the app calls by name. Used
  when several steps must all succeed or all fail together, or when the phone shouldn't be
  trusted with the logic.

### Why push work down into the database

A view is written once and is correct everywhere. The same average calculated in five
screens is five chances to get it different — and nobody notices, because each screen
looks reasonable on its own.

### The trust rule, stated plainly

> **Never let the phone decide something the server acts on.**

The 2026 prediction game calculated its payout multiplier on the phone and sent it to the
server, which trusted it. Anyone able to read the key inside our published app could have
sent any multiplier they liked.

It was a points game, so nothing was at stake. The principle is not nothing — it's the same
principle protecting a season of scouting data from anyone who downloads our app.

---

## 7. What Held Up, and What Didn't

Honest, because knowing which decisions survived a real season is more useful than a
diagram of what we intended.

### Held up

- **One table, filtered views.** 1,594 reports across five events without trouble.
- **The database enforced correctness.** A uniqueness rule in the database — not the check
  in the app — is why there isn't a single duplicate match report all season.
- **The four-screen capture flow.** Sharing one report object across screens was right, and
  it survived intact.
- **Strict TypeScript.** Zero type errors in 15,000 lines isn't luck; it's the compiler
  catching things nobody had time to test.

### Didn't

| Boundary | What happened | The fix |
|---|---|---|
| **Screens ↔ database** | ~14 database calls written inline in screens | Put reads behind services, like writes already are |
| **Shared context ↔ report type** | Pit reports inherited leftover match data, because the shared object is never reset | Reset it when a flow starts; build each insert from an explicit object |
| **Schema ↔ types** | The same field list typed by hand in four files, already disagreeing | Generate the types from the database |
| **Logic ↔ UI** | Scoring maths lives inside screen components, so none of it can be tested | Move pure calculations into their own modules |
| **App ↔ season** | Event codes and the year hardcoded in six places *and one database rule* | One `season.ts` file; a table instead of a hardcoded rule |

**The pattern:** everything that leaked, leaked because something was written down in more
than one place. That's the whole lesson. When you find yourself typing the same list
twice, that's the bug — you just haven't hit it yet.

---

## 8. Building It Again for a New Game

The game changes every January. The app mostly doesn't.

**Stays the same — roughly 70%:** logins, roles, security rules, the three storage tiers,
the four-screen capture flow, Blue Alliance integration, builds and releases, navigation,
profile and mentor tools.

**Changes:** the scoring fields, and everything that names them — the database columns, the
views, the capture screens, the stats screens, the types.

### The order to build in

```
1. What decides alliance selection this year?        ← answer BEFORE writing code
2. Design the report columns from that answer
3. Views for the filtered subsets and the per-team rollup
4. Security rules — written and attacked before real data exists
5. Generate types from the schema
6. Capture screens — one reusable counter component, not copy-paste
7. Stats screens reading from the views
8. Test against last season's real data in TestData/
```

**Steps 1 and 2 are the whole game.** Everything after is mechanical. Teams that get this
wrong build a beautiful app that collects the wrong things.

Last season the app collected 41 fields per report and the strategy team used about eight.
That's not wasted work — you can't know in January which eight — but **more fields is not
better scouting.** Every extra field is one more thing a scout has to tap correctly while
watching a match at full speed.

### Checklist for a new season's architecture

- [ ] One `season.ts` with the year, the event list, and any URLs built from them
- [ ] Event list in a **database table**, not a hardcoded rule — so adding a late event
      doesn't need an app store release
- [ ] Types generated from the schema, not hand-written
- [ ] Reads behind services, like writes already are
- [ ] One reusable counter component; no copy-pasted scoring UI
- [ ] Scoring maths in plain functions, tested against `TestData/`
- [ ] Storage keys in one file
- [ ] Shared context reset when a capture flow begins
- [ ] Security rules on every table — and **try to break them** before trusting them
- [ ] Nothing in `app/` that isn't a screen

---

## 9. Where to Start

If you're new and want something real to do:

**To understand the app:** run it (see [APP_SETUP.md](./APP_SETUP.md)), sign in, and
submit a report in Demo mode. Then open `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Auto.tsx`
and find the code behind the button you just tapped. That connection — screen you saw, code
you're reading — is the thing worth building first.

**To make a first contribution:** open
[SUGGESTED_IMPROVEMENTS_FOR_2027.md](./SUGGESTED_IMPROVEMENTS_FOR_2027.md) and look at the
P3 items near the end. They're small, safe, and deliberately chosen to make you read
around the codebase. Each one has a file, a line number, and a prompt you can start from.

**To explore the data without touching code:** open
`TestData/2026/csv/scouting_reports.csv` in a spreadsheet. That's every report from last
season. Sorting and filtering it will teach you more about what this app is *for* than any
amount of reading.

**One habit worth having from day one:** when you ask an AI assistant for help, ask it to
*explain before it edits*. The difference between a team that uses these tools well and one
that doesn't is whether you can still answer "why is it written this way?" at a competition,
with twenty minutes before your match.

---

## Further Reading

| For | Read |
|---|---|
| Getting the app running on your machine | [APP_SETUP.md](./APP_SETUP.md) |
| Branches, commits, pull requests | [GIT_WORKFLOW.md](./GIT_WORKFLOW.md) |
| Designing tables, views, triggers | [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) |
| Logins, roles and security rules in depth | [AUTH_AND_SECURITY.md](./AUTH_AND_SECURITY.md) |
| The Blue Alliance integration | [BLUE_ALLIANCE_API.md](./BLUE_ALLIANCE_API.md) |
| Getting a build into the app stores | [SHIPPING_TO_APP_STORES.md](./SHIPPING_TO_APP_STORES.md) |
| The 41 things worth fixing | [SUGGESTED_IMPROVEMENTS_FOR_2027.md](./SUGGESTED_IMPROVEMENTS_FOR_2027.md) |
| The 2026 database, exactly as it shipped | [../SUPABASE_2026_DB_INIT.md](../SUPABASE_2026_DB_INIT.md) |
