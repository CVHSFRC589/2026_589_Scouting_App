# Service Account Transfer Guide

## Moving Expo and Supabase to Falkon Robotics

**Written:** August 30, 2026
**Target: complete and tested before November 2026.** These accounts gate every build
and every database change. Until they move, next season's development has a single point
of failure.

---

## Why We're Doing This

Two of the services the scouting app depends on are still registered under Mr. Cooke's
**personal** accounts:

| Service             | Currently owned by                      | Evidence in the repo                      | Needs moving?     |
| ------------------- | --------------------------------------- | ----------------------------------------- | ----------------- |
| **Expo / EAS**      | `bcooke` personal account               | `Frontend/app.json` — `"owner": "bcooke"` | **Yes**           |
| **Supabase**        | Mr. Cooke, personal                     | project `zrgralboiwmbunmsrehz`            | **Yes**           |
| **Apple Developer** | ✅ Falkon Robotics organization account | Team ID `KS5MKX7Y59`                      | No — already done |
| **Google Play**     | ✅ Team-controlled                      | —                                         | No                |
| **GitHub**          | ✅ Team-controlled (`CVHSFRC589`)       | —                                         | No                |

**Apple is already sorted.** It is a 589 organization account with Mr. Poole as the legal
account holder. There is nothing to transfer and no D-U-N-S number to chase — which removes what would otherwise have been the slowest part of this by four
to six weeks. The only Apple work left is adding the students to the team, in
[Part 1](#part-1-apple--already-done-just-add-the-students).

That leaves Expo and Supabase, and the two problems they create:

1. **The bus factor is one.** If Mr. Cooke is unavailable the week before a competition,
   nobody can ship a build or fix the database.
2. **Students can't learn the whole pipeline.** You built the app but have never deployed
   it, because you can't reach the account.

By the end of this guide, **Mr. Poole** owns all three services, **Tara** and **Brianna**
hold the highest student-appropriate role on each, and the rest of the team can do
everything short of signing contracts.

---

## Who Does What

Every step in this guide is tagged. Read the tag before you start — some steps will
simply not work for you, and that is by design, not a bug.

| Tag                     | Who                                      | Why it has to be them                                                                                                                               |
| ----------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🟢 **STUDENT**          | Tara, Brianna, any team member           | Do these yourselves                                                                                                                                 |
| 🟡 **STUDENT + MENTOR** | Student drives, a mentor clicks          | Needs an admin-only button                                                                                                                          |
| 🔵 **MR. COOKE**        | Current owner of Expo and Supabase       | Those accounts are _his_. Only the current owner can convert an account or initiate a project transfer out of it. Nobody can do these on his behalf. |
| 🟠 **MR. POOLE**        | Incoming owner; already the Apple holder | Ends up legally and financially responsible, so he accepts the handoffs and owns the billing.                                                        |
| 🟣 **BOTH MENTORS**     | A handoff                                | One hands over, the other accepts. Neither half works alone; get them in the same room or on the same call.                                          |

**Why students stop where they do, honestly:** the account owner is the person legally
and financially responsible. That is a legal role, not a measure of trust, and it is not
one a high school student can hold. Everything _below_ that line you can and should own —
and this guide is written to push as much as possible below it.

> **The most common way this stalls:** you ask the wrong mentor and a week disappears.
> It cuts both ways — **Expo and Supabase are Mr. Cooke's** and he is the only one who
> can move them, while **Apple is Mr. Poole's** and Mr. Cooke has no access to it at
> all. Check the tag before you ask.

---

## The Target End State

| Service         | Account Holder / Owner | Tara & Brianna    | Other students |
| --------------- | ---------------------- | ----------------- | -------------- |
| Apple Developer | ✅ Mr. Poole (already) | **App Manager**   | Developer      |
| Expo / EAS      | 🟠 Mr. Poole (Owner)   | **Admin**         | Developer      |
| Supabase        | 🟠 Mr. Poole (Owner)   | **Administrator** | Developer      |

**Why Tara and Brianna stop where they do:**

- **Apple — App Manager, not Admin.** App Manager can do everything that matters day to
  day: edit app metadata, upload builds, manage TestFlight, submit for review, add other
  testers. It cannot touch **Agreements, Tax, and Banking**, and it cannot change who is
  on the team. That's the right line. ([Apple's role reference](https://developer.apple.com/help/app-store-connect/reference/role-permissions/))
- **Expo — Admin.** Admin covers everything including credentials and builds. Owner is
  reserved because Owner can _delete the account_. ([Expo account types](https://docs.expo.dev/accounts/account-types/))
- **Supabase — Administrator.** Full access to the database and project settings.
  Administrator specifically **cannot** transfer the project out of the organization, add
  new Owners, or change org settings — which is exactly the safety margin you want on a
  database holding a season of data. ([Supabase access control](https://supabase.com/docs/guides/platform/access-control))

---

# Part 1: Apple — already done, just add the students

**Nothing to transfer.** The Apple Developer Program account is already a Falkon Robotics
organization account, with Mr. Poole as the legal account holder. Skip straight to giving
the students access.

> **Apple is Mr. Poole's alone.** Unlike Expo and Supabase, Mr. Cooke has no role on this
> account, so every step in this Part goes through Mr. Poole. Asking the wrong mentor
> here costs a week — and this is the one Part where that mistake is easy to make,
> because he is the right person to ask everywhere else.

## 1.1 Add the students

🟢 **STUDENT** + 🟠 **MR. POOLE.** Students supply the Apple IDs; **only Mr. Poole** can
send the invitations.

App Store Connect → **Users and Access** → **+**

| Person         | Role            | Can they access Certificates, Identifiers & Profiles? |
| -------------- | --------------- | ----------------------------------------------------- |
| Tara           | **App Manager** | No — Admin only                                       |
| Brianna        | **App Manager** | No — Admin only                                       |
| Other students | **Developer**   | Yes, for builds                                       |

🟢 **STUDENT — do this before you're invited:** each of you needs an Apple ID with
**two-factor authentication enabled**. Set it up now at <https://appleid.apple.com>.
Apple will refuse the invitation without it, and this is the single most common thing
that stalls the process.

> **Heads up on that table:** as App Manager, Tara and Brianna can submit builds and
> manage TestFlight, but **cannot create signing certificates**. In practice EAS manages
> credentials for us, so this rarely comes up — but when it does, you'll need an Admin.
> If it turns out to block you regularly, that's a real argument for Admin and worth
> raising with Mr. Poole rather than working around.

## 1.2 Clean up the credentials file

🟢 **STUDENT.**

`Frontend/credentials.json` is committed to git and points at an App Store Connect API
key on a former student's Mac:

```json
"appStoreConnectApiKeyPath": "/Users/chriskantchev/Downloads/AuthKey_7T79S3LASR.p8"
```

That path hasn't existed on any machine we build from for a year, and the file contains
account identifiers that shouldn't be in git at all. Regenerate it for the current team
and **untrack it**. See item 5 in
[`SUGGESTED_IMPROVEMENTS_FOR_2027.md`](./SUGGESTED_IMPROVEMENTS_FOR_2027.md).

---

# Part 2: Expo / EAS

The easiest of the three, and the one students can drive almost entirely.

## 2.1 Convert the personal account to an organization

🔵 **MR. COOKE — one click, but it is his account.**

Expo supports converting a personal account into an organization directly, and
[their docs confirm](https://docs.expo.dev/accounts/account-types/) that app updates,
notifications, stored credentials, access tokens, webhooks and EAS subscriptions all
keep working through it.

1. Sign in at <https://expo.dev>
2. **User settings** → find **"Convert your account into an organization"**
3. Confirm

This is much better than creating a new org and transferring projects, because it keeps
the `owner: "bcooke"` slug working and doesn't disturb the existing EAS credentials.

> **Decide the name before you click.** The account slug becomes the organization slug
> and it goes in `Frontend/app.json` as `"owner"`. Something like `falkon-robotics` or
> `frc589`. Whatever you pick, the app.json edit in step 2.4 has to match it exactly.

## 2.2 Make Mr. Poole the Owner

🟣 **BOTH MENTORS.** Mr. Cooke invites; Mr. Poole accepts.

Organization settings → **Members** → invite Mr. Poole → set role to **Owner**.
Mr. Cooke stays as **Admin**.

## 2.3 Add the students

🟡 **STUDENT + MENTOR.**

Organization settings → **Members** → **Invite**:

| Person         | Role          | What it gets them                                                   |
| -------------- | ------------- | ------------------------------------------------------------------- |
| Tara           | **Admin**     | Account settings, user permissions, access tokens, everything below |
| Brianna        | **Admin**     | Same                                                                |
| Other students | **Developer** | Create projects, run builds, publish updates, manage credentials    |

**Developer is enough to run a build.** Most of the team never needs more than that.

## 2.4 Update `app.json` and verify

🟢 **STUDENT — this one is all yours.**

Once the org slug is final:

1. Edit `Frontend/app.json` and change `"owner": "bcooke"` to the new org slug.
2. While you're in there, note that the repo has **two** `app.json` files with **two
   different EAS project IDs**. The one in `Frontend/` is the real one. The root one is
   a leftover and should be deleted — item 12 in
   [`SUGGESTED_IMPROVEMENTS_FOR_2027.md`](./SUGGESTED_IMPROVEMENTS_FOR_2027.md).
3. Verify from a clean checkout:

```bash
cd Frontend
npx eas whoami                    # should show the new organization
npx eas build --platform android --profile preview
```

**A `preview` build, not `production`.** You want to confirm the credentials survived
the conversion without incrementing the production version number or touching the store
listing. If the preview build succeeds, the migration worked.

> ⚠️ `Frontend/eas.json` has `"requireCommit": true`, so commit your `app.json` change
> before building or EAS will refuse to start.

---

# Part 3: Supabase

Where the season's data lives. Move carefully.

## 3.1 Create the organization

🔵 **MR. COOKE** — a Supabase project transfer must be initiated by an Owner of the
_source_ organization, so this starts with him and cannot be delegated.

1. Sign in at <https://supabase.com/dashboard>
2. Create a new organization named **Falkon Robotics 589**
3. Note which plan it's on — see the warning in 3.2

## 3.2 Check the blockers before you touch anything

🟢 **STUDENT — do this investigation and report back.**

[Supabase blocks a project transfer](https://supabase.com/docs/guides/platform/project-transfer)
if any of these are true. Go and check each one on project `zrgralboiwmbunmsrehz`:

- [ ] An active **GitHub integration** (disconnect, transfer, reconnect)
- [ ] Configured **log drains**
- [ ] Project-scoped roles (Team/Enterprise plans only — doesn't apply to us on Free)

> ⚠️ **The free-tier trap.** A free Supabase organization can hold only **two** free
> projects. If the destination org is already at its limit the transfer fails. And
> moving _onto_ a Free plan can cause 1–2 minutes of downtime and may drop paid
> features. Confirm the destination org has room **before** starting.

## 3.3 Transfer the project

🔵 **MR. COOKE.** Requires Owner on the source organization.

1. Mr. Poole and the students are added to the new organization first (step 3.4), so
   nobody loses access mid-transfer.
2. Project → **Settings** → **General** → **Transfer project**
3. Select **Falkon Robotics 589**, confirm.

> **Good news for the codebase:** a transfer _moves_ the project rather than recreating
> it, so the project reference (`zrgralboiwmbunmsrehz`), the API URL, and the keys all
> stay the same. Nothing in `Frontend/.env` needs to change and no app rebuild is
> required.
>
> **This is only true for a transfer.** If we ever have to create a fresh project and
> migrate the data instead, the reference changes — and there is hardcoded project-ref
> string in `Pregame.tsx:440` and `Post.tsx:67` that will silently log users out.
> Fix that regardless of which path we take. Item 11 in
> [`SUGGESTED_IMPROVEMENTS_FOR_2027.md`](./SUGGESTED_IMPROVEMENTS_FOR_2027.md).

## 3.4 Add everyone to the organization

🟡 **STUDENT + MENTOR.**

Organization → **Team** → **Invite**:

| Person         | Role              | What they can't do                                                        |
| -------------- | ----------------- | ------------------------------------------------------------------------- |
| Mr. Poole      | **Owner**         | —                                                                         |
| Mr. Cooke      | **Owner**         | —                                                                         |
| Tara           | **Administrator** | Change org settings, transfer the project out, add new Owners             |
| Brianna        | **Administrator** | Same                                                                      |
| Other students | **Developer**     | Change any project settings (read-only on org, content access on project) |

Administrator is genuinely powerful — full access to the database, the schema, RLS
policies, and edge functions. The three things it can't do are the three things that
could lose the project entirely.

## 3.5 Take a real backup first

🟡 **STUDENT + MENTOR.** Mentor supplies the secret key; student runs the command.

Before any transfer, get a complete copy of the data off the platform.

We have **already exported the anon-readable tables** to `TestData/2026/` — 1,594
scouting reports, 249 team records, and more. What's missing is the three RLS-protected
tables (`profiles`, `comments`, `point_wagers`), which need the project's secret key:

```bash
cd TestData
SUPABASE_SECRET_KEY=sb_secret_... node export_supabase.mjs
```

🔵 **MR. COOKE:** get the secret key from
Supabase → Project Settings → API Keys → `service_role` / secret. **Paste it into the
terminal, not into a file, not into chat, and not into a commit.**

For a true point-in-time backup including schema, roles and triggers — which the REST
export does _not_ capture — also run a full dump:

```bash
npx supabase db dump --db-url "postgresql://postgres:[PASSWORD]@db.zrgralboiwmbunmsrehz.supabase.co:5432/postgres" -f backup_2026.sql
```

🔵 **MR. COOKE:** the database password is under Project Settings → Database. Keep `backup_2026.sql`
**out of the repo** — it contains auth data.

## 3.6 Rotate the keys afterward

🟠 **MR. POOLE**, once he holds the project — rotating a key he does not control is not
much of a handover.

Once the transfer is complete and everyone is added, rotate the **secret / service_role
key** — it has been in a personal account's dashboard for a year. Rotating it does not
affect the app, which only uses the publishable key.

While you're there, this is a good moment to review the RLS policies. We noticed during
the audit that the `place_wager` RPC trusts a payout multiplier calculated on the phone
(item 35) — worth a look.

---

# Part 4: Verify It All Works

🟢 **STUDENT — the whole checklist is yours.** Do not skip this. A migration that
looks fine in three dashboards and fails at the first competition is worse than no
migration.

**Expo / EAS**

- [ ] `npx eas whoami` shows the new organization
- [ ] A `preview` build completes from a clean checkout
- [ ] Tara and Brianna can each start a build from their own accounts

**Supabase**

- [ ] The project appears under Falkon Robotics 589
- [ ] `Frontend/.env` is unchanged and the app still logs in
- [ ] A scout account can still submit a match report end to end
- [ ] Tara and Brianna can open the SQL editor and read `scouting_reports`
- [ ] A Developer-role student can read data but **cannot** change project settings
      _(actually try it — confirm the limit is real)_

**Apple** — access only; nothing moved, so nothing should have broken

- [ ] Tara and Brianna appear under Users and Access as **App Manager**
- [ ] Both can open the app record and see TestFlight
- [ ] Both can upload a build

**The real test**

- [ ] A student, with no mentor touching a keyboard, ships a build to TestFlight.

That last one is the point of this whole document. If it works, we're done.

---

## Timeline

**Everything below is done and tested before November.** Not "started" — tested, with a
student having shipped a build.

Because Apple is already an organization account, the four-to-six-week wait that usually
dominates a migration like this **does not apply**. What is left is two account moves of
roughly an hour each, plus invitations. The only reason this takes weeks rather than an
afternoon is scheduling two mentors.

| When            | What                                                            | Who                    |
| --------------- | --------------------------------------------------------------- | ---------------------- |
| **Week 1**      | Two-factor auth on every student Apple ID                       | 🟢 Students            |
| **Week 1**      | Part 1 — invite the students to the Apple team                  | 🟠 Mr. Poole           |
| **Week 1–2**    | Part 2 — Expo. About an hour.                                   | 🔵 Mr. Cooke → 🟣 both |
| **Week 1–2**    | Part 3 — Supabase. About an hour.                               | 🔵 Mr. Cooke → 🟣 both |
| **Week 2**      | Add all students to Expo and Supabase                           | 🟡 Both                |
| **Weeks 3–4**   | Part 4 verification, ending with a student-run TestFlight build | 🟢 Students            |

**Do Expo and Supabase in the first fortnight.** They are fast, low-risk, and where
students actually work day to day. Neither depends on anything outside the team — no
vendor review, no waiting on Apple, no paperwork.

> **Why before November, not before kickoff.** These accounts gate every build and every
> schema change. If they are still moving in January, the team is learning a new game
> _and_ chasing account access in the same six weeks, and a build problem during that
> window has no clear owner. Get it boring before the season needs it.
>
> With Apple already done there is no good reason for this to slip. The blocker is
> calendar time with two mentors, not process — so book it.

---

## If Something Goes Wrong

| Symptom                                             | Likely cause                                                                          | What to do                                                                                                                                           |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| EAS build fails right after the Expo conversion     | `owner` in `app.json` doesn't match the new org slug                                  | Fix `app.json`, commit (`requireCommit` is on), rebuild                                                                                              |
| App can't reach Supabase after the transfer         | Should not happen on a transfer — the ref is preserved                                | Check `Frontend/.env` against Project Settings → API. If the ref genuinely changed, the project was recreated, not transferred — now item 11 matters |
| Supabase transfer button is greyed out              | GitHub integration, log drains, or the destination org is at its 2-project free limit | Work through the 3.2 checklist                                                                                                                       |
| A student can't accept an Apple invitation          | Two-factor authentication not enabled on their Apple ID                               | Enable 2FA at <https://appleid.apple.com>, resend                                                                                                    |

**When you're stuck:** write down exactly what you clicked, what you expected, and what
happened, then ask. That's a better bug report than most professionals file, and it's
the same skill that got this app shipped.

---

## Sources

- [Apple — App Store Connect role permissions](https://developer.apple.com/help/app-store-connect/reference/role-permissions/)
- [Apple — Apple Developer Program roles](https://developer.apple.com/help/account/access/roles/)
- [Expo — Account types and member roles](https://docs.expo.dev/accounts/account-types/)
- [Expo — App transfers](https://docs.expo.dev/distribution/app-transfers/)
- [Supabase — Project transfers](https://supabase.com/docs/guides/platform/project-transfer)
- [Supabase — Access control](https://supabase.com/docs/guides/platform/access-control)
