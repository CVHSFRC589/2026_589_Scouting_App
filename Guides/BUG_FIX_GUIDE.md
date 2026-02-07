# Bug Fix Guide - Usability Test Feedback

After a full walkthrough of the scouting app, we're really impressed with how much progress the team has made! Before we dive into the issues, let's highlight what's working great.

---

## Table of Contents

1. [What's Working Well](#1-whats-working-well)
2. [Login Screen: Keyboard Hides Input Fields](#2-login-screen-keyboard-hides-input-fields)
3. [Login Screen: Sign-Up Email Not Arriving](#3-login-screen-sign-up-email-not-arriving)
4. [Home Screen: Network Timeout and Null Cache Crash](#4-home-screen-network-timeout-and-null-cache-crash)
5. [Home Screen: "Text strings must be rendered within a Text component"](#5-home-screen-text-strings-must-be-rendered-within-a-text-component)
6. [Pregame: Team Dropdown Not Populated](#6-pregame-team-dropdown-not-populated)
7. [Pregame: VirtualizedList Nesting Warning](#7-pregame-virtualizedlist-nesting-warning)
8. [Tele: Backtick Characters Around Image Component](#8-tele-backtick-characters-around-image-component)
9. [Post Game: Duplicate Key Constraint on Submission](#9-post-game-duplicate-key-constraint-on-submission)
10. [Bonus Finds](#10-bonus-finds)

---

## 1. What's Working Well

Seriously, nice work team! Here's what stood out during testing:

- **Pit Scouting is excellent** - Camera permissions work cleanly, data entry is smooth, and submission to Supabase works perfectly. This is production-ready quality!
- **Teleoperation screen works great** - No issues with data entry at all. The button layout, fuel scoring, and climb selection all feel polished.
- **The overall UI/design is looking really sharp** - The consistent Falkon blue color scheme, the Koulen/Inter font choices, the progress bar across scouting screens, and the leaderboard podium visualization all look professional.
- **Authentication flow is well-structured** - Password mismatch detection works in real-time, competition selection is clean, and the login/signup toggle is intuitive.
- **The scouting report context system is solid** - Passing data across Pregame -> Auto -> Tele -> Post using React context is the right architectural choice. Well done!
- **Post-game submission has great UX touches** - The loading spinner during submission, the confirmation receipt modal, and the error handling with user-friendly messages show real attention to detail.

Now let's knock out these remaining bugs. Each one is very fixable!

---

## 2. Login Screen: Keyboard Hides Input Fields

### What Happened
When tapping on the email or password fields, the on-screen keyboard pops up and covers the lower input fields. There's no way to scroll or see what you're typing.

### Why It Happens
The login screen (`Frontend/app/index.tsx`) uses a plain `<View>` as its root container (line 133). A plain `View` doesn't scroll, and it doesn't move out of the way when the keyboard appears.

```
Current structure:
<View style={styles.container}>    <-- doesn't move when keyboard appears
    <Image ... />
    <TextInput ... />              <-- these get hidden
    <TextInput ... />
    <Pressable ... />
</View>
```

### How to Investigate
1. Open `Frontend/app/index.tsx`
2. Look at line 133 - the root container is `<View style={styles.container}>`
3. Notice there's no `KeyboardAvoidingView`, no `ScrollView`, and no keyboard event listeners
4. Compare with `Post.tsx` (lines 158-161) where the team already solved this same problem!

### Suggested Fix

The Post Game screen already uses the right pattern! Borrow it:

```tsx
// At the top of the file, add to the existing import:
import { ..., ScrollView, KeyboardAvoidingView, Platform } from "react-native";

// Then wrap the return JSX:
return (
    <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
    >
        <ScrollView contentContainerStyle={styles.container}>
            {/* ... everything that's currently inside the <View> ... */}
        </ScrollView>
    </KeyboardAvoidingView>
);
```

Then update the `container` style to work with ScrollView:

```tsx
container: {
    flexGrow: 1,        // changed from flex: 1
    justifyContent: 'center',
    padding: 25,
},
```

### How to Test
1. Open the login screen
2. Tap on the password field (near the bottom of the screen)
3. Verify the screen scrolls up so you can see what you're typing
4. Verify the "Log In" and "Create Account" buttons are still reachable

---

## 3. Login Screen: Sign-Up Email Not Arriving

### What Happened
After creating a new account, the app shows "Check your email to confirm your account!" but no email ever arrives.

### Why It Happens
This is a **Supabase configuration issue**, not a code bug. Supabase's default email provider (used when no custom SMTP is configured) has severe limitations:

- **Rate limit**: Only 2 emails per hour
- **Restriction**: Emails can only go to addresses within your Supabase organization's members
- **No delivery guarantee**: The default provider has no SLA

The signup code itself is correct (`Frontend/contexts/AuthContext.jsx`, lines 41-53) - it properly calls `supabase.auth.signUp()` with the right parameters. The issue is on the Supabase dashboard side.

### How to Investigate
1. Go to your Supabase dashboard > **Authentication** > **Email Templates**
2. Check if email confirmations are enabled
3. Go to **Project Settings** > **Authentication** > check the SMTP section
4. Look at the **Auth logs** in the dashboard to see if signup emails are being attempted

### Suggested Fix Options

**Option A: Disable email confirmation (quickest for development)**

In the Supabase dashboard:
1. Go to **Authentication** > **Providers** > **Email**
2. Toggle OFF "Confirm email"
3. Users can now sign up and log in immediately without email verification

**Option B: Set up custom SMTP (recommended for competition)**

1. Sign up for a free email service like [Resend](https://resend.com) or [SendGrid](https://sendgrid.com)
2. In Supabase dashboard, go to **Project Settings** > **Authentication**
3. Under **SMTP Settings**, toggle "Enable Custom SMTP"
4. Enter the SMTP host, port, username, and password from your email provider

**Option C: Skip email confirmation entirely and fix the misleading message (recommended)**

Before jumping into SMTP setup, ask yourselves: **do we actually need email confirmation for this app?**

Email confirmation exists to verify that users own the email address they signed up with. This matters for apps where:
- You send important emails to users (password resets, notifications)
- You need to prevent fake accounts from accessing sensitive data
- The app is public-facing and open to anyone on the internet

**For our scouting app, none of those really apply.** Our app is:
- Used by a small, known group of students and mentors at competitions
- Accessed in-person at events, not by random strangers online
- Not sending any emails to users after signup
- Already protected by Supabase Row Level Security on the database

So email confirmation is likely just adding friction without adding value. If the team agrees, here's how to turn it off and clean up the user experience:

**Step 1: Disable email confirmation in Supabase**

1. Go to your Supabase dashboard
2. Navigate to **Authentication** > **Providers** > **Email**
3. Toggle **OFF** "Confirm email"
4. Click **Save**

With this off, `supabase.auth.signUp()` will create the account AND log the user in immediately - no email step needed.

**Step 2: Fix the misleading alert message**

Right now in `Frontend/app/index.tsx` (lines 264-267), after a successful signup the app shows:

```tsx
Alert.alert(
    'Success',
    'Check your email to confirm your account! Check spam if you don\'t see it.'
);
```

This tells the user to expect an email that will never come. Update it to:

```tsx
Alert.alert(
    'Account Created!',
    'Your account is ready. You can now log in with your email and password.'
);
```

**Step 3: (Optional) Auto-login after signup**

Right now the code creates the account and then switches back to the login form, making the user type their password again (lines 269-274). Since Supabase actually creates a session on signup when email confirmation is off, you could skip this extra step. But that's a nice-to-have - fixing the alert message is the important part.

### If You DO Want Email Confirmation Later

If the team decides at some point that email confirmation is important (for example, to prevent someone from creating accounts under other people's names), then you'd go with **Option B** above and set up a real SMTP provider. Just make sure to update the alert message back to mention checking email at that point.

### How to Test
1. Make the Supabase dashboard change (Step 1)
2. Update the alert message in `index.tsx` (Step 2)
3. Create a new account
4. Verify the alert says "Your account is ready" (not "check your email")
5. Verify you can immediately log in with the new credentials

---

## 4. Home Screen: Network Timeout and Null Cache Crash

### What Happened
Three errors appear in the console when the home screen loads:
1. `TypeError: Network request timed out`
2. `Error fetching data: TypeError: Cannot read property 'regional' of null`

### Why It Happens
There are **two separate problems** in `Frontend/app/(login)/home.tsx`, both in the `useEffect` starting at line 58:

**Problem 1 - Null cache crash** (line 65):
```tsx
const cache = await AppCache.getData();
const regional = cache!.regional;    // <-- CRASH if cache is null!
```

The `!` operator (called a "non-null assertion") tells TypeScript "trust me, this won't be null." But at runtime, if no cache data exists (like after a fresh install or after logout), `AppCache.getData()` returns `null`, and trying to read `.regional` on `null` crashes.

**Problem 2 - No fetch timeout** (lines 69-77):
The `fetch()` call to `https://589falkonroboticsscouting.com/tests/robots/ranking/sorted/...` has no timeout configured. If the server is slow or unreachable, the request hangs until the browser's default timeout (often 30+ seconds).

### How to Investigate
1. Open `Frontend/app/(login)/home.tsx`
2. Look at line 64-65 - the `cache!.regional` pattern
3. Compare with `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame.tsx` line 26 where the same developer used the **safe** pattern: `cache?.regional || ''`
4. Check if `https://589falkonroboticsscouting.com/tests` is actually accessible from your network

### Suggested Fix

Replace lines 62-77 with safe cache handling and a fetch timeout:

```tsx
const getLeaderboardData = async () => {
    try {
        const cache = await AppCache.getData();

        // Safe check - don't crash if cache is empty
        if (!cache || !cache.regional) {
            console.log("No regional data in cache yet, skipping leaderboard fetch");
            return;
        }

        const regional = cache.regional;
        console.log("Attempting to fetch data...");
        const API_URL = "https://589falkonroboticsscouting.com/tests";

        // Add a timeout using AbortController (10 second timeout)
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        const response = await fetch(`${API_URL}/robots/ranking/sorted/${regional}`, {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({}),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        // ... rest of the existing code stays the same
```

### Key Concept: Non-Null Assertion (`!`) vs Optional Chaining (`?.`)

| Syntax | What it does | Safe? |
|--------|-------------|-------|
| `cache!.regional` | "I promise cache is not null" (crashes if wrong) | No |
| `cache?.regional` | "If cache exists, get regional; otherwise undefined" | Yes |
| `cache?.regional ?? ''` | Same as above, but gives `''` instead of undefined | Yes |

### How to Test
1. Log out of the app (which clears the cache)
2. Log back in
3. Verify the home screen loads without crashing
4. Check the console - you should see "No regional data in cache yet" OR the leaderboard data loading correctly
5. If the server is unreachable, the error should appear after 10 seconds (not 30+)

---

## 5. Home Screen: "Text strings must be rendered within a Text component"

### What Happened
Console shows: `Text strings must be rendered within a <Text> component`

### Why It Happens
In `Frontend/app/(login)/home.tsx`, the leaderboard team names can be `null` initially (lines 19-25):

```tsx
const [firstPlaceTeam, setFirstPlaceTeam] = useState<string | null>(null);
const [secondPlaceTeam, setSecondPlaceTeam] = useState<string | null>(null);
const [thirdPlaceTeam, setThirdPlaceTeam] = useState<string | null>(null);
```

When the data fetch fails (which it does - see Bug #4), these stay `null`. But they're rendered directly in `<Text>` tags without null checks:

```tsx
// Line 203 - renders null if fetch failed
<Text style={styles.barText2nd}>{secondPlaceTeam}</Text>

// Line 232 - same problem
<Text style={styles.barText1st}>{firstPlaceTeam}</Text>

// Line 272 - same problem
<Text style={styles.barText3rd}>{thirdPlaceTeam}</Text>
```

Interestingly, lines 262-266 show a **commented-out** version that had the right idea with a null check - but it got replaced with the unchecked version on line 272.

### Suggested Fix

Add null checks around each team name. Replace each bare render with a conditional:

```tsx
// Line 203 - wrap with null check
<Text style={styles.barText2nd}>{secondPlaceTeam ?? ''}</Text>

// Line 232 - wrap with null check
<Text style={styles.barText1st}>{firstPlaceTeam ?? ''}</Text>

// Line 272 - wrap with null check
<Text style={styles.barText3rd}>{thirdPlaceTeam ?? ''}</Text>
```

Or, even better, don't show the leaderboard section at all if data hasn't loaded:

```tsx
{!isLoading && firstPlaceTeam && secondPlaceTeam && thirdPlaceTeam ? (
    <View style={styles.group}>
        {/* ... leaderboard bars ... */}
    </View>
) : (
    <View style={styles.container2}>
        <Image
            source={require("../../assets/images/ranking image.png")}
            style={styles.rankingImageSize}
        />
    </View>
)}
```

### How to Test
1. Reload the home screen
2. Check the console - the "Text strings" error should be gone
3. If data loads, the podium should display team numbers
4. If data doesn't load, the placeholder image should show instead

---

## 6. Pregame: Team Dropdown Not Populated

### What Happened
The team number dropdown doesn't show real teams from the database. Only the hardcoded development teams appear.

### Why It Happens
The team dropdown calls `robotApiService.getAllRobots(regional)` in `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame.tsx` (line 90). This function lives in `Frontend/data/processing.tsx` (line 100-107):

```tsx
getAllRobots: async (regional: string) => {
    const response = await fetch(`${BASE_URL}/robots/${regional}`);
    console.log(response.json)    // <-- Note: this logs the function, not the result!
    if (!response.ok) throw new Error('Failed to fetch robots');
    return response.json();
},
```

The `BASE_URL` is `https://589falkonroboticsscouting.com/tests`. If this server is unreachable or returns an error, the catch block in Pregame.tsx (line 92-94) catches the error silently and only the fake development teams are shown.

There are a couple of things to investigate:
1. **Is the API server running?** - The network timeout errors from the home screen suggest it might not be
2. **Is the regional code correct?** - The regional comes from cache, and it needs to match what the API expects
3. **Minor code issue** on line 103 of processing.tsx: `console.log(response.json)` logs the *function* itself, not the JSON data. It should be `console.log(await response.json())` or removed entirely (but be careful - calling `.json()` twice will fail, so this log should just be removed)

### How to Investigate

Add some debugging to understand what's happening:

1. Open `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame.tsx`
2. In the `fetchRobots` function (line 86), add more logging:

```tsx
const fetchRobots = async (regional: string): Promise<void> => {
    console.log("fetchRobots called with regional:", regional);
    setLoading(true);
    setError(null);
    try {
        const robotData = await robotApiService.getAllRobots(regional);
        console.log("Robot data received:", robotData?.length, "robots");
        setRobots(robotData);
    } catch (err) {
        console.error('Failed to fetch robots:', err);
        setError('Failed to fetch robot data');
    } finally {
        setLoading(false);
    }
};
```

3. Check the console to see:
   - Is `regional` a valid string like `"2026caae"`?
   - Does the fetch succeed or fail?
   - How many robots come back?

### Decision Point for the Team

The mentor noted: *"Need to check if developers want the teams limited to just the ones with scouting reports or should any team number be allowed."*

This is a design decision to discuss:

| Option | Pros | Cons |
|--------|------|------|
| **Dropdown from API** | Prevents typos, fast selection | Requires working API, limited to known teams |
| **Free text input** | Works offline, any team number | Typos possible, no team name shown |
| **Both** (dropdown + manual entry) | Best of both worlds | More complex UI |

### How to Test
1. Open the Pregame screen
2. Tap the team dropdown
3. Check the console for the debug logs
4. If the API is working, real teams should appear below the dev teams
5. If not, the error message should explain why

---

## 7. Pregame: VirtualizedList Nesting Warning

### What Happened
Console warning: `VirtualizedLists should never be nested inside plain ScrollViews with the same orientation`

### Why It Happens
In `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame.tsx`, the screen structure looks like this:

```
<ScrollView>                    <-- Line 145: outer scrollable container
    <View>
        ... other content ...
        <FlatList              <-- Line 180: inner scrollable list
            data={filteredRobots}
            ...
        />
    </View>
</ScrollView>
```

Both `ScrollView` and `FlatList` want to manage scrolling independently. React Native warns that this breaks FlatList's performance optimization (it normally only renders visible items, but inside a ScrollView it has to render everything).

### Suggested Fix

**Option A: Replace the FlatList with a simple map** (easiest, fine for small lists)

Since the dropdown has a `maxHeight: 200` container and the team list is not huge, you can replace the FlatList with a simple `.map()` inside a `ScrollView`:

```tsx
{isDropdownVisible && (
    <View style={styles.dropdownContainer}>
        <TextInput
            style={styles.dropdownSearch}
            placeholder="Search..."
            value={searchQuery}
            onChangeText={handleTeamSearch}
        />
        <ScrollView nestedScrollEnabled={true}>
            {filteredRobots.length > 0 ? (
                filteredRobots.map((item) => (
                    <TouchableOpacity
                        key={item.value}
                        style={styles.option}
                        onPress={() => handleTeamSelect(Number(item.value))}
                    >
                        <Text style={styles.optionText}>{item.label}</Text>
                    </TouchableOpacity>
                ))
            ) : (
                <Text style={styles.noResultsText}>No results found</Text>
            )}
        </ScrollView>
    </View>
)}
```

**Option B: Move static content into FlatList's ListHeaderComponent** (more advanced)

Remove the outer `<ScrollView>` and put all the content above the dropdown into `ListHeaderComponent`:

```tsx
<FlatList
    data={filteredRobots}
    ListHeaderComponent={() => (
        <View style={styles.container}>
            <BackButton buttonName="Home Page" />
            <ProgressBar currentStep="Pre" />
            <Text style={styles.title}>Pregame</Text>
            {/* ... all the content before the dropdown ... */}
        </View>
    )}
    renderItem={({ item }) => ( /* ... */ )}
/>
```

### How to Test
1. Open the Pregame screen
2. Tap the team dropdown
3. Check the console - the VirtualizedList warning should be gone
4. Verify the dropdown still scrolls and you can select teams

---

## 8. Tele: Backtick Characters Around Image Component

### What Happened
The console shows "Text strings must be rendered within a `<Text>` component" on the Tele screen.

### Why It Happens
This is a sneaky typo! In `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Tele.tsx`, lines 402-407, there are **backtick characters** (`` ` ``) surrounding the `<Image>` component:

```tsx
<View style={styles.climbContainer}>
    {/* Climb Image on the left */}
`                <Image                    // <-- BACKTICK on this line!
    source={require("@/assets/images/Climb4x.png")}
    style={styles.ClimbImage}
    resizeMode="contain"

    />`                                    // <-- BACKTICK on this line!
    {/* All buttons on the right */}
```

Those backticks turn the `<Image>` into a **template literal string** instead of a JSX element. React then tries to render that string directly inside a `<View>`, which causes the error. The Image component also won't display.

### How to Investigate
1. Open `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Tele.tsx`
2. Go to line 402
3. Look carefully at the very beginning of the line - there's a `` ` `` character before `<Image`
4. Look at line 407 - there's a `` ` `` after `/>`

### Suggested Fix

Remove the two backtick characters. Lines 402-407 should look like:

```tsx
<View style={styles.climbContainer}>
    {/* Climb Image on the left */}
    <Image
        source={require("@/assets/images/Climb4x.png")}
        style={styles.ClimbImage}
        resizeMode="contain"
    />
    {/* All buttons on the right */}
```

That's it - just delete two characters!

### Pro Tip: How to Catch These in the Future
If you ever see "Text strings must be rendered within a `<Text>` component" and can't find obvious bare text:
1. Look for stray characters like backticks, quotes, or spaces **outside** of JSX tags
2. Use your editor's "find" to search for `` ` `` in the file
3. Check for accidental template literals wrapping JSX elements

### How to Test
1. Open the Tele screen during match scouting
2. Scroll down to the Climb section
3. The climb ladder image should now be visible
4. Console should no longer show the "Text strings" error on this screen

---

## 9. Post Game: Duplicate Key Constraint on Submission (Critical Design Fix)

### What Happened
When submitting a match report, the app shows:
```
Supabase insert error: duplicate key value violates unique constraint "idx_unique_match_report"
```
The error popup gives options "Try Again" or "Go Home" - but "Try Again" fails again, and "Go Home" loses all the scouting data.

### Why It Happens
The database has a unique constraint that prevents more than one match report for the same team/match combination:

```sql
CREATE UNIQUE INDEX idx_unique_match_report
ON scouting_reports (team_number, regional_code, match_number)
WHERE report_type = 'match';
```

This means: **only one match report per team, per regional, per match number**. If a report already exists for Team 589 at Match 1 at regional `2026caae`, any second submission for that same combination is rejected.

### Why This Constraint Is Wrong for Our App

This is not just a code bug - it's a **design problem** that conflicts with how scouting actually works at competition. Think about what happens in the stands:

- We assign **multiple scouts** to watch the same match for better data coverage
- Scout A watches Team 589 in Match 3 and records their observations
- Scout B also watches Team 589 in Match 3 and records different observations
- **Both reports are valuable!** Scout A might notice the robot's climb was shaky. Scout B might catch that the driver had great cycle times. Neither report alone tells the whole story.

We **want** multiple reports for the same team and match because:

| Scenario | What we want | What happens now |
|----------|-------------|-----------------|
| 2 scouts watch same team in same match | Both reports saved | Second scout gets an error |
| Scout submits, realizes they made an error, resubmits | New report saved alongside original | Blocked by constraint |
| Testing the app with the same team/match | Every submit works | Error after first submit |

The real power of having multiple reports is that we can **average the numeric scores** (fuel scored, driver rating) across all scouts to get more accurate data, and **aggregate the comments and quick tags** to get a fuller picture of each team's performance.

### The Fix: Three Steps

This fix requires changes in three places: the database, the database views, and the frontend error handling.

---

### Step 1: Remove the Unique Constraint (Supabase SQL Editor)

Open the Supabase dashboard, go to the **SQL Editor**, and run:

```sql
-- Remove the constraint that blocks multiple match reports
DROP INDEX IF EXISTS idx_unique_match_report;

-- Also remove the pit report constraint - multiple pit scouts are valuable too!
DROP INDEX IF EXISTS idx_unique_pit_report;
```

**That's it for the database table.** The `scouting_reports` table will now accept every report, each with its own auto-generated `id`, regardless of whether another report exists for the same team/match.

To verify it worked, run this query:

```sql
-- Should return NO rows mentioning "unique_match_report" or "unique_pit_report"
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'scouting_reports'
  AND indexname LIKE '%unique%';
```

> **Note:** The FIXING_DATABASE_ISSUES.md guide (Section 8) previously instructed you to create these constraints. That guidance was based on a "one report per scout" assumption that doesn't match our workflow. After making this change, you can mentally cross out Section 8 in that guide - the other constraints (NOT NULL, CHECK, defaults) are all still correct and important.

---

### Step 2: Create Database Views That Average and Aggregate (Supabase SQL Editor)

Now that we're keeping every report, we need views that summarize multiple reports into useful data for the frontend. This is where it gets cool - the database does the math for us automatically.

#### Understanding What the Views Do

```
Multiple scouts submit reports for Team 589, Match 3:

┌──────────────────────────────────────────────────────────┐
│ Scout A: fuel_scored=12, driver_rating=4, comment="fast" │
│ Scout B: fuel_scored=10, driver_rating=3, comment="good" │
│ Scout C: fuel_scored=14, driver_rating=4, comment="wow"  │
└──────────────────────────────────────────────────────────┘
                          │
                    Views compute:
                          │
                          ▼
┌──────────────────────────────────────────────────────────┐
│ Team 589, Match 3:                                       │
│   avg_fuel_scored = 12.0    (average of 12, 10, 14)      │
│   avg_driver_rating = 3.67  (average of 4, 3, 4)         │
│   report_count = 3                                       │
│   comments = ["fast", "good", "wow"]                     │
│   was_disabled: 0 of 3 scouts reported it                │
└──────────────────────────────────────────────────────────┘
```

#### Create the Match Summary View

This view averages scores and aggregates tags/comments across all scouts for each team in each match:

```sql
-- Drop old view if it exists
DROP VIEW IF EXISTS match_summary;

CREATE VIEW match_summary AS
SELECT
    team_number,
    regional_code,
    match_number,

    -- How many scouts reported on this team/match
    COUNT(*) AS report_count,

    -- Average the numeric scores across all scout reports
    ROUND(AVG(auto_fuel_scored), 1) AS avg_auto_fuel_scored,
    ROUND(AVG(auto_fuel_passed), 1) AS avg_auto_fuel_passed,
    ROUND(AVG(tele_fuel_scored), 1) AS avg_tele_fuel_scored,
    ROUND(AVG(tele_fuel_passed), 1) AS avg_tele_fuel_passed,
    ROUND(AVG(driver_rating), 1) AS avg_driver_rating,

    -- For boolean flags, show what fraction of scouts reported it
    -- e.g., if 2 of 3 scouts said "was_disabled", that's notable
    ROUND(AVG(CASE WHEN auto_climb_level1 THEN 1 ELSE 0 END), 2) AS auto_climb_level1_rate,
    ROUND(AVG(CASE WHEN auto_climb_fail THEN 1 ELSE 0 END), 2) AS auto_climb_fail_rate,
    ROUND(AVG(CASE WHEN tele_climb_level1 THEN 1 ELSE 0 END), 2) AS tele_climb_level1_rate,
    ROUND(AVG(CASE WHEN tele_climb_level2 THEN 1 ELSE 0 END), 2) AS tele_climb_level2_rate,
    ROUND(AVG(CASE WHEN tele_climb_level3 THEN 1 ELSE 0 END), 2) AS tele_climb_level3_rate,
    ROUND(AVG(CASE WHEN tele_climb_fail1 THEN 1 ELSE 0 END), 2) AS tele_climb_fail1_rate,
    ROUND(AVG(CASE WHEN tele_climb_fail2 THEN 1 ELSE 0 END), 2) AS tele_climb_fail2_rate,
    ROUND(AVG(CASE WHEN tele_climb_fail3 THEN 1 ELSE 0 END), 2) AS tele_climb_fail3_rate,
    ROUND(AVG(CASE WHEN was_disabled THEN 1 ELSE 0 END), 2) AS was_disabled_rate,
    ROUND(AVG(CASE WHEN was_no_show THEN 1 ELSE 0 END), 2) AS was_no_show_rate,
    ROUND(AVG(CASE WHEN played_defense THEN 1 ELSE 0 END), 2) AS played_defense_rate,
    ROUND(AVG(CASE WHEN had_malfunction THEN 1 ELSE 0 END), 2) AS had_malfunction_rate,

    -- Collect all comments into an array (filter out NULLs and empty strings)
    ARRAY_AGG(match_comments) FILTER (WHERE match_comments IS NOT NULL AND match_comments != '') AS all_comments,

    -- Collect who submitted reports (useful for tracking scout coverage)
    ARRAY_AGG(DISTINCT submitter_username) AS scout_names

FROM scouting_reports
WHERE report_type = 'match'
GROUP BY team_number, regional_code, match_number;
```

#### How to Read the Rate Columns

The `_rate` columns tell you what fraction of scouts observed something. This is more useful than a simple true/false when you have multiple observers:

| `was_disabled_rate` | Meaning |
|---------------------|---------|
| `0.00` | No scouts reported the robot was disabled |
| `0.33` | 1 out of 3 scouts reported it (maybe they were mistaken?) |
| `0.67` | 2 out of 3 scouts reported it (probably happened) |
| `1.00` | All scouts reported it (definitely happened) |

#### Create the Team Summary View

This view rolls everything up to the team level - averaging across all of a team's matches at a regional. This is what you'd use for alliance selection:

```sql
-- Drop old view if it exists
DROP VIEW IF EXISTS team_match_summary;

CREATE VIEW team_match_summary AS
SELECT
    team_number,
    regional_code,

    -- How many matches this team has been scouted in
    COUNT(DISTINCT match_number) AS matches_scouted,

    -- Total number of individual scout reports for this team
    SUM(report_count) AS total_reports,

    -- Average scores across all matches
    ROUND(AVG(avg_auto_fuel_scored), 1) AS avg_auto_fuel_scored,
    ROUND(AVG(avg_auto_fuel_passed), 1) AS avg_auto_fuel_passed,
    ROUND(AVG(avg_tele_fuel_scored), 1) AS avg_tele_fuel_scored,
    ROUND(AVG(avg_tele_fuel_passed), 1) AS avg_tele_fuel_passed,
    ROUND(AVG(avg_driver_rating), 1) AS avg_driver_rating,

    -- Average the rates across matches
    ROUND(AVG(tele_climb_level3_rate), 2) AS climb_l3_rate,
    ROUND(AVG(tele_climb_level2_rate), 2) AS climb_l2_rate,
    ROUND(AVG(tele_climb_level1_rate), 2) AS climb_l1_rate,
    ROUND(AVG(was_disabled_rate), 2) AS disabled_rate,
    ROUND(AVG(had_malfunction_rate), 2) AS malfunction_rate,
    ROUND(AVG(played_defense_rate), 2) AS defense_rate

FROM match_summary
GROUP BY team_number, regional_code;
```

#### Verify the Views Work

After creating both views, test them:

```sql
-- See match-level summaries (should show averaged data per team per match)
SELECT * FROM match_summary
ORDER BY team_number, match_number
LIMIT 20;

-- See team-level summaries (should show one row per team per regional)
SELECT * FROM team_match_summary
ORDER BY avg_driver_rating DESC
LIMIT 20;

-- Check a specific team - see all their individual reports vs the summary
SELECT 'Individual Reports' AS source, id, submitter_username, tele_fuel_scored, driver_rating
FROM scouting_reports
WHERE team_number = 589 AND report_type = 'match'
UNION ALL
SELECT 'Match Summary', NULL, NULL, avg_tele_fuel_scored::int, avg_driver_rating::int
FROM match_summary
WHERE team_number = 589;
```

---

### Step 3: Update the Frontend Error Handling

The `.insert()` call in `Frontend/services/scoutingService.ts` (lines 69-78) should now work every time since there's no unique constraint to violate. However, it's still good practice to improve the error handling for other potential issues.

The submission code itself doesn't need to change - the plain `.insert()` is exactly right for our "keep every report" design:

```tsx
// This is already correct in services/scoutingService.ts - no changes needed!
const { data, error } = await supabase
    .from('scouting_reports')
    .insert({
        ...report,
        report_type: 'match',
        submitted_at: new Date().toISOString()
    })
    .select('id, submitted_at, team_number, match_number, regional_code')
    .single();
```

But do clean up the duplicate-specific error handling in `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Post.tsx`. The `error.message?.includes('duplicate')` check on line 135 can be simplified since that error should no longer occur. You can remove that branch or change it to a generic fallback:

```tsx
// In Post.tsx, around line 131-142, simplify the error handling:
let userMessage = 'An unexpected error occurred. Please try again.';

if (error.message?.includes('network'))
    userMessage = 'No internet connection. Please check your connection and try again.';
else if (error.message?.includes('required'))
    userMessage = error.message;
else if (error.code == '401' || error.message?.includes('unauthorized'))
    userMessage = 'Authentication error. Please restart the app or contact a mentor.';
```

---

### Step 4: Update the Frontend to Use the New Views (Future Enhancement)

Now that the database is producing averaged summaries, the frontend screens that display team data can query the new views instead of the raw table. This is a follow-up task, not part of this immediate fix, but here's how it would work:

```tsx
// Querying the match summary view from the frontend
const { data: matchData } = await supabase
    .from('match_summary')
    .select('*')
    .eq('team_number', 589)
    .eq('regional_code', '2026caae')
    .order('match_number', { ascending: true });

// Each row has averaged scores, rate columns, and aggregated comments
// matchData[0].avg_tele_fuel_scored  -> averaged across all scouts
// matchData[0].all_comments          -> array of all scout comments
// matchData[0].report_count          -> how many scouts reported

// Querying the team summary for alliance selection / leaderboard
const { data: teamRankings } = await supabase
    .from('team_match_summary')
    .select('*')
    .eq('regional_code', '2026caae')
    .order('avg_driver_rating', { ascending: false });
```

---

### Summary of Changes

| Where | What | Why |
|-------|------|-----|
| **Supabase SQL Editor** | `DROP INDEX idx_unique_match_report` | Allow multiple scouts to report on same team/match |
| **Supabase SQL Editor** | `DROP INDEX idx_unique_pit_report` | Allow multiple pit reports too |
| **Supabase SQL Editor** | Create `match_summary` view | Averages scores, aggregates comments per team per match |
| **Supabase SQL Editor** | Create `team_match_summary` view | Rolls up to team-level averages for alliance selection |
| **Post.tsx** | Remove duplicate-specific error branch | That error can no longer occur |
| **Frontend (future)** | Query new views instead of raw table | Display averaged data to users |

### How to Test
1. Run the SQL in the Supabase SQL Editor (Steps 1 and 2)
2. Submit a match report for Team 589, Match 1
3. Submit **another** match report for Team 589, Match 1 with different scores
4. Both should succeed with no error
5. Query `SELECT * FROM match_summary WHERE team_number = 589` - you should see averaged values and `report_count = 2`
6. Query `SELECT * FROM team_match_summary WHERE team_number = 589` - you should see the team-level rollup

---

## 10. Bonus Finds

While investigating the reported bugs, we spotted a few additional things worth noting:

### 10a. Field Name Case Mismatch: `played_Defense` vs `played_defense`

In `Frontend/services/scoutingService.ts` (line 33), the interface defines:
```tsx
played_Defense?: boolean;    // Capital 'D'
```

But in `Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Post.tsx` (line 114):
```tsx
played_defense: defense,     // Lowercase 'd'
```

JavaScript object keys are case-sensitive. This means the value is being sent as `played_defense` (lowercase) but the TypeScript interface expects `played_Defense` (uppercase). Depending on how the Supabase column is named, one of these might silently fail to save.

**Fix:** Check the Supabase `scouting_reports` table to see the actual column name, then make both the interface and the code match it. Database columns are typically all lowercase, so the fix is probably:

```tsx
// In scoutingService.ts, line 33:
played_defense?: boolean;    // Change to lowercase 'd'
```

### 10b. Typo in Error Handler

In `Post.tsx` line 138:
```tsx
userMessage = error.messsage;   // Three 's's - typo!
```
Should be:
```tsx
userMessage = error.message;    // Two 's's - correct
```

### 10c. Submit Button Style Bug

In `Post.tsx` line 276, when the button is NOT submitting, it uses the disabled style for the text:
```tsx
<Text style={styles.submitButtonDisabled}>Submit Report</Text>
```
This should probably be:
```tsx
<Text style={styles.buttonText}>Submit Report</Text>
```

### 10d. `.DS_Store` Files in Git

Two `.DS_Store` files (macOS system files) snuck into the repository. They should be gitignored.

**Fix:** Add to your `.gitignore`:
```
.DS_Store
**/.DS_Store
```

Then remove them from tracking:
```bash
git rm --cached .DS_Store
git rm --cached Frontend/.DS_Store
git rm --cached Frontend/assets/.DS_Store
```

### 10e. Unused Imports in Auto.tsx

`Frontend/app/(login)/(regional)/(Scouting)/(MatchScouting)/Auto.tsx` has several unused imports at the top (lines 5-7, 13):

```tsx
import { underDampedSpringCalculations } from "react-native-reanimated/...";
import { time } from "console";
import { start } from "repl";
import { stringify } from "querystring";
```

These are Node.js modules (`console`, `repl`, `querystring`) that don't exist in React Native and can cause warnings. Safe to remove them.

---

## Quick Reference: Bug Priority

| Priority | Bug | File | Difficulty |
|----------|-----|------|------------|
| 1 (Quick Win) | Backtick in Tele.tsx | `Tele.tsx:402-407` | Easy - delete 2 characters |
| 2 (Quick Win) | Null check on home screen | `home.tsx:65` | Easy - change `!` to `?.` |
| 3 (Quick Win) | Text null renders | `home.tsx:203,232,272` | Easy - add `?? ''` |
| 4 (Medium) | Keyboard on login | `index.tsx` | Medium - wrap in KeyboardAvoidingView |
| 5 (Medium) | VirtualizedList warning | `Pregame.tsx:145,180` | Medium - restructure list |
| 6 (Critical) | Duplicate key blocks multi-scout | Supabase + `Post.tsx` | Drop constraint, add views |
| 7 (Config) | Email not sending | Supabase dashboard | Config - set up SMTP or disable |
| 8 (Investigate) | Team dropdown empty | `Pregame.tsx` / API | Debug - check API connectivity |

---

## How to Work Through These

1. **Create a new branch** for your fixes: `git checkout -b bugfixes`
2. **Start with the quick wins** (bugs 1-3) to build momentum
3. **Test each fix individually** before moving to the next
4. **Commit after each fix** with a clear message like `fix: remove backticks around Image in Tele.tsx`
5. **Create a pull request** when you're done so a mentor can review

You've built a really solid app - these are all normal bugs that come up in development. Great work getting this far, and happy fixing!
