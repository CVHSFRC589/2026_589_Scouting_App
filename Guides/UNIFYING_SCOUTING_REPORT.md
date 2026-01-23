# Unifying the Scouting Report

This guide walks you through modifying the frontend code to build a single, unified scouting report as users navigate through the form pages. Instead of each page managing its own data separately, we'll use React Context to accumulate data across Pregame → Auto → Tele → Post.

---

## Table of Contents

1. [Understanding the Problem](#1-understanding-the-problem)
2. [How React Context Works](#2-how-react-context-works)
3. [The ScoutingReportContext](#3-the-scoutingreportcontext)
4. [Step 1: Wire Up the Provider](#4-step-1-wire-up-the-provider)
5. [Step 2: Update Pregame Page](#5-step-2-update-pregame-page)
6. [Step 3: Update Auto Page](#6-step-3-update-auto-page)
7. [Step 4: Update Tele Page](#7-step-4-update-tele-page)
8. [Step 5: Update Post Page](#8-step-5-update-post-page)
9. [Testing Your Changes](#9-testing-your-changes)
10. [Common Mistakes](#10-common-mistakes)

---

## 1. Understanding the Problem

### Current Architecture (Fragmented)

Right now, each form page works independently:

```
┌─────────────┐    URL params    ┌─────────────┐    URL params    ┌─────────────┐    URL params    ┌─────────────┐
│   Pregame   │ ───────────────► │    Auto     │ ───────────────► │    Tele     │ ───────────────► │    Post     │
│             │  team, regional  │             │  team, regional  │             │  team, regional  │             │
│ Local State │     match        │ Local State │     match        │ Local State │     match        │ Local State │
└─────────────┘                  └──────┬──────┘                  └─────────────┘                  └──────┬──────┘
                                        │                                                                 │
                                        ▼                                                                 ▼
                                   Supabase                                                         console.log()
                                  (partial data)                                                    (data lost!)
```

**Problems:**
- Auto page submits only auto data immediately
- Tele page doesn't submit anything
- Post page only logs data to console
- Data from all pages never comes together

### Goal Architecture (Unified)

We want all pages to contribute to ONE shared report:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│                              ScoutingReportContext (Shared State)                                │
│  { team_number, regional_code, match_number, auto_fuel_scored, tele_fuel_scored, ... }         │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
        ▲                           ▲                           ▲                           │
        │ updates                   │ updates                   │ updates                   │ submit
        │                           │                           │                           ▼
┌───────┴───────┐           ┌───────┴───────┐           ┌───────┴───────┐           ┌───────────────┐
│    Pregame    │ ────────► │     Auto      │ ────────► │     Tele      │ ────────► │     Post      │
│               │  navigate │               │  navigate │               │  navigate │               │
│ Adds: team,   │           │ Adds: auto_   │           │ Adds: tele_   │           │ Adds: driver_ │
│ regional,     │           │ fuel_scored,  │           │ fuel_scored,  │           │ rating, etc.  │
│ match_number  │           │ auto_climb... │           │ tele_climb... │           │ Then SUBMITS  │
└───────────────┘           └───────────────┘           └───────────────┘           └───────────────┘
```

---

## 2. How React Context Works

React Context lets you share data between components without passing props through every level.

### The Pattern

```typescript
// 1. Create a Context with default values
const MyContext = createContext(defaultValue);

// 2. Create a Provider that holds the state
function MyProvider({ children }) {
    const [data, setData] = useState(defaultValue);
    return (
        <MyContext.Provider value={{ data, setData }}>
            {children}
        </MyContext.Provider>
    );
}

// 3. Create a hook to use the context
function useMyContext() {
    return useContext(MyContext);
}

// 4. Wrap your app with the Provider
<MyProvider>
    <App />
</MyProvider>

// 5. Use the hook in any component
function SomeComponent() {
    const { data, setData } = useMyContext();
    // Now you can read and update shared data!
}
```

### Why Context Instead of URL Params?

| URL Params | Context |
|------------|---------|
| Limited to strings | Any data type (objects, arrays, booleans) |
| Visible in URL | Hidden from user |
| Lost on refresh | Can persist (with extra work) |
| Gets messy with many fields | Clean, organized state |

---

## 3. The ScoutingReportContext

Good news! The context already exists at `app/_ScoutingReportContext.tsx`. Let's examine it:

### Current Interface

```typescript
interface ScoutingReport {
    // Metadata
    submitter_username: string;
    submitted_at: string;
    report_type: string;

    // Identification (Pregame sets these)
    team_number: number;
    regional_code: string;
    match_number: number;
    alliance: string;
    starting_position: string;

    // Autonomous (Auto page sets these)
    auto_fuel_scored: number;
    auto_fuel_passed: number;
    auto_climb_level1: boolean;
    auto_climb_fail: boolean;

    // Teleop (Tele page sets these)
    tele_fuel_scored: number;
    tele_fuel_passed: number;
    tele_climb_level1: boolean;
    tele_climb_level2: boolean;
    tele_climb_level3: boolean;
    tele_climb_fail1: boolean;
    tele_climb_fail2: boolean;
    tele_climb_fail3: boolean;

    // Post-Game (Post page sets these)
    driver_rating: number;
    was_disabled: boolean;
    was_no_show: boolean;
    played_defense: boolean;
    had_malfunction: boolean;
    match_comments: string;

    // Pit Scouting (separate flow, ignore for now)
    // ...
}
```

### What the Context Provides

```typescript
const { scoutingReport, setScoutingReport } = useScoutingReport();
```

- `scoutingReport` - The current state (all fields)
- `setScoutingReport` - Function to update the state

---

## 4. Step 1: Wire Up the Provider

The provider exists but isn't connected to the app. We need to wrap the app with it.

### File to Modify

`app/_layout.tsx`

### Current Code

```typescript
import { Stack } from 'expo-router';

const RootLayout = () => {
    return (
        <Stack screenOptions={{
            headerShown: false,
            contentStyle: {},
        }}>
            <Stack.Screen
                name="index"
                options={{
                    headerShown: false,
                    headerTitle: "Welcome Page"
                }}
            />
        </Stack>
    )
}

export default RootLayout;
```

### What to Change

1. Import the provider at the top of the file
2. Wrap the `<Stack>` component with `<ScoutingReportProvider>`

### Updated Code

```typescript
import { Stack } from 'expo-router';
import { ScoutingReportProvider } from './_ScoutingReportContext';  // Add this import

const RootLayout = () => {
    return (
        <ScoutingReportProvider>                    {/* Add wrapper */}
            <Stack screenOptions={{
                headerShown: false,
                contentStyle: {},
            }}>
                <Stack.Screen
                    name="index"
                    options={{
                        headerShown: false,
                        headerTitle: "Welcome Page"
                    }}
                />
            </Stack>
        </ScoutingReportProvider>                   {/* Close wrapper */}
    )
}

export default RootLayout;
```

### Why This Works

Now every screen inside `<Stack>` can access the shared scouting report through the `useScoutingReport()` hook.

---

## 5. Step 2: Update Pregame Page

The Pregame page collects: **team number**, **match number**, **regional code**, and **starting position**.

### File to Modify

`app/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame.tsx`

### What to Add

1. Import the context hook
2. Get the setter function from context
3. Update the context when navigating to Auto

### Find This Section (Imports)

Near the top of the file, add the import:

```typescript
import { useScoutingReport } from '../../../../_ScoutingReportContext';
```

### Find This Section (Inside Component)

Near the top of the component function, add:

```typescript
const { setScoutingReport } = useScoutingReport();
```

### Find the Navigation Code

Look for the `router.push` call that goes to Auto (around line 255). It currently looks like:

```typescript
router.push(`./Auto?team=${finalTeamNum.toString()}&regional=${formatted_regional}&match=${finalMatchNum.toString()}`);
```

### Update to Save to Context First

**Before** the `router.push`, add code to update the context:

```typescript
// Save to context before navigating
setScoutingReport(prev => ({
    ...prev,
    team_number: finalTeamNum,
    regional_code: formatted_regional,
    match_number: finalMatchNum,
    starting_position: auto_starting_position?.toString() || '',
    report_type: 'match',  // This is a match scouting report
}));

// Then navigate (can keep URL params for backward compatibility)
router.push(`./Auto?team=${finalTeamNum.toString()}&regional=${formatted_regional}&match=${finalMatchNum.toString()}`);
```

### Understanding the Spread Operator

```typescript
setScoutingReport(prev => ({
    ...prev,           // Keep all existing fields
    team_number: 589,  // Update this specific field
}));
```

The `...prev` copies all existing values, then we override specific fields. This is important because we don't want to erase data from other pages.

---

## 6. Step 3: Update Auto Page

The Auto page collects: **auto_fuel_scored**, **auto_fuel_passed**, **auto_climb_level1**, **auto_climb_fail**.

### File to Modify

`app/(login)/(regional)/(Scouting)/(MatchScouting)/Auto.tsx`

### Current Problem

The Auto page already imports `useScoutingReport` (line 10) but it:
1. Tries to submit to Supabase immediately (wrong - should wait until Post)
2. Uses `report_type: 'auto'` (wrong - should be `'match'`)

### What to Change

1. **Remove** the Supabase submission code
2. **Add** code to update context when navigating to Tele

### Find the Submit/Navigation Code

Look for the button handler that navigates to Tele (around lines 442-486). You'll see Supabase insert code there.

### Replace With Context Update

Remove the Supabase insert code and replace with:

```typescript
// Save Auto data to context
setScoutingReport(prev => ({
    ...prev,
    auto_fuel_scored: counts.FuelScored,
    auto_fuel_passed: counts.FuelPassed,
    auto_climb_level1: counts.Level1 > 0,    // Convert count to boolean
    auto_climb_fail: counts.Fail > 0,        // Convert count to boolean
}));

// Navigate to Tele (keep URL params for backward compatibility)
router.push({
    pathname: './Tele',
    params: { team, regional, match }
});
```

### Important: Remove the Supabase Import If Unused

If Auto no longer submits to Supabase, you can remove:

```typescript
import { supabase } from '../../../../lib/supabase';  // Remove if unused
```

---

## 7. Step 4: Update Tele Page

The Tele page collects: **tele_fuel_scored**, **tele_fuel_passed**, and climb data.

### File to Modify

`app/(login)/(regional)/(Scouting)/(MatchScouting)/Tele.tsx`

### What to Add

1. Import the context hook
2. Get the setter function
3. Update context before navigating to Post

### Add Import

```typescript
import { useScoutingReport } from '../../../../_ScoutingReportContext';
```

### Add Inside Component

```typescript
const { setScoutingReport } = useScoutingReport();
```

### Find the Navigation Code

Look for `router.push` to Post (around lines 570-577):

```typescript
router.push({
    pathname: './Post',
    params: {
        team: team,
        regional: regional,
        match: match,
    }
});
```

### Add Context Update Before Navigation

```typescript
// Save Tele data to context
setScoutingReport(prev => ({
    ...prev,
    tele_fuel_scored: counts.FuelScored,
    tele_fuel_passed: counts.FuelPassed,
    tele_climb_level1: counts.Level1 > 0,
    tele_climb_level2: counts.Level2 > 0,
    tele_climb_level3: counts.Level3 > 0,
    tele_climb_fail1: counts.Fail1 > 0,
    tele_climb_fail2: counts.Fail2 > 0,
    tele_climb_fail3: counts.Fail3 > 0,
}));

// Then navigate
router.push({
    pathname: './Post',
    params: { team, regional, match }
});
```

---

## 8. Step 5: Update Post Page

The Post page collects: **driver_rating**, **was_disabled**, **was_no_show**, **played_defense**, **had_malfunction**, **match_comments**.

This is also where we'll **submit the complete report** (covered in the next guide).

### File to Modify

`app/(login)/(regional)/(Scouting)/(MatchScouting)/Post.tsx`

### What to Add

1. Import the context hook
2. Get both the report AND the setter
3. Update context with Post data
4. (Next guide) Submit the complete report

### Add Import

```typescript
import { useScoutingReport } from '../../../../_ScoutingReportContext';
```

### Add Inside Component

```typescript
const { scoutingReport, setScoutingReport } = useScoutingReport();
```

### Update the handleSubmit Function

Find `handleSubmit` (around line 96). Currently it just logs data:

```typescript
const handleSubmit = async () => {
    const postGameData = { /* ... */ };
    console.log('Post-Game Data:', postGameData);
    Alert.alert('Success', 'Post-game data logged successfully (API not connected)');
    router.push("/(login)/home");
};
```

### Replace With Context Update

```typescript
const handleSubmit = async () => {
    // Update context with Post data
    const updatedReport = {
        ...scoutingReport,
        driver_rating: driverRating,
        was_disabled: disabled,
        was_no_show: noshow,
        played_defense: defense,
        had_malfunction: malfunction,
        match_comments: text,
        submitted_at: new Date().toISOString(),
    };

    setScoutingReport(updatedReport);

    // Log the complete report to verify all data is there
    console.log('Complete Scouting Report:', updatedReport);

    // TODO: Submit to Supabase (see SUBMITTING_TO_SUPABASE.md guide)
    Alert.alert('Success', 'Report data collected! (Submission coming soon)');
    router.push("/(login)/home");
};
```

---

## 9. Testing Your Changes

### Step-by-Step Test

1. **Start the app**: `npx expo start`

2. **Open developer tools**: Shake your phone or press `j` in terminal for debugger

3. **Fill out Pregame**:
   - Select a team
   - Enter match number
   - Select starting position
   - Tap Next

4. **Fill out Auto**:
   - Tap fuel buttons
   - Select climb option
   - Tap Next

5. **Fill out Tele**:
   - Tap fuel buttons
   - Select climb options
   - Tap Next

6. **Fill out Post**:
   - Adjust driver rating
   - Toggle checkboxes
   - Add comments
   - Tap Submit

7. **Check the console log**

You should see a complete report like:

```javascript
Complete Scouting Report: {
    team_number: 589,
    regional_code: "CAFR",
    match_number: 12,
    starting_position: "50",
    report_type: "match",
    auto_fuel_scored: 15,
    auto_fuel_passed: 3,
    auto_climb_level1: true,
    auto_climb_fail: false,
    tele_fuel_scored: 42,
    tele_fuel_passed: 8,
    tele_climb_level1: false,
    tele_climb_level2: true,
    // ... etc
    driver_rating: 4,
    was_disabled: false,
    match_comments: "Great driver, fast cycles"
}
```

### What to Check

| Field | Should Come From |
|-------|------------------|
| `team_number` | Pregame |
| `regional_code` | Pregame |
| `match_number` | Pregame |
| `auto_fuel_scored` | Auto |
| `tele_fuel_scored` | Tele |
| `driver_rating` | Post |

If any field is missing or wrong, check that page's context update code.

---

## 10. Common Mistakes

### Mistake 1: Forgetting to Spread Previous State

❌ **Wrong:**
```typescript
setScoutingReport({
    auto_fuel_scored: 10,  // This erases all other fields!
});
```

✅ **Correct:**
```typescript
setScoutingReport(prev => ({
    ...prev,                   // Keep existing data
    auto_fuel_scored: 10,      // Update this field
}));
```

### Mistake 2: Wrong Import Path

The relative path depends on which folder you're in:

```typescript
// From app/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame.tsx
import { useScoutingReport } from '../../../../_ScoutingReportContext';

// Count the folders: (MatchScouting) → (Scouting) → (regional) → (login) → app
// That's 4 levels up, so ../../../../
```

### Mistake 3: Not Wrapping App with Provider

If you get this error:
```
Cannot read property 'scoutingReport' of undefined
```

The provider isn't wrapped around your app. Check `_layout.tsx`.

### Mistake 4: Converting Types Incorrectly

The database expects booleans, but counters are numbers:

❌ **Wrong:**
```typescript
auto_climb_level1: counts.Level1,  // Number, not boolean!
```

✅ **Correct:**
```typescript
auto_climb_level1: counts.Level1 > 0,  // Convert to boolean
```

---

## Summary

After completing this guide, you will have:

- [x] Provider wired up in `_layout.tsx`
- [x] Pregame updating context with team/match info
- [x] Auto updating context with autonomous data
- [x] Tele updating context with teleop data
- [x] Post updating context with post-game data
- [x] Complete report logged to console

**Next Step**: See [SUBMITTING_TO_SUPABASE.md](./SUBMITTING_TO_SUPABASE.md) to learn how to submit the unified report to the database.

---

## Quick Reference: Files to Modify

| File | What to Add |
|------|-------------|
| `app/_layout.tsx` | Wrap with `<ScoutingReportProvider>` |
| `app/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame.tsx` | Import hook, update context before navigation |
| `app/(login)/(regional)/(Scouting)/(MatchScouting)/Auto.tsx` | Remove Supabase insert, update context instead |
| `app/(login)/(regional)/(Scouting)/(MatchScouting)/Tele.tsx` | Import hook, update context before navigation |
| `app/(login)/(regional)/(Scouting)/(MatchScouting)/Post.tsx` | Import hook, update context, prepare for submission |

---

*Questions? Ask a mentor or check the other guides in this folder.*
