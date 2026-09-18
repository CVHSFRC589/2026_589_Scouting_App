# The Blue Alliance API

**Replaces:** `BLUE_ALLIANCE_API_GUIDE.md`

TBA gives you the event roster, the match schedule, rankings and OPRs — everything you
would otherwise have to type in by hand. It is free, and it is the single highest-value
external service the scouting app uses.

---

## 1. Get a Key

1. Sign in at <https://www.thebluealliance.com>
2. **Account → Read API Keys**
3. Describe it (`589 Scouting App`) and create it

Put it in `Frontend/.env`:

```
EXPO_PUBLIC_TBA_API_KEY=your_key_here
```

> ⚠️ **This one is a real secret**, unlike the Supabase publishable key. It is not
> protected by anything. It is also **compiled into the app bundle** at build time,
> which means rotating it breaks every installed copy of the app until a new build
> ships. Rotate in the offseason, never during competition week.

---

## 2. Key Formats

TBA identifies things with predictable string keys. Learn these four and the API mostly
explains itself.

| Thing | Format | Example |
|---|---|---|
| Team | `frc` + number | `frc589` |
| Event | year + code | `2027caven` |
| Match | event + level + number | `2027caven_qm42` |
| Competition level | `qm`, `qf`, `sf`, `f` | `qm` = qualification |

**The event key is where seasons break.** Every code carries the year. On January 1
every 2026 code becomes wrong — see
[SEASON_ROLLOVER_CHECKLIST.md](./SEASON_ROLLOVER_CHECKLIST.md).

Find real codes at `thebluealliance.com/events/<year>` — the code is in the URL.

---

## 3. The Endpoints Worth Knowing

Base URL: `https://www.thebluealliance.com/api/v3`
Auth: send your key in the `X-TBA-Auth-Key` header.

| Endpoint | Returns | Used for |
|---|---|---|
| `/event/{key}/teams/simple` | Teams at an event | Populating team dropdowns |
| `/event/{key}/matches/simple` | Full match schedule + alliances | Match lists, upcoming matches |
| `/event/{key}/rankings` | Current standings | Sorting the leaderboard |
| `/event/{key}/oprs` | OPR / DPR / CCWM | Independent strength estimate |
| `/team/frc{n}` | Team details | Nicknames, location |

Use `/simple` variants where they exist. They return far less data and you rarely need
the rest.

**Team avatars** are not an API call — just an image URL:

```
https://www.thebluealliance.com/avatar/{YEAR}/frc{TEAM}.png
```

Put `{YEAR}` behind a constant. In 2026 it was hardcoded in five different files.

---

## 4. A Service Module

Keep every TBA call in one file. One place for the key, the base URL, the error
handling, and the caching.

```ts
const TBA_BASE_URL = 'https://www.thebluealliance.com/api/v3';
const TBA_API_KEY = process.env.EXPO_PUBLIC_TBA_API_KEY;

async function tbaFetch<T>(endpoint: string): Promise<T> {
  if (!TBA_API_KEY) throw new Error('TBA API key missing — add EXPO_PUBLIC_TBA_API_KEY to .env');

  const res = await fetch(`${TBA_BASE_URL}${endpoint}`, {
    headers: { 'X-TBA-Auth-Key': TBA_API_KEY, Accept: 'application/json' },
  });

  if (!res.ok) {
    if (res.status === 401) throw new Error('TBA API key is invalid.');
    if (res.status === 404) throw new Error(`Not found on TBA: ${endpoint}`);
    throw new Error(`TBA error: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export const tbaService = {
  getEventTeams:    (k: string) => tbaFetch<TBATeamSimple[]>(`/event/${k}/teams/simple`),
  getEventMatches:  (k: string) => tbaFetch<TBAMatchSimple[]>(`/event/${k}/matches/simple`),
  getEventRankings: (k: string) => tbaFetch<TBARankings>(`/event/${k}/rankings`).catch(() => null),
  getEventOPRs:     (k: string) => tbaFetch<TBAOPRs>(`/event/${k}/oprs`).catch(() => null),
};
```

**Rankings and OPRs return `null` rather than throwing**, because they genuinely do not
exist until qualification matches have been played. An event that hasn't started is not
an error — design for it.

---

## 5. Caching — Do This in 2027

The 2026 app had **no caching**. `getEventTeams()` and `getEventMatches()` were called
from five different screens, and every navigation re-downloaded the full event roster.
A team list does not change during a competition.

```ts
const cache = new Map<string, { data: unknown; expires: number }>();

async function tbaFetch<T>(endpoint: string, ttlMs = 5 * 60_000): Promise<T> {
  const hit = cache.get(endpoint);
  if (hit && hit.expires > Date.now()) return hit.data as T;

  const data = await realFetch<T>(endpoint);
  cache.set(endpoint, { data, expires: Date.now() + ttlMs });
  return data;
}
```

Suggested TTLs:

| Data | TTL | Why |
|---|---|---|
| Event team list | 60 min | Fixed once the event starts |
| Match schedule | 5 min | Times shift; the list rarely does |
| Rankings / OPRs | 5 min | Updates as matches complete |
| Team details | 24 h | Essentially static |

**Persist the team list to AsyncStorage too.** Then the app opens usefully on venue wifi
that isn't cooperating — which, at some point in the season, it will not.

The polite version is HTTP caching: TBA supports `ETag` and `If-Modified-Since`. Send
back the `ETag` you got, and a `304 Not Modified` costs almost nothing. Worth learning
once.

---

## 6. Rate Limits and Etiquette

TBA is run by volunteers and it is free. Don't hammer it.

- Cache aggressively — see above
- Never call TBA inside a render or a `map` over teams
- Batch: one `/event/{key}/teams/simple` beats 40 `/team/frc{n}` calls
- Give your key a real description so TBA can contact you if something misbehaves

---

## 7. Handling Reality

**Not every team is in TBA the way you expect.** Add your own team as a fallback when a
roster comes back without it — 2026 did exactly this for team 589 in demo mode.

**Data appears over time.** Before an event: teams yes, schedule maybe, rankings no.
Mid-event: everything. Design every screen to render with rankings missing.

**Playoff matches are shaped differently.** `qm` matches have a meaningful
`match_number`; `sf`/`f` matches also use `set_number`. Sort by `(comp_level,
set_number, match_number)` or playoffs come out shuffled.

**Alliances can have fewer than three teams** in surrogate and playoff situations. Don't
assume `team_keys.length === 3`.

---

## 8. Troubleshooting

| Symptom | Cause |
|---|---|
| `401 Unauthorized` | Bad key, or the header is not `X-TBA-Auth-Key` |
| `404` on an event | Wrong year prefix, or the event isn't published yet |
| Rankings always `null` | No qualification matches played yet — expected |
| Avatars all fall back to the FIRST icon | The year in the avatar URL is last season's |
| Slow screens on venue wifi | No caching — Section 5 |
| Works in the simulator, fails on a phone | Missing `.env`, or `EXPO_PUBLIC_` prefix missing |

**Test any endpoint from your terminal before debugging the app:**

```bash
curl -H "X-TBA-Auth-Key: $TBA_KEY" \
  https://www.thebluealliance.com/api/v3/event/2027caven/teams/simple
```

If curl works and the app doesn't, the problem is in your app. That single check saves
hours.

---

## Reference

- API docs: <https://www.thebluealliance.com/apidocs/v3>
- Get a key: <https://www.thebluealliance.com/account>
- Find event codes: `thebluealliance.com/events/<year>`
