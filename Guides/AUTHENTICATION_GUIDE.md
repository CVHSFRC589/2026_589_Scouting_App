# Authentication Guide for the Scouting App

This guide explains how authentication works in Supabase, how the frontend authenticates using the Publishable Key, and walks through a complete example of submitting an authenticated scouting report with a return receipt.

---

## Table of Contents

1. [Understanding Authentication in Supabase](#1-understanding-authentication-in-supabase)
2. [Our Authentication Strategy](#2-our-authentication-strategy)
3. [How the Publishable Key Works](#3-how-the-publishable-key-works)
4. [Row Level Security (RLS)](#4-row-level-security-rls)
5. [Scout Identification](#5-scout-identification)
6. [Walkthrough: Authenticated Report Submission](#6-walkthrough-authenticated-report-submission)
7. [Handling the Return Receipt](#7-handling-the-return-receipt)
8. [Authenticated Data Requests](#8-authenticated-data-requests)
9. [Security Best Practices](#9-security-best-practices)
10. [Troubleshooting Authentication Issues](#10-troubleshooting-authentication-issues)

---

## 1. Understanding Authentication in Supabase

Authentication is how we prove to Supabase that our app is allowed to read and write data. Supabase provides several layers of security:

### The Security Stack

```
┌─────────────────────────────────────────────────────────────────┐
│                    SUPABASE SECURITY LAYERS                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Layer 1: API Key Authentication                                 │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  "Is this request from an authorized application?"       │    │
│  │  → Verified by the Publishable Key in every request      │    │
│  └─────────────────────────────────────────────────────────┘    │
│                            ↓                                     │
│  Layer 2: Row Level Security (RLS)                               │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  "What data is this user/app allowed to access?"         │    │
│  │  → Controlled by policies on each table                  │    │
│  └─────────────────────────────────────────────────────────┘    │
│                            ↓                                     │
│  Layer 3: Column-Level Validation                                │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  "Is this data valid?"                                   │    │
│  │  → CHECK constraints, NOT NULL, data types               │    │
│  └─────────────────────────────────────────────────────────┘    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Types of Authentication

Supabase supports several authentication methods:

| Method | Description | Our Use Case |
|--------|-------------|--------------|
| **API Key (Publishable)** | Identifies the application | Primary method for our app |
| **User Authentication** | Email/password login, OAuth | Not used (too complex for competition) |
| **Service Role Key** | Full database access | Backend only, never in frontend |

For our scouting app, we use **API Key authentication** with the Publishable Key. This is simpler than full user authentication while still providing security.

---

## 2. Our Authentication Strategy

### Why Simple Authentication?

At FRC competitions, we need scouting to be fast and frictionless:

- Students switch between devices frequently
- Internet may be unreliable
- Time between matches is limited
- We need scouts collecting data, not wrestling with logins

### Our Approach: Light Frontend Vetting

```
┌─────────────────────────────────────────────────────────────────┐
│                    SCOUTING APP AUTHENTICATION                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  WHAT WE DO:                                                     │
│  ✓ Authenticate the APP with Supabase (Publishable Key)         │
│  ✓ Identify the SCOUT by email/username (stored in report)      │
│  ✓ Secure data transmission (HTTPS)                             │
│  ✓ Validate data before accepting (RLS policies + constraints)  │
│                                                                  │
│  WHAT WE DON'T DO:                                               │
│  ✗ Require user account creation                                 │
│  ✗ Require email verification                                    │
│  ✗ Store passwords                                               │
│  ✗ Manage user sessions                                          │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### The Scout Identification Flow

```
┌───────────────┐      ┌───────────────┐      ┌───────────────┐
│   App Start   │      │  Enter Email  │      │ Start Scouting│
│               │─────►│   (One Time)  │─────►│               │
│               │      │               │      │ Email saved   │
└───────────────┘      └───────────────┘      │ to all reports│
                                              └───────────────┘
```

The scout's email is:
1. Entered once when they start the app
2. Stored locally on the device (AsyncStorage)
3. Automatically attached to every scouting report they submit
4. Used to track who submitted which reports (for leaderboards, accountability)

---

## 3. How the Publishable Key Works

### What Is the Publishable Key?

The Publishable Key is a special API key that:
- Identifies your Supabase project
- Is safe to include in client-side code
- Works with Row Level Security to control access
- Starts with `sb_publishable_` (or `eyJ` for legacy keys)

### How It's Used in Every Request

When your app talks to Supabase, the Publishable Key is sent with every request:

```
┌─────────────────────┐                    ┌─────────────────────┐
│    Scouting App     │                    │      Supabase       │
│                     │                    │                     │
│  supabase.from()    │                    │                     │
│       .insert()     │                    │                     │
│                     │                    │                     │
│   ┌─────────────┐   │     HTTPS POST     │   ┌─────────────┐   │
│   │ Report Data │   │───────────────────►│   │  Validate   │   │
│   │             │   │                    │   │  API Key    │   │
│   │ + API Key   │   │                    │   │      ↓      │   │
│   │ (automatic) │   │                    │   │  Check RLS  │   │
│   └─────────────┘   │                    │   │      ↓      │   │
│                     │◄───────────────────│   │  Insert Row │   │
│                     │    Response        │   └─────────────┘   │
│                     │  (Receipt + ID)    │                     │
└─────────────────────┘                    └─────────────────────┘
```

### The Supabase Client Handles This Automatically

When you create the Supabase client with your Publishable Key, it automatically includes the key in all requests:

```typescript
// Frontend/lib/supabase.ts

// The key is configured once when creating the client
export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
    },
});

// Every request after this automatically includes the API key
// You don't need to do anything special!
const { data, error } = await supabase
    .from('scouting_reports')
    .insert({ ... });  // API key is sent automatically
```

### What Happens Behind the Scenes

Every Supabase request includes these headers (handled automatically):

```http
POST /rest/v1/scouting_reports HTTP/1.1
Host: your-project.supabase.co
Content-Type: application/json
apikey: sb_publishable_your_key_here
Authorization: Bearer sb_publishable_your_key_here

{
    "team_number": 589,
    "submitter_username": "scout@team589.org",
    ...
}
```

The `apikey` and `Authorization` headers are added by the Supabase client library.

---

## 4. Row Level Security (RLS)

### What Is RLS?

Row Level Security (RLS) is PostgreSQL's built-in access control. It lets you define rules for who can read, insert, update, or delete specific rows.

### Why RLS Matters

Even with a valid API key, RLS controls what the request can actually do:

```
┌─────────────────────────────────────────────────────────────────┐
│                         RLS in Action                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Request: INSERT into scouting_reports                           │
│                                                                  │
│  Step 1: Check API Key ────────────────────────► ✓ Valid         │
│                                                                  │
│  Step 2: Check RLS Policy                                        │
│          "Can this key INSERT into this table?"                  │
│                                                                  │
│          Policy: "Allow all inserts"                             │
│                  FOR INSERT                                      │
│                  WITH CHECK (true)  ───────────► ✓ Allowed       │
│                                                                  │
│  Step 3: Check Constraints                                       │
│          - team_number NOT NULL ───────────────► ✓ Has value     │
│          - report_type CHECK ──────────────────► ✓ Valid         │
│          - driver_rating 1-5 ──────────────────► ✓ In range      │
│                                                                  │
│  Result: INSERT succeeds, returns new row with ID                │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Our RLS Policies

For the scouting app, we use these RLS policies:

```sql
-- Enable RLS on the table
ALTER TABLE scouting_reports ENABLE ROW LEVEL SECURITY;

-- Policy 1: Allow anyone with valid API key to INSERT reports
-- (Scouts need to submit data)
CREATE POLICY "Allow authenticated inserts"
ON scouting_reports
FOR INSERT
WITH CHECK (true);

-- Policy 2: Allow anyone with valid API key to SELECT reports
-- (App needs to read data for display)
CREATE POLICY "Allow authenticated reads"
ON scouting_reports
FOR SELECT
USING (true);
```

### RLS Policy Breakdown

| Policy Part | Meaning |
|-------------|---------|
| `FOR INSERT` | This rule applies to INSERT operations |
| `FOR SELECT` | This rule applies to SELECT (read) operations |
| `WITH CHECK (true)` | Allow all inserts (the `true` means no restrictions) |
| `USING (true)` | Allow all reads (the `true` means no restrictions) |

### More Restrictive Policies (Future)

For production, you might want tighter policies:

```sql
-- Only allow inserts during competition season
CREATE POLICY "Competition season inserts only"
ON scouting_reports
FOR INSERT
WITH CHECK (
    current_date BETWEEN '2026-03-01' AND '2026-04-30'
);

-- Only allow reading reports from your own regional
CREATE POLICY "Read own regional only"
ON scouting_reports
FOR SELECT
USING (regional_code = current_setting('app.current_regional'));
```

---

## 5. Scout Identification

### How We Track Who Submitted What

Every scouting report includes a `submitter_username` field that identifies the scout:

```typescript
interface ScoutingReport {
    submitter_username: string;  // Scout's email or username
    submitted_at: string;        // Timestamp (auto-generated)
    report_type: string;         // 'pit' or 'match'
    team_number: number;
    // ... other fields
}
```

### Storing Scout Identity Locally

When a scout opens the app, they enter their email once. This is stored locally:

```typescript
// Frontend/data/cache.tsx

import AsyncStorage from '@react-native-async-storage/async-storage';

const SCOUT_EMAIL_KEY = 'scout_email';

// Save the scout's email when they first log in
export async function saveScoutEmail(email: string): Promise<void> {
    await AsyncStorage.setItem(SCOUT_EMAIL_KEY, email);
}

// Get the stored email for use in reports
export async function getScoutEmail(): Promise<string | null> {
    return await AsyncStorage.getItem(SCOUT_EMAIL_KEY);
}

// Clear on logout
export async function clearScoutEmail(): Promise<void> {
    await AsyncStorage.removeItem(SCOUT_EMAIL_KEY);
}
```

### Using the Scout Email in Reports

When submitting a report, we include the stored email:

```typescript
import { getScoutEmail } from '@/data/cache';
import { supabase } from '@/lib/supabase';

async function submitReport(reportData: Partial<ScoutingReport>) {
    // Get the scout's email from local storage
    const scoutEmail = await getScoutEmail();

    if (!scoutEmail) {
        throw new Error('Please log in with your email first');
    }

    // Include it in the report
    const { data, error } = await supabase
        .from('scouting_reports')
        .insert({
            ...reportData,
            submitter_username: scoutEmail,  // Attach scout identity
        })
        .select()
        .single();

    if (error) throw error;
    return data;
}
```

### Benefits of This Approach

| Benefit | Explanation |
|---------|-------------|
| **Accountability** | Know who submitted each report |
| **Leaderboards** | Track scout contributions |
| **Error Correction** | Find reports from a specific scout if issues arise |
| **Simplicity** | No complex login system needed |
| **Offline Friendly** | Email stored locally, works without internet |

---

## 6. Walkthrough: Authenticated Report Submission

Let's trace through a complete, authenticated scouting report submission.

### The Complete Flow

```
┌─────────────────────────────────────────────────────────────────┐
│              AUTHENTICATED SUBMISSION FLOW                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. PREPARE DATA                                                 │
│     Scout fills out the scouting form                            │
│     ↓                                                            │
│  2. ATTACH IDENTITY                                              │
│     Get scout's email from AsyncStorage                          │
│     Add to report as submitter_username                          │
│     ↓                                                            │
│  3. VALIDATE LOCALLY                                             │
│     Check required fields before sending                         │
│     ↓                                                            │
│  4. SEND TO SUPABASE                                             │
│     Supabase client adds API key automatically                   │
│     Request sent over HTTPS                                      │
│     ↓                                                            │
│  5. SUPABASE VALIDATES                                           │
│     Check API key → Check RLS → Check constraints                │
│     ↓                                                            │
│  6. INSERT ROW                                                   │
│     Database assigns ID and timestamp                            │
│     ↓                                                            │
│  7. RETURN RECEIPT                                               │
│     Send back the created row with ID                            │
│     ↓                                                            │
│  8. SHOW CONFIRMATION                                            │
│     Display receipt to scout                                     │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Step-by-Step Code Example

#### Step 1: Create the Submission Service

```typescript
// Frontend/services/scoutingService.ts

import { supabase } from '../lib/supabase';
import { getScoutEmail } from '../data/cache';

/**
 * Interface for the report data we send to Supabase
 */
export interface MatchReportSubmission {
    // Required fields
    team_number: number;
    regional_code: string;
    match_number: number;
    alliance: 'red' | 'blue';

    // Optional fields
    starting_position?: string;
    auto_fuel_scored?: number;
    auto_fuel_passed?: number;
    tele_fuel_scored?: number;
    tele_fuel_passed?: number;
    driver_rating?: number;
    match_comments?: string;
    // ... other fields
}

/**
 * Interface for the receipt we get back from Supabase
 */
export interface SubmissionReceipt {
    id: number;
    submitted_at: string;
    submitter_username: string;
    team_number: number;
    match_number: number;
    regional_code: string;
}

/**
 * Submit an authenticated match scouting report
 *
 * This function:
 * 1. Gets the scout's email from local storage
 * 2. Validates required fields
 * 3. Sends to Supabase (API key added automatically)
 * 4. Returns the submission receipt
 */
export async function submitAuthenticatedReport(
    report: MatchReportSubmission
): Promise<SubmissionReceipt> {

    // Step 1: Get scout identity
    const scoutEmail = await getScoutEmail();
    if (!scoutEmail) {
        throw new Error(
            'Scout email not found. Please log in on the home screen.'
        );
    }

    // Step 2: Validate required fields
    const validationErrors: string[] = [];

    if (!report.team_number) {
        validationErrors.push('Team number is required');
    }
    if (!report.regional_code) {
        validationErrors.push('Regional code is required');
    }
    if (!report.match_number) {
        validationErrors.push('Match number is required');
    }
    if (!report.alliance || !['red', 'blue'].includes(report.alliance)) {
        validationErrors.push('Alliance must be "red" or "blue"');
    }
    if (report.driver_rating && (report.driver_rating < 1 || report.driver_rating > 5)) {
        validationErrors.push('Driver rating must be between 1 and 5');
    }

    if (validationErrors.length > 0) {
        throw new Error(validationErrors.join(', '));
    }

    // Step 3: Build the complete report
    const completeReport = {
        ...report,
        report_type: 'match' as const,
        submitter_username: scoutEmail,
    };

    console.log('Submitting authenticated report:', {
        scout: scoutEmail,
        team: report.team_number,
        match: report.match_number,
    });

    // Step 4: Send to Supabase
    // The API key is automatically included by the Supabase client
    const { data, error } = await supabase
        .from('scouting_reports')
        .insert(completeReport)
        .select('id, submitted_at, submitter_username, team_number, match_number, regional_code')
        .single();

    // Step 5: Handle errors
    if (error) {
        console.error('Supabase authentication/insert error:', error);

        // Provide user-friendly error messages
        if (error.message.includes('JWT')) {
            throw new Error('Authentication failed. Please restart the app.');
        }
        if (error.message.includes('violates check constraint')) {
            throw new Error('Invalid data. Please check your entries.');
        }
        if (error.message.includes('network')) {
            throw new Error('Network error. Please check your connection.');
        }

        throw new Error(`Submission failed: ${error.message}`);
    }

    // Step 6: Return the receipt
    console.log('Submission successful! Receipt:', data);

    return {
        id: data.id,
        submitted_at: data.submitted_at,
        submitter_username: data.submitter_username,
        team_number: data.team_number,
        match_number: data.match_number,
        regional_code: data.regional_code,
    };
}
```

#### Step 2: Use in a React Component

```typescript
// Example usage in Post.tsx

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { submitAuthenticatedReport, SubmissionReceipt } from '@/services/scoutingService';
import { useScoutingReport } from '@/app/_ScoutingReportContext';

export default function PostGameScreen() {
    const router = useRouter();
    const { scoutingReport } = useScoutingReport();

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);

    // Local state for post-game data
    const [driverRating, setDriverRating] = useState(3);
    const [comments, setComments] = useState('');

    async function handleSubmit() {
        if (isSubmitting) return;

        setIsSubmitting(true);

        try {
            // Build the final report from context + this screen's data
            const finalReport = {
                team_number: scoutingReport.team_number,
                regional_code: scoutingReport.regional_code,
                match_number: scoutingReport.match_number,
                alliance: scoutingReport.alliance as 'red' | 'blue',
                starting_position: scoutingReport.starting_position,
                auto_fuel_scored: scoutingReport.auto_fuel_scored,
                auto_fuel_passed: scoutingReport.auto_fuel_passed,
                tele_fuel_scored: scoutingReport.tele_fuel_scored,
                tele_fuel_passed: scoutingReport.tele_fuel_passed,
                driver_rating: driverRating,
                match_comments: comments,
            };

            // Submit with authentication
            const submissionReceipt = await submitAuthenticatedReport(finalReport);

            // Store receipt for display
            setReceipt(submissionReceipt);

            // Show success
            Alert.alert(
                'Report Submitted!',
                `Confirmation #${submissionReceipt.id}\n` +
                `Team ${submissionReceipt.team_number}, Match ${submissionReceipt.match_number}\n` +
                `Submitted by: ${submissionReceipt.submitter_username}`,
                [
                    {
                        text: 'Done',
                        onPress: () => router.push('/(login)/home'),
                    }
                ]
            );

        } catch (error: any) {
            console.error('Submission error:', error);

            Alert.alert(
                'Submission Failed',
                error.message || 'An unexpected error occurred',
                [{ text: 'Try Again' }]
            );

        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <View style={{ flex: 1, padding: 20 }}>
            {/* Your form fields here */}

            <TouchableOpacity
                style={{
                    backgroundColor: isSubmitting ? '#999' : '#22c55e',
                    padding: 16,
                    borderRadius: 8,
                    alignItems: 'center',
                }}
                onPress={handleSubmit}
                disabled={isSubmitting}
            >
                {isSubmitting ? (
                    <ActivityIndicator color="#fff" />
                ) : (
                    <Text style={{ color: '#fff', fontSize: 18, fontWeight: 'bold' }}>
                        Submit Report
                    </Text>
                )}
            </TouchableOpacity>

            {receipt && (
                <View style={{ marginTop: 20, padding: 16, backgroundColor: '#f0f9f4', borderRadius: 8 }}>
                    <Text style={{ fontWeight: 'bold', marginBottom: 8 }}>Submission Receipt</Text>
                    <Text>ID: #{receipt.id}</Text>
                    <Text>Scout: {receipt.submitter_username}</Text>
                    <Text>Time: {new Date(receipt.submitted_at).toLocaleString()}</Text>
                </View>
            )}
        </View>
    );
}
```

---

## 7. Handling the Return Receipt

### What's in the Receipt?

When Supabase successfully inserts a row, it can return the created data:

```typescript
const { data, error } = await supabase
    .from('scouting_reports')
    .insert(report)
    .select('id, submitted_at, submitter_username, team_number, match_number, regional_code')
    .single();
```

The `.select()` tells Supabase what fields to return:

| Field | Source | Purpose |
|-------|--------|---------|
| `id` | Auto-generated by database | Unique identifier for this report |
| `submitted_at` | Auto-generated (NOW()) | Timestamp of submission |
| `submitter_username` | From our report | Confirms scout identity |
| `team_number` | From our report | Confirms team |
| `match_number` | From our report | Confirms match |
| `regional_code` | From our report | Confirms event |

### Why the Receipt Matters

The receipt serves multiple purposes:

```
┌─────────────────────────────────────────────────────────────────┐
│                    RECEIPT PURPOSES                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. CONFIRMATION                                                 │
│     "Yes, your data was saved"                                   │
│     The ID proves a row was created                              │
│                                                                  │
│  2. VERIFICATION                                                 │
│     Scout can verify the right team/match was recorded           │
│     Catch errors immediately, not after the match                │
│                                                                  │
│  3. TROUBLESHOOTING                                              │
│     If something goes wrong, the ID helps find the record        │
│     "I submitted report #247 but it shows wrong data"            │
│                                                                  │
│  4. DUPLICATE PREVENTION                                         │
│     If the app shows a receipt, don't resubmit                   │
│     Prevents accidental double-submissions                       │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Displaying the Receipt

Create a receipt component for a polished user experience:

```typescript
// Frontend/components/SubmissionReceipt.tsx

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface ReceiptProps {
    id: number;
    submittedAt: string;
    submitterUsername: string;
    teamNumber: number;
    matchNumber: number;
    regionalCode: string;
}

export function SubmissionReceipt({
    id,
    submittedAt,
    submitterUsername,
    teamNumber,
    matchNumber,
    regionalCode,
}: ReceiptProps) {
    const formattedTime = new Date(submittedAt).toLocaleTimeString();

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.checkmark}>✓</Text>
                <Text style={styles.title}>Report Submitted</Text>
            </View>

            <View style={styles.details}>
                <DetailRow label="Confirmation #" value={`${id}`} />
                <DetailRow label="Team" value={`${teamNumber}`} />
                <DetailRow label="Match" value={`${matchNumber}`} />
                <DetailRow label="Event" value={regionalCode} />
                <DetailRow label="Scout" value={submitterUsername} />
                <DetailRow label="Time" value={formattedTime} />
            </View>
        </View>
    );
}

function DetailRow({ label, value }: { label: string; value: string }) {
    return (
        <View style={styles.row}>
            <Text style={styles.label}>{label}:</Text>
            <Text style={styles.value}>{value}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#f0f9f4',
        borderRadius: 12,
        padding: 20,
        borderWidth: 1,
        borderColor: '#22c55e',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    checkmark: {
        fontSize: 24,
        color: '#22c55e',
        marginRight: 8,
    },
    title: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#166534',
    },
    details: {
        gap: 8,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    label: {
        color: '#666',
        fontSize: 14,
    },
    value: {
        fontWeight: '600',
        fontSize: 14,
    },
});
```

---

## 8. Authenticated Data Requests

Reading data also requires authentication. The Supabase client handles this automatically.

### Reading Data with Authentication

```typescript
import { supabase } from '@/lib/supabase';

/**
 * Fetch all match reports for a team at a regional
 * Authentication is handled automatically by the Supabase client
 */
export async function getTeamMatchReports(
    teamNumber: number,
    regionalCode: string
) {
    // The API key is automatically included
    const { data, error } = await supabase
        .from('scouting_reports')
        .select('*')
        .eq('report_type', 'match')
        .eq('team_number', teamNumber)
        .eq('regional_code', regionalCode)
        .order('match_number', { ascending: true });

    if (error) {
        console.error('Authenticated fetch error:', error);

        if (error.message.includes('JWT') || error.code === '401') {
            throw new Error('Authentication failed. Please restart the app.');
        }

        throw new Error(`Failed to fetch reports: ${error.message}`);
    }

    return data;
}

/**
 * Fetch aggregate statistics
 */
export async function getTeamStats(teamNumber: number, regionalCode: string) {
    const { data, error } = await supabase
        .from('scouting_reports')
        .select('auto_fuel_scored, tele_fuel_scored, driver_rating')
        .eq('report_type', 'match')
        .eq('team_number', teamNumber)
        .eq('regional_code', regionalCode);

    if (error) throw error;

    if (!data || data.length === 0) {
        return null;
    }

    // Calculate averages
    const avgAuto = data.reduce((sum, r) => sum + (r.auto_fuel_scored || 0), 0) / data.length;
    const avgTele = data.reduce((sum, r) => sum + (r.tele_fuel_scored || 0), 0) / data.length;
    const avgDriver = data.reduce((sum, r) => sum + (r.driver_rating || 0), 0) / data.length;

    return {
        matchCount: data.length,
        avgAutoFuel: Math.round(avgAuto * 100) / 100,
        avgTeleFuel: Math.round(avgTele * 100) / 100,
        avgDriverRating: Math.round(avgDriver * 100) / 100,
    };
}
```

### Using Authenticated Reads in Components

```typescript
import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { getTeamStats } from '@/services/scoutingService';

export function TeamStatsCard({ teamNumber, regionalCode }) {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        loadStats();
    }, [teamNumber, regionalCode]);

    async function loadStats() {
        try {
            setLoading(true);
            setError(null);

            const teamStats = await getTeamStats(teamNumber, regionalCode);
            setStats(teamStats);

        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    if (loading) return <ActivityIndicator />;
    if (error) return <Text style={{ color: 'red' }}>Error: {error}</Text>;
    if (!stats) return <Text>No match data for this team yet.</Text>;

    return (
        <View style={{ padding: 16, backgroundColor: '#f5f5f5', borderRadius: 8 }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold' }}>Team {teamNumber}</Text>
            <Text>Matches Scouted: {stats.matchCount}</Text>
            <Text>Avg Auto Fuel: {stats.avgAutoFuel}</Text>
            <Text>Avg Tele Fuel: {stats.avgTeleFuel}</Text>
            <Text>Avg Driver Rating: {stats.avgDriverRating}/5</Text>
        </View>
    );
}
```

---

## 9. Security Best Practices

### DO

| Practice | Why |
|----------|-----|
| **Always use HTTPS** | Supabase enforces this automatically |
| **Validate data client-side** | Catch errors before they hit the server |
| **Use the Publishable Key in frontend** | It's designed to be safe in client code |
| **Handle errors gracefully** | Don't expose technical details to users |
| **Store scout email locally** | Simple identification without complex auth |

### DON'T

| Practice | Why |
|----------|-----|
| **Never use the Secret Key in frontend** | It bypasses all security |
| **Never disable RLS in production** | Allows unrestricted data access |
| **Never trust client data blindly** | Database constraints are the last line of defense |
| **Never log sensitive data** | API keys, passwords shouldn't appear in logs |
| **Never skip validation** | "The app won't let them" isn't security |

### Keeping the Publishable Key Safe

While the Publishable Key is designed to be public, some reasonable precautions:

```typescript
// Good: Use environment variables
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Bad: Hardcode in source
const supabaseKey = 'sb_publishable_abc123...';  // Don't do this!
```

The `.env` file should be in `.gitignore`:

```gitignore
# Environment files (contain API keys)
.env
.env.local
.env.*.local
```

---

## 10. Troubleshooting Authentication Issues

### "Invalid API key" or "401 Unauthorized"

**Symptoms:**
- All requests fail
- Error mentions "JWT" or "unauthorized"

**Solutions:**
1. Check the Publishable Key in `.env` is correct
2. Ensure no extra spaces or line breaks in the key
3. Restart Expo with cache clear: `npx expo start --clear`
4. Verify the key with the Scouting Team Lead

### "Permission denied for table"

**Symptoms:**
- API key is valid but operations fail
- Error mentions "permission" or "RLS"

**Solutions:**
1. Check that RLS policies exist for the operation (INSERT/SELECT)
2. Ask the Team Lead to verify policies in Supabase dashboard
3. For development, ensure the "allow all" policy is in place

### "Scout email not found"

**Symptoms:**
- Submission fails with "Please log in" message
- AsyncStorage might not be persisting

**Solutions:**
1. Make sure the login screen saves the email to AsyncStorage
2. Check that the app isn't clearing storage on restart
3. Verify AsyncStorage is properly installed

### Network Errors

**Symptoms:**
- "Network request failed"
- Intermittent connection issues

**Solutions:**
1. Check device internet connection
2. Try switching between WiFi and mobile data
3. Verify Supabase project isn't paused (free tier limitation)
4. Check if school/venue WiFi blocks certain domains

### Debugging Authentication Flow

Add logging to trace issues:

```typescript
async function submitWithLogging(report: MatchReportSubmission) {
    console.log('=== SUBMISSION DEBUG ===');

    // Check 1: Scout email
    const scoutEmail = await getScoutEmail();
    console.log('Scout email:', scoutEmail ? 'Found' : 'MISSING');

    // Check 2: Report data
    console.log('Report data:', JSON.stringify(report, null, 2));

    // Check 3: Supabase client
    console.log('Supabase URL:', process.env.EXPO_PUBLIC_SUPABASE_URL ? 'Set' : 'MISSING');
    console.log('Supabase Key:', process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ? 'Set' : 'MISSING');

    // Check 4: Attempt submission
    try {
        const { data, error } = await supabase
            .from('scouting_reports')
            .insert({ ...report, submitter_username: scoutEmail })
            .select()
            .single();

        if (error) {
            console.log('Supabase error:', error);
            console.log('Error code:', error.code);
            console.log('Error message:', error.message);
        } else {
            console.log('Success! Data:', data);
        }

        return { data, error };
    } catch (err) {
        console.log('Exception:', err);
        throw err;
    }
}
```

---

## Summary

### Key Takeaways

1. **Authentication is automatic** - The Supabase client adds the API key to every request
2. **RLS controls access** - Even with a valid key, policies determine what you can do
3. **Scout identity is simple** - Email stored locally, attached to every report
4. **Receipts confirm success** - The returned ID proves data was saved
5. **Validation happens at multiple layers** - Client, RLS, and database constraints

### Quick Reference

```typescript
// 1. Create client with Publishable Key (done once)
export const supabase = createClient(url, publishableKey, options);

// 2. Store scout identity (on login)
await AsyncStorage.setItem('scout_email', email);

// 3. Submit authenticated report
const scoutEmail = await AsyncStorage.getItem('scout_email');
const { data, error } = await supabase
    .from('scouting_reports')
    .insert({ ...report, submitter_username: scoutEmail })
    .select('id, submitted_at, team_number, match_number')
    .single();

// 4. Show receipt to user
if (data) {
    Alert.alert('Success', `Report #${data.id} submitted!`);
}
```

---

## Official Documentation References

### Supabase Documentation

| Topic | Link | Description |
|-------|------|-------------|
| **API Keys** | [supabase.com/docs/guides/api/api-keys](https://supabase.com/docs/guides/api/api-keys) | Understanding Publishable vs Secret keys |
| **Row Level Security** | [supabase.com/docs/guides/database/postgres/row-level-security](https://supabase.com/docs/guides/database/postgres/row-level-security) | Creating and managing RLS policies |
| **JavaScript Client** | [supabase.com/docs/reference/javascript/introduction](https://supabase.com/docs/reference/javascript/introduction) | Full client library reference |
| **Insert Data** | [supabase.com/docs/reference/javascript/insert](https://supabase.com/docs/reference/javascript/insert) | INSERT operations with the client |
| **Select Data** | [supabase.com/docs/reference/javascript/select](https://supabase.com/docs/reference/javascript/select) | SELECT operations with the client |

### React Native / Expo

| Topic | Link | Description |
|-------|------|-------------|
| **Expo + Supabase** | [supabase.com/docs/guides/getting-started/quickstarts/expo-react-native](https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native) | Official quickstart guide |
| **AsyncStorage** | [react-native-async-storage.github.io/async-storage/](https://react-native-async-storage.github.io/async-storage/) | Local storage documentation |
| **Environment Variables** | [docs.expo.dev/guides/environment-variables/](https://docs.expo.dev/guides/environment-variables/) | Using env vars in Expo |

---

*Questions? Ask a mentor or check the other guides in this folder.*
