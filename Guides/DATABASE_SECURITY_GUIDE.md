# Database Security Guide - Restricting Write Access

This guide presents four options for securing the scouting database so that anyone can read data but only authorized team members can submit reports. Each option includes full implementation instructions.

---

> ## ⚠️ Correction — August 2026
>
> This guide consistently calls the column that stores the submitting user's ID
> **`submitter_id`**. The column that actually shipped is **`submitted_id`** — it is
> written by `Frontend/services/scoutingService.ts` and it is what every policy below
> must reference. All 25 occurrences have been corrected in place.
>
> Also note: this guide presents several *options* for locking down inserts (team code,
> whitelist table, identity check, role check). It is a menu, not a description of what
> was built. For the RLS policies that reproduce the behavior the 2026 project actually
> had, see [SUPABASE_2026_DB_INIT.md](./SUPABASE_2026_DB_INIT.md), Script 8.

---


## Table of Contents
３と４を実行
1. [The Problem](#the-problem)
2. [How These Options Work Together](#how-these-options-work-together)
3. [Option 1: Team Passphrase During Signup](#option-1-team-passphrase-during-signup)
4. [Option 2: Approved Scouts Whitelist Table](#option-2-approved-scouts-whitelist-table)
5. [Option 3: Tie Reports to auth.uid()](#option-3-tie-reports-to-authuid)
6. [Option 4: Role-Based Access](#option-4-role-based-access)
7. [Recommendation](#recommendation)
8. [Quick Reference](#quick-reference)

---

## The Problem

Right now, our database has two RLS (Row Level Security) policies on the `scouting_reports` table:

```sql
-- Anyone with the API key can INSERT
CREATE POLICY "Allow authenticated inserts"
ON scouting_reports FOR INSERT
WITH CHECK (true);

-- Anyone with the API key can SELECT
CREATE POLICY "Allow authenticated reads"
ON scouting_reports FOR SELECT
USING (true);
```

The `WITH CHECK (true)` on INSERT means **any authenticated user can write data**. Since email verification is disabled (the free Supabase tier only sends 2 confirmation emails per hour), anyone can create an account and immediately submit fake scouting reports.

### What We Want

| Operation | Who Should Be Allowed |
|-----------|----------------------|
| **Read** (SELECT) | All authenticated users -- open access |
| **Write** (INSERT) | Only verified team members |

### Background: Where User Data Lives

When someone signs up, our `signUp()` function in `AuthContext.jsx` stores their info in Supabase's `user_metadata`:

```javascript
const { error } = await supabase.auth.signUp({
    email, password,
    options: {
        data: {
            username: username,
            team_number: teamNumber,
        },
    },
})
```

This metadata is embedded in the user's **JWT token** (the authentication token sent with every request). RLS policies can read JWT data to make access decisions. That's how all four options below work -- they add checks to the INSERT policy that inspect the JWT before allowing a write.

---

## How These Options Work Together

**These options are NOT mutually exclusive.** They address different aspects of security and can be combined for stronger protection:

```
┌────────────────────────────────────────────────────────────┐
│                    Security Layers                         │
│                                                            │
│  Option 1: Team Passphrase ──── WHO can sign up to write?  │
│  Option 2: Whitelist Table ──── WHO is approved to write?  │
│  Option 3: auth.uid() ──────── PROOF of who wrote what     │
│  Option 4: Role-Based Access ── WHAT LEVEL of access?      │
│                                                            │
│  Options 1/2/4 = Access Control (gate)                     │
│  Option 3      = Accountability (audit trail)              │
│                                                            │
│  Best security = one gate option + Option 3                │
└────────────────────────────────────────────────────────────┘
```

You can implement any combination. The RLS policy simply adds more `AND` conditions:

```sql
-- Example combining Options 1 + 3:
WITH CHECK (
    auth.jwt() -> 'user_metadata' ->> 'team_code' = 'FalkonFly2026'   -- Option 1
    AND submitted_id = auth.uid()                                       -- Option 3
)
```

---

## Option 1: Team Passphrase During Signup

### What It Is

A secret code (like "FalkonFly2026") that must be entered during signup. The code is shared verbally among team members -- anyone without the code cannot create a write-capable account. The database verifies the code on every INSERT.

### How It Works

```
┌──────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Signup Form │     │  Supabase Auth  │     │  RLS Policy     │
│              │────►│                 │────►│                 │
│ Email        │     │ Stores in JWT:  │     │ Checks:         │
│ Password     │     │  username       │     │  team_code ==   │
│ Username     │     │  team_number    │     │  'FalkonFly2026'│
│ Team Number  │     │  team_code  ◄───┼─────┼─ This is new!   │
│ Team Code ◄──┼─new │                 │     │                 │
└──────────────┘     └─────────────────┘     └─────────────────┘
```

1. The team lead shares the code with scouts at a meeting or at the competition
2. During signup, the scout enters the code alongside their other info
3. The code is stored in their JWT metadata
4. On every INSERT, the RLS policy checks the code matches

### Implementation

#### Step 1: Add the Team Code Field to the Signup Form

**File: `Frontend/app/index.tsx`**

Find the Team Number input section (around line 145-153) and add a new field after it:

```tsx
{isSignUp && (
    <>
        {/* ... existing Username, Password, Confirm Password, Team Number fields ... */}

        <Text style={styles.Smallsubtitle}>Team Code</Text>
        <TextInput
            style={styles.dropdownButton}
            placeholder="Enter Team Code"
            value={teamCode}
            onChangeText={setTeamCode}
            autoCapitalize="none"
            secureTextEntry
        />
    </>
)}
```

Add the state variable at the top of the component (near line 18):

```tsx
const [teamCode, setTeamCode] = useState<string>('');
```

Clear it on successful signup (around line 225-228, where other fields are cleared):

```tsx
setPassword('');
setConfirmPassword('');
setUsername('');
setTeamNumber('');
setTeamCode('');      // Add this line
```

Update the button disabled condition (around line 200 and 242) to also check teamCode:

```tsx
// Before:
(!email || !password || (isSignUp && (!username || !teamNumber)) || ...

// After:
(!email || !password || (isSignUp && (!username || !teamNumber || !teamCode)) || ...
```

#### Step 2: Pass the Team Code to signUp

**File: `Frontend/app/index.tsx`**

Find the `signUp` call (around line 217) and add `teamCode`:

```tsx
// Before:
const { error } = await signUp(email, password, username, Number(teamNumber));

// After:
const { error } = await signUp(email, password, username, Number(teamNumber), teamCode);
```

#### Step 3: Store the Team Code in User Metadata

**File: `Frontend/contexts/AuthContext.jsx`**

Update the `signUp` function to accept and store the team code:

```javascript
// Before:
const signUp = async (email, password, username, teamNumber) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username,
          team_number: teamNumber,
          emailRedirectTo: Linking.createURL('/auth/callback'),
        },
      },
    })
    return { error }
  }

// After:
const signUp = async (email, password, username, teamNumber, teamCode) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username,
          team_number: teamNumber,
          team_code: teamCode,
          emailRedirectTo: Linking.createURL('/auth/callback'),
        },
      },
    })
    return { error }
  }
```

Also update the JSDoc typedef at the top of the file to include the new parameter:

```javascript
 * @property {(email: string, password: string, username: string, teamNumber: number, teamCode: string) => Promise<{error: any}>} signUp
```

#### Step 4: Add the RLS Policy

Open the **Supabase Dashboard > SQL Editor** and run:

```sql
-- Remove the old permissive INSERT policy
DROP POLICY IF EXISTS "Allow authenticated inserts" ON scouting_reports;

-- New policy: only users with the correct team code can INSERT
CREATE POLICY "Team code verified members can insert"
ON scouting_reports
FOR INSERT
TO authenticated
WITH CHECK (
    auth.jwt() -> 'user_metadata' ->> 'team_code' = 'FalkonFly2026'
);
```

> **Important**: Replace `FalkonFly2026` with whatever code the team lead chooses. The code should be something memorable but not guessable.

#### How to Change the Team Code

To rotate the code (e.g., between competitions):

1. Update the RLS policy in the SQL Editor with the new code
2. **Existing users must re-register** with the new code (since the old code is baked into their JWT). Since the app forces re-login on every start, they'll need to create new accounts with the new code.

Alternatively, the team lead can update existing users' metadata through the Supabase dashboard: **Authentication > Users > click user > edit raw_user_meta_data > change `team_code`**.

### How to Test

1. Create an account **without** the team code (leave it blank or enter a wrong code)
2. Try to submit a scouting report -- it should fail with a permission error
3. Create an account **with** the correct team code
4. Submit a scouting report -- it should succeed
5. Verify reads still work for all accounts (both should be able to view the leaderboard)

### Pros and Cons

| Pros | Cons |
|------|------|
| Simple concept: "you need the team password" | Code is in the JWT (visible if someone decodes the token) |
| Server-side enforcement via RLS | Changing the code requires updating SQL + re-registering users |
| No extra tables needed | Once someone has the code, they have it permanently |
| Team lead can share code verbally at competition | Cannot revoke an individual user's access |

---

## Option 2: Approved Scouts Whitelist Table

### What It Is

A table in the database that lists approved users. The scouting team lead manages this table -- only users whose Supabase user ID appears in the table can submit reports. Scouts sign up normally, then ask the team lead to approve them.

### How It Works

```
┌──────────┐   ┌──────────────────┐   ┌──────────────────────┐
│  Scout   │   │ approved_scouts  │   │ scouting_reports     │
│  signs   │──►│ table            │   │ RLS INSERT policy    │
│  up      │   │                  │   │                      │
└──────────┘   │ user_id (UUID)   │   │ Is auth.uid() in     │
               │ username         │──►│ approved_scouts?     │
┌──────────┐   │ approved_at      │   │                      │
│  Team    │   │ approved_by      │   │ YES → allow INSERT   │
│  Lead    │──►│                  │   │ NO  → deny INSERT    │
│  adds    │   └──────────────────┘   └──────────────────────┘
│  scout   │
└──────────┘
```

1. A scout signs up and logs in -- they can read data but cannot submit reports
2. The scout tells the team lead they need access
3. The team lead opens the Supabase dashboard, finds the user's ID, and adds them to the `approved_scouts` table
4. The scout can now submit reports

### Implementation

#### Step 1: Create the Whitelist Table

Open the **Supabase Dashboard > SQL Editor** and run:

```sql
-- Create the approved scouts table
CREATE TABLE approved_scouts (
    id SERIAL PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE,
    username TEXT,
    approved_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    approved_by TEXT
);

-- Enable RLS on the whitelist table itself
ALTER TABLE approved_scouts ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can read the whitelist
-- (so the app can check if the current user is approved)
CREATE POLICY "Authenticated can read approved_scouts"
ON approved_scouts
FOR SELECT
TO authenticated
USING (true);

-- No INSERT/UPDATE/DELETE policies for the 'authenticated' role.
-- Only the service_role (used by the dashboard) can modify this table.
-- This means scouts CANNOT add themselves -- only the team lead can,
-- through the Supabase dashboard.
```

#### Step 2: Update the INSERT Policy on scouting_reports

```sql
-- Remove the old permissive INSERT policy
DROP POLICY IF EXISTS "Allow authenticated inserts" ON scouting_reports;

-- New policy: only approved scouts can INSERT
CREATE POLICY "Approved scouts can insert"
ON scouting_reports
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() IN (SELECT user_id FROM approved_scouts)
);
```

#### Step 3: (Optional) Show Approval Status in the App

You can add a check after login to tell unapproved users they need to talk to the team lead. This is optional but improves the user experience.

**Add a helper function** (e.g., in a new file or in an existing service file):

```tsx
import { supabase } from '@/lib/supabase';

export async function isScoutApproved(userId: string): Promise<boolean> {
    const { data, error } = await supabase
        .from('approved_scouts')
        .select('user_id')
        .eq('user_id', userId)
        .maybeSingle();

    if (error) {
        console.error('Error checking approval status:', error);
        return false;
    }

    return data !== null;
}
```

**Use it in `home.tsx`** after the user logs in:

```tsx
import { isScoutApproved } from '@/services/approvalService'; // adjust path

const [isApproved, setIsApproved] = useState<boolean | null>(null);

useEffect(() => {
    const checkApproval = async () => {
        if (session?.user?.id) {
            const approved = await isScoutApproved(session.user.id);
            setIsApproved(approved);
        }
    };
    checkApproval();
}, [session]);

// Then in the JSX, show a message if not approved:
{isApproved === false && (
    <View style={{ padding: 10, backgroundColor: '#FFF3CD', borderRadius: 8, marginBottom: 10 }}>
        <Text style={{ color: '#856404', fontFamily: 'InterBold' }}>
            Your account is pending approval. Ask the scouting team lead to approve you before you can submit reports.
        </Text>
    </View>
)}
```

#### How the Team Lead Approves a Scout

1. Go to the **Supabase Dashboard**
2. Navigate to **Authentication > Users**
3. Find the scout's row and copy their **User UID** (the UUID column)
4. Navigate to **Table Editor > approved_scouts**
5. Click **Insert Row**
6. Paste the UUID into the `user_id` field
7. Optionally fill in `username` (for reference) and `approved_by` (your name)
8. Click **Save**

The scout can now submit reports. They may need to log out and log back in (which happens automatically on the next app start).

#### How to Revoke Access

1. Go to **Table Editor > approved_scouts**
2. Find the scout's row
3. Delete it

Their next INSERT attempt will be rejected by the RLS policy.

### How to Test

1. Sign up as a new user
2. Try to submit a scouting report -- it should fail (you're not in `approved_scouts`)
3. Have the team lead add your user ID to `approved_scouts`
4. Log out and log back in
5. Try to submit again -- it should succeed
6. Verify reads work regardless of approval status

### Pros and Cons

| Pros | Cons |
|------|------|
| Strongest access control -- explicit per-user | Team lead must manually approve each user |
| Can revoke individual access at any time | Need Supabase dashboard access at competition |
| Survives credential sharing | Copying UUIDs is somewhat tedious |
| Clear audit trail (who approved whom) | More complex to set up than a passphrase |

---

## Option 3: Tie Reports to auth.uid()

### What It Is

Add a `submitted_id` column to `scouting_reports` that stores the authenticated user's UUID. The RLS policy ensures the `submitted_id` must match the actual logged-in user. This means no one can submit a report pretending to be someone else.

### Why It Matters

Currently, reports are identified by a `submitter_username` text field. This is just a string -- anyone could type any name. With `submitted_id`, the database **cryptographically proves** who submitted each report using the authentication token.

```
Current (username text):
┌────────────────────────────────┐
│ submitter_username: "Alice"    │  ← Alice typed this, but Bob
│                                │    could also type "Alice"
└────────────────────────────────┘

With auth.uid():
┌────────────────────────────────┐
│ submitted_id: a1b2c3-d4e5-... │  ← Supabase guarantees this
│ submitter_username: "Alice"    │    matches Alice's login session
└────────────────────────────────┘
```

### Key Concept: Authentication vs. Authorization

This option is about **accountability** (proving who wrote what), not about **access control** (deciding who can write). Think of it like a security camera vs. a locked door:

| Concept | What It Does | This Option? |
|---------|-------------|:---:|
| **Authentication** | Proves who you are | Yes |
| **Authorization** | Decides what you can do | No |

For access control (the locked door), combine this with Option 1, 2, or 4.

### Implementation

#### Step 1: Add the Column to the Database

Open the **Supabase Dashboard > SQL Editor** and run:

```sql
-- Add the submitted_id column
ALTER TABLE scouting_reports
ADD COLUMN submitted_id UUID;
```

> **Note**: We don't add `NOT NULL` yet because existing reports don't have this field. You can add `NOT NULL` later once all reports include it, or leave it optional so old data isn't broken.

#### Step 2: Update the RLS INSERT Policy

```sql
-- Remove the old permissive INSERT policy
DROP POLICY IF EXISTS "Allow authenticated inserts" ON scouting_reports;

-- New policy: submitted_id must match the logged-in user
CREATE POLICY "Users insert with own identity"
ON scouting_reports
FOR INSERT
TO authenticated
WITH CHECK (
    submitted_id = auth.uid()
);
```

If you're combining with another option (e.g., Option 1), merge the checks:

```sql
CREATE POLICY "Verified users insert with own identity"
ON scouting_reports
FOR INSERT
TO authenticated
WITH CHECK (
    submitted_id = auth.uid()
    AND auth.jwt() -> 'user_metadata' ->> 'team_code' = 'FalkonFly2026'
);
```

#### Step 3: Update Match Report Submission

**File: `Frontend/services/scoutingService.ts`**

Add `submitted_id` to the `MatchScoutingReport` interface and the insert call:

```tsx
// Add to the MatchScoutingReport interface (around line 3):
export interface MatchScoutingReport {
    // Required
    submitter_username: string;
    submitted_id?: string;           // ← Add this line
    report_type: 'match';
    team_number: number;
    // ... rest of the interface stays the same
}
```

Update the `submitMatchReport` function to include `submitted_id`:

```tsx
// In the submitMatchReport function, update the insert call:
export async function submitMatchReport(
    report: MatchScoutingReport
): Promise<SubmissionReceipt> {
    // ... existing validation ...

    // Get the current user's ID
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        throw new Error('Not authenticated. Please log in again.');
    }

    const { data, error } = await supabase
        .from('scouting_reports')
        .insert({
            ...report,
            report_type: 'match',
            submitted_at: new Date().toISOString(),
            submitted_id: user.id,                   // ← Add this line
        })
        .select('id, submitted_at, team_number, match_number, regional_code')
        .single();

    // ... rest stays the same ...
}
```

#### Step 4: Update Pit Scouting Submission

**File: `Frontend/app/(login)/(regional)/(Scouting)/PitScouting.tsx`**

Find the Supabase insert call for pit scouting and add `submitted_id`. Look for the `.insert({...})` call and add:

```tsx
submitted_id: user?.id,    // Add this alongside submitter_username
```

### How to Test

1. Submit a match report -- it should succeed and the `submitted_id` column should be populated
2. Submit a pit scouting report -- same check
3. In the Supabase Table Editor, verify the `submitted_id` matches your user's UUID in the Authentication > Users list
4. Verify that the `submitter_username` field is still populated (it's kept for display purposes)

### Pros and Cons

| Pros | Cons |
|------|------|
| Prevents impersonation | Doesn't restrict who can write (need another option for that) |
| Creates a provable audit trail | Requires a schema change + two file edits |
| Foundation for per-user dashboards | Existing reports will have NULL submitted_id |
| RLS guarantees identity server-side | |

---

## Option 4: Role-Based Access

### What It Is

Every new signup defaults to the role `viewer` (read-only). The scouting team lead promotes users to the role `scout` (can read and write) through the Supabase dashboard. The RLS policy only allows `scout` and `mentor` roles to INSERT.

### How It Works

```
Signup ──► role = "viewer" ──► Can READ only
                │
        Team lead promotes
                │
                ▼
           role = "scout" ──► Can READ and WRITE
```

### Important: user_metadata vs app_metadata

Supabase stores two types of metadata on each user:

| Type | Who Can Change It | How |
|------|-------------------|-----|
| `user_metadata` | The user themselves | `supabase.auth.updateUser({ data: { ... } })` |
| `app_metadata` | Only admins (service role) | Supabase dashboard or server-side admin API |

**This matters for security.** If we store the role in `user_metadata`, a savvy student could promote themselves by calling `supabase.auth.updateUser({ data: { role: 'mentor' } })` from the browser console. If we store it in `app_metadata`, only someone with dashboard access can change roles.

**Recommendation:** Use `app_metadata` for the role. This means:
- The default role is set during signup in `user_metadata` (which is fine -- it's just `viewer`)
- The team lead promotes users by editing `app_metadata` in the Supabase dashboard
- The RLS policy checks `app_metadata` for the authoritative role

### Implementation

#### Step 1: Set Default Role on Signup

**File: `Frontend/contexts/AuthContext.jsx`**

Update the `signUp` function to include a default role:

```javascript
const signUp = async (email, password, username, teamNumber) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username,
          team_number: teamNumber,
          role: 'viewer',                                    // ← Add this line
          emailRedirectTo: Linking.createURL('/auth/callback'),
        },
      },
    })
    return { error }
  }
```

> **Note**: This sets the role in `user_metadata` at signup. The team lead will later set the authoritative role in `app_metadata` through the dashboard. The RLS policy checks `app_metadata`.

#### Step 2: Update the Signup Success Message

**File: `Frontend/app/index.tsx`**

Update the SuccessModal after signup (around line 259-266) so users know they need approval:

```tsx
<SuccessModal
    visible={showSignUpSuccess}
    title="Account Created!"
    details={[
        { label: 'Next Step:', value: 'Ask the scouting team lead to approve your account for report submissions.' },
    ]}
    onDismiss={() => setShowSignUpSuccess(false)}
/>
```

#### Step 3: Add the RLS Policy

Open the **Supabase Dashboard > SQL Editor** and run:

```sql
-- Remove the old permissive INSERT policy
DROP POLICY IF EXISTS "Allow authenticated inserts" ON scouting_reports;

-- Only scouts and mentors can insert
-- Uses app_metadata (admin-controlled, not user-editable)
CREATE POLICY "Scouts and mentors can insert"
ON scouting_reports
FOR INSERT
TO authenticated
WITH CHECK (
    auth.jwt() -> 'app_metadata' ->> 'role' IN ('scout', 'mentor')
);
```

If you also want to allow mentors to delete bad data (future-proofing):

```sql
CREATE POLICY "Mentors can delete"
ON scouting_reports
FOR DELETE
TO authenticated
USING (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'mentor'
);
```

#### Step 4: How the Team Lead Promotes a User

The team lead promotes scouts through the Supabase dashboard:

1. Go to the **Supabase Dashboard**
2. Navigate to **Authentication > Users**
3. Find the user you want to promote
4. Click the **three dots** menu on their row, then **Edit User** (or click into their detail page)
5. Find the **Metadata** section. You need to set `app_metadata`, not `user_metadata`
6. In the **App Metadata** field, set:
   ```json
   { "role": "scout" }
   ```
   Or for a team lead/mentor:
   ```json
   { "role": "mentor" }
   ```
7. Click **Save**

**When does it take effect?** The user needs to get a fresh JWT. Since our app forces a logout on every start (`AuthContext.jsx` line 24-25), the new role takes effect the next time they open the app and log in.

#### Step 5: (Optional) Show Role in the App

You can display the user's role so they know their access level.

**In `home.tsx`**, after you have the `session`:

```tsx
const userRole = session?.user?.app_metadata?.role || 'viewer';

// In the JSX:
{userRole === 'viewer' && (
    <View style={{ padding: 10, backgroundColor: '#FFF3CD', borderRadius: 8, marginBottom: 10 }}>
        <Text style={{ color: '#856404', fontFamily: 'InterBold' }}>
            Read-only access. Ask the scouting team lead to promote your account to submit reports.
        </Text>
    </View>
)}
```

### Available Roles

| Role | Can Read | Can Submit Reports | Can Delete Reports | Who Sets It |
|------|:---:|:---:|:---:|-------------|
| `viewer` | Yes | No | No | Default on signup |
| `scout` | Yes | Yes | No | Team lead promotes |
| `mentor` | Yes | Yes | Yes | Team lead promotes |

### How to Test

1. Sign up as a new user -- `role` should default to `viewer` in `user_metadata`
2. Try to submit a scouting report -- it should fail
3. Have the team lead set `{ "role": "scout" }` in your `app_metadata` via the dashboard
4. Log out and log back in
5. Submit a scouting report -- it should succeed
6. Verify reads work for all roles

### Pros and Cons

| Pros | Cons |
|------|------|
| Clean role model that's easy to understand | Team lead must edit metadata in the dashboard |
| Default-deny (new users are read-only) | Requires user to re-login after role change |
| Flexible -- easy to add more roles later | `app_metadata` editing is a bit buried in the dashboard UI |
| `app_metadata` cannot be self-edited by users | |
| Forced re-login means changes take effect quickly | |

---

## Recommendation

For a simple and effective setup that balances security with ease of use at competition, we recommend:

### Option 1 (Team Passphrase) + Option 3 (auth.uid())

This combination gives you:
- **A gate**: Only people who know the team passphrase can write
- **An audit trail**: Every report is cryptographically tied to the user who submitted it
- **Minimal friction**: Scouts enter the code once at signup and never think about it again
- **Low complexity**: Two form field additions, two SQL statements, two file edits

The combined RLS policy would be:

```sql
DROP POLICY IF EXISTS "Allow authenticated inserts" ON scouting_reports;

CREATE POLICY "Verified team members insert with own identity"
ON scouting_reports
FOR INSERT
TO authenticated
WITH CHECK (
    auth.jwt() -> 'user_metadata' ->> 'team_code' = 'FalkonFly2026'
    AND submitted_id = auth.uid()
);
```

**Why not the whitelist or roles?** Those are stronger options, but they require the team lead to have Supabase dashboard access at competition and manually approve each scout. With competition Wi-Fi being unreliable and the time pressure of getting scouts online quickly, the passphrase approach lets you onboard 20 scouts in minutes just by telling them the code.

**When to upgrade:** If you find the passphrase isn't enough (e.g., someone outside the team learns the code), you can add Option 2 or Option 4 on top later. The options stack -- you don't have to start over.

---

## Quick Reference

### What Each Option Requires

| | SQL Changes | Frontend Changes | Team Lead Work |
|--|-------------|------------------|----------------|
| **Option 1: Passphrase** | 1 policy | Add form field + parameter | Share code verbally |
| **Option 2: Whitelist** | 1 table + 2 policies | Optional approval check | Approve each user in dashboard |
| **Option 3: auth.uid()** | 1 column + 1 policy | Update 2 submission files | None |
| **Option 4: Roles** | 1 policy | Add default role + message | Promote users in dashboard |

### Combined RLS Policy Examples

**Options 1 + 3 (Recommended):**
```sql
WITH CHECK (
    auth.jwt() -> 'user_metadata' ->> 'team_code' = 'FalkonFly2026'
    AND submitted_id = auth.uid()
)
```

**Options 2 + 3:**
```sql
WITH CHECK (
    auth.uid() IN (SELECT user_id FROM approved_scouts)
    AND submitted_id = auth.uid()
)
```

**Options 4 + 3:**
```sql
WITH CHECK (
    auth.jwt() -> 'app_metadata' ->> 'role' IN ('scout', 'mentor')
    AND submitted_id = auth.uid()
)
```

**Options 1 + 4 + 3 (Maximum security):**
```sql
WITH CHECK (
    auth.jwt() -> 'user_metadata' ->> 'team_code' = 'FalkonFly2026'
    AND auth.jwt() -> 'app_metadata' ->> 'role' IN ('scout', 'mentor')
    AND submitted_id = auth.uid()
)
```

### Important Reminders

- The **SELECT policy stays unchanged** -- all authenticated users can read: `USING (true)`
- Always test with a **non-approved user** first to confirm writes are blocked
- After changing RLS policies, existing logged-in sessions may still use old JWTs -- log out and back in to test
- Keep the `submitter_username` field even when using `submitted_id` -- it's useful for human-readable displays
