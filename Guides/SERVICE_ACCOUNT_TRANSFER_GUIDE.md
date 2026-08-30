# Service Account Transfer Guide

## Moving Apple, Expo, and Supabase to Falkon Robotics

**Written:** August 30, 2026
**Target: complete and tested before November 2026.** These accounts gate every build
and every database change. Until they move, next season's development has a single
point of failure, and Apple's side alone can take four to six weeks of waiting on other
people. Starting in December is starting too late.

---

## Why We're Doing This

Right now, three of the services the scouting app depends on are registered under
Mr. Cooke's **personal** accounts:

| Service | Currently owned by | Evidence in the repo |
|---|---|---|
| **Apple Developer Program** | Mr. Cooke, personal | `Frontend/credentials.json` — Team ID `KS5MKX7Y59` |
| **Expo / EAS** | `bcooke` personal account | `Frontend/app.json` — `"owner": "bcooke"` |
| **Supabase** | Mr. Cooke, personal | project `zrgralboiwmbunmsrehz` |

(Google Play and GitHub are already under team-controlled accounts and are **not** part
of this migration.)

This has worked, but it has three problems:

1. **The bus factor is one.** If Mr. Cooke is unavailable the week before a
   competition, nobody can ship a build.
2. **Students can't learn the whole pipeline.** You built the app but you have never
   pushed it to a store, because you can't get to the account.
3. **It ends when he does.** Personal accounts don't graduate with the team. A
   Falkon Robotics organization account does.

By the end of this guide, **Mr. Poole** (Head Mentor) is the legal account holder on
each service, **Tara** and **Brianna** hold the highest student-appropriate role on
each, and the rest of the team can do everything short of signing contracts.

---

## Who Does What

Every step in this guide is tagged. Read the tag before you start — some steps will
simply not work for you, and that is by design, not a bug.

The two mentors are **not** interchangeable here, and treating them as one role is how
these migrations stall. They own different halves:

| Tag | Who | Why it has to be them |
|---|---|---|
| 🟢 **STUDENT** | Tara, Brianna, any team member | Do these yourselves |
| 🟡 **STUDENT + MENTOR** | Student drives, a mentor clicks | Needs an admin-only button |
| 🔵 **MR. COOKE** | Outgoing account holder | These accounts are *his*. Only the current owner can convert, invite, or initiate a transfer out. Nobody can do these on his behalf. |
| 🟠 **MR. POOLE** | Incoming account holder, legal signatory | Signs the distribution agreement, is named on the legal entity, owns the payment method. Apple requires an authorized representative of the organization — that is him, not Mr. Cooke and not a student. |
| 🟣 **BOTH MENTORS** | A handoff | One hands over, the other accepts. Neither half works alone; get them in the same room or on the same call. |

**Why students stop where they do, honestly:** the account holder is the person legally
responsible for the account. That is a legal role, not a measure of trust, and it is not
one a high school student can hold. Everything *below* that line you can and should own —
and this guide is written to push as much as possible below it.

> **The most common way this stalls:** a step needs Mr. Cooke, someone asks Mr. Poole,
> and a week disappears. Check the tag before you ask.

---

## The Target End State

| Service | Account Holder / Owner | Tara & Brianna | Other students |
|---|---|---|---|
| Apple Developer | 🔴 Mr. Poole (Account Holder)<br>Mr. Cooke (Admin) | **App Manager** | Developer |
| Expo / EAS | 🔴 Mr. Poole (Owner)<br>Mr. Cooke (Admin) | **Admin** | Developer |
| Supabase | 🔴 Mr. Poole (Owner)<br>Mr. Cooke (Owner) | **Administrator** | Developer |

**Why Tara and Brianna stop where they do:**

- **Apple — App Manager, not Admin.** App Manager can do everything that matters day
  to day: edit app metadata, upload builds, manage TestFlight, submit for review, add
  other testers. It cannot touch **Agreements, Tax, and Banking**, and it cannot change
  who is on the team. That's the right line. ([Apple's role reference](https://developer.apple.com/help/app-store-connect/reference/role-permissions/))
- **Expo — Admin.** Admin covers everything including credentials and builds. Owner is
  reserved because Owner can *delete the account*. ([Expo account types](https://docs.expo.dev/accounts/account-types/))
- **Supabase — Administrator.** Full access to the database and project settings.
  Administrator specifically **cannot** transfer the project out of the organization,
  add new Owners, or change org settings — which is exactly the safety margin you want
  on a database holding a season of data. ([Supabase access control](https://supabase.com/docs/guides/platform/access-control))

---

## Before You Start: One Decision Only Mentors Can Make

🟠 **MR. POOLE — do this first, everything else waits on it.**

He will be the named representative, so this is his call to make and his signature
behind it. 🟢 **Students:** you can do the legwork — look up whether an entity already
has a D-U-N-S number and hand him the answer.

Apple requires an **organization** account to be a real legal entity with a
**D-U-N-S Number**. Team 589 needs to answer: *which legal entity is Falkon Robotics?*

Usually one of:

1. **The school / district** (Crescenta Valley High School, Glendale USD) — likely
   already has a D-U-N-S Number, but district IT and business office must approve, and
   they may want to hold the account themselves.
2. **A team booster club / 501(c)(3)**, if 589 has one — cleanest option if it exists,
   since the entity outlives any individual.
3. **Neither yet** — then the entity has to be established first, which is a
   months-long process and changes the plan (see the fallback below).

Look up whether an entity already has a number at
<https://www.dnb.com/duns-number/lookup.html>. Requesting a new one is free and takes
up to 30 days.

> **If there is no eligible legal entity:** stop and read [Part 1B](#part-1b-fallback-if-there-is-no-legal-entity)
> before doing anything else. The Expo and Supabase migrations (Parts 2 and 3) do not
> depend on this and can proceed regardless — **do those first** while the Apple
> question is being resolved.

---

# Part 1: Apple Developer Program

This is the hardest of the three and the one with the most one-way doors. Read the
whole part before starting any of it.

## 1.1 Choose the path

There are two ways to get the app under a Falkon Robotics Apple account:

| | **Path A — Convert the existing account** | **Path B — New org account + app transfer** |
|---|---|---|
| What happens | Mr. Cooke's Individual account becomes an Organization account | A fresh Organization account is created; the app is transferred into it |
| App Store listing | Untouched | Untouched — ratings, reviews, URL all preserved |
| Cost | No extra fee | A second $99/yr membership until the old one lapses |
| Account Holder ends up as | Mr. Cooke (transfer to Mr. Poole afterwards) | Mr. Poole from day one |
| Main risk | Apple can reject the conversion request | App transfer has a checklist of blockers |
| Time | 2–4 weeks | 2–4 weeks, plus transfer time |

**Recommendation: Path A.** Apple explicitly supports converting an Individual
membership to an Organization, it avoids paying for two memberships, and it avoids the
app-transfer blocker list entirely. Path B is the fallback if Apple declines the
conversion.

## 1.2 Path A — Convert Individual to Organization

🔵 **MR. COOKE.** It is his Apple account, so only he can request the conversion.

Apple does not expose this as a button. You have to ask.

1. Sign in at <https://developer.apple.com/account>
2. Left menu → **Contact Us**
3. Choose **Membership and Account** → **Program Enrollment**
4. Request conversion from Individual to Organization, and include:
   - Organization legal name **and entity type** (e.g. "…, a California 501(c)(3)")
   - **D-U-N-S Number**
   - Legal address
   - Name and title of the CEO / Director / authorized representative
   - Your Apple Developer Team ID: **`KS5MKX7Y59`**

**What happens next:** Apple typically phones the number on the account within a few
days to two weeks to verify. Then they email a form for additional organization
details. Answer promptly — the request can stall out if they don't hear back.

> ⚠️ **Do not let the membership lapse during this process.** An expired membership
> pulls the app from the App Store. Check the renewal date before you start.

🟢 **STUDENT:** you can genuinely help here. Draft the request text, gather the entity
details, and put a reminder on the team calendar to check the status weekly. Mr. Cooke
sends it and takes the call.

## 1.3 Path B — New organization account and app transfer

🟠 **MR. POOLE** enrolls the new account; 🔵 **MR. COOKE** initiates the app transfer out of the old one. Only if Path A is declined.

1. Mr. Poole enrolls a **new Organization** account at
   <https://developer.apple.com/programs/enroll/> using the D-U-N-S Number. $99/yr.
2. Wait for approval (Apple verifies the entity — this can take weeks).
3. Then transfer the app. **Check the blockers first** —
   [Apple's app transfer criteria](https://www.developer.apple.com/help/app-store-connect/transfer-an-app/overview-of-app-transfer):

| Requirement | Our status |
|---|---|
| App has at least one version released on the App Store | ✅ v2.1.1 is live |
| Uses Sign in with Apple? *(would block the transfer)* | ✅ **No** — we checked `FalkonScouting.entitlements`; only `aps-environment` is present |
| TestFlight beta testing turned off for all beta versions | ⚠️ **Must do before transferring** |
| Xcode Cloud removed | ✅ Not used — we build with EAS |
| Both accounts have accepted all current agreements | ⚠️ Check both |
| Neither account in a pending/changing state | ⚠️ Don't run this at the same time as Path A |

4. In App Store Connect: **Apps → Falkon Scouting → App Information → Additional
   Information → Transfer App**. Mr. Cooke initiates; Mr. Poole accepts using the new
   account's Apple ID and Team ID.

> ⚠️ **This one will bite us:** APNs push certificates and keys **do not transfer**.
> They must be regenerated on the receiving team. We have 45 registered push tokens and
> the scouting-shift notification feature depends on them. Budget time to regenerate the
> APNs key and re-run an EAS build, and **test a real push notification** before you
> call the transfer done.

## 1.4 Hand the Account Holder role to Mr. Poole

🟣 **BOTH MENTORS.** After the account is an Organization (either path). Mr. Cooke transfers the role; Mr. Poole must accept it.

The Account Holder is the only person who can sign agreements, renew the membership,
and approve banking changes — and there is exactly one per account. Moving it to the
Head Mentor is the whole point of this exercise.

1. Mr. Poole accepts an invitation to the team as **Admin** first.
2. Mr. Cooke: App Store Connect → **Users and Access** → **Account Holder** →
   transfer to Mr. Poole.
3. Mr. Poole accepts. Mr. Cooke remains as **Admin**.
4. Mr. Poole reviews **Agreements, Tax, and Banking** and re-accepts anything pending.

## 1.5 Add the students

🟡 **STUDENT + MENTOR.** Students supply the Apple IDs; a mentor clicks Invite.

App Store Connect → **Users and Access** → **+**

| Person | Role | Can they access Certificates, Identifiers & Profiles? |
|---|---|---|
| Tara | **App Manager** | No — Admin only |
| Brianna | **App Manager** | No — Admin only |
| Other students | **Developer** | Yes, for builds |

🟢 **STUDENT — before you're invited:** each of you needs an Apple ID with
**two-factor authentication enabled**. Do that now at <https://appleid.apple.com>;
Apple will refuse the invitation without it.

> **Heads up on that table:** as App Manager, Tara and Brianna can submit builds and
> manage TestFlight, but **cannot create signing certificates**. In practice EAS manages
> credentials for us, so this rarely comes up — but when it does, you'll need an Admin.
> If it turns out to block you regularly, that's a real argument for Admin and worth
> raising with Mr. Poole rather than working around.

## 1.6 Clean up the credentials file

🟢 **STUDENT.**

`Frontend/credentials.json` is committed to git and points at an App Store Connect API
key on a former student's Mac:

```json
"appStoreConnectApiKeyPath": "/Users/chriskantchev/Downloads/AuthKey_7T79S3LASR.p8"
```

That path hasn't existed on any machine we build from for a year, and the file contains
account identifiers that shouldn't be in git at all. Once the account move is done, this
file needs to be regenerated for the new team and **untracked**. See item 5 in
[`SUGGESTED_IMPROVEMENTS_FOR_2027.md`](./Good _for_2027_Seeason/SUGGESTED_IMPROVEMENTS_FOR_2027.md).

---

## Part 1B: Fallback if there is no legal entity

🟠 **MR. POOLE — a real decision, not a workaround.**

If 589 has no eligible legal entity and can't get one before the season, an Apple
Organization account is not available. Options, least to most disruptive:

1. **Keep the Individual account for 2027** and do Parts 2 and 3 anyway. Expo and
   Supabase — which is where students actually work day to day — still move to team
   ownership. Revisit Apple in the offseason.
2. **Ask the school district** to hold the account and add mentors as Admins. Slow, but
   it is the most durable answer and it survives every mentor.
3. **Start the 501(c)(3) process** for a booster organization. Months, and worth doing
   for reasons far beyond this app.

Do **not** transfer the Individual account to a student's personal Apple ID. It puts a
minor's name on a legal agreement, and it recreates the same problem one graduation
later.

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

| Person | Role | What it gets them |
|---|---|---|
| Tara | **Admin** | Account settings, user permissions, access tokens, everything below |
| Brianna | **Admin** | Same |
| Other students | **Developer** | Create projects, run builds, publish updates, manage credentials |

**Developer is enough to run a build.** Most of the team never needs more than that.

## 2.4 Update `app.json` and verify

🟢 **STUDENT — this one is all yours.**

Once the org slug is final:

1. Edit `Frontend/app.json` and change `"owner": "bcooke"` to the new org slug.
2. While you're in there, note that the repo has **two** `app.json` files with **two
   different EAS project IDs**. The one in `Frontend/` is the real one. The root one is
   a leftover and should be deleted — item 12 in
   [`SUGGESTED_IMPROVEMENTS_FOR_2027.md`](./Good _for_2027_Seeason/SUGGESTED_IMPROVEMENTS_FOR_2027.md).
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
*source* organization, so this starts with him and cannot be delegated.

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
> moving *onto* a Free plan can cause 1–2 minutes of downtime and may drop paid
> features. Confirm the destination org has room **before** starting.

## 3.3 Transfer the project

🔵 **MR. COOKE.** Requires Owner on the source organization.

1. Mr. Poole and the students are added to the new organization first (step 3.4), so
   nobody loses access mid-transfer.
2. Project → **Settings** → **General** → **Transfer project**
3. Select **Falkon Robotics 589**, confirm.

> **Good news for the codebase:** a transfer *moves* the project rather than recreating
> it, so the project reference (`zrgralboiwmbunmsrehz`), the API URL, and the keys all
> stay the same. Nothing in `Frontend/.env` needs to change and no app rebuild is
> required.
>
> **This is only true for a transfer.** If we ever have to create a fresh project and
> migrate the data instead, the reference changes — and there is hardcoded project-ref
> string in `Pregame.tsx:440` and `Post.tsx:67` that will silently log users out.
> Fix that regardless of which path we take. Item 11 in
> [`SUGGESTED_IMPROVEMENTS_FOR_2027.md`](./Good _for_2027_Seeason/SUGGESTED_IMPROVEMENTS_FOR_2027.md).

## 3.4 Add everyone to the organization

🟡 **STUDENT + MENTOR.**

Organization → **Team** → **Invite**:

| Person | Role | What they can't do |
|---|---|---|
| Mr. Poole | **Owner** | — |
| Mr. Cooke | **Owner** | — |
| Tara | **Administrator** | Change org settings, transfer the project out, add new Owners |
| Brianna | **Administrator** | Same |
| Other students | **Developer** | Change any project settings (read-only on org, content access on project) |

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
export does *not* capture — also run a full dump:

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
      *(actually try it — confirm the limit is real)*

**Apple**
- [ ] Mr. Poole shows as Account Holder
- [ ] Tara and Brianna appear as App Manager and can see the app
- [ ] TestFlight still lists existing testers
- [ ] **A push notification actually arrives on a real phone** — this is the one most
      likely to break, especially if you went down Path B and had to regenerate the
      APNs key

**The real test**
- [ ] A student, with no mentor touching a keyboard, ships a build to TestFlight.

That last one is the point of this whole document. If it works, we're done.

---

## Timeline

**Everything below is done and tested before November.** Not "started" — tested, with a
student having shipped a build.

| When | What | Who |
|---|---|---|
| **Week 1** | Answer the legal-entity / D-U-N-S question. Nothing Apple can start until this lands. | 🟠 Mr. Poole |
| **Week 1** | Two-factor auth on every student Apple ID | 🟢 Students |
| **Week 1–2** | Part 2 — Expo. About an hour. | 🔵 Mr. Cooke → 🟣 both |
| **Week 1–2** | Part 3 — Supabase. About an hour. | 🔵 Mr. Cooke → 🟣 both |
| **Week 2** | Part 1 — send the Apple conversion request | 🔵 Mr. Cooke |
| **Weeks 2–6** | Chase Apple weekly. They phone, then email a form, and go quiet if nobody replies. | 🟢 Students chase |
| **On approval** | Hand the Account Holder role to Mr. Poole | 🟣 Both mentors |
| **Then** | Add all students to all three services | 🟡 Both |
| **Before November** | Part 4 verification, ending with a student-run TestFlight build | 🟢 Students |

**Do Expo and Supabase in the first fortnight.** They are fast, low-risk, where students
actually work, and — critically — **they do not depend on the Apple answer**. Do not let
them queue behind the slow one.

**Apple is the long pole and it is mostly waiting.** Four to six weeks is normal, and
almost all of it is Apple's verification calls and forms rather than anyone's effort.
That is exactly why it starts in week 2 and not in December: the calendar cost is fixed
whether you start early or late, so start early.

> **Why before November, not before kickoff.** These accounts gate every build and every
> schema change. If they are still moving in January, the team is trying to learn a new
> game *and* chase a D-U-N-S number in the same six weeks, and a build problem during
> that window has no clear owner. Get it boring before the season needs it.

---

## If Something Goes Wrong

| Symptom | Likely cause | What to do |
|---|---|---|
| EAS build fails right after the Expo conversion | `owner` in `app.json` doesn't match the new org slug | Fix `app.json`, commit (`requireCommit` is on), rebuild |
| App can't reach Supabase after the transfer | Should not happen on a transfer — the ref is preserved | Check `Frontend/.env` against Project Settings → API. If the ref genuinely changed, the project was recreated, not transferred — now item 11 matters |
| Supabase transfer button is greyed out | GitHub integration, log drains, or the destination org is at its 2-project free limit | Work through the 3.2 checklist |
| Apple conversion request goes quiet | Apple emailed a form and is waiting on us | Check the Account Holder's email including spam; reply through **Contact Us** |
| Push notifications stop after an Apple app transfer | APNs keys don't transfer | Generate a new APNs key on the receiving team, rebuild, test on a real device |
| A student can't accept an Apple invitation | Two-factor authentication not enabled on their Apple ID | Enable 2FA at <https://appleid.apple.com>, resend |

**When you're stuck:** write down exactly what you clicked, what you expected, and what
happened, then ask. That's a better bug report than most professionals file, and it's
the same skill that got this app shipped.

---

## Sources

- [Apple — App Store Connect role permissions](https://developer.apple.com/help/app-store-connect/reference/role-permissions/)
- [Apple — Apple Developer Program roles](https://developer.apple.com/help/account/access/roles/)
- [Apple — Overview of app transfer](https://www.developer.apple.com/help/app-store-connect/transfer-an-app/overview-of-app-transfer)
- [Expo — Account types and member roles](https://docs.expo.dev/accounts/account-types/)
- [Expo — App transfers](https://docs.expo.dev/distribution/app-transfers/)
- [Supabase — Project transfers](https://supabase.com/docs/guides/platform/project-transfer)
- [Supabase — Access control](https://supabase.com/docs/guides/platform/access-control)
- [D&B — D-U-N-S Number lookup](https://www.dnb.com/duns-number/lookup.html)
