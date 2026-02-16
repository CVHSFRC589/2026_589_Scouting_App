# Bug Fix Guide Part 2 - Build Errors, Lint Warnings, and Code Cleanup

Welcome to Part 2 of the bug fix guide! In Part 1, we walked through bugs found during usability testing (keyboard issues, null crashes, duplicate key constraints, etc.). This time, we ran the **automated tools** — the TypeScript compiler, ESLint linter, and test suite — and collected everything they reported. These are the kinds of issues that real development teams catch in their CI/CD pipelines before code gets merged.

---

## Table of Contents

1. [Understanding the Tools](#1-understanding-the-tools)
2. [TypeScript Config Conflict (Build Blocker)](#2-typescript-config-conflict-build-blocker)
3. [RobotData.tsx: Lowercase Component Name (11 Errors)](#3-robotdatatsx-lowercase-component-name-11-errors)
4. [RobotData.tsx: Comment Rendered as Visible Text](#4-robotdatatsx-comment-rendered-as-visible-text)
5. [Missing Type Definitions in processing.tsx](#5-missing-type-definitions-in-processingtsx)
6. [Dead Import in processing.tsx](#6-dead-import-in-processingtsx)
7. [Probable Bug: console.log(response.json) Missing Parentheses](#7-probable-bug-consolelogresponsejson-missing-parentheses)
8. [Test Suite Failures](#8-test-suite-failures)
9. [Missing useEffect Dependencies (5 Warnings)](#9-missing-useeffect-dependencies-5-warnings)
10. [Unused Variables and Imports (76 Warnings)](#10-unused-variables-and-imports-76-warnings)
11. [Loose Equality in Post.tsx](#11-loose-equality-in-posttsx)
12. [Minor Housekeeping](#12-minor-housekeeping)
13. [npm Audit: Dependency Vulnerabilities](#13-npm-audit-dependency-vulnerabilities)
14. [Quick Reference: Priority Table](#14-quick-reference-priority-table)
15. [How to Work Through These](#15-how-to-work-through-these)

---

## 1. Understanding the Tools

Before we dive in, here's what each tool does and how to run it. These are your first line of defense against bugs.

| Tool | What It Does | How to Run |
|------|-------------|------------|
| **TypeScript Compiler** (`tsc`) | Checks that all your types are correct — catches mismatched types, missing properties, undefined variables | `npx tsc --noEmit` |
| **ESLint** | Checks code style and catches common mistakes — unused variables, missing dependencies in hooks, incorrect patterns | `npx expo lint` |
| **Jest** (test suite) | Runs your unit tests to verify code works as expected | `npx jest --no-watchAll` |
| **npm audit** | Scans your dependencies for known security vulnerabilities | `npm audit` |

### Current Results Summary

```
TypeScript Compiler:  FAIL  (1 config error blocks all type checking)
ESLint:               FAIL  (11 errors, 76 warnings)
Test Suite:           FAIL  (2 of 2 test suites fail)
npm audit:            8 vulnerabilities (2 critical, 5 high, 1 moderate)
Web Build (Metro):    PASS  (bundles successfully despite the above)
```

> **Why does the app still build if there are errors?** Metro Bundler (the tool that creates your app bundle) is more forgiving than the TypeScript compiler. It can bundle code even with type errors or lint violations. That's convenient for development, but it means bugs slip through to runtime. The goal is to get ALL of these tools passing so you catch problems before your users do.

---

## 2. TypeScript Config Conflict (Build Blocker)

### What Happened

Running `npx tsc --noEmit` produces:

```
tsconfig.json(3,3): error TS5095: Option 'bundler' can only be used when
'module' is set to 'preserve' or to 'es2015' or later.
```

This single error blocks the **entire** TypeScript compiler from running, which means no type checking happens at all.

### Why It Happens

Open `Frontend/tsconfig.json`. It extends Expo's base config and then overrides several settings:

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "paths": { "@/*": ["./*"] },
    "target": "esnext",
    "module": "commonjs",        // <-- THIS is the problem
    "jsx": "react",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

The base config from Expo (`expo/tsconfig.base`) sets `"moduleResolution": "bundler"`. But `"bundler"` module resolution requires the `module` setting to be `"es2015"` or newer — it's incompatible with `"commonjs"`. When TypeScript sees this contradiction, it refuses to run at all.

### Understanding Module Systems (Quick Explainer)

JavaScript has two main ways to import/export code:

| System | Syntax | Used By |
|--------|--------|---------|
| **CommonJS** | `const x = require('./file')` / `module.exports = x` | Node.js (older style) |
| **ES Modules** | `import x from './file'` / `export default x` | Modern JavaScript, React Native, browsers |

Your entire codebase uses `import`/`export` (ES Modules), so `"module": "commonjs"` is incorrect anyway. Expo knows this and sets up the right defaults — the override is fighting with it.

### How to Fix

The simplest and most correct fix is to **remove the overrides that conflict with Expo's base config**. Expo's base config already sets `module`, `jsx`, `target`, `esModuleInterop`, and `moduleResolution` correctly.

Replace the entire `Frontend/tsconfig.json` with:

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": [
    "**/*.ts",
    "**/*.tsx",
    ".expo/types/**/*.ts",
    "expo-env.d.ts",
    "app/(login)",
    "data/__tests__"
  ]
}
```

What changed:
- **Removed** `"target"`, `"module"`, `"jsx"`, `"esModuleInterop"`, `"skipLibCheck"`, `"forceConsistentCasingInFileNames"` — Expo's base config handles all of these correctly
- **Kept** `"strict": true` — this is important, it enables extra type safety checks
- **Kept** `"paths"` — this is your `@/` import alias and is project-specific
- **Fixed** the `"include"` array formatting (it was mangled on line 22 of the original)

### Also Fix: Root tsconfig.json

There's a second `tsconfig.json` at the project root (`2026_589_Scouting_App/tsconfig.json`). It also extends `expo/tsconfig.base` but has empty `compilerOptions`. This file is fine as-is, but be aware it exists — when you run `tsc` from the project root, it uses this file, not the Frontend one.

### How to Test

After making the change, run:

```bash
cd Frontend
npx tsc --noEmit
```

You should no longer see the `TS5095` error. You will likely see **other** TypeScript errors (from the missing types in Section 5), which is actually progress — it means the compiler is now running and finding real issues.

---

## 3. RobotData.tsx: Lowercase Component Name (11 Errors)

### What Happened

ESLint reports **10 errors** (not warnings — actual errors!) all in one file:

```
RobotData.tsx:33  error  React Hook "useGlobalSearchParams" is called in
  function "robotData" that is neither a React function component nor a
  custom React Hook function. React component names must start with an
  uppercase letter.
```

The same error repeats for `useFonts`, `useState` (5 times), and `useEffect` (3 times).

### Why It Happens

Look at `Frontend/app/(login)/(regional)/(TeamInfo)/(tabs)/RobotData.tsx`, line 32:

```tsx
const robotData = () => {    // <-- lowercase 'r'
```

And at the bottom, line 420:

```tsx
export default robotData;    // <-- lowercase 'r'
```

React has a rule: **component names must start with an uppercase letter**. This isn't just a style preference — React uses capitalization to tell the difference between HTML elements and components:

```tsx
<robotData />    // React thinks this is an HTML tag (like <div>)
<RobotData />    // React knows this is a component
```

When the name starts with a lowercase letter, React Hooks (`useState`, `useEffect`, etc.) aren't allowed inside it because React doesn't recognize it as a component. That's why you get 10 separate errors — one for each hook call.

### How to Fix

Change two lines in `Frontend/app/(login)/(regional)/(TeamInfo)/(tabs)/RobotData.tsx`:

**Line 32** — change the function name:
```tsx
// Before:
const robotData = () => {

// After:
const RobotData = () => {
```

**Line 420** — change the export:
```tsx
// Before:
export default robotData;

// After:
export default RobotData;
```

That's it! Two words changed, 10 errors fixed.

### Key Concept: React Naming Conventions

| Name starts with... | React treats it as... | Hooks allowed? |
|---------------------|----------------------|----------------|
| Lowercase (`robotData`) | HTML element or plain function | No |
| Uppercase (`RobotData`) | React component | Yes |
| `use` prefix (`useRobotData`) | Custom Hook | Yes |

### How to Test

1. Make the two changes
2. Run `npx expo lint` — the 10 `react-hooks/rules-of-hooks` errors should be gone
3. Navigate to the Robot Data tab in the app — it should still work exactly the same

---

## 4. RobotData.tsx: Comment Rendered as Visible Text

### What Happened

ESLint reports:

```
RobotData.tsx:268  error  Comments inside children section of tag should
  be placed inside braces    react/jsx-no-comment-textnodes
```

### Why It Happens

Look at `Frontend/app/(login)/(regional)/(TeamInfo)/(tabs)/RobotData.tsx`, lines 269-281:

```tsx
      </View>

        // Change the JSX to this:
        {pitReport.robot_photo_url && (
          <View style={{ marginTop: 20, marginBottom: 20 }}>
            <Text style={styles.Commenttext}>Robot Photo</Text>
            <View style={styles.photoWrapper}>
              <Image
                source={{ uri: pitReport.robot_photo_url }}
                style={styles.photoImage}
              />
            </View>
          </View>
        )}`
      <View style={{ marginTop: 20, marginBottom: 20 }}></View>
```

There are **three problems** packed into this section:

1. **Line 270:** `// Change the JSX to this:` — This is a JavaScript-style comment sitting inside JSX. Inside JSX, `//` doesn't create a comment — it becomes **visible text** that renders on screen. JSX comments must use `{/* comment */}` syntax.

2. **Line 281:** There's a stray **backtick** (`` ` ``) after the closing `)}`. This creates a template literal string in the middle of the JSX.

3. **The comment itself suggests this was a TODO** that someone left in while refactoring — the code below it was probably meant to replace older code, but the instructions got left behind.

### How to Fix

Remove the comment line and the stray backtick. Lines 268-282 should look like:

```tsx
      </View>

      {pitReport.robot_photo_url && (
        <View style={{ marginTop: 20, marginBottom: 20 }}>
          <Text style={styles.Commenttext}>Robot Photo</Text>
          <View style={styles.photoWrapper}>
            <Image
              source={{ uri: pitReport.robot_photo_url }}
              style={styles.photoImage}
            />
          </View>
        </View>
      )}
      <View style={{ marginTop: 20, marginBottom: 20 }}></View>
    </ScrollView>
```

What changed:
- **Deleted** the `// Change the JSX to this:` comment (line 270)
- **Deleted** the stray backtick on line 281 after `)}`

### Key Concept: Comments in JSX

```tsx
// This works in regular JavaScript:
// This is a comment

// This does NOT work inside JSX (renders as visible text!):
<View>
    // This shows up on screen!
</View>

// This is how you comment inside JSX:
<View>
    {/* This is a proper JSX comment */}
</View>
```

### How to Test

1. Delete the two problematic characters/lines
2. Navigate to Robot Data for a team that has pit scouting data
3. Verify the text "// Change the JSX to this:" no longer appears on screen
4. Verify the robot photo still displays (if one exists)

---

## 5. Missing Type Definitions in processing.tsx

### What Happened

The file `Frontend/data/processing.tsx` uses **11 TypeScript types** that are never defined anywhere:

| Type Name | Used On Line | Purpose |
|-----------|-------------|---------|
| `TeamMatch` | 28 | Generic team match data |
| `ClimbData` | 85 | Climb statistics response |
| `SortFieldParams` | 109 | Leaderboard sort parameters |
| `RobotPitData` | 135 | Pit scouting submission data |
| `TeamMatchAuto` | 163 | Auto period match data |
| `TeamMatchTele` | 189 | Tele period match data |
| `TeamMatchPregame` | 215 | Pregame submission data |
| `TeamMatchPostGame` | 265 | Post-game submission data |
| `TeamMatchResponse` | 292, 317 | Match data API response |
| `TeamMatchBase` | 342 | Basic match info |
| `RobotStats` | (tests only) | Robot statistics |

The web build still works because Metro Bundler treats these as `any` (meaning "I don't know what type this is, allow anything"). But this defeats the purpose of using TypeScript — without type definitions, you get no autocomplete, no error checking, and no safety net.

### Why It Matters

Here's a concrete example of what goes wrong without types. In `processing.tsx` line 215:

```tsx
sendPregameData: async (teamMatch: TeamMatchPregame) => {
```

Without a definition for `TeamMatchPregame`, TypeScript can't tell you if you're missing a required field when calling this function. If a student accidentally forgets to include `match_num`, the app won't warn them — it'll just fail silently at runtime when the API rejects the request.

### How to Fix

Create a new file `Frontend/data/types.ts` with all the type definitions. You'll need to look at how each type is used in `processing.tsx` and in the screens that call these functions to figure out the shape of each type.

Here's a starting template based on how the types are used in the codebase:

```typescript
// Frontend/data/types.ts
// Type definitions for the robot API service (processing.tsx)

/**
 * Base match information - the minimum fields every match record has.
 */
export interface TeamMatchBase {
  team_num: number;
  match_num: number;
  regional: string;
}

/**
 * Pregame data submitted before a match starts.
 */
export interface TeamMatchPregame extends TeamMatchBase {
  auto_starting_position: number;
}

/**
 * Auto period scouting data.
 */
export interface TeamMatchAuto {
  team_num: number;
  match_num: number;
  regional: string;
  // Add fields that Auto.tsx sends to the API
  // Look at what setScoutingReport() collects in Auto.tsx
}

/**
 * Tele period scouting data.
 */
export interface TeamMatchTele {
  team_num: number;
  match_num: number;
  regional: string;
  // Add fields that Tele.tsx sends to the API
}

/**
 * Post-game data (driver rating, comments, etc.)
 */
export interface TeamMatchPostGame {
  team_num: number;
  match_num: number;
  regional: string;
  driver_rating?: number;
  match_comments?: string;
  was_disabled?: boolean;
  was_no_show?: boolean;
  played_defense?: boolean;
  had_malfunction?: boolean;
}

/**
 * Full team match record (used for creating new matches).
 */
export interface TeamMatch extends TeamMatchBase {
  auto_starting_position?: number;
}

/**
 * Response from the API when fetching match data.
 * Check what the API actually returns and fill in these fields.
 */
export interface TeamMatchResponse extends TeamMatchBase {
  // Add all fields the API returns for a match
  // Hint: look at what MatchData.tsx and TeamData.tsx read from the response
}

/**
 * Pit scouting data for a robot.
 */
export interface RobotPitData {
  vision?: string;
  drivetrain_type?: string;
  fuel_capacity?: string;
  ground_intake?: boolean;
  outpost_intake?: boolean;
  climb_l1?: boolean;
  climb_l2?: boolean;
  climb_l3?: boolean;
  no_climb?: boolean;
  can_bump?: boolean;
  can_trench?: boolean;
  comments?: string;
}

/**
 * Climb statistics returned by the climbing endpoint.
 */
export interface ClimbData {
  // Check what /climbing/{regional}/{team_num} returns
  // and add the fields here
}

/**
 * Parameters for sorting the leaderboard.
 */
export interface SortFieldParams {
  // Check what getSortedRobots() sends in its request body
  // Look at Leaderboard.tsx to see how this is constructed
}

/**
 * Robot statistics used in the leaderboard.
 */
export interface RobotStats {
  team_num: number;
  // Add other fields shown in the leaderboard
}
```

Then add imports at the top of `Frontend/data/processing.tsx`:

```tsx
import type {
  TeamMatch,
  TeamMatchBase,
  TeamMatchPregame,
  TeamMatchAuto,
  TeamMatchTele,
  TeamMatchPostGame,
  TeamMatchResponse,
  RobotPitData,
  ClimbData,
  SortFieldParams,
} from './types';
```

### Important: Fill In the Fields!

The template above has placeholder comments like `// Add fields...`. You need to fill those in! Here's how:

1. **For request types** (what you SEND to the API): Look at the screen that sends the data. For example, `TeamMatchAuto` — open `Auto.tsx` and see what fields it puts into the scouting report before navigating to the next screen.

2. **For response types** (what the API SENDS BACK): The best approach is to make the API call and `console.log` the response, then build the type from what you see. Or check the backend API documentation if available.

3. **Start loose, tighten later**: It's OK to mark fields as optional (`?`) at first and make them required once you're confident they're always present.

### How to Test

1. Create the `types.ts` file
2. Add the imports to `processing.tsx`
3. Run `npx tsc --noEmit` (after fixing the tsconfig in Section 2)
4. The compiler will tell you if any types don't match how they're actually used

---

## 6. Dead Import in processing.tsx

### What Happened

The very first line of `Frontend/data/processing.tsx` is:

```tsx
import { getCustomTabsSupportingBrowsersAsync } from "expo-web-browser";
```

This import is **never used** anywhere in the file. The function `getCustomTabsSupportingBrowsersAsync` doesn't appear on any other line.

### Why It's a Problem

- It may pull in the entire `expo-web-browser` package into your bundle even though you don't use it
- It confuses anyone reading the file ("Why is web browser functionality imported in an API service?")
- If `expo-web-browser` isn't installed, it could cause build failures

### How to Fix

Delete line 1 of `Frontend/data/processing.tsx`:

```tsx
// DELETE this entire line:
import { getCustomTabsSupportingBrowsersAsync } from "expo-web-browser";
```

### How to Test

1. Delete the line
2. Run `npx expo lint` — no new errors should appear
3. Test any screen that uses `robotApiService` (Pregame, Leaderboard, etc.) — everything should still work

---

## 7. Probable Bug: console.log(response.json) Missing Parentheses

### What Happened

In `Frontend/data/processing.tsx`, line 103:

```tsx
getAllRobots: async (regional: string) => {
    const response = await fetch(`${BASE_URL}/robots/${regional}`);

    console.log(response.json)    // <-- BUG: logs the function, not the data

    if (!response.ok) throw new Error('Failed to fetch robots');
    return response.json();
},
```

### Why It's a Bug

`response.json` (without parentheses) is a **reference to the function** — it doesn't call it. This logs something like `[Function: json]` to the console, which isn't useful.

You might think the fix is `console.log(response.json())`, but that creates a **different problem**: calling `.json()` reads the response body stream, and **you can only read a response body once**. If you call `.json()` here in the log, then the `return response.json()` on line 106 will fail because the body was already consumed.

### How to Fix

The simplest fix is to just remove the debug log. It was likely added during development and isn't needed anymore:

```tsx
getAllRobots: async (regional: string) => {
    const response = await fetch(`${BASE_URL}/robots/${regional}`);
    if (!response.ok) throw new Error('Failed to fetch robots');
    return response.json();
},
```

If you DO want to log the data for debugging, you need to store it in a variable first:

```tsx
getAllRobots: async (regional: string) => {
    const response = await fetch(`${BASE_URL}/robots/${regional}`);
    if (!response.ok) throw new Error('Failed to fetch robots');
    const data = await response.json();
    console.log('getAllRobots response:', data);
    return data;
},
```

### Key Concept: Function Reference vs Function Call

```tsx
response.json      // This is the function itself (a reference)
response.json()    // This CALLS the function and returns its result
```

This distinction matters everywhere in JavaScript:

```tsx
// WRONG - passes the result of handlePress() immediately:
<Pressable onPress={handlePress()} />

// RIGHT - passes the function to be called later:
<Pressable onPress={handlePress} />

// Also RIGHT - wraps in arrow function for when you need to pass arguments:
<Pressable onPress={() => handlePress(42)} />
```

### How to Test

1. Remove or fix the console.log
2. Navigate to Pregame and open the team dropdown
3. Check the console — you should see actual robot data logged (if using the second approach) instead of `[Function: json]`

---

## 8. Test Suite Failures

### What Happened

Running `npx jest --no-watchAll` shows both test files fail:

```
FAIL  data/__tests__/processing.tests.tsx
  - TS2304: Cannot find name 'RobotPitData'
  - TS2304: Cannot find name 'RobotStats'
  - TS2304: Cannot find name 'SortFieldParams'
  - TS2554: Expected 2 arguments, but got 1 (getSortedRobots)

FAIL  components/__tests__/ThemedText-test.tsx
  - TS2686: 'React' refers to a UMD global, but the current file is a module
```

### Fix 1: processing.tests.tsx — Missing Types

The test file uses types like `RobotPitData`, `RobotStats`, and `SortFieldParams` without importing them. Once you create the types file from Section 5, add the imports at the top of `Frontend/data/__tests__/processing.tests.tsx`:

```tsx
import { robotApiService } from '../processing';
import type { RobotPitData, RobotStats, SortFieldParams } from '../types';
```

Also remove these two unused imports on lines 2 and 4:
```tsx
// DELETE these - they're Node.js modules that don't exist in this context:
import { mock } from 'node:test';
import { json } from 'stream/consumers';
```

### Fix 2: processing.tests.tsx — Missing Argument

Line 305 of the test file calls `getSortedRobots` with only one argument:

```tsx
const result = await robotApiService.getSortedRobots(mockParams);
```

But the function signature requires two arguments — `sortBy` and `regional`:

```tsx
getSortedRobots: async (sortBy: SortFieldParams, regional: string) => {
```

Update the test to pass both arguments:

```tsx
const result = await robotApiService.getSortedRobots(mockParams, 'test_regional');
```

### Fix 3: ThemedText-test.tsx — Missing React Import

The `ThemedText` component uses JSX but doesn't import React explicitly. With the `"jsx": "react"` setting (which requires `React` to be in scope for JSX), this causes an error.

After fixing the tsconfig in Section 2 (which lets Expo set `"jsx": "react-jsx"` — the modern auto-import mode), this error should resolve itself. But if it doesn't, add to `Frontend/components/ThemedText.tsx`:

```tsx
import React from 'react';  // Make sure this is at the top
```

### How to Test

After making all three fixes:

```bash
cd Frontend
npx jest --no-watchAll
```

Both test suites should now run. Note: the tests may still fail if the test assertions are wrong — but at least they'll **compile and run** instead of crashing before they start.

---

## 9. Missing useEffect Dependencies (5 Warnings)

### What Happened

ESLint reports 5 instances of the `react-hooks/exhaustive-deps` warning:

```
React Hook useEffect has a missing dependency: 'X'.
Either include it or remove the dependency array.
```

### Why It Matters

The dependency array in `useEffect` tells React *when* to re-run the effect. If you leave out a dependency, your effect might use **stale values** — it'll read an old version of a variable instead of the current one.

Here's a simplified example:

```tsx
const [count, setCount] = useState(0);

// BUG: This effect captures the initial value of count (0)
// and never updates, because count isn't in the dependency array
useEffect(() => {
  console.log('Count is:', count);  // Always logs 0!
}, []);  // <-- missing 'count' in dependency array

// FIX: Adding count to the array re-runs the effect when count changes
useEffect(() => {
  console.log('Count is:', count);  // Logs the current value
}, [count]);
```

### The 5 Instances

| File | Line | Missing Dependency | Risk |
|------|------|--------------------|------|
| `Pregame.tsx` | 164 | `fakeTeams` | Low — `fakeTeams` is constant |
| `Leaderboard.tsx` | 71 | `loadRegionalCode` | Medium — function may use stale state |
| `Leaderboard.tsx` | 307 | `sortTeams` | Medium — sort function may use stale data |
| `TeamData.tsx` | 105 | `loadMatchData` | Medium — data loader may use stale params |
| `MatchData.tsx` | 153 | `fetchAllMatches` | Medium — fetch function may use stale params |

### How to Fix

For each one, you have two options:

**Option A: Add the missing dependency** (usually the right choice)

```tsx
// Before:
useEffect(() => {
  loadMatchData();
}, [team, regional]);

// After:
useEffect(() => {
  loadMatchData();
}, [team, regional, loadMatchData]);
```

But wait — if `loadMatchData` is defined inside the component (not wrapped in `useCallback`), it gets recreated on every render, which would make the `useEffect` run on every render too. To prevent this, wrap the function in `useCallback`:

```tsx
const loadMatchData = useCallback(async () => {
  // ... existing code ...
}, [team, regional]);  // only recreate when team or regional change

useEffect(() => {
  loadMatchData();
}, [loadMatchData]);  // now it's safe to include
```

**Option B: Move the function inside the useEffect** (simpler for one-time use)

```tsx
// Before:
const loadMatchData = async () => { /* ... */ };
useEffect(() => {
  loadMatchData();
}, [team, regional]);

// After:
useEffect(() => {
  const loadMatchData = async () => { /* ... */ };
  loadMatchData();
}, [team, regional]);
```

This works well when the function is only called from that one `useEffect` and nowhere else.

### How to Test

1. Fix each instance using Option A or B
2. Run `npx expo lint` — the 5 `react-hooks/exhaustive-deps` warnings should disappear
3. Navigate to each screen and verify data still loads correctly

---

## 10. Unused Variables and Imports (76 Warnings)

### What Happened

ESLint reports **76 warnings** for variables and imports that are declared but never used. Here are the worst offenders:

| File | Count | Examples |
|------|-------|---------|
| `Post.tsx` | 14 | `Link`, `useRouter`, `useFonts`, `PanResponder`, `inputStyles`, `robotApiService`, `selectedTags`, `setSelectedTags`, `tagNames`, `setTagNames`, `submitError`, `renderTicks`, `setScoutingReport` |
| `Pregame.tsx` | 13 | `Link`, `router`, `useRef`, `FlatList`, `Dimensions`, `robotApiService`, `aws_url`, `scoutingReport`, `iconUrl`, `setIconUrl`, `handleMatchSelect`, `finalStartingPos` |
| `MatchData.tsx` | 11 | `router`, `matchReports`, `teamNumber`, `allMatches`, `selectedMatchNumber`, `teamComments`, `driverRating`, `ratings`, `computeQuickTagStats` |
| `Auto.tsx` | 8 | `scoutingReport`, `isToggled`, `toggle`, `createTimeDelta`, `now` (4 times) |
| `Tele.tsx` | 7 | Similar to Auto.tsx |
| `RobotData.tsx` | 6 | Various unused state variables |
| `TeamData.tsx` | 4 | `screenWidth`, `totalMatches`, `goToMatch` |
| `Leaderboard.tsx` | 7 | `TBATeamSimple`, `setShowLeaderboard`, `showFields`, `setShowFields` |
| `home.tsx` | 3 | `TBARankings`, `TBAOPRs`, `session` |
| `index.tsx` | 2 | `text`, `selectedValue` |

### Why It Matters

Unused code is like leaving tools scattered on a workbench — it makes it harder to understand what's actually being used, and someone might accidentally build on top of dead code thinking it works. It also slightly increases your bundle size.

### How to Fix

**For unused imports**, simply delete the import line or remove the specific name from the import:

```tsx
// Before - Link and useRouter are unused:
import { Link, router, useLocalSearchParams, useRouter } from "expo-router";

// After - only import what you use:
import { useLocalSearchParams } from "expo-router";
```

**For unused state variables**, think about whether you planned to use them:

```tsx
// If you're not using selectedTags anywhere, remove it:
const [selectedTags, setSelectedTags] = useState([]);    // DELETE this line

// If you plan to use it later, add a TODO comment so the team knows:
// TODO: Wire up selectedTags for quick tag selection feature
const [selectedTags, setSelectedTags] = useState([]);
```

**For unused function parameters**, you can prefix with underscore to tell ESLint you're intentionally ignoring it:

```tsx
// Before:
const handlePress = (event, now) => {    // 'now' is unused
  // ...
};

// After (if you don't need 'now'):
const handlePress = (event, _now) => {
  // ...
};
```

### A Note About `aws_url` in Pregame.tsx

Line 13 of `Pregame.tsx` has:

```tsx
let aws_url = "ec2-18-220-35-32.us-east-2.compute.amazonaws.com"
```

This looks like an old AWS server URL that was replaced by `https://589falkonroboticsscouting.com/tests`. It's not used anywhere and should be deleted.

### How to Work Through 76 Warnings

Don't try to fix all 76 at once! Work file by file:

1. Pick a file (start with `Post.tsx` since it has the most)
2. Run `npx expo lint` and look at just that file's warnings
3. For each warning, decide: **delete it** (if definitely unused) or **add a TODO** (if planned for later)
4. Save, re-run lint, move to the next file
5. Commit after each file so you can revert if something breaks

### How to Test

After cleaning up each file:
1. Run `npx expo lint` — the warning count should decrease
2. Navigate to the screen you modified — it should still work
3. If something breaks, you removed something that was actually used — check the ESLint output more carefully

---

## 11. Loose Equality in Post.tsx

### What Happened

ESLint reports:

```
Post.tsx:138  warning  Expected '===' and instead saw '=='    eqeqeq
```

### Why It Matters

JavaScript has two equality operators:

| Operator | Name | Behavior |
|----------|------|----------|
| `==` | Loose equality | Converts types before comparing: `"5" == 5` is `true` |
| `===` | Strict equality | No conversion: `"5" === 5` is `false` |

Loose equality can cause subtle bugs because of surprising type conversions:

```tsx
0 == ""       // true  (wat?)
0 == false    // true  (huh?)
"" == false   // true  (why?)
null == undefined  // true (this one is actually sometimes useful)
```

### How to Fix

In `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Post.tsx`, line 138, change:

```tsx
// Before:
else if (error.code == '401' || error.message?.includes('unauthorized'))

// After:
else if (error.code === '401' || error.message?.includes('unauthorized'))
```

### Rule of Thumb

Always use `===` unless you have a specific reason to use `==`. If your editor has an auto-fix option for this (ESLint often does), you can run `npx expo lint --fix` to fix this automatically.

---

## 12. Minor Housekeeping

These are small issues that won't break anything but are good to clean up.

### 12a. Misspelled `.env.examaple`

The environment variable example file is named `.env.examaple` (misspelled) instead of `.env.example`.

**Fix:**
```bash
cd Frontend
mv .env.examaple .env.example
```

### 12b. Empty `database.types.ts`

The file `database.types.ts` in the project root exists but is completely empty. This was likely intended to hold type definitions (maybe the ones from Section 5?). Either:
- **Delete it** if you're putting types in `Frontend/data/types.ts` instead
- **Use it** by moving your type definitions there and importing from it

### 12c. `AuthContext.jsx` is Plain JavaScript

Every other file in the project uses TypeScript (`.tsx` / `.ts`), but `Frontend/contexts/AuthContext.jsx` is plain JavaScript. This means there's no type checking on the authentication context — `session`, `user`, `signIn`, `signUp`, and `signOut` are all untyped.

This works fine, but if you want full type safety, you'd rename it to `AuthContext.tsx` and add type annotations. This is a nice-to-have, not a priority.

### 12d. Ghost `backend/` Directory

The `backend/` directory at the project root contains only `node_modules/` and a `package-lock.json` — no source code and no `package.json`. It appears to be an abandoned scaffold from early development.

If the backend is hosted externally at `589falkonroboticsscouting.com`, this folder can likely be deleted. Check with the team first — someone may have plans for it.

### 12e. Array Type Style (2 Warnings)

ESLint prefers `T[]` over `Array<T>` for consistency:

**Leaderboard.tsx, line 59:**
```tsx
// Before:
Array<T>

// After:
T[]
```

**MatchData.tsx, line 69:**
```tsx
// Before:
const ratings: Array<number> = [];

// After:
const ratings: number[] = [];
```

### 12f. Excessive console.log in processing.tsx

`Frontend/data/processing.tsx` has about 12 `console.log` / `console.error` statements scattered throughout. These were helpful during development but should be removed or reduced before competition:

- They clutter the console output, making it harder to spot real errors
- They can leak data (like API payloads) in production
- They slightly slow down the app (especially `JSON.stringify` calls)

You don't need to remove them all at once — just be aware they're there and clean them up as you work on each function.

---

## 13. npm Audit: Dependency Vulnerabilities

### What Happened

Running `npm audit` reports **8 vulnerabilities**:

| Package | Severity | Issue |
|---------|----------|-------|
| `form-data` | **Critical** | Uses unsafe random function for choosing boundaries |
| `node-forge` | **Critical** | ASN.1 unbounded recursion, interpretation conflicts |
| `@isaacs/brace-expansion` | High | Uncontrolled resource consumption |
| `dicer` | High | Crash in HeaderParser |
| `tar` | High | Arbitrary file overwrite, symlink poisoning, hardlink path traversal |
| `nanoid` | Moderate | Predictable results with non-integer values |

### Why They All Come From One Place

Every single vulnerability traces back to `eas-cli` (the Expo Application Services CLI tool). It's a build/deploy tool — these vulnerabilities don't affect your scouting app's runtime code. They only matter when you run `eas build` or `eas submit`.

### How to Fix

The safe fix is to upgrade `eas-cli`:

```bash
cd Frontend
npm install eas-cli@latest
```

This should jump from v13 to v18+ which resolves all the dependency vulnerabilities. After upgrading, run `npm audit` again to verify.

> **Note:** The audit output says "Will install eas-cli@18.0.1, which is a breaking change." This means the eas-cli commands may have slightly different syntax in v18. Check the [EAS CLI changelog](https://github.com/expo/eas-cli/blob/main/CHANGELOG.md) if your build commands stop working after the upgrade.

### How to Test

```bash
npm audit
```

Should report 0 vulnerabilities (or at least fewer than 8).

---

## 14. Quick Reference: Priority Table

| Priority | Issue | File(s) | Difficulty | Section |
|----------|-------|---------|------------|---------|
| 1 | Fix tsconfig conflict | `tsconfig.json` | Easy — replace file contents | [2](#2-typescript-config-conflict-build-blocker) |
| 2 | Rename `robotData` to `RobotData` | `RobotData.tsx:32,420` | Easy — change 2 words, fixes 10 errors | [3](#3-robotdatatsx-lowercase-component-name-11-errors) |
| 3 | Remove comment + backtick in JSX | `RobotData.tsx:270,281` | Easy — delete 2 lines | [4](#4-robotdatatsx-comment-rendered-as-visible-text) |
| 4 | Remove dead import | `processing.tsx:1` | Easy — delete 1 line | [6](#6-dead-import-in-processingtsx) |
| 5 | Fix `console.log(response.json)` | `processing.tsx:103` | Easy — delete the line | [7](#7-probable-bug-consolelogresponsejson-missing-parentheses) |
| 6 | Fix `==` to `===` | `Post.tsx:138` | Easy — change 1 character | [11](#11-loose-equality-in-posttsx) |
| 7 | Create type definitions | New `data/types.ts` | Medium — requires research into API shapes | [5](#5-missing-type-definitions-in-processingtsx) |
| 8 | Fix test suite | `processing.tests.tsx`, `ThemedText-test.tsx` | Medium — imports + missing arg | [8](#8-test-suite-failures) |
| 9 | Add missing useEffect deps | 5 files | Medium — need to understand `useCallback` | [9](#9-missing-useeffect-dependencies-5-warnings) |
| 10 | Clean up unused variables | 10 files, 76 warnings | Tedious but easy — delete unused code | [10](#10-unused-variables-and-imports-76-warnings) |
| 11 | Minor housekeeping | Various | Easy — small fixes | [12](#12-minor-housekeeping) |
| 12 | Upgrade eas-cli | `package.json` | Easy — one npm command | [13](#13-npm-audit-dependency-vulnerabilities) |

---

## 15. How to Work Through These

### Suggested Order

1. **Start with Section 2** (tsconfig fix) — this unblocks the TypeScript compiler so you can catch more issues
2. **Do Sections 3-6** next — they're all quick one-line or two-line fixes that eliminate 12 errors immediately
3. **Tackle Section 7** (types) — this is the biggest piece of work but also the most valuable
4. **Fix tests** (Section 8) after types are done — the tests depend on the types existing
5. **Work through Sections 9-12** as time permits — these are quality improvements, not blockers

### Branch Strategy

```bash
# Create a branch for this cleanup work
git checkout -b lint-cleanup

# After fixing each section, commit:
git add Frontend/tsconfig.json
git commit -m "fix: resolve tsconfig module conflict with Expo base config"

git add Frontend/app/(login)/(regional)/(TeamInfo)/(tabs)/RobotData.tsx
git commit -m "fix: rename robotData to RobotData (uppercase component name)"

# ... and so on for each fix

# When done, create a pull request
```

### Verifying Your Progress

After each batch of fixes, run the tools to see your progress:

```bash
# Check TypeScript (should show fewer errors over time)
npx tsc --noEmit 2>&1 | tail -5

# Check lint (watch the error/warning count drop)
npx expo lint 2>&1 | tail -3

# Run tests (should eventually pass)
npx jest --no-watchAll

# Check dependencies
npm audit
```

### The Goal

Get all four tools to pass cleanly:

```
TypeScript Compiler:  PASS  (0 errors)
ESLint:               PASS  (0 errors, 0 warnings)
Test Suite:           PASS  (2 of 2 test suites pass)
npm audit:            0 vulnerabilities
```

When all four are green, your codebase is in excellent shape for competition. Nice work getting this far — now let's finish strong!
