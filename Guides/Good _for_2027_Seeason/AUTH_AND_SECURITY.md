# Authentication and Security

**Replaces:** `AUTHENTICATION_GUIDE.md`, `DATABASE_SECURITY_GUIDE.md`

Who can log in, who can submit, who can delete — and how the database enforces it even
when the app doesn't.

---

## 1. The Two Keys

Every Supabase project issues two kinds of key. Knowing which is which is most of app
security.

| | Publishable (`sb_publishable_…` / `anon`) | Secret (`sb_secret_…` / `service_role`) |
|---|---|---|
| Goes in the app | ✅ Yes | ❌ **Never** |
| Safe if seen | ✅ Yes, by design | ❌ Full access to everything |
| Respects RLS | ✅ Yes | ❌ **Bypasses it entirely** |
| Used for | The mobile app | Admin scripts, server jobs, exports |

**The publishable key is public.** It ships inside your app bundle; anyone who downloads
the app can extract it. That is fine — it is a *routing* credential, not a permission.
The permission comes from Row Level Security.

**The secret key is a master password.** It ignores every policy you write. It belongs
in a password manager, pasted into a terminal when needed, never in a file, never in
`.env`, never in a commit.

> **The mistake to avoid:** thinking the app is secure because the key is "hidden." It
> isn't hidden. The app is secure because RLS says what that key is allowed to do.

---

## 2. Sign-In

Supabase handles accounts, passwords and sessions. The app calls three functions:

```ts
await supabase.auth.signUp({ email, password, options: { data: { username, team_number } } });
await supabase.auth.signInWithPassword({ email, password });
await supabase.auth.signOut();
```

A successful sign-in returns a **JWT** — a signed token proving who you are. The client
attaches it to every request, and Postgres reads it inside your policies via `auth.uid()`
and `auth.jwt()`.

Store the session in `AsyncStorage` so scouts aren't logged out between matches:

```ts
export const supabase = createClient(url, publishableKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,   // false for React Native
  },
});
```

> ⚠️ **Do not clear AsyncStorage indiscriminately.** The 2026 app cleared every key
> except a *hardcoded* session-token key, which included the project reference in the
> string. Change projects and that string stops matching — and the app silently logs
> scouts out mid-report. Keep an explicit list of the keys you own and delete only those.

---

## 3. user_metadata vs app_metadata

This distinction is the whole ballgame for roles.

| | `user_metadata` | `app_metadata` |
|---|---|---|
| Who can write it | **The user** | Server / admin only |
| Trustworthy for authorization | ❌ **No** | ✅ Yes |
| Good for | display name, team number | **roles, permissions** |

A user can edit their own `user_metadata` through the API. If your policy says
`user_metadata ->> 'role' = 'mentor'`, any user can make themselves a mentor.

**Roles go in `app_metadata`. Always.** The 2026 app got this right — roles live in
`app_metadata.roles` as an array, and only a `SECURITY DEFINER` function can change it.

```
viewer  — read only; the app warns before letting them into scouting screens
scout   — submit match and pit reports
driver  — submit driver notes
mentor  — everything, plus edit and delete reports and manage roles
```

> **Roles are baked into the JWT at sign-in.** Change someone's role and *nothing
> happens* until they sign out and back in. Every season somebody loses an hour to this.
> Write it on the whiteboard.

---

## 4. Row Level Security

RLS is a rule attached to a table that decides which rows each request may touch. It
runs in Postgres, so it applies no matter what the app does — including an app with a
bug, or someone poking the REST API with `curl`.

**Enable it on every table.** With RLS on and no policies, nothing is readable — that is
the correct default. Then add back exactly what you need.

```sql
ALTER TABLE scouting_reports ENABLE ROW LEVEL SECURITY;
```

### The four operations

```sql
-- Anyone with the app can read reports
CREATE POLICY "read reports" ON scouting_reports
    FOR SELECT USING (true);

-- Only signed-in scouts/mentors, and only stamped with their own id
CREATE POLICY "insert reports" ON scouting_reports
    FOR INSERT TO authenticated
    WITH CHECK (
        submitted_id = auth.uid()
        AND (has_role('scout') OR has_role('driver') OR has_role('mentor'))
    );

-- Mentors, or the person who wrote it
CREATE POLICY "update reports" ON scouting_reports
    FOR UPDATE TO authenticated
    USING (has_role('mentor') OR submitted_id = auth.uid());

-- Mentors only
CREATE POLICY "delete reports" ON scouting_reports
    FOR DELETE TO authenticated
    USING (has_role('mentor'));
```

**`USING` vs `WITH CHECK`:** `USING` filters rows you may *see or touch*.
`WITH CHECK` validates rows you are trying to *write*. `INSERT` needs `WITH CHECK`;
`UPDATE` usually needs both.

A helper keeps policies readable:

```sql
CREATE OR REPLACE FUNCTION has_role(role_name TEXT)
RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT COALESCE(auth.jwt() -> 'app_metadata' -> 'roles', '[]'::jsonb) ? role_name;
$$;
```

### Things that surprise people

- **Views have no policies.** They inherit from the table underneath. You can't add RLS
  to a view and you don't need to.
- **`SECURITY DEFINER` functions bypass RLS.** That's the point — and why they must
  check permissions themselves.
- **The `authenticated` role means "signed in," not "trusted."** Anyone who can sign up
  is `authenticated`.
- **RLS is not free.** A policy calling a subquery runs per row. Keep them simple.

### Test your policies by actually trying to break them

Sign in as a viewer and attempt to insert. Sign in as a scout and attempt to delete. If
either succeeds, the policy is wrong.

```bash
# Should return [] or an error, never real data:
curl 'https://<ref>.supabase.co/rest/v1/profiles?select=*' -H "apikey: <publishable>"
```

A policy you have not attacked is a policy you have not tested.

---

## 5. Identifying the Scout

Store the user's **UUID**, not just their name:

```sql
submitted_id UUID REFERENCES auth.users(id) ON DELETE SET NULL
```

A username is a display label. It can be edited, duplicated, or typo'd. The 2026 data
has `Sophia`, `Sophia K` and `Sophia B`, plus `Brianna` and `briannazzzz09`.

That mattered: the mentor's report screen joined reports to profiles **by lowercased
username string**, because the UUID was there but unused. One rename away from
misattributing reports. Join on the key.

---

## 6. Practical Rules

1. **Never commit secrets.** Not `.env`, not service-account JSON, not a `.p8` key.
2. **`.gitignore` does not untrack a file already committed.** Use `git rm --cached`,
   then rotate the key — it is still in the history.
3. **Rotate keys in the offseason.** A key compiled into a shipped app breaks that app
   the moment you rotate it, until a new build ships. Never do this during a
   competition.
4. **Roles in `app_metadata`, never `user_metadata`.**
5. **Compute security-relevant values on the server.** If the client sends it, the
   client can lie about it.
6. **Check `.error` on every Supabase call.** A permission failure that nobody logs is
   indistinguishable from success.
7. **Give each person their own account.** Shared logins destroy the scouter leaderboard
   and make "who submitted this bad data?" unanswerable.
8. **Think about what your data is.** This database holds first names and free-text
   comments written by high school students. It is not high-risk, but it is not nothing.
   Keep the repo private and don't publish exports without looking at them.

---

## 7. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `new row violates row-level security policy` | Missing role, or `submitted_id ≠ auth.uid()` | Check the role in `app_metadata`; sign out and back in |
| Reads return `[]`, data exists | No SELECT policy for that role | Add one, or sign in |
| Role change had no effect | JWT still holds the old roles | Sign out and back in |
| Works in the SQL editor, fails from the app | The editor runs as owner and bypasses RLS | Test through the API, not the dashboard |
| `permission denied for table profiles` | Anonymous request to an authenticated-only table | Sign in first |
| Everything works suspiciously well | You're using the secret key somewhere | Find it and remove it **now** |

That last row is not a joke. If a query works and you cannot explain which policy allows
it, stop and find out.
