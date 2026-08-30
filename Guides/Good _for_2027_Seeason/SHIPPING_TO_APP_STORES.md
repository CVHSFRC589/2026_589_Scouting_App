# Shipping to the App Stores

**Replaces:** `APPLE_APP_STORE_GUIDE.md`, `GOOGLE_PLAY_STORE_GUIDE.md`,
`PREPARE_FOR_APP_STORES_GUIDE.md`, `TESTFLIGHT_TO_APP_STORE_GUIDE.md`

Four guides, ~4,000 lines, written while figuring this out for the first time. This is
what's left once you know how it goes.

**Start six weeks before your first event.** Not four. Apple review is usually a day or
two, but the *first* submission of a season surfaces problems that take a week to
resolve, and every one of them is administrative rather than technical.

---

## The Shape of It

```
  code  ──▶  EAS Build  ──▶  TestFlight / Internal Testing  ──▶  Store review  ──▶  live
             (cloud)          (your team, minutes)              (Apple/Google)
```

You almost never build locally. EAS builds in the cloud, which means you don't need a
Mac to ship to iOS.

---

## One-Time Setup

Do this once per team, not once per season. If the accounts have moved to Falkon
Robotics ownership, see [`../SERVICE_ACCOUNT_TRANSFER_GUIDE.md`](../SERVICE_ACCOUNT_TRANSFER_GUIDE.md).

| Thing | Cost | Notes |
|---|---|---|
| Apple Developer Program | $99/year | **Renew it.** An expired membership pulls the app from the store. |
| Google Play Console | $25 once | |
| Expo account | Free tier is enough | |

**Apple requires two-factor auth on every Apple ID on the team.** Set it up before you
need it.

---

## Before You Build Anything

### `app.json` — the fields that matter

```jsonc
{
  "expo": {
    "name": "Falkon Scouting",
    "version": "3.0.0",              // what humans see
    "ios": {
      "bundleIdentifier": "com.falkonrobotics.scouting.rebuild",  // NEVER change
      "buildNumber": "1",            // must increase every upload
      "infoPlist": {
        "NSCameraUsageDescription": "Camera access is required to take robot photos.",
        "ITSAppUsesNonExemptEncryption": false
      }
    },
    "android": {
      "package": "com.falkonrobotics.scouting.rebuild",           // NEVER change
      "versionCode": 52              // integer, must increase every upload
    }
  }
}
```

> **The bundle ID and package name are permanent.** Once an app is published under them,
> changing either creates a *different app* — new listing, zero reviews, users must
> reinstall. Choose once, live with it.

**Every upload needs a higher `buildNumber` / `versionCode` than the last**, even for a
rejected build. `"autoIncrement": true` in `eas.json` handles this; know that it's what
that setting does.

### Permission strings are not boilerplate

Apple rejects vague ones. Say what you use it for and why:

- ❌ "This app needs camera access"
- ✅ "Camera access is required to take and upload robot photos to scouting reports."

### Store assets

| Asset | Requirement |
|---|---|
| App icon | 1024×1024 PNG, **no transparency, no rounded corners** — the OS adds those |
| iPhone screenshots | 6.7" required; others derive from it |
| Android screenshots | 2–8, phone sizes |
| Feature graphic (Play) | 1024×500 |
| Description | Plain English about what it does |
| Privacy policy URL | **Required by both stores.** Must be a live, public page. |

**The privacy policy blocks more first submissions than any code problem.** It needs to
exist at a real URL before you submit, and it must honestly describe what you collect —
which for this app is email, a username, a team number, and scouting data. Write it in
December.

---

## Building

```bash
cd Frontend
npx eas build --platform android --profile preview      # internal APK, fast
npx eas build --platform ios     --profile production   # for TestFlight
npx eas build --platform all     --profile production
```

**`eas.json` profiles:**

| Profile | For |
|---|---|
| `development` | Dev client, debugging |
| `preview` | Internal APK you can sideload — **use this to check things work** |
| `production` | Store submission |

Builds take 10–30 minutes. EAS emails you.

> `"requireCommit": true` in `eas.json` means EAS refuses to build with uncommitted
> changes. That is a feature: it guarantees every build corresponds to a commit you can
> go back to.

**First iOS build asks about credentials — let EAS manage them.** Hand-managing
certificates and provisioning profiles is a genuine time sink with no upside for a team
this size.

---

## Testing Before the Store

Never submit a build nobody has run.

### TestFlight (iOS)

```bash
npx eas submit --platform ios --latest
```

- Processing takes 5–15 minutes
- **Internal testers** (up to 100, must be on your App Store Connect team) get it
  immediately, no review
- **External testers** require a review, usually a day

### Internal Testing (Android)

```bash
npx eas submit --platform android --latest
```

Upload to the **internal testing** track. Testers get it in minutes via an opt-in link.

### What to actually test

- [ ] Sign up, then sign in as a brand-new user
- [ ] Submit a match report end to end
- [ ] Submit a pit report **with photos**
- [ ] Every stats screen renders with **no data** and with **lots of data**
- [ ] Push notifications, **on a real phone** (never works in a simulator)
- [ ] Bad network: turn wifi off mid-submission and watch what happens
- [ ] A phone that has never had the app installed

---

## Submitting for Review

### Apple

App Store Connect → your app → **+ Version** → fill in what changed → select the build →
**Submit for Review**.

**Answer the review questions carefully:**
- **Export compliance:** the app uses only standard HTTPS →
  `ITSAppUsesNonExemptEncryption: false` handles it
- **Sign in required?** Yes → **you must supply a working demo account.** Reviewers will
  reject an app they cannot get into. Keep a permanent `appreview@` account with a
  password that does not change, and note which competition to select.
- **Content rights:** you're displaying FRC team numbers and public TBA data

Review is typically 24–48 hours.

### Google

Play Console → **Production** → create a release → promote your tested build → roll out.

Google's first review is slower — **up to a week for a new app** — and they require a
signed Data Safety declaration. Budget for it.

---

## Rejections You Should Expect

| Rejection | Fix |
|---|---|
| "We could not sign in" | Provide a working demo account in the review notes |
| "Privacy policy URL not reachable" | Must be public, live, and not behind a login |
| Vague permission string | Rewrite it to say what the feature does |
| "App is for a limited audience" | Explain that it's a public FRC scouting tool anyone at an event can use |
| Missing/incorrect screenshots | Regenerate at the exact required size |
| Crash on launch | Almost always a missing env var in the production build |

**A rejection is a message, not a verdict.** Read what it actually says, fix that thing,
reply in Resolution Center, resubmit. Most are resolved in one round.

---

## Updating Mid-Season

You will need to ship a fix during competition season. Two paths:

| | **EAS Update (OTA)** | **New build** |
|---|---|---|
| Speed | Minutes | Hours + review |
| Works for | JS/TS changes only | Anything |
| Needed for | — | `app.json`, native modules, SDK changes, new permissions |

```bash
npx eas update --branch production --message "Fix leaderboard sort"
```

**OTA updates are the difference between fixing a bug on Friday night and shipping it
after the event.** Set them up in December, before you need them.

They cannot change native code. If you touched `app.json`, added a library with a native
component, or upgraded the SDK, you need a full build.

---

## Competition Season Rules

1. **Freeze the week before an event.** No SDK upgrades, no dependency changes, no key
   rotations.
2. **Never rotate a key that's compiled into the app** during a competition — it breaks
   every installed copy until a new build ships.
3. **Keep the last good build installable.** Note the build number that worked.
4. **Test the OTA path before you need it**, on a real phone, at least once.
5. **Have two people who can ship.** One person with the credentials is a single point
   of failure at 7am on a Saturday.

---

## Season Checklist

**December**
- [ ] Apple membership renewed and not expiring mid-season
- [ ] Everyone who ships has account access and 2FA
- [ ] SDK upgraded, and a real build verified
- [ ] Privacy policy live at a public URL
- [ ] OTA updates configured and tested

**January**
- [ ] Version bumped in `app.json`
- [ ] New screenshots with the new game's UI
- [ ] Store description updated

**Six weeks out**
- [ ] Production build on TestFlight and Internal Testing
- [ ] Full test checklist passed by someone who didn't write the code
- [ ] Submitted for review

**Two weeks out**
- [ ] Live on both stores
- [ ] Installed on every scouting device
- [ ] A student — not a mentor — has shipped a build start to finish
