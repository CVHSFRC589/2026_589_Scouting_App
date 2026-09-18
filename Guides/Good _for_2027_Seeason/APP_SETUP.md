# App Setup and Data Flow

**Replaces:** `FRONTEND_CONNECTION_GUIDE.md`, `FIXING_FRONTEND_DEPENDENCIES.md`,
`SUBMITTING_TO_SUPABASE.md`

Getting the app running on your machine, connecting it to the database, and
understanding how a scouting report travels from a phone to Postgres.

---

## Part 1 — Running the App

### What you need

| Tool | Why |
|---|---|
| Node.js LTS | Runs the tooling |
| Git | See [GIT_WORKFLOW.md](./GIT_WORKFLOW.md) |
| Expo Go (phone) *or* Xcode / Android Studio | Somewhere to run it |
| The team's `.env` values | Ask a lead — **they are not in the repo** |

### Setup

```bash
git clone https://github.com/CVHSFRC589/<repo>.git
cd <repo>/Frontend        # the app lives in Frontend/, not the repo root
npm install
```

Create `Frontend/.env`:

```
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
EXPO_PUBLIC_TBA_API_KEY=...
```

Then:

```bash
npx expo start
```

Scan the QR code with Expo Go, or press `i` / `a` for a simulator.

> **`EXPO_PUBLIC_` is not decoration.** Expo only exposes variables with that prefix to
> app code, and it **inlines them into the JavaScript bundle at build time**. Two
> consequences: you must restart with `npx expo start -c` after editing `.env`, and
> anything you put there ships inside the app where a determined person can read it. The
> Supabase publishable key is designed for that. A secret key never goes there.

### Where the credentials come from

Supabase dashboard → **Project Settings → API**:

| Field | Use |
|---|---|
| Project URL | `EXPO_PUBLIC_SUPABASE_URL` |
| Publishable key (`sb_publishable_…`) | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| Secret key (`sb_secret_…`) | **Never in the app.** Server and admin scripts only. |

Older Supabase projects call these `anon` and `service_role` and issue them as JWTs
starting `eyJ…`. Same roles, different names — either format works in the same slot.

---

## Part 2 — Dependency Problems

Nearly every "it won't start" is a version mismatch. The method below is
SDK-independent, which is the point — the specific numbers change every year.

### The three commands, in order

```bash
npx expo-doctor        # 1. what's wrong?
npx expo install --fix # 2. fix versions to match your SDK
rm -rf node_modules package-lock.json && npm install   # 3. nuclear option
```

`npx expo install <pkg>` instead of `npm install <pkg>` — it picks the version your
Expo SDK expects. This one habit prevents most of these problems.

### Symptom table

| Symptom | Usually |
|---|---|
| Red screen on launch, native module error | Version mismatch → `npx expo install --fix` |
| Works in Expo Go, fails in a build | A native dependency needs a rebuild, not a reload |
| `Unable to resolve module` | Missing install, or a bad import path |
| Metro serving stale code | `npx expo start -c` |
| Types broken after an upgrade | `npx tsc --noEmit` and read the first error only |

> **Fix the first error, then re-run.** One bad type produces fifty downstream errors.
> Errors two through fifty usually disappear on their own.

### Upgrading the SDK

Do it in **December**, never during competition season. Then:

```bash
npx expo install expo@latest
npx expo install --fix
npx expo-doctor
npx tsc --noEmit
npx eas build --profile preview --platform android   # a REAL build
```

That last step is not optional. Native breakage does not appear in `expo start`.

---

## Part 3 — How Data Actually Moves

```
   Scout taps buttons
          │
          ▼
   React state on the screen  (Auto.tsx, Tele.tsx …)
          │  saved as you go
          ▼
   AsyncStorage  ── survives a crash or an accidental back-tap
          │
          ▼
   Shared context  (_ScoutingReportContext.tsx)
          │  accumulates across Pregame → Auto → Tele → Post
          ▼
   scoutingService.ts   ── validates, stamps the user id
          │
          ▼
   supabase.from('scouting_reports').insert(...)
          │
          ▼
   Postgres  ── RLS checks permission, trigger updates `teams`
          │
          ▼
   Receipt back to the phone
```

**Three storage layers, on purpose.** React state is what's on screen and dies with the
screen. AsyncStorage is the crash-safety net — a scout who drops their phone mid-match
does not lose the match. Context carries data across four screens so the final submit
has everything.

### The multi-screen form pattern

Four screens, one report. Without shared state, each screen would have to pass
everything to the next through navigation params, which gets unmanageable fast.

```tsx
// _ScoutingReportContext.tsx  — one provider near the root
const [scoutingReport, setScoutingReport] = useState(defaultReport);

// Any screen contributes its part:
setScoutingReport(prev => ({ ...prev, auto_fuel_scored: counts.FuelScored }));

// The last screen submits the whole thing.
```

**Two traps, both of which bit the 2026 app:**

1. **Reset it between reports.** The context is not cleared when a flow ends, so
   whatever the last match report contained is still sitting there when a pit report
   starts. In 2026 this put stray match counters into 14 pit reports. There is a
   `resetScoutingReport()` in the context — call it when a flow begins.

2. **Don't spread the whole context into an insert** unless every field belongs. Build
   an explicit object for each report type.

### Submitting

Keep the database call in a service module, not in the screen:

```ts
export async function submitMatchReport(report: MatchScoutingReport) {
  if (!report.team_number)   throw new Error('Team number is required');
  if (!report.regional_code) throw new Error('Regional code is required');

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated. Please log in again.');

  const { data, error } = await supabase
    .from('scouting_reports')
    .insert({ ...report, submitted_id: user.id, submitted_at: new Date().toISOString() })
    .select('id, submitted_at, team_number, match_number, regional_code')
    .single();

  if (error) throw new Error(`Failed to submit report: ${error.message}`);
  return data;
}
```

Why a service module: the screen handles buttons, the service handles data. When you
need to submit from a second place, you call a function instead of copying 40 lines.

> ### The single most important habit on this page
>
> **The Supabase client does not throw. It returns `{ data, error }`.**
>
> ```ts
> await supabase.from('whatever').delete().eq('id', 1);   // ✗ silent forever
>
> const { error } = await supabase.from('whatever').delete().eq('id', 1);
> if (error) console.error('Delete failed:', error);      // ✓
> ```
>
> In 2026 an ignored error meant every single submission tried to delete from a table
> that did not exist, for an entire season, and nobody found out until we queried the
> API directly in August. **Check `.error` every time.**

### Submission UX that survives a competition

- Disable the button while submitting (`if (isSubmitting) return`)
- Show a spinner — a phone on gym wifi can take seconds
- Show a receipt with team, match and timestamp, so the scout knows it landed
- Map errors to something a 15-year-old can act on: "No internet — check your
  connection," not `PGRST301`
- Clear the draft **only after** the server confirms

---

## Part 4 — Troubleshooting

| Symptom | Check |
|---|---|
| "Missing Supabase credentials" | `.env` exists in `Frontend/`, vars start `EXPO_PUBLIC_`, restarted with `-c` |
| Insert returns "row violates row-level security" | Signed in? Correct role? Roles are baked into the JWT — sign out and back in |
| Reads return `[]` but data exists | RLS has no SELECT policy for your role |
| "Invalid API key" | Wrong key, stray quotes in `.env`, or the project was paused |
| Works on wifi, fails at the venue | Add timeouts and a retry; assume the network is bad |
| Data submits but stats don't update | The `teams` trigger — see [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) |

**Free Supabase projects pause after a week of inactivity.** In the offseason your first
request of the day may fail while the project wakes. That is not a bug in your code.
