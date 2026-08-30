# Frontend Supabase Connection Guide

This guide walks you through connecting the React Native (Expo) frontend to our Supabase database. By the end, you'll be able to read and write scouting data from the app.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Understanding the Connection](#understanding-the-connection)
3. [Getting Your Credentials](#getting-your-credentials)
4. [Installing Dependencies](#installing-dependencies)
5. [Setting Up Environment Variables](#setting-up-environment-variables)
6. [Creating the Supabase Client](#creating-the-supabase-client)
7. [Basic Usage Examples](#basic-usage-examples)
8. [Testing Your Connection](#testing-your-connection)
9. [Building a Custom Hook](#building-a-custom-hook)
10. [Troubleshooting](#troubleshooting)

---

## 1. Prerequisites

Before starting, make sure you have:

- [ ] Node.js installed (v18 or higher recommended)
- [ ] The Frontend project set up and running (`npm install` completed)
- [ ] Access to the team's Supabase credentials (from the Scouting Team Lead)
- [ ] Basic understanding of React and async/await

---

## 2. Understanding the Connection

### How the Frontend Talks to Supabase

```
┌─────────────────┐         ┌─────────────────┐         ┌─────────────────┐
│                 │         │                 │         │                 │
│   Your Phone    │◄───────►│   Supabase API  │◄───────►│   PostgreSQL    │
│   (Expo App)    │  HTTPS  │   (REST/WS)     │         │   Database      │
│                 │         │                 │         │                 │
└─────────────────┘         └─────────────────┘         └─────────────────┘
```

The frontend communicates directly with Supabase's REST API using:
- **Project URL**: The unique address of our Supabase project
- **Publishable Key**: A public API key that identifies our project

### What is a Publishable Key?

Supabase uses a **publishable key** (format: `sb_publishable_...`) for client-side applications. This key:
- Identifies which Supabase project to connect to
- Works with Row Level Security (RLS) to control data access
- Is safe to include in frontend code - it can be seen by anyone using the app
- Provides basic DoS protection and bot filtering

> **Note**: Supabase previously used "anon keys" (format: `eyJ...`). Both formats work, but new projects use publishable keys. The Scouting Team Lead will provide whichever key your project uses.

### Publishable Key vs Secret Key

| Key Type | Format | Safe for Frontend? | Use Case |
|----------|--------|-------------------|----------|
| **Publishable** | `sb_publishable_...` | Yes | Mobile apps, web browsers |
| **Secret** | `sb_secret_...` | **NO** | Backend servers only |

> **Important**: Never put a secret key in frontend code! It grants full database access.

### Row Level Security (RLS)

Supabase uses RLS policies to control who can read/write data. Even with the publishable key, users can only access data that RLS policies allow. For development, our database has open policies, but these will be restricted before competitions.

---

## 3. Getting Your Credentials

### Contact the Scouting Team Lead

The Scouting Team Lead (database owner) will provide you with two values:

| Credential | Format | Example |
|------------|--------|---------|
| **Project URL** | `https://...supabase.co` | https://zrgralboiwmbunmsrehz.supabase.co
| **Publishable Key** | `sb_publishable...` | sb_publishable_jAhPv5RtLmwgz_5VNXLdtg_83DTJKB0

> ### ⚠️ These example values belong to one specific database
>
> The URL and key above are the **2026 production project** (`zrgralboiwmbunmsrehz`).
> They are examples of the *shape* of the values, not values you should copy.
>
> **If your team is on any other Supabase project — a new Falkon Robotics organization
> account, a fresh 2027 project, a staging copy, or a database you rebuilt from
> [SUPABASE_2026_DB_INIT.md](./SUPABASE_2026_DB_INIT.md) — both values will be
> different, and the ones above will not work.** Every Supabase project gets its own
> project reference and its own keys.
>
> Symptoms of using the wrong pair: `Invalid API key`, or the app connects but every
> query returns an empty array because you are talking to someone else's empty database.

### Where These Come From

Find them in the Supabase dashboard, for **your** project:

1. <https://supabase.com/dashboard> → select the project
2. **Project Settings** (the gear icon at the bottom of the left sidebar)
3. **API Keys** tab

Copy these two:

| What to copy | Looks like | Goes in |
|---|---|---|
| **Project URL** | `https://<ref>.supabase.co` | `EXPO_PUBLIC_SUPABASE_URL` |
| **Publishable key** | `sb_publishable_...` | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |

**On older projects** the same two values live under **Project Settings → API**, named
**Project URL** and the **`anon` / public** key — and the key is a long JWT starting
`eyJ...` instead of `sb_publishable_...`. Same two roles, older naming. Either format
works in the same slot.

If the **API Keys** tab is empty, click **Create new API keys**.

> 🚫 **Never copy the Secret key** (`sb_secret_...`, or the `service_role` JWT on older
> projects) into `.env`. It bypasses every Row Level Security policy you have, and
> `EXPO_PUBLIC_` variables are compiled into the shipped app where anyone can read them.
> See [Good _for_2027_Seeason/AUTH_AND_SECURITY.md](./Good%20_for_2027_Seeason/AUTH_AND_SECURITY.md).


You don't need dashboard access yourself - just the two values from your Team Lead.

---

## 4. Installing Dependencies

Open a terminal in the `Frontend` directory and install the required packages:

```bash
cd Frontend
npm install @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill
```

### What Each Package Does

| Package | Purpose |
|---------|---------|
| `@supabase/supabase-js` | Official Supabase client library |
| `@react-native-async-storage/async-storage` | Persistent storage for auth sessions |
| `react-native-url-polyfill` | URL API polyfill required for React Native |

### Verify Installation

Check that packages were added to `package.json`:

```json
{
  "dependencies": {
    "@supabase/supabase-js": "^2.x.x",
    "@react-native-async-storage/async-storage": "^2.x.x",
    "react-native-url-polyfill": "^2.x.x",
    // ... other dependencies
  }
}
```

---

## 5. Setting Up Environment Variables

Environment variables keep sensitive configuration out of your code. Expo has a specific way to handle these.

### Step 1: Create the Environment File

Create a new file called `.env` in the `Frontend` folder:

```
Frontend/
├── .env              <-- Create this file
├── app/
├── components/
├── package.json
└── ...
```

### Step 2: Add Your Credentials

Open `.env` and add your credentials (replace with actual values from Team Lead):

```env
EXPO_PUBLIC_SUPABASE_URL=https://zrgralboiwmbunmsrehz.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_jAhPv5RtLmwgz_5VNXLdtg_83DTJKB0
```

> **Important**: The `EXPO_PUBLIC_` prefix is required! Expo only exposes environment variables that start with this prefix to your app code.

> **Reminder**: the URL and key above are the 2026 project's. Use the pair from *your*
> project — **Project Settings → API Keys** — not these. See
> [Where These Come From](#where-these-come-from).

### Step 3: Verify .gitignore

Make sure `.env` is in your `.gitignore` file so credentials aren't committed to git:

```gitignore
# Ignore environment files
.env
.env.local
.env.*.local
```

The existing `.gitignore` should already include this, but double-check!

### Example .env Files

**With new publishable key:**
```env
# Supabase Configuration
# Get these values from the Scouting Team Lead

EXPO_PUBLIC_SUPABASE_URL=https://zrgralboiwmbunmsrehz.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_jAhPv5RtLmwgz_5VNXLdtg_83DTJKB0
```


---

## 6. Creating the Supabase Client

Now let's create a reusable Supabase client that the entire app can use.

### Step 1: Create the Client File

Create a new file at `Frontend/lib/supabase.ts`:

```
Frontend/
├── lib/
│   └── supabase.ts   <-- Create this file
├── app/
├── components/
└── ...
```

### Step 2: Add the Client Code

```typescript
// Frontend/lib/supabase.ts

import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Get environment variables
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Validate that credentials are present
if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
        'Missing Supabase credentials!\n\n' +
        'Make sure you have a .env file in the Frontend folder with:\n' +
        '  EXPO_PUBLIC_SUPABASE_URL=your-project-url\n' +
        '  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key\n\n' +
        'Get these values from the Scouting Team Lead.'
    );
}

// Create and export the Supabase client
export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
    },
});

// Export a function to check if connected (useful for testing)
export async function checkConnection(): Promise<boolean> {
    try {
        const { error } = await supabase
            .from('scouting_reports')
            .select('id')
            .limit(1);

        if (error) {
            console.error('Supabase connection error:', error.message);
            return false;
        }

        return true;
    } catch (err) {
        console.error('Failed to connect to Supabase:', err);
        return false;
    }
}
```

### Understanding the Client Configuration

| Option | Purpose |
|--------|---------|
| `import 'react-native-url-polyfill/auto'` | Required for React Native URL handling |
| `storage: AsyncStorage` | Persists auth sessions across app restarts |
| `autoRefreshToken: true` | Automatically refreshes expired tokens |
| `persistSession: true` | Keeps users logged in |
| `detectSessionInUrl: false` | Disabled for React Native (no URL bar) |

### Step 3: Restart Expo

After creating the `.env` file, you need to restart Expo for the environment variables to load:

```bash
# Stop the current Expo process (Ctrl+C), then:
npm start
```

Or clear the cache and restart:

```bash
npx expo start --clear
```

---

## 7. Basic Usage Examples

Here's how to use the Supabase client for common operations.

### Importing the Client

```typescript
import { supabase } from '@/lib/supabase';
```

> Note: The `@/` alias points to the Frontend root. If this doesn't work, use a relative path like `../../lib/supabase`.

### Reading Data (SELECT)

```typescript
// Get all pit reports for a regional
async function getPitReports(regionalCode: string) {
    const { data, error } = await supabase
        .from('scouting_reports')
        .select('*')
        .eq('report_type', 'pit')
        .eq('regional_code', regionalCode);

    if (error) {
        console.error('Error fetching pit reports:', error);
        return [];
    }

    return data;
}

// Get match history for a specific team
async function getTeamMatches(teamNumber: number, regionalCode: string) {
    const { data, error } = await supabase
        .from('scouting_reports')
        .select('*')
        .eq('report_type', 'match')
        .eq('team_number', teamNumber)
        .eq('regional_code', regionalCode)
        .order('match_number', { ascending: true });

    if (error) {
        console.error('Error fetching matches:', error);
        return [];
    }

    return data;
}
```

### Writing Data (INSERT)

```typescript
// Submit a match scouting report
async function submitMatchReport(report: {
    submitter_username: string;
    team_number: number;
    regional_code: string;
    match_number: number;
    alliance: 'red' | 'blue';
    auto_fuel_scored?: number;
    tele_fuel_scored?: number;
    driver_rating?: number;
    match_comments?: string;
}) {
    const { data, error } = await supabase
        .from('scouting_reports')
        .insert({
            ...report,
            report_type: 'match',
        })
        .select()
        .single();

    if (error) {
        console.error('Error submitting report:', error);
        throw new Error(`Failed to submit: ${error.message}`);
    }

    return data;
}

// Submit a pit scouting report
async function submitPitReport(report: {
    submitter_username: string;
    team_number: number;
    regional_code: string;
    vision_system?: string;
    drivetrain_type?: string;
    pit_comments?: string;
}) {
    const { data, error } = await supabase
        .from('scouting_reports')
        .insert({
            ...report,
            report_type: 'pit',
        })
        .select()
        .single();

    if (error) {
        console.error('Error submitting pit report:', error);
        throw new Error(`Failed to submit: ${error.message}`);
    }

    return data;
}
```

### Using in a React Component

```typescript
import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, ActivityIndicator } from 'react-native';
import { supabase } from '@/lib/supabase';

export default function TeamList() {
    const [teams, setTeams] = useState<number[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchTeams();
    }, []);

    async function fetchTeams() {
        try {
            setLoading(true);
            setError(null);

            const { data, error: fetchError } = await supabase
                .from('scouting_reports')
                .select('team_number')
                .eq('regional_code', 'CAFR');

            if (fetchError) {
                throw fetchError;
            }

            // Get unique team numbers
            const uniqueTeams = [...new Set(data?.map(r => r.team_number))];
            uniqueTeams.sort((a, b) => a - b);
            setTeams(uniqueTeams);

        } catch (err: any) {
            setError(err.message || 'Failed to fetch teams');
        } finally {
            setLoading(false);
        }
    }

    if (loading) {
        return <ActivityIndicator size="large" />;
    }

    if (error) {
        return <Text style={{ color: 'red' }}>Error: {error}</Text>;
    }

    return (
        <FlatList
            data={teams}
            keyExtractor={(item) => item.toString()}
            renderItem={({ item }) => (
                <Text>Team {item}</Text>
            )}
        />
    );
}
```

---

## 8. Testing Your Connection

### Manual Test in a Component

Create a simple test screen to verify the connection works:

```typescript
// You can add this temporarily to any screen, like app/index.tsx

import React, { useState } from 'react';
import { View, Text, Button, StyleSheet } from 'react-native';
import { supabase, checkConnection } from '@/lib/supabase';

export default function ConnectionTest() {
    const [status, setStatus] = useState<string>('Not tested');
    const [loading, setLoading] = useState(false);

    async function testConnection() {
        setLoading(true);
        setStatus('Testing...');

        try {
            // Test 1: Check basic connection
            const connected = await checkConnection();
            if (!connected) {
                setStatus('Failed: Could not connect to database');
                return;
            }

            // Test 2: Try to read data
            const { data, error } = await supabase
                .from('scouting_reports')
                .select('id, team_number, report_type')
                .limit(5);

            if (error) {
                setStatus(`Failed: ${error.message}`);
                return;
            }

            setStatus(`Success! Found ${data?.length || 0} reports.`);
            console.log('Sample data:', data);

        } catch (err: any) {
            setStatus(`Error: ${err.message}`);
        } finally {
            setLoading(false);
        }
    }

    async function testInsert() {
        setLoading(true);
        setStatus('Inserting test record...');

        try {
            const { data, error } = await supabase
                .from('scouting_reports')
                .insert({
                    submitter_username: 'connection_test',
                    report_type: 'pit',
                    team_number: 9999,  // Use fake team number for testing
                    regional_code: 'TEST',
                    pit_comments: 'This is a connection test - safe to delete',
                })
                .select()
                .single();

            if (error) {
                setStatus(`Insert failed: ${error.message}`);
                return;
            }

            setStatus(`Insert success! Created record ID: ${data.id}`);
            console.log('Inserted:', data);

        } catch (err: any) {
            setStatus(`Error: ${err.message}`);
        } finally {
            setLoading(false);
        }
    }

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Supabase Connection Test</Text>

            <Text style={styles.status}>Status: {status}</Text>

            <View style={styles.buttonContainer}>
                <Button
                    title="Test Read Connection"
                    onPress={testConnection}
                    disabled={loading}
                />
            </View>

            <View style={styles.buttonContainer}>
                <Button
                    title="Test Write (Insert)"
                    onPress={testInsert}
                    disabled={loading}
                />
            </View>

            <Text style={styles.hint}>
                Check the console for detailed output
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        justifyContent: 'center',
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 20,
        textAlign: 'center',
    },
    status: {
        fontSize: 16,
        marginBottom: 20,
        textAlign: 'center',
        padding: 10,
        backgroundColor: '#f0f0f0',
        borderRadius: 8,
    },
    buttonContainer: {
        marginVertical: 10,
    },
    hint: {
        marginTop: 20,
        textAlign: 'center',
        color: '#666',
        fontSize: 12,
    },
});
```

### What Success Looks Like

When the connection is working:
1. "Test Read Connection" shows: `Success! Found X reports.`
2. "Test Write (Insert)" shows: `Insert success! Created record ID: 123`
3. No errors appear in the Expo console

### Cleaning Up Test Data

After testing, delete the test records from Supabase:

```sql
-- Run this in the Supabase SQL Editor
DELETE FROM scouting_reports
WHERE regional_code = 'TEST'
  AND team_number = 9999;
```

---

## 9. Building a Custom Hook

For cleaner code, create a custom React hook for Supabase operations.

### Create the Hook File

Create `Frontend/hooks/useSupabase.ts`:

```typescript
// Frontend/hooks/useSupabase.ts

import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

// Types
interface ScoutingReport {
    id: number;
    submitter_username: string;
    report_type: 'pit' | 'match';
    team_number: number;
    regional_code: string;
    submitted_at: string;
    // Add other fields as needed
    [key: string]: any;
}

interface UseSupabaseReturn {
    loading: boolean;
    error: string | null;
    fetchPitReport: (teamNumber: number, regionalCode: string) => Promise<ScoutingReport | null>;
    fetchMatchReports: (teamNumber: number, regionalCode: string) => Promise<ScoutingReport[]>;
    fetchTeamList: (regionalCode: string) => Promise<number[]>;
    submitReport: (report: Partial<ScoutingReport>) => Promise<ScoutingReport>;
}

export function useSupabase(): UseSupabaseReturn {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchPitReport = useCallback(async (
        teamNumber: number,
        regionalCode: string
    ): Promise<ScoutingReport | null> => {
        setLoading(true);
        setError(null);

        try {
            const { data, error: fetchError } = await supabase
                .from('scouting_reports')
                .select('*')
                .eq('report_type', 'pit')
                .eq('team_number', teamNumber)
                .eq('regional_code', regionalCode)
                .maybeSingle();

            if (fetchError) throw fetchError;
            return data;
        } catch (err: any) {
            setError(err.message);
            return null;
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchMatchReports = useCallback(async (
        teamNumber: number,
        regionalCode: string
    ): Promise<ScoutingReport[]> => {
        setLoading(true);
        setError(null);

        try {
            const { data, error: fetchError } = await supabase
                .from('scouting_reports')
                .select('*')
                .eq('report_type', 'match')
                .eq('team_number', teamNumber)
                .eq('regional_code', regionalCode)
                .order('match_number', { ascending: true });

            if (fetchError) throw fetchError;
            return data || [];
        } catch (err: any) {
            setError(err.message);
            return [];
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchTeamList = useCallback(async (
        regionalCode: string
    ): Promise<number[]> => {
        setLoading(true);
        setError(null);

        try {
            const { data, error: fetchError } = await supabase
                .from('scouting_reports')
                .select('team_number')
                .eq('regional_code', regionalCode);

            if (fetchError) throw fetchError;

            const uniqueTeams = [...new Set(data?.map(r => r.team_number) || [])];
            return uniqueTeams.sort((a, b) => a - b);
        } catch (err: any) {
            setError(err.message);
            return [];
        } finally {
            setLoading(false);
        }
    }, []);

    const submitReport = useCallback(async (
        report: Partial<ScoutingReport>
    ): Promise<ScoutingReport> => {
        setLoading(true);
        setError(null);

        try {
            const { data, error: insertError } = await supabase
                .from('scouting_reports')
                .insert(report)
                .select()
                .single();

            if (insertError) throw insertError;
            return data;
        } catch (err: any) {
            setError(err.message);
            throw err;
        } finally {
            setLoading(false);
        }
    }, []);

    return {
        loading,
        error,
        fetchPitReport,
        fetchMatchReports,
        fetchTeamList,
        submitReport,
    };
}
```

### Using the Hook in a Component

```typescript
import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { useSupabase } from '@/hooks/useSupabase';

export default function TeamData({ teamNumber }: { teamNumber: number }) {
    const { loading, error, fetchPitReport, fetchMatchReports } = useSupabase();
    const [pitData, setPitData] = useState(null);
    const [matches, setMatches] = useState([]);

    useEffect(() => {
        loadData();
    }, [teamNumber]);

    async function loadData() {
        const pit = await fetchPitReport(teamNumber, 'CAFR');
        const matchList = await fetchMatchReports(teamNumber, 'CAFR');

        setPitData(pit);
        setMatches(matchList);
    }

    if (loading) return <ActivityIndicator />;
    if (error) return <Text>Error: {error}</Text>;

    return (
        <View>
            <Text>Team {teamNumber}</Text>
            <Text>Pit scouted: {pitData ? 'Yes' : 'No'}</Text>
            <Text>Matches scouted: {matches.length}</Text>
        </View>
    );
}
```

---

## 10. Troubleshooting

### "Missing Supabase credentials" Error

**Cause**: The `.env` file is missing or not being read.

**Solutions**:
1. Make sure `.env` exists in the `Frontend/` folder (not the project root)
2. Verify the variable names start with `EXPO_PUBLIC_`
3. Restart Expo with cache clear: `npx expo start --clear`

### "Invalid API key" or "401 Unauthorized"

**Cause**: The publishable key is incorrect or malformed.

**Solutions**:
1. Double-check the key with the Scouting Team Lead
2. Make sure there are no extra spaces or line breaks in the `.env` file
3. Verify the key wasn't truncated when copying
4. If using a legacy `eyJ...` key, it should still work - check for typos

### "relation 'scouting_reports' does not exist"

**Cause**: The database table hasn't been created yet.

**Solutions**:
1. Ask the Scouting Team Lead to verify the database is set up
2. They should run the schema creation SQL from
   [`SUPABASE_2026_DB_INIT.md`](./SUPABASE_2026_DB_INIT.md)

### "Permission denied" or Empty Results

**Cause**: Row Level Security is blocking access.

**Solutions**:
1. Ask the Scouting Team Lead to check RLS policies
2. Confirm you are actually signed in — most tables only grant read access to
   authenticated users, and `profiles` and `point_wagers` are authenticated-only by design

> ⚠️ **This section used to recommend an "Allow all access" policy for development.
> Don't.** That advice produced a real hole: a policy called *"Allow updates for service
> role"* was granted to `public` with `USING (true)`, which let anyone holding the app's
> publishable key rewrite any scouting report. It shipped and sat in production for a
> season. Fixed 2026-08-30 — see item 7 of
> [`Good _for_2027_Seeason/SUGGESTED_IMPROVEMENTS_FOR_2027.md`](./Good%20_for_2027_Seeason/SUGGESTED_IMPROVEMENTS_FOR_2027.md).
>
> Write the policy you actually want from the start. `USING (true)` is never a
> placeholder — it is a decision to let everyone in, and placeholders do not get
> revisited.

### Network Request Failed (on physical device)

**Cause**: The device can't reach the Supabase server.

**Solutions**:
1. Make sure the device has internet access
2. Check if your school/network blocks certain domains
3. Try switching between WiFi and mobile data

### "Cannot find module 'react-native-url-polyfill'"

**Cause**: Missing required dependency.

**Solution**:
```bash
npm install react-native-url-polyfill
```

### Changes Not Appearing

**Cause**: The app might be caching old data, or environment variables weren't reloaded.

**Solutions**:
1. Pull down to refresh (if implemented)
2. Restart the Expo app completely
3. Clear Expo cache: `npx expo start --clear`

### TypeScript Errors

If you see TypeScript errors about missing types:

```bash
npm install --save-dev @types/react
```

For Supabase-specific types, the client library includes its own types.

---

## Quick Start Checklist

Use this checklist when setting up a new development machine:

- [ ] Get credentials from Scouting Team Lead (URL + publishable key)
- [ ] Install dependencies:
  ```bash
  npm install @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill
  ```
- [ ] Create `Frontend/.env` with credentials
- [ ] Create `Frontend/lib/supabase.ts` with client code
- [ ] Restart Expo: `npx expo start --clear`
- [ ] Run connection test to verify setup
- [ ] Delete test data from database

---

## File Structure Summary

After completing this guide, your Frontend folder should have:

```
Frontend/
├── .env                    # Your credentials (not in git!)
├── lib/
│   └── supabase.ts        # Supabase client
├── hooks/
│   └── useSupabase.ts     # Optional: custom hook
├── app/
│   └── ...                # Your app screens
└── ...
```

---

## API Key Migration Notes

Supabase is transitioning from legacy JWT-based keys to new publishable/secret keys:

| Timeline | Status |
|----------|--------|
| Now | Both key formats work |
| Late 2026 | Legacy keys will be deprecated |

**What this means for you:**
- If your Team Lead gives you a key starting with `sb_publishable_`, use that
- If they give you a key starting with `eyJ`, that works too
- The client code is the same either way - just put the key in your `.env`

For more details, see the [Supabase API Keys documentation](https://supabase.com/docs/guides/api/api-keys).

---

## Next Steps

Once your connection is working:

1. Read the [DATABASE_SCHEMA_GUIDE.md](./DATABASE_SCHEMA_GUIDE.md) to understand the data structure
2. Implement the scouting form submissions using the patterns above
3. Build data display components for team/match information
4. Add error handling and loading states to all database operations

---

## References

- [Supabase API Keys Documentation](https://supabase.com/docs/guides/api/api-keys)
- [Supabase Expo React Native Quickstart](https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native)
- [Supabase JavaScript Client Reference](https://supabase.com/docs/reference/javascript/introduction)

---

*Questions? Ask the Scouting Team Lead or check the other guides in this folder.*
