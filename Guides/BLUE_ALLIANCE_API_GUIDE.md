# The Blue Alliance API Integration Guide

This guide walks you through integrating The Blue Alliance (TBA) API into the scouting app. By the end, you'll be able to pull team names, event rankings, and performance statistics (OPR/DPR) from TBA and display them alongside your own scouting data.

---

## Table of Contents

1. [What is The Blue Alliance API?](#1-what-is-the-blue-alliance-api)
2. [Prerequisites](#2-prerequisites)
3. [Getting Your API Key](#3-getting-your-api-key)
4. [Storing the API Key](#4-storing-the-api-key)
5. [Understanding Keys and Endpoints](#5-understanding-keys-and-endpoints)
6. [Creating the TBA Service](#6-creating-the-tba-service)
7. [TypeScript Interfaces for TBA Data](#7-typescript-interfaces-for-tba-data)
8. [Building the Service Functions](#8-building-the-service-functions)
9. [Using TBA Data in Components](#9-using-tba-data-in-components)
10. [Integrating with the Leaderboard](#10-integrating-with-the-leaderboard)
11. [Caching TBA Data Locally](#11-caching-tba-data-locally)
12. [Best Practices](#12-best-practices)
13. [Troubleshooting](#13-troubleshooting)

---

## 1. What is The Blue Alliance API?

The Blue Alliance (TBA) is a community-maintained database of FRC competition data. Their API gives us free access to:

- **Team info** -- names, locations, rookie year, website
- **Event data** -- which teams are attending, match schedules, results
- **Rankings** -- official event rankings (wins, losses, ranking points)
- **Performance stats** -- OPR, DPR, and CCWM calculated from match scores

### Why Use It?

Right now, our scouting app collects data from our own scouts in the stands. TBA lets us supplement that data with official stats:

```
┌─────────────────────┐     ┌─────────────────────┐
│   Our Scouting App  │     │  The Blue Alliance   │
│                     │     │                      │
│  - Driver ratings   │     │  - Team names        │
│  - Fuel scored      │     │  - Official rankings │
│  - Climb success    │  +  │  - OPR / DPR stats   │
│  - Scout comments   │     │  - Match scores      │
│  - Quick tags       │     │  - Win/loss records  │
│                     │     │                      │
└─────────┬───────────┘     └──────────┬───────────┘
          │                            │
          └────────────┬───────────────┘
                       │
                       ▼
          ┌────────────────────────┐
          │  Better Alliance       │
          │  Selection Decisions   │
          └────────────────────────┘
```

### How Our App Already Fetches Data

Our app already uses two data sources:

| Source | How We Access It | Example File |
|--------|-----------------|--------------|
| **Supabase** (our database) | `supabase.from('table').select()` | `scoutingService.ts` |
| **Our backend API** | `fetch(BASE_URL + endpoint)` | `processing.tsx` |

TBA will be a third source, and we'll build it following the same `fetch()` pattern used in `processing.tsx`.

---

## 2. Prerequisites

Before starting, make sure you have:

- [ ] The app running locally (`npx expo start`)
- [ ] A free account on [thebluealliance.com](https://www.thebluealliance.com)
- [ ] Basic understanding of `async/await` and `fetch()`
- [ ] Familiarity with how `processing.tsx` works (read through it first!)

---

## 3. Getting Your API Key

TBA requires an API key for every request. Here's how to get one:

1. Go to [thebluealliance.com](https://www.thebluealliance.com) and create an account (or sign in)
2. Go to your **Account Dashboard** at [thebluealliance.com/account](https://www.thebluealliance.com/account)
3. Scroll down to the **Read API Keys** section
4. Enter a description like `589 Scouting App` and click **Add New Key**
5. Copy the generated key -- it will look something like: `abcdef1234567890abcdef1234567890abcdef1234567890`

> **Important**: This is a *read-only* key. It can only read public data from TBA -- it can't modify anything. It's safe for our use case, but don't post it publicly (e.g., don't commit it to GitHub).

---

## 4. Storing the API Key

We store the key the same way we store our Supabase credentials -- in the `.env` file using the `EXPO_PUBLIC_` prefix.

### Step 1: Add to `.env`

Open `Frontend/.env` and add a new line:

```env
EXPO_PUBLIC_SUPABASE_URL=https://zrgralboiwmbunmsrehz.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_jAhPv5RtLmwgz_...
EXPO_PUBLIC_TBA_API_KEY=your_api_key_here
```

Replace `your_api_key_here` with the actual key from Step 3.

> ⚠️ **The Supabase URL and key shown here are the 2026 project's.** If your team is on a
> different Supabase project — a new organization account, a fresh 2027 project, or a
> rebuilt copy — **both values are different**. Find yours at
> **Supabase Dashboard → your project → Project Settings (gear icon) → API Keys**, and
> copy the **Project URL** and the **Publishable key**. On older projects the same two
> live under **Project Settings → API** as the Project URL and the **anon/public** key
> (a long `eyJ...` JWT). Never use the **Secret** / `service_role` key in `.env`.
> See [FRONTEND_CONNECTION_GUIDE.md](./FRONTEND_CONNECTION_GUIDE.md#where-these-come-from).


### Step 2: Verify `.gitignore`

Make sure `.env` is listed in the `.gitignore` file so your API key doesn't get pushed to GitHub. Check the root `.gitignore`:

```
.env
```

This is already there -- just double-check.

### How Environment Variables Work in Expo

Expo makes any variable starting with `EXPO_PUBLIC_` available in your app code via `process.env`:

```tsx
// This works because the variable name starts with EXPO_PUBLIC_
const apiKey = process.env.EXPO_PUBLIC_TBA_API_KEY;
```

> **Note**: After changing `.env`, you must **restart** the Expo dev server (`Ctrl+C` then `npx expo start` again). Environment variables are loaded at build time, not at runtime.

---

## 5. Understanding Keys and Endpoints

### The Base URL

All TBA API v3 requests go to:

```
https://www.thebluealliance.com/api/v3
```

### Authentication Header

Every request must include this header:

```
X-TBA-Auth-Key: your_api_key_here
```

### Team Keys vs Team Numbers

TBA uses **team keys** instead of plain numbers. The format is `frc` + the team number:

| Team Number | TBA Team Key |
|-------------|-------------|
| 589         | `frc589`    |
| 254         | `frc254`    |
| 1678        | `frc1678`   |

In code, converting is simple:

```tsx
const teamKey = `frc${teamNumber}`;     // number -> key
const teamNumber = parseInt(key.replace('frc', '')); // key -> number
```

### Event Keys

Events use a key format of `year` + `event code`:

| Event | TBA Event Key |
|-------|--------------|
| 2026 Aerospace Valley | `2026caae` |
| 2026 Ventura | `2026caven` |

These match the regional codes we already use in our cache! That's convenient.

### The Endpoints We Care About

Here are the TBA endpoints most useful for our scouting app:

| What We Want | Endpoint | Returns |
|-------------|----------|---------|
| Team name and info | `GET /team/frc589` | Nickname, city, state, rookie year |
| All teams at an event | `GET /event/2026caae/teams/simple` | Array of teams with names |
| Official event rankings | `GET /event/2026caae/rankings` | Rank, W-L-T, ranking points |
| OPR/DPR/CCWM stats | `GET /event/2026caae/oprs` | Offensive/defensive power ratings |
| Match results | `GET /event/2026caae/matches/simple` | Scores, alliances per match |

---

## 6. Creating the TBA Service

We'll create a new service file that follows the same pattern as `processing.tsx`. This keeps all TBA logic in one place.

### Step 1: Create the File

Create a new file at `Frontend/data/tbaService.ts`:

```tsx
/**
 * The Blue Alliance API Service
 *
 * Provides functions to fetch team info, event rankings, and
 * performance stats from The Blue Alliance API v3.
 *
 * API Docs: https://www.thebluealliance.com/apidocs/v3
 */

const TBA_BASE_URL = 'https://www.thebluealliance.com/api/v3';
const TBA_API_KEY = process.env.EXPO_PUBLIC_TBA_API_KEY;
```

### Step 2: Create the Fetch Helper

Every TBA request needs the same auth header. Instead of repeating it in every function, create a helper:

```tsx
/**
 * Makes an authenticated GET request to the TBA API.
 * All TBA endpoints are GET-only (read-only API).
 *
 * @param endpoint - The API path after /api/v3 (e.g., '/team/frc589')
 * @returns The parsed JSON response
 * @throws Error if the request fails or the API key is missing
 */
async function tbaFetch<T>(endpoint: string): Promise<T> {
    if (!TBA_API_KEY) {
        throw new Error(
            'TBA API key is missing! Add EXPO_PUBLIC_TBA_API_KEY to your .env file'
        );
    }

    const response = await fetch(`${TBA_BASE_URL}${endpoint}`, {
        method: 'GET',
        headers: {
            'X-TBA-Auth-Key': TBA_API_KEY,
            'Accept': 'application/json',
        },
    });

    if (!response.ok) {
        if (response.status === 401) {
            throw new Error('TBA API key is invalid. Check your .env file.');
        }
        throw new Error(`TBA API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
}
```

### Why a Generic Helper?

Look at this line: `async function tbaFetch<T>(endpoint: string): Promise<T>`

The `<T>` is a TypeScript **generic**. It lets us tell TypeScript what type of data each endpoint returns. You'll see this in action in Section 8 when we call it:

```tsx
// TypeScript knows this returns a TBATeam object
const team = await tbaFetch<TBATeam>('/team/frc589');

// TypeScript knows this returns an array of TBATeamSimple objects
const teams = await tbaFetch<TBATeamSimple[]>('/event/2026caae/teams/simple');
```

This means you get autocomplete and type checking for every endpoint's response.

---

## 7. TypeScript Interfaces for TBA Data

Add these interfaces to `Frontend/data/tbaService.ts`, above the `tbaFetch` function. These describe the shape of the data TBA sends back.

### Team Info

```tsx
/** Full team object returned by /team/{team_key} */
export interface TBATeam {
    key: string;           // "frc589"
    team_number: number;   // 589
    nickname: string;      // "Falkon Robotics"
    name: string;          // Full official name (sponsor + school + team name)
    city: string;          // "Camarillo"
    state_prov: string;    // "California"
    country: string;       // "USA"
    rookie_year: number;   // 2001
    website: string | null;
}

/** Simplified team object returned by /event/{event_key}/teams/simple */
export interface TBATeamSimple {
    key: string;           // "frc589"
    team_number: number;   // 589
    nickname: string;      // "Falkon Robotics"
    city: string | null;
    state_prov: string | null;
    country: string | null;
}
```

### Event Rankings

```tsx
/** Rankings response from /event/{event_key}/rankings */
export interface TBARankings {
    rankings: TBARankingEntry[];
}

export interface TBARankingEntry {
    rank: number;                // 1, 2, 3, ...
    team_key: string;            // "frc589"
    record: {
        wins: number;
        losses: number;
        ties: number;
    };
    matches_played: number;
    qual_average: number | null; // Average qualification score
    sort_orders: number[];       // Ranking sort values (RP, etc.)
    extra_stats: number[];       // Additional computed stats
}
```

### OPR / DPR / CCWM Stats

```tsx
/**
 * OPR (Offensive Power Rating) response from /event/{event_key}/oprs
 *
 * Each field is an object mapping team keys to numbers:
 *   { "frc589": 45.2, "frc254": 82.1, ... }
 *
 * - OPR: How many points a team contributes to their alliance (higher = better)
 * - DPR: How many points a team prevents the other alliance from scoring (higher = better defense)
 * - CCWM: Calculated Contribution to Winning Margin (OPR - DPR, higher = better overall)
 */
export interface TBAOPRs {
    oprs: { [teamKey: string]: number };
    dprs: { [teamKey: string]: number };
    ccwms: { [teamKey: string]: number };
}
```

### Match Data (Simple)

```tsx
/** Simplified match object from /event/{event_key}/matches/simple */
export interface TBAMatchSimple {
    key: string;               // "2026caae_qm1"
    comp_level: string;        // "qm" (quals), "sf" (semis), "f" (finals)
    match_number: number;      // 1, 2, 3, ...
    set_number: number;        // Set number (for playoffs)
    alliances: {
        red: {
            team_keys: string[];  // ["frc589", "frc254", "frc1678"]
            score: number;
        };
        blue: {
            team_keys: string[];
            score: number;
        };
    };
    winning_alliance: string;  // "red", "blue", or "" (tie)
    time: number | null;       // Unix timestamp of match
}
```

---

## 8. Building the Service Functions

Now add the actual service functions to `Frontend/data/tbaService.ts`. These are the functions your components will call.

```tsx
export const tbaService = {

    // ─── Team Info ─────────────────────────────────────────────

    /**
     * Get detailed info for a single team.
     * Use this when you want the full profile (name, location, rookie year).
     *
     * Example: tbaService.getTeam(589)
     */
    getTeam: async (teamNumber: number): Promise<TBATeam> => {
        return tbaFetch<TBATeam>(`/team/frc${teamNumber}`);
    },

    /**
     * Get all teams competing at an event (simplified).
     * Returns team numbers and nicknames -- good for dropdowns and lists.
     *
     * Example: tbaService.getEventTeams('2026caae')
     */
    getEventTeams: async (eventKey: string): Promise<TBATeamSimple[]> => {
        return tbaFetch<TBATeamSimple[]>(`/event/${eventKey}/teams/simple`);
    },

    // ─── Rankings ──────────────────────────────────────────────

    /**
     * Get official event rankings.
     * Returns rank, win-loss-tie record, and matches played.
     *
     * Example: tbaService.getEventRankings('2026caae')
     */
    getEventRankings: async (eventKey: string): Promise<TBARankings | null> => {
        try {
            return await tbaFetch<TBARankings>(`/event/${eventKey}/rankings`);
        } catch (error) {
            // Rankings may not exist yet if the event hasn't started
            console.log('Rankings not available yet for', eventKey);
            return null;
        }
    },

    // ─── Performance Stats ─────────────────────────────────────

    /**
     * Get OPR, DPR, and CCWM for all teams at an event.
     * These stats are calculated by TBA from official match scores.
     *
     * Returns null if not enough matches have been played yet.
     *
     * Example: tbaService.getEventOPRs('2026caae')
     */
    getEventOPRs: async (eventKey: string): Promise<TBAOPRs | null> => {
        try {
            return await tbaFetch<TBAOPRs>(`/event/${eventKey}/oprs`);
        } catch (error) {
            console.log('OPR data not available yet for', eventKey);
            return null;
        }
    },

    // ─── Match Data ────────────────────────────────────────────

    /**
     * Get all matches at an event (simplified).
     * Includes scores and alliance compositions.
     *
     * Example: tbaService.getEventMatches('2026caae')
     */
    getEventMatches: async (eventKey: string): Promise<TBAMatchSimple[]> => {
        return tbaFetch<TBAMatchSimple[]>(`/event/${eventKey}/matches/simple`);
    },

    // ─── Convenience Helpers ───────────────────────────────────

    /**
     * Get the OPR for a specific team at an event.
     * Returns null if data isn't available.
     *
     * Example: tbaService.getTeamOPR(589, '2026caae')
     */
    getTeamOPR: async (
        teamNumber: number,
        eventKey: string
    ): Promise<{ opr: number; dpr: number; ccwm: number } | null> => {
        const oprs = await tbaService.getEventOPRs(eventKey);
        if (!oprs) return null;

        const teamKey = `frc${teamNumber}`;
        if (!(teamKey in oprs.oprs)) return null;

        return {
            opr: Math.round(oprs.oprs[teamKey] * 10) / 10,
            dpr: Math.round(oprs.dprs[teamKey] * 10) / 10,
            ccwm: Math.round(oprs.ccwms[teamKey] * 10) / 10,
        };
    },

    /**
     * Get a team's win-loss-tie record at an event.
     * Returns null if rankings aren't posted yet.
     *
     * Example: tbaService.getTeamRecord(589, '2026caae')
     */
    getTeamRecord: async (
        teamNumber: number,
        eventKey: string
    ): Promise<{ rank: number; wins: number; losses: number; ties: number } | null> => {
        const rankings = await tbaService.getEventRankings(eventKey);
        if (!rankings) return null;

        const teamKey = `frc${teamNumber}`;
        const entry = rankings.rankings.find(r => r.team_key === teamKey);
        if (!entry) return null;

        return {
            rank: entry.rank,
            wins: entry.record.wins,
            losses: entry.record.losses,
            ties: entry.record.ties,
        };
    },
};
```

---

## 9. Using TBA Data in Components

Here's how to use the service in a React component. This follows the exact same pattern you already use in `Leaderboard.tsx` and `TeamData.tsx`.

### Basic Example: Show a Team's Name

```tsx
import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { tbaService, TBATeam } from '@/data/tbaService';

const TeamProfile = ({ teamNumber }: { teamNumber: number }) => {
    const [team, setTeam] = useState<TBATeam | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const loadTeam = async () => {
            try {
                const data = await tbaService.getTeam(teamNumber);
                setTeam(data);
            } catch (err) {
                setError('Failed to load team info');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        loadTeam();
    }, [teamNumber]);

    if (loading) return <ActivityIndicator />;
    if (error) return <Text>{error}</Text>;
    if (!team) return null;

    return (
        <View>
            <Text style={{ fontSize: 24, fontWeight: 'bold' }}>
                Team {team.team_number} - {team.nickname}
            </Text>
            <Text>{team.city}, {team.state_prov}</Text>
            <Text>Rookie Year: {team.rookie_year}</Text>
        </View>
    );
};
```

### Pattern Breakdown

Notice the pattern -- it's the same one used everywhere in our app:

```
1. useState for data, loading, and error
2. useEffect to trigger the fetch when a dependency changes
3. try/catch/finally inside an async function
4. Conditional rendering based on loading/error/data state
```

If you understand `Leaderboard.tsx`, you already understand this pattern.

---

## 10. Integrating with the Leaderboard

The most impactful integration is enriching the leaderboard with TBA data. Here's the approach.

### What We Want

Right now, the leaderboard shows team numbers with our scouting data. With TBA, we can add:

| Column | Source | Example |
|--------|--------|---------|
| Team # | Our app | 589 |
| Team Name | **TBA** | Falkon Robotics |
| Rank | **TBA** | #3 |
| W-L-T | **TBA** | 8-2-0 |
| OPR | **TBA** | 45.2 |
| Avg Driver Rating | Our scouting | 4.2 |
| Avg Fuel Scored | Our scouting | 12.5 |

### Step 1: Fetch TBA Data Alongside Supabase Data

In the leaderboard component, load TBA data in a separate `useEffect` that runs when the regional code is available. This keeps TBA calls independent from Supabase calls.

```tsx
import { tbaService, TBATeamSimple, TBAOPRs, TBARankings } from '@/data/tbaService';

// Inside the Leaderboard component, add new state:
const [tbaTeams, setTbaTeams] = useState<TBATeamSimple[]>([]);
const [tbaOPRs, setTbaOPRs] = useState<TBAOPRs | null>(null);
const [tbaRankings, setTbaRankings] = useState<TBARankings | null>(null);

// Add a new useEffect for TBA data:
useEffect(() => {
    if (!regionalCode) return;

    const loadTBAData = async () => {
        try {
            // Fetch all three in parallel for speed
            const [teams, oprs, rankings] = await Promise.all([
                tbaService.getEventTeams(regionalCode),
                tbaService.getEventOPRs(regionalCode),
                tbaService.getEventRankings(regionalCode),
            ]);

            setTbaTeams(teams);
            setTbaOPRs(oprs);
            setTbaRankings(rankings);
        } catch (error) {
            console.error('Failed to load TBA data:', error);
            // Don't set an error state -- TBA data is supplementary.
            // The leaderboard should still work without it.
        }
    };

    loadTBAData();
}, [regionalCode]);
```

### Step 2: Create Lookup Helpers

TBA returns arrays and objects keyed by team key (`frc589`). Create helper functions to quickly look up data for a given team number:

```tsx
// Helper to find a team's nickname from TBA data
const getTeamName = (teamNumber: number): string => {
    const team = tbaTeams.find(t => t.team_number === teamNumber);
    return team?.nickname || `Team ${teamNumber}`;
};

// Helper to get a team's OPR
const getTeamOPR = (teamNumber: number): number | null => {
    if (!tbaOPRs) return null;
    const key = `frc${teamNumber}`;
    return key in tbaOPRs.oprs
        ? Math.round(tbaOPRs.oprs[key] * 10) / 10
        : null;
};

// Helper to get a team's rank and record
const getTeamRank = (teamNumber: number): TBARankingEntry | null => {
    if (!tbaRankings) return null;
    return tbaRankings.rankings.find(
        r => r.team_key === `frc${teamNumber}`
    ) || null;
};
```

### Step 3: Use in the Render

When rendering each team row, call the helpers:

```tsx
// Inside your team list rendering:
<View style={styles.teamRow}>
    <Text style={styles.teamNumber}>{team.team_number}</Text>
    <Text style={styles.teamName}>{getTeamName(team.team_number)}</Text>

    {/* Official rank from TBA */}
    {getTeamRank(team.team_number) && (
        <Text style={styles.rank}>
            #{getTeamRank(team.team_number)!.rank}
        </Text>
    )}

    {/* OPR from TBA */}
    {getTeamOPR(team.team_number) !== null && (
        <Text style={styles.opr}>
            OPR: {getTeamOPR(team.team_number)}
        </Text>
    )}

    {/* Our scouting data */}
    <Text style={styles.driverRating}>
        Driver: {team.avg_driver_rating}
    </Text>
</View>
```

### Key Design Decision: Parallel Fetches with `Promise.all`

Notice we use `Promise.all` to fetch teams, OPRs, and rankings **at the same time**:

```tsx
const [teams, oprs, rankings] = await Promise.all([
    tbaService.getEventTeams(regionalCode),
    tbaService.getEventOPRs(regionalCode),
    tbaService.getEventRankings(regionalCode),
]);
```

Without `Promise.all`, these would run one after another (sequentially):

```
Sequential:  |--teams--|--oprs--|--rankings--|  = ~3 seconds total
Parallel:    |--teams--|                        = ~1 second total
             |--oprs---|
             |--rankings--|
```

`Promise.all` sends all three requests at once and waits for all of them to finish. This is much faster -- especially on slow competition Wi-Fi.

---

## 11. Caching TBA Data Locally

At competitions, Wi-Fi can be unreliable. TBA data doesn't change very quickly (rankings update after each match), so we can cache it locally to reduce network requests.

### Simple In-Memory Cache

This approach stores TBA data in a module-level variable that persists for the lifetime of the app session:

```tsx
// Add to the top of tbaService.ts, below the constants

interface TBACache {
    eventTeams: { [eventKey: string]: { data: TBATeamSimple[]; timestamp: number } };
    eventOPRs: { [eventKey: string]: { data: TBAOPRs; timestamp: number } };
    eventRankings: { [eventKey: string]: { data: TBARankings; timestamp: number } };
}

const cache: TBACache = {
    eventTeams: {},
    eventOPRs: {},
    eventRankings: {},
};

// Cache duration: 5 minutes (in milliseconds)
const CACHE_DURATION = 5 * 60 * 1000;

function isCacheValid(timestamp: number): boolean {
    return Date.now() - timestamp < CACHE_DURATION;
}
```

Then update a service function to use the cache (example with `getEventTeams`):

```tsx
getEventTeams: async (eventKey: string): Promise<TBATeamSimple[]> => {
    // Check cache first
    const cached = cache.eventTeams[eventKey];
    if (cached && isCacheValid(cached.timestamp)) {
        return cached.data;
    }

    // Cache miss -- fetch from TBA
    const data = await tbaFetch<TBATeamSimple[]>(
        `/event/${eventKey}/teams/simple`
    );

    // Store in cache
    cache.eventTeams[eventKey] = { data, timestamp: Date.now() };

    return data;
},
```

### When to Cache vs. When to Fetch Fresh

| Data Type | How Often It Changes | Cache Duration |
|-----------|---------------------|----------------|
| Team names | Never during an event | Cache for the whole session |
| OPR / DPR | After each match (~8 min) | 5 minutes |
| Rankings | After each match | 5 minutes |
| Match results | After each match | 5 minutes |

### Cache Duration Explained

The 5-minute `CACHE_DURATION` means: if you fetched OPRs 3 minutes ago and navigate back to the leaderboard, the cached data is used instantly (no network request). After 5 minutes, the next request fetches fresh data from TBA.

You can make this shorter (more up-to-date, more requests) or longer (fewer requests, older data). At competition, 5 minutes is a good balance.

---

## 12. Best Practices

### DO

- **Treat TBA data as supplementary** -- the app should work fine without it. Always wrap TBA calls in `try/catch` and gracefully handle failures.
- **Use `Promise.all` for parallel fetches** -- load teams, OPRs, and rankings at the same time instead of sequentially.
- **Cache responses** -- TBA data doesn't change every second. Cache it to save bandwidth and improve speed on competition Wi-Fi.
- **Use the `/simple` endpoints** when you don't need all the details. `/event/{key}/teams/simple` returns less data than `/event/{key}/teams`, which means faster downloads.
- **Convert team keys early** -- Create the `frc${teamNumber}` key once and reuse it, rather than building the string inside every lookup.

### DON'T

- **Don't fetch on every render** -- always use `useEffect` with proper dependencies. If `teamNumber` doesn't change, don't re-fetch.
- **Don't block the UI on TBA data** -- show your scouting data immediately and load TBA data in the background. The user shouldn't wait for TBA to see their own data.
- **Don't ignore errors** -- log them with `console.error` so you can debug at competition. But don't crash the app or show scary error modals for TBA failures.
- **Don't make TBA calls in a loop** -- if you need data for 40 teams, use `getEventTeams()` (one call for all teams) instead of calling `getTeam()` 40 times.

### Avoiding 40 Individual Requests

This is important enough to call out explicitly:

```tsx
// BAD -- 40 separate API calls!
for (const team of teams) {
    const info = await tbaService.getTeam(team.team_number);
    // ...
}

// GOOD -- 1 API call for all teams at the event
const allTeams = await tbaService.getEventTeams(eventKey);
// Then look up individual teams from the array
const team589 = allTeams.find(t => t.team_number === 589);
```

---

## 13. Troubleshooting

### "TBA API key is missing!"

**Cause:** The `EXPO_PUBLIC_TBA_API_KEY` variable isn't being loaded.

**Fix:**
1. Check that `Frontend/.env` contains `EXPO_PUBLIC_TBA_API_KEY=your_key`
2. Make sure there are no spaces around the `=` sign
3. **Restart the Expo dev server** (`Ctrl+C`, then `npx expo start`)
4. Verify with a console log: `console.log(process.env.EXPO_PUBLIC_TBA_API_KEY)`

### "TBA API error: 401 Unauthorized"

**Cause:** The API key is invalid or expired.

**Fix:**
1. Go to [thebluealliance.com/account](https://www.thebluealliance.com/account)
2. Check that your Read API Key still exists
3. Generate a new key if needed
4. Update `Frontend/.env` with the new key
5. Restart the Expo dev server

### "TBA API error: 404 Not Found"

**Cause:** The team key or event key is wrong.

**Fix:**
1. Team keys must be `frc` + number (e.g., `frc589`, not `589` or `FRC589`)
2. Event keys must be lowercase (e.g., `2026caae`, not `2026CAAE`)
3. Check that the event exists on TBA: go to `thebluealliance.com/event/2026caae`

### Data Comes Back as `null`

**Cause:** The event hasn't started yet, or not enough matches have been played.

**Why:** OPR, rankings, and match results don't exist until teams have actually played matches. If you're testing before competition:

**Fix:** Use a past event key for testing, like `2024caph` (a 2024 event that has full data). Then switch to the current year's event key at competition.

```tsx
// For testing before competition, use a past event:
const TEST_EVENT_KEY = '2024caph';  // Has real data you can test with
```

### Slow Responses at Competition

**Cause:** Competition Wi-Fi is often congested.

**Fix:**
1. Make sure caching is implemented (see Section 11)
2. Increase the cache duration if needed (e.g., `10 * 60 * 1000` for 10 minutes)
3. Use the `/simple` endpoint variants where possible
4. Show a loading indicator so the user knows data is being fetched

### "Network request failed"

**Cause:** No internet connection, or TBA is down.

**Fix:** This is expected at competitions where Wi-Fi is unreliable. Make sure your component handles this gracefully:

```tsx
try {
    const data = await tbaService.getEventTeams(eventKey);
    setTeams(data);
} catch (error) {
    // Don't crash -- just show what we have from scouting
    console.error('TBA unavailable:', error);
}
```

The app should always work with just our scouting data. TBA data is a nice bonus, not a requirement.

---

## Quick Reference: Complete `tbaService.ts` File

For your convenience, here's the complete file structure with all the pieces assembled:

```
Frontend/data/tbaService.ts
├── Constants (TBA_BASE_URL, TBA_API_KEY)
├── Interfaces (TBATeam, TBATeamSimple, TBARankings, TBAOPRs, TBAMatchSimple)
├── Cache (TBACache interface, cache object, isCacheValid helper)
├── tbaFetch<T>() helper function
└── tbaService object
    ├── getTeam(teamNumber)
    ├── getEventTeams(eventKey)         -- with caching
    ├── getEventRankings(eventKey)      -- with caching
    ├── getEventOPRs(eventKey)          -- with caching
    ├── getEventMatches(eventKey)
    ├── getTeamOPR(teamNumber, eventKey)    -- convenience
    └── getTeamRecord(teamNumber, eventKey) -- convenience
```

---

## Next Steps

Once the service is built and tested:

1. **Start with the leaderboard** -- add team names and OPR. This gives the biggest visual improvement.
2. **Add to the team detail screen** -- show official rank, W-L-T record, and OPR/DPR alongside your scouting stats.
3. **Consider the Pregame dropdown** -- you could use `getEventTeams()` to populate the team dropdown with real team numbers and names from TBA, solving the empty dropdown bug.
4. **Future: alliance selection helper** -- combine your scouting averages with TBA OPR to rank potential alliance partners.
