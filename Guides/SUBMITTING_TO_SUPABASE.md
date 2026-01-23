# Submitting the Scouting Report to Supabase

This guide walks you through submitting the unified scouting report to Supabase and providing user feedback with a dismissable popup. You'll learn how to send data, handle the response, and give users confirmation that their report was received.

**Prerequisite**: Complete the [UNIFYING_SCOUTING_REPORT.md](./UNIFYING_SCOUTING_REPORT.md) guide first.

---

## Table of Contents

1. [Understanding the Flow](#1-understanding-the-flow)
2. [How Supabase Insert Works](#2-how-supabase-insert-works)
3. [Step 1: Create a Submission Service](#3-step-1-create-a-submission-service)
4. [Step 2: Update the Post Page](#4-step-2-update-the-post-page)
5. [Step 3: Add Loading State](#5-step-3-add-loading-state)
6. [Step 4: Create the Receipt Popup](#6-step-4-create-the-receipt-popup)
7. [Step 5: Handle Errors Gracefully](#7-step-5-handle-errors-gracefully)
8. [Step 6: Reset Context After Submission](#8-step-6-reset-context-after-submission)
9. [Testing Your Submission](#9-testing-your-submission)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. Understanding the Flow

Here's what happens when a user submits a scouting report:

```
┌─────────────────┐                    ┌─────────────────┐                    ┌─────────────────┐
│   Post Page     │                    │    Supabase     │                    │   PostgreSQL    │
│   (Frontend)    │                    │      API        │                    │    Database     │
└────────┬────────┘                    └────────┬────────┘                    └────────┬────────┘
         │                                      │                                      │
         │  1. INSERT request with report data  │                                      │
         │ ────────────────────────────────────►│                                      │
         │                                      │  2. Validate & insert row            │
         │                                      │ ────────────────────────────────────►│
         │                                      │                                      │
         │                                      │  3. Return inserted row with ID      │
         │                                      │ ◄────────────────────────────────────│
         │  4. Response with record data        │                                      │
         │ ◄────────────────────────────────────│                                      │
         │                                      │                                      │
         │  5. Show success popup to user       │                                      │
         ▼                                      │                                      │
    ┌─────────┐                                 │                                      │
    │ Popup!  │                                 │                                      │
    │ ID: 123 │                                 │                                      │
    └─────────┘                                 │                                      │
```

### What We Get Back

When Supabase successfully inserts a row, it returns the complete record including:
- `id` - Auto-generated primary key
- `submitted_at` - Timestamp (if using database default)
- All the fields we sent

This is our "receipt" - proof the data was saved.

---

## 2. How Supabase Insert Works

### Basic Insert Syntax

```typescript
const { data, error } = await supabase
    .from('scouting_reports')     // Table name
    .insert({                      // Data to insert
        team_number: 589,
        regional_code: 'CAFR',
        // ... other fields
    })
    .select()                      // Return the inserted row
    .single();                     // Expect exactly one row back
```

### Understanding the Response

```typescript
// Success case:
{
    data: {
        id: 123,                    // ← Database assigned this
        team_number: 589,
        regional_code: 'CAFR',
        submitted_at: '2026-01-20T15:30:00Z',
        // ... all other fields
    },
    error: null
}

// Error case:
{
    data: null,
    error: {
        message: 'duplicate key value violates unique constraint',
        code: '23505',
        // ... other error details
    }
}
```

### Why Use `.select().single()`?

| Method | What It Does |
|--------|--------------|
| `.select()` | Asks Supabase to return the inserted data |
| `.single()` | Tells Supabase we expect exactly one row back |

Without these, you'd only get a success/failure status, not the actual record.

---

## 3. Step 1: Create a Submission Service

Instead of putting database code directly in the component, we'll create a service file. This keeps things organized and reusable.

### Create New File

Create `Frontend/services/scoutingService.ts`:

```typescript
// Frontend/services/scoutingService.ts

import { supabase } from '../lib/supabase';

/**
 * Interface matching our database schema for match reports
 */
export interface MatchScoutingReport {
    // Required fields
    submitter_username: string;
    report_type: 'match';
    team_number: number;
    regional_code: string;
    match_number: number;
    alliance: 'red' | 'blue';

    // Optional fields - Autonomous
    starting_position?: string;
    auto_fuel_scored?: number;
    auto_fuel_passed?: number;
    auto_climb_level1?: boolean;
    auto_climb_fail?: boolean;

    // Optional fields - Teleop
    tele_fuel_scored?: number;
    tele_fuel_passed?: number;
    tele_climb_level1?: boolean;
    tele_climb_level2?: boolean;
    tele_climb_level3?: boolean;
    tele_climb_fail1?: boolean;
    tele_climb_fail2?: boolean;
    tele_climb_fail3?: boolean;

    // Optional fields - Post-Game
    driver_rating?: number;
    was_disabled?: boolean;
    was_no_show?: boolean;
    played_defense?: boolean;
    had_malfunction?: boolean;
    match_comments?: string;
}

/**
 * Response from a successful submission
 */
export interface SubmissionReceipt {
    id: number;
    submitted_at: string;
    team_number: number;
    match_number: number;
    regional_code: string;
}

/**
 * Submit a match scouting report to Supabase
 *
 * @param report - The complete scouting report data
 * @returns The submission receipt with database ID and timestamp
 * @throws Error if submission fails
 */
export async function submitMatchReport(
    report: MatchScoutingReport
): Promise<SubmissionReceipt> {

    // Validate required fields before sending
    if (!report.team_number) {
        throw new Error('Team number is required');
    }
    if (!report.match_number) {
        throw new Error('Match number is required');
    }
    if (!report.regional_code) {
        throw new Error('Regional code is required');
    }
    if (!report.alliance) {
        throw new Error('Alliance (red/blue) is required');
    }
    if (!report.submitter_username) {
        throw new Error('Submitter username is required');
    }

    // Send to Supabase
    const { data, error } = await supabase
        .from('scouting_reports')
        .insert({
            ...report,
            report_type: 'match',  // Ensure correct type
        })
        .select('id, submitted_at, team_number, match_number, regional_code')
        .single();

    // Handle errors
    if (error) {
        console.error('Supabase insert error:', error);
        throw new Error(`Failed to submit report: ${error.message}`);
    }

    // Return the receipt
    return {
        id: data.id,
        submitted_at: data.submitted_at,
        team_number: data.team_number,
        match_number: data.match_number,
        regional_code: data.regional_code,
    };
}
```

### Why a Separate Service?

| Benefit | Explanation |
|---------|-------------|
| **Reusable** | Can submit from anywhere in the app |
| **Testable** | Easier to write unit tests |
| **Type-safe** | TypeScript interfaces catch errors early |
| **Maintainable** | Database logic in one place |

---

## 4. Step 2: Update the Post Page

Now let's use the service in the Post page to submit the report.

### File to Modify

`app/(login)/(regional)/(Scouting)/(MatchScouting)/Post.tsx`

### Add Imports

At the top of the file, add:

```typescript
import { submitMatchReport, SubmissionReceipt } from '../../../../../services/scoutingService';
```

### Add State for Receipt

Inside the component, add state to track the submission result:

```typescript
const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);
const [showReceipt, setShowReceipt] = useState(false);
const [submitError, setSubmitError] = useState<string | null>(null);
```

### Update handleSubmit

Replace the existing `handleSubmit` function:

```typescript
const handleSubmit = async () => {
    // Prevent double-submission
    if (isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
        // Build the final report from context + current page data
        const finalReport = {
            ...scoutingReport,
            driver_rating: driverRating,
            was_disabled: disabled,
            was_no_show: noshow,
            played_defense: defense,
            had_malfunction: malfunction,
            match_comments: text,
            report_type: 'match' as const,
            alliance: scoutingReport.alliance || 'red',  // Default if not set
            submitter_username: 'scout',  // TODO: Get from login context
        };

        // Submit to Supabase
        const result = await submitMatchReport(finalReport);

        // Store the receipt and show popup
        setReceipt(result);
        setShowReceipt(true);

        console.log('Submission successful! Receipt:', result);

    } catch (error: any) {
        console.error('Submission failed:', error);
        setSubmitError(error.message || 'Unknown error occurred');

        // Show error alert
        Alert.alert(
            'Submission Failed',
            error.message || 'Please try again.',
            [{ text: 'OK' }]
        );
    } finally {
        setIsSubmitting(false);
    }
};
```

---

## 5. Step 3: Add Loading State

Show users that something is happening while we wait for Supabase.

### Update the Submit Button

Find the submit button in the JSX and add loading feedback:

```typescript
<TouchableOpacity
    style={[
        styles.submitButton,
        isSubmitting && styles.submitButtonDisabled  // Dim when loading
    ]}
    onPress={handleSubmit}
    disabled={isSubmitting}  // Prevent double-tap
>
    {isSubmitting ? (
        <ActivityIndicator color="#fff" />  // Spinner while loading
    ) : (
        <Text style={styles.submitButtonText}>Submit Report</Text>
    )}
</TouchableOpacity>
```

### Add ActivityIndicator Import

Make sure you have this import:

```typescript
import { ActivityIndicator } from 'react-native';
```

### Add Disabled Button Style

In your styles, add:

```typescript
submitButtonDisabled: {
    opacity: 0.6,
},
```

---

## 6. Step 4: Create the Receipt Popup

Now let's create a modal that shows the submission receipt.

### Using React Native Modal

Add the Modal component to your JSX (inside the main View, before the closing tag):

```typescript
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';

// ... inside your component's return statement:

<Modal
    visible={showReceipt}
    transparent={true}
    animationType="fade"
    onRequestClose={() => {
        setShowReceipt(false);
        router.push("/(login)/home");
    }}
>
    <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>✓ Report Submitted!</Text>
            </View>

            {/* Receipt Details */}
            <View style={styles.receiptDetails}>
                <Text style={styles.receiptLabel}>Confirmation ID:</Text>
                <Text style={styles.receiptValue}>#{receipt?.id}</Text>

                <Text style={styles.receiptLabel}>Team:</Text>
                <Text style={styles.receiptValue}>{receipt?.team_number}</Text>

                <Text style={styles.receiptLabel}>Match:</Text>
                <Text style={styles.receiptValue}>{receipt?.match_number}</Text>

                <Text style={styles.receiptLabel}>Event:</Text>
                <Text style={styles.receiptValue}>{receipt?.regional_code}</Text>

                <Text style={styles.receiptLabel}>Submitted:</Text>
                <Text style={styles.receiptValue}>
                    {receipt?.submitted_at
                        ? new Date(receipt.submitted_at).toLocaleTimeString()
                        : ''}
                </Text>
            </View>

            {/* Dismiss Button */}
            <TouchableOpacity
                style={styles.dismissButton}
                onPress={() => {
                    setShowReceipt(false);
                    router.push("/(login)/home");
                }}
            >
                <Text style={styles.dismissButtonText}>Done</Text>
            </TouchableOpacity>
        </View>
    </View>
</Modal>
```

### Add Modal Styles

Add these styles to your StyleSheet:

```typescript
const styles = StyleSheet.create({
    // ... existing styles ...

    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 24,
        width: '85%',
        maxWidth: 400,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
    },
    modalHeader: {
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#22c55e',  // Green for success
    },
    receiptDetails: {
        marginBottom: 20,
    },
    receiptLabel: {
        fontSize: 14,
        color: '#666',
        marginTop: 12,
    },
    receiptValue: {
        fontSize: 18,
        fontWeight: '600',
        color: '#333',
    },
    dismissButton: {
        backgroundColor: '#3b82f6',
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
    },
    dismissButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '600',
    },
});
```

### What the Popup Shows

| Field | Source | Example |
|-------|--------|---------|
| Confirmation ID | `data.id` from Supabase | #147 |
| Team | From the report | 589 |
| Match | From the report | 12 |
| Event | From the report | CAFR |
| Submitted | `data.submitted_at` from Supabase | 3:45:22 PM |

---

## 7. Step 5: Handle Errors Gracefully

Things can go wrong! Let's handle common errors.

### Common Errors and How to Handle Them

| Error | Cause | User Message |
|-------|-------|--------------|
| Network error | No internet | "No internet connection. Please try again." |
| 401 Unauthorized | Bad API key | "Authentication failed. Contact a mentor." |
| 23505 Duplicate | Report already exists | "This report was already submitted." |
| Missing field | Validation failed | "Please fill in all required fields." |

### Error Handling Code

Update the catch block in `handleSubmit`:

```typescript
} catch (error: any) {
    console.error('Submission failed:', error);

    // Determine user-friendly message
    let userMessage = 'An unexpected error occurred. Please try again.';

    if (error.message?.includes('network')) {
        userMessage = 'No internet connection. Please check your connection and try again.';
    } else if (error.message?.includes('duplicate')) {
        userMessage = 'This report may have already been submitted. Check with a mentor.';
    } else if (error.message?.includes('required')) {
        userMessage = error.message;  // Our validation messages are user-friendly
    } else if (error.code === '401' || error.message?.includes('unauthorized')) {
        userMessage = 'Authentication error. Please restart the app or contact a mentor.';
    }

    setSubmitError(userMessage);

    Alert.alert(
        'Submission Failed',
        userMessage,
        [
            { text: 'Try Again', onPress: () => setSubmitError(null) },
            { text: 'Go Home', onPress: () => router.push("/(login)/home") }
        ]
    );
}
```

---

## 8. Step 6: Reset Context After Submission

After a successful submission, we should clear the context so the next report starts fresh.

### Add a Reset Function to the Context

First, update `_ScoutingReportContext.tsx` to include a reset function:

```typescript
// In _ScoutingReportContext.tsx

const defaultReport: ScoutingReport = {
    submitter_username: '',
    submitted_at: '',
    report_type: '',
    team_number: 0,
    regional_code: '',
    match_number: 0,
    alliance: '',
    // ... all other fields with default values
};

interface ScoutingReportContextType {
    scoutingReport: ScoutingReport;
    setScoutingReport: React.Dispatch<React.SetStateAction<ScoutingReport>>;
    resetScoutingReport: () => void;  // Add this
}

export const ScoutingReportProvider = ({ children }) => {
    const [scoutingReport, setScoutingReport] = useState<ScoutingReport>(defaultReport);

    const resetScoutingReport = () => {
        setScoutingReport(defaultReport);
    };

    return (
        <ScoutingReportContext.Provider value={{
            scoutingReport,
            setScoutingReport,
            resetScoutingReport  // Add this
        }}>
            {children}
        </ScoutingReportContext.Provider>
    );
};
```

### Use Reset in Post Page

After successful submission, reset the context:

```typescript
const { scoutingReport, setScoutingReport, resetScoutingReport } = useScoutingReport();

// In handleSubmit, after successful submission:
const result = await submitMatchReport(finalReport);
setReceipt(result);
setShowReceipt(true);
resetScoutingReport();  // Clear for next report
```

---

## 9. Testing Your Submission

### Test Checklist

- [ ] Fill out all form pages (Pregame → Auto → Tele → Post)
- [ ] Tap Submit
- [ ] Loading spinner appears
- [ ] Receipt popup shows with correct data
- [ ] Confirmation ID is a real number (not 0 or undefined)
- [ ] Tap "Done" to return home
- [ ] Check Supabase dashboard - new row should appear

### How to Check Supabase Dashboard

1. Go to [supabase.com](https://supabase.com) and sign in
2. Select your project
3. Click "Table Editor" in the sidebar
4. Select `scouting_reports` table
5. Look for your new row with the matching ID

### Testing Error Handling

1. **Test network error**: Turn on airplane mode, try to submit
2. **Test validation**: Remove required data from context, try to submit
3. **Test recovery**: After an error, can you try again successfully?

---

## 10. Troubleshooting

### "Missing Supabase credentials" Error

**Cause**: The `.env` file is missing or not loaded.

**Fix**:
1. Make sure `Frontend/.env` exists with your credentials
2. Restart Expo: `npx expo start --clear`

### "Permission denied" or Empty Response

**Cause**: Row Level Security (RLS) is blocking the insert.

**Fix**: Ask a mentor to check the Supabase RLS policies. For development, you may need:
```sql
CREATE POLICY "Allow all inserts" ON scouting_reports
FOR INSERT WITH CHECK (true);
```

### Receipt Shows But ID is Undefined

**Cause**: Missing `.select()` in the insert query.

**Fix**: Make sure your insert includes `.select().single()`:
```typescript
.insert({ ... })
.select('id, submitted_at, team_number, match_number, regional_code')
.single();
```

### "Network request failed"

**Cause**: Device can't reach Supabase servers.

**Fix**:
1. Check internet connection
2. Make sure the Supabase URL is correct in `.env`
3. Try on a different network (school WiFi might block it)

### Data Saved But Fields Are NULL

**Cause**: Field names don't match database schema.

**Fix**: Compare your field names with `DATABASE_SCHEMA_GUIDE.md`. Common mismatches:
- `defence` vs `played_defense`
- `driver_score` vs `driver_rating`
- `autoFuelScored` vs `auto_fuel_scored`

### Modal Doesn't Close

**Cause**: Navigation happening before state updates.

**Fix**: Make sure you set `showReceipt(false)` before `router.push()`:
```typescript
onPress={() => {
    setShowReceipt(false);
    router.push("/(login)/home");
}}
```

---

## Complete Code Reference

### Files Modified/Created

| File | Purpose |
|------|---------|
| `services/scoutingService.ts` | **New** - Submission logic and types |
| `app/_ScoutingReportContext.tsx` | Add `resetScoutingReport` function |
| `app/(login)/(regional)/(Scouting)/(MatchScouting)/Post.tsx` | Submission UI and receipt modal |

### Import Summary for Post.tsx

```typescript
import React, { useState } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Alert,
    Modal,
    ActivityIndicator
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useScoutingReport } from '../../../../_ScoutingReportContext';
import { submitMatchReport, SubmissionReceipt } from '../../../../../services/scoutingService';
```

---

## Summary

After completing this guide, you will have:

- [x] A reusable submission service (`scoutingService.ts`)
- [x] Post page that submits the complete report
- [x] Loading indicator during submission
- [x] Success modal with receipt details
- [x] Error handling with user-friendly messages
- [x] Context reset for the next report

Your users will now see a professional confirmation popup after every successful submission, complete with their confirmation ID and submission timestamp.

---

## Next Steps

- Add offline support (queue reports when no internet)
- Add report editing (update existing reports)
- Add report history view (see past submissions)

---

*Questions? Ask a mentor or check the other guides in this folder.*
