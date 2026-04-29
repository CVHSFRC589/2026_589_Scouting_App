# From TestFlight to the App Store: Going Live

This guide walks you through the process of promoting a working TestFlight build into a fully public App Store release. By the end, anyone in the world with an iPhone will be able to search for "Falkon Scouting" in the App Store, install it, and use it.

**Before you start:** You should already have:

- [ ] A working TestFlight build that internal testers have used successfully
- [ ] Finished `PREPARE_FOR_APP_STORES_GUIDE.md` and `APPLE_APP_STORE_GUIDE.md` through Step 10 (TestFlight Beta Testing)
- [ ] No known crashes or major bugs in the current TestFlight build
- [ ] An active Apple Developer Program membership

This guide overlaps a little with Step 11 of `APPLE_APP_STORE_GUIDE.md`, but goes deeper into the things that matter once you're actually ready to go public: release strategy, handling rejection, phased rollout, and post-launch monitoring.

---

## Table of Contents

### Part 1: Understanding What Changes
1. [TestFlight vs App Store: What's Actually Different](#1-testflight-vs-app-store-whats-actually-different)
2. [The Shape of the Review Process](#2-the-shape-of-the-review-process)
3. [The Pre-Launch Readiness Check](#3-the-pre-launch-readiness-check)

### Part 2: Preparing the Submission (Student Steps)
4. [Lock Down the Build You Want to Ship](#4-lock-down-the-build-you-want-to-ship)
5. [Complete the App Store Listing Metadata](#5-complete-the-app-store-listing-metadata)
6. [Write a Great "What's New" Section](#6-write-a-great-whats-new-section)
7. [Prepare the Demo Account for Apple Reviewers](#7-prepare-the-demo-account-for-apple-reviewers)
8. [Choose Your Release Strategy](#8-choose-your-release-strategy)

### Part 3: Submission (With Mr. Poole)
9. [With Mr. Poole: Select the Build and Fill Review Info](#9-with-mr-poole-select-the-build-and-fill-review-info)
10. [With Mr. Poole: Submit for Review](#10-with-mr-poole-submit-for-review)

### Part 4: Review, Release, and After
11. [What to Do While Waiting for Review](#11-what-to-do-while-waiting-for-review)
12. [If You Get Rejected](#12-if-you-get-rejected)
13. [Releasing the App](#13-releasing-the-app)
14. [Post-Launch Checklist](#14-post-launch-checklist)
15. [Troubleshooting](#15-troubleshooting)
16. [Summary Checklist](#16-summary-checklist)

---

# Part 1: Understanding What Changes

## 1. TestFlight vs App Store: What's Actually Different

TestFlight and the App Store are both ways of distributing your iOS app, but they target different audiences and have very different rules. Understanding these differences will help you avoid mistakes during submission.

### Who Can Install It?

| | TestFlight | App Store |
|---|---|---|
| **Audience** | Testers you invite (up to 10,000 external) | Anyone in the world |
| **Installation** | Through TestFlight app with invite code | Through the regular App Store |
| **Duration** | Builds expire after 90 days | No expiration |
| **App visibility** | Private — testers must be invited | Publicly searchable |

### Review Requirements

| | TestFlight (Internal) | TestFlight (External) | App Store |
|---|---|---|---|
| **Review required?** | No | Yes — "TestFlight Review" | Yes — full App Store Review |
| **Review depth** | N/A | Quick check (~24 hours) | Thorough (~24-48 hours, sometimes longer) |
| **What they test** | N/A | Basic functionality, no crashes | Everything — guidelines compliance, functionality, metadata accuracy |
| **Rejection rate** | N/A | Very low | Higher, especially for first submission |

### The Big Takeaway

The jump from TestFlight to App Store is **the jump from a private beta with friendly testers to a public release reviewed by Apple employees who have never used your app**. The reviewer may be tired, may only spend 10 minutes on your app, and may not know anything about FRC or robotics. Your app needs to work immediately, show meaningful content, and be self-explanatory.

This framing matters because it changes what you focus on:

- In TestFlight, you focus on **does it work?**
- In App Store review, you focus on **does it work even for a total stranger who has never heard of FRC?**

---

## 2. The Shape of the Review Process

Here's what actually happens when you submit for App Store review, in order:

```
You click "Submit"
      │
      ▼
┌──────────────────────────┐
│ 1. Waiting for Review     │   A few hours to 1-2 days
│    (in Apple's queue)     │
└──────────────────────────┘
      │
      ▼
┌──────────────────────────┐
│ 2. In Review              │   Typically 1-4 hours
│    (human reviewer        │   (the actual review is fast —
│     looking at your app)  │    most of the wait is in the queue)
└──────────────────────────┘
      │
      ▼
     / \
    /   \
   /     \
  ▼       ▼
APPROVED  REJECTED
  │         │
  │         └──► Resolution Center email
  │              Fix the issue and resubmit
  │              (often reviewed faster on resubmit)
  │
  ▼
┌──────────────────────────┐
│ 3a. Pending Developer     │   If you chose "Manual Release":
│     Release               │   waits until you click "Release"
└──────────────────────────┘
      │
      ▼
┌──────────────────────────┐
│ 3b. Ready for Distribution│   Live on the App Store!
│                           │   Can take a few hours to propagate
└──────────────────────────┘
```

### Why the Queue Takes So Long

The "Waiting for Review" stage is where most of the time goes — up to 48 hours. Once a reviewer actually picks up your app, the review itself is usually quick (a few hours). So if you've been waiting 36 hours and still see "Waiting for Review," don't panic — that's normal.

### How Many Humans Look at It?

Typically one reviewer. They follow a checklist based on the [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/). If anything on the checklist fails, they reject the app and send you a rejection notice through the Resolution Center.

Each re-submission is a **new review** — different reviewer, fresh eyes. This is why sometimes the same app gets accepted on the second try even though "nothing changed." (But plan for consistency — don't rely on this.)

---

## 3. The Pre-Launch Readiness Check

Before you even start the submission, go through this checklist. If you can't tick every box, fix that first. Submitting too early is how teams waste 2-week review cycles.

### Code Readiness

- [ ] TestFlight build has been used by at least 3 team members for at least a week
- [ ] No known crash bugs in the current build
- [ ] No console errors or warnings visible when running the app locally
- [ ] Login/signup works with a brand-new account (not just existing test accounts)
- [ ] Every major feature tested: leaderboard, match scouting, pit scouting, photo capture, logout
- [ ] No `console.log` statements left in production code
- [ ] No hardcoded debug flags, mock data, or placeholder text

### Content Readiness

- [ ] Every screen shows real, meaningful data OR a clear empty state ("No matches scouted yet")
- [ ] No "Lorem ipsum", "TODO", "FIXME", or `undefined` text visible anywhere
- [ ] All icons, images, and splash screens are final — no placeholders
- [ ] Privacy policy is hosted at a public URL and loads correctly

### Store Listing Readiness

- [ ] App name is finalized (and available — Apple rejects duplicate names)
- [ ] 3+ screenshots ready for iPhone 6.7" (required size)
- [ ] App description is complete (short + full)
- [ ] Keywords chosen (under 100 characters)
- [ ] Subtitle chosen (under 30 characters)
- [ ] Support URL chosen and verified to load
- [ ] Category chosen (Utilities or Education for a scouting app)

### Account Readiness

- [ ] Apple Developer Program membership active and paid through at least 2 months out
- [ ] Demo account created in Supabase for the Apple reviewer
- [ ] Bundle ID in `app.json` matches what's registered in Apple's Developer portal
- [ ] `ascAppId` in `eas.json` matches the app created in App Store Connect

If **any** of these are missing, stop and fix them. Going through a rejected review cycle wastes days — fixing it now takes minutes.

---

# Part 2: Preparing the Submission (Student Steps)

These steps can all be done by students without needing Mr. Poole. Get them done first, then schedule time with him for the final submission.

---

## 4. Lock Down the Build You Want to Ship

### Pick the Right Build

In App Store Connect, go to your app and click the **TestFlight** tab. You'll see a list of all the builds you've uploaded. Each one has a build number like `1.0.0 (7)` — the number in parentheses is the build number, and it goes up every time you push.

**Which build should you ship?** The answer is almost always: **the latest build that's been tested.** NOT the latest build, but the latest **tested** build. If you pushed build 8 this morning and nobody has actually tested it, don't ship build 8 — ship build 7.

Write down the exact build number you plan to submit:

```
Build to ship: 1.0.0 (___)
Last tested on: ___/___/___
Tested by: _________________________________________
```

### Do NOT Push New Builds While Review Is Pending

Once you submit for review, resist the urge to keep developing on the `main` branch and pushing new TestFlight builds. Here's why:

- If you push a new build, it can change the "latest" build in App Store Connect
- The reviewer may end up looking at a build you didn't intend to submit
- If a bug gets fixed in a new build while the old one is being reviewed, Apple may still approve the old (broken) build

**Best practice**: After submitting for review, pause development pushes until you get the approval or rejection notice. If you must keep developing, do it on a separate git branch.

### Bump the Version Number (If This Is an Update, Not First Release)

If this is your first App Store release, the version is `1.0.0` and you don't need to do anything. Skip to Step 5.

If this is an update to an already-published app, you MUST bump the `version` field in `app.json` before building:

```json
{
  "expo": {
    "version": "1.0.1",
    ...
  }
}
```

Apple requires every App Store submission to have a higher version than the previous one. Semantic versioning:

- **1.0.0 → 1.0.1**: Bug fix (patch)
- **1.0.0 → 1.1.0**: New feature (minor)
- **1.0.0 → 2.0.0**: Major change, new season (major)

> **Note**: The `buildNumber` is auto-incremented by EAS (because `autoIncrement: true` is set in `eas.json`). You only need to manage the `version` manually.

Build and submit normally — see the update process in `APPLE_APP_STORE_GUIDE.md` Step 10.6.

---

## 5. Complete the App Store Listing Metadata

In App Store Connect, go to your app and click the **App Store** tab (not TestFlight). You'll see a section labeled with your version number (e.g., "iOS App 1.0"). This is what public users will see when they look at your app in the App Store.

Fill in every field. Missing fields are the most common reason Apple sends the app back before it even reaches review.

### Screenshots

Apple requires at least one screenshot per device size. For a first release without iPad support:

| Device | Resolution | Required? |
|--------|-----------|-----------|
| **iPhone 6.9"** (iPhone 16 Pro Max) | 1320 x 2868 | Yes |
| **iPhone 6.5"** (iPhone XS Max) | 1242 x 2688 | Required if 6.9" not uploaded |
| **iPhone 5.5"** (iPhone 8 Plus) | 1242 x 2208 | Optional but recommended |
| **iPad Pro 13"** | 2064 x 2752 | Only if `supportsTablet: true` |

**Pro tip**: You can upload iPhone 6.9" screenshots and Apple will use those for all smaller sizes automatically. You don't have to upload every size individually.

### Screenshot Ordering

The **first screenshot** is the most important — it's what shows up in App Store search results. Pick the one that most clearly communicates what your app does. For Falkon Scouting, this should probably be the leaderboard or a match scouting screen.

Recommended order:

1. **Leaderboard / home screen** — shows the app's main purpose at a glance
2. **Match scouting in progress** — shows what users will spend most of their time doing
3. **Robot data / team detail page** — shows depth of information
4. **Pit scouting with a robot photo** — shows visual richness
5. **Login screen** — usually last; it's less interesting than the functional screens

### Promotional Text vs Description vs Keywords

These three fields are easy to confuse. Here's what each one does:

| Field | Length | Visibility | Can Update Without New Version? |
|-------|--------|-----------|-------------------------------|
| **Promotional Text** | 170 chars | Top of listing, above description | **Yes** — change anytime |
| **Description** | 4000 chars | Main body of listing | No — requires new version submission |
| **Keywords** | 100 chars | Hidden, used for search | No — requires new version submission |

**Strategy**: Put your "what's happening right now" message in **Promotional Text** (e.g., "Ready for the 2026 championship season!"). Put the permanent, general description in **Description**. Put search terms in **Keywords**.

### Description: What to Actually Write

Your description should answer three questions in the first 3 lines (because that's all people see without tapping "more"):

1. What is this app?
2. Who is it for?
3. What can you do with it?

**Example opening for Falkon Scouting:**

```
Falkon Scouting is a match scouting app built by and for FRC teams.
Record robot performance data during FIRST Robotics Competition matches,
take photos of robots in the pits, and analyze team performance to
help with alliance selection.

FEATURES:
- Match scouting with autonomous, teleop, and endgame tracking
- Pit scouting with robot photo capture
- Team leaderboards and performance rankings
- Match schedule integration from The Blue Alliance
- Real-time data sync across all scouts on your team

BUILT FOR FRC:
Whether you're a rookie team scouting for the first time or a veteran
team with a full scouting strategy, Falkon Scouting gives you the data
you need to make smart alliance picks. Used by Team 589 Falkon Robotics
and designed to be simple enough for first-time scouts to learn in minutes.
```

Use short paragraphs. Bullet lists with clear headers (FEATURES, BUILT FOR FRC, etc.). No marketing jargon like "revolutionary" or "cutting-edge" — Apple reviewers see that as a red flag.

### App Icon

The app icon is pulled automatically from your build (from the `icon` field in `app.json`). You should see it displayed in the listing. **Verify it looks correct**:

- [ ] No transparency (iOS icons must be solid)
- [ ] No rounded corners baked in (iOS applies the rounded corners automatically — if you pre-round them, they'll look weird)
- [ ] Clear and readable at small sizes (look at it at ~60x60 pixels — can you still tell what it is?)

---

## 6. Write a Great "What's New" Section

The **What's New in This Version** field shows up when users check for updates. For a first release, it can be simple:

```
Initial release of Falkon Scouting — FRC match scouting app
for Team 589. Record match data, scout robots in the pits,
and analyze team performance.
```

For **updates**, write something specific enough that users know why they should care:

**Bad:**
```
Bug fixes and improvements.
```

**Better:**
```
- Fixed a crash on the Leaderboard when teams had no match data
- Improved photo upload speed in pit scouting
- Added support for the new 2026 game's endgame scoring
- Various minor UI improvements
```

**Why it matters**: Apple reviewers read this. If "What's New" says "Bug fixes and improvements" and the app is *mostly unchanged*, they'll approve quickly. But if you added major features without describing them, they may poke around more and find issues. Being specific also helps your real users decide whether to update.

---

## 7. Prepare the Demo Account for Apple Reviewers

This is **the single most common cause of rejection**: the reviewer can't log in, so they reject the app with "Guideline 2.1 - Information Needed" or similar.

### Create a Dedicated Reviewer Account

Do NOT give the reviewer a real student's login. Create a dedicated account in Supabase:

1. Sign up in the app normally with a special email: `appreview@589scouting.example.com` (or similar)
2. Pick a simple password that's easy to type: `AppleReview2026!`
3. Log in with this account at least once in the app to make sure it works
4. Submit some sample scouting data with this account so the reviewer sees real content when they log in

### Write Clear Reviewer Notes

In App Store Connect, when filling in review info, the **Notes** field is where you help the reviewer understand your app. Reviewers for a scouting app are usually NOT robotics people. Explain the context.

**Template:**

```
ABOUT THIS APP:
Falkon Scouting is used by FRC (FIRST Robotics Competition) Team 589
to record data about robots during robotics competitions. FRC is a
high school robotics league where teams build 125-pound robots and
compete in a new game each year. Scouts watch matches and record
what each robot does so teams can pick good alliance partners.

DEMO ACCOUNT:
Email: appreview@589scouting.example.com
Password: AppleReview2026!

WHAT YOU CAN TEST:
1. Log in with the demo account.
2. The home screen shows a leaderboard of teams ranked by performance.
3. Tap any team to see detailed information about their robot.
4. The "Scout" tab lets you record data about a match. You can fill
   in sample data and submit it.
5. The "Pit Scout" feature lets you take a photo of a robot and
   record hardware details. Photo access requires camera permission,
   which the app will request.

NOTES ABOUT EMPTY SCREENS:
This app is used during active FRC competitions. If no competition
is active, some screens may show limited data. The demo account has
sample data pre-loaded so you can see all features working.

CONTACT:
Mr. Poole - [mentor email] - [phone]
Team 589 Falkon Robotics, [school name]
```

### Verify the Account Before Submitting

**Actually log in with the demo account on your phone before submitting.** If the reviewer tries and it fails, you'll be rejected.

- [ ] Logged in from a brand-new device / a device where you're not already logged in
- [ ] Saw sample data in the leaderboard
- [ ] Opened a team and saw details
- [ ] Opened a match scouting flow and was able to submit
- [ ] Took a photo in pit scouting (camera permission prompt appeared)
- [ ] Logged out successfully

---

## 8. Choose Your Release Strategy

When Apple approves your app, they'll ask: how do you want to release it? You have three options.

### Option A: Automatic Release (Recommended for First Release)

> "Automatically release this version"

As soon as Apple approves, the app goes live immediately. You don't have to do anything.

**Pros:**
- Zero effort after approval
- App is live as quickly as possible

**Cons:**
- You can't coordinate the launch with a specific date
- If approval comes at 2 AM, the app goes live at 2 AM

### Option B: Manual Release (Recommended If You Want Control)

> "Manually release this version"

Apple approves the app but doesn't publish it. You click a "Release" button in App Store Connect when you're ready.

**Pros:**
- You control exactly when it goes live
- You can coordinate with a team announcement, a competition, etc.
- Gives you a final chance to double-check everything before it's public

**Cons:**
- Requires you to remember to click "Release"
- App sits in "Pending Developer Release" state until you act

**For your first release, this is the better choice.** You want to be awake and watching when the app goes live.

### Option C: Scheduled Release

> "Automatically release after a specific date"

Apple approves the app and holds it until a specific date/time you pick.

**Pros:**
- Good for coordinating launches (e.g., "release at competition on 2026-03-15")
- No manual action needed at launch time

**Cons:**
- If Apple approves late (after your scheduled date), it releases immediately
- Can't change the date after approval

### Phased Release: A Separate Feature

**Phased release** is different from the above — it's an option that gradually rolls out *updates* (not first releases) to users over 7 days. Apple's phased release schedule:

| Day | Percentage of Users Who Receive the Update |
|-----|--------------------------------------------|
| Day 1 | 1% |
| Day 2 | 2% |
| Day 3 | 5% |
| Day 4 | 10% |
| Day 5 | 20% |
| Day 6 | 50% |
| Day 7 | 100% |

**When to use phased release:**
- You're pushing an update with significant changes
- You want to catch crash bugs before they hit all users
- You have some anxiety about the release (which is healthy!)

**When NOT to use phased release:**
- It's your first release (phased release only applies to updates)
- You're fixing a critical bug that ALL users need immediately

Phased release can be paused or sped up at any time in App Store Connect. You can also turn it off and release to 100% immediately if you need to.

---

# Part 3: Submission (With Mr. Poole)

These steps require Mr. Poole because they involve clicking the "Submit for Review" button on his Apple Developer account.

---

## 9. With Mr. Poole: Select the Build and Fill Review Info

Sit down together at a computer. You'll drive, Mr. Poole will enter credentials when needed.

### Step 1: Log In to App Store Connect

Mr. Poole enters his Apple ID and password at [appstoreconnect.apple.com](https://appstoreconnect.apple.com). He'll get a 2FA prompt on his trusted device.

### Step 2: Navigate to Your App's Version Page

1. Click **My Apps** in the top nav
2. Click on your app ("Falkon Scouting")
3. You're now on the App Store tab — this is your listing
4. In the left sidebar, you should see your current version (e.g., "iOS App 1.0")

### Step 3: Select the Build

Scroll down to the **Build** section on the version page. It might be empty or it might show an old build.

1. Click the **+** button (or "Select a build")
2. A modal appears showing all TestFlight builds
3. Find the build you wrote down in Section 4 — the **tested** build, not necessarily the latest
4. Click it and confirm

The selected build's icon should now appear in the Build section.

### Step 4: Confirm All Metadata Is Present

Scroll through the entire version page. Every section should have a green checkmark or be filled in. If anything is missing, Apple will NOT let you submit. Common things that get missed:

- [ ] Age Rating questionnaire (must click "Edit" and answer all questions)
- [ ] App Privacy details (must have declared data collection)
- [ ] Copyright field (usually "© 2026 CVHS Falkon Robotics")
- [ ] Routing App Coverage File (N/A for our app, leave blank)
- [ ] Trade Representative Contact Information (required in some regions — fill with Mr. Poole's info)

### Step 5: Fill in App Review Information

Scroll to the **App Review Information** section:

- **Sign-in required**: Check Yes
- **User name**: `appreview@589scouting.example.com` (or whatever demo email you created)
- **Password**: `AppleReview2026!` (or whatever demo password you set)
- **First name**: Mr. Poole's first name
- **Last name**: Mr. Poole's last name
- **Phone number**: Mr. Poole's phone
- **Email**: Mr. Poole's email
- **Notes**: Paste the reviewer notes you wrote in Section 7

### Step 6: Confirm Release Strategy

At the top of the version page, find the **Version Release** section. Select the strategy you chose in Section 8 (recommend Manual for first release).

### Step 7: Confirm Export Compliance

If you added `ITSAppUsesNonExemptEncryption: false` to `app.json`, this should already be set. If not, you'll be prompted during submission.

---

## 10. With Mr. Poole: Submit for Review

Here's the moment of truth.

### Step 1: Save the Version Page

Click **Save** (top right). This saves all the metadata changes. If any required fields are missing, App Store Connect will show red error messages pointing at them — fix those before proceeding.

### Step 2: Click "Add for Review"

In the top right of the version page, there's a blue button. It might say **Add for Review** or **Submit for Review** depending on your workflow.

Click it.

### Step 3: Answer Final Compliance Questions

A modal appears with a few final questions:

- **Export Compliance**: If you set `ITSAppUsesNonExemptEncryption: false`, it may skip this. Otherwise, select "Yes, my app uses encryption" and "Yes, my app qualifies for exemption" (see `APPLE_APP_STORE_GUIDE.md` Step 5 for details).
- **Content Rights**: "My app does not contain third-party content"
- **Advertising Identifier (IDFA)**: "No, my app does not use the Advertising Identifier"

### Step 4: Click Submit

Final click: **Submit**.

The status on the version page changes to **"Waiting for Review"**. You'll also get a confirmation email at Mr. Poole's Apple ID address.

### What You Just Did

Your build is now in Apple's review queue. You've handed control over to Apple. There's nothing more to do until you hear back.

Typical timeline:

| Stage | Duration |
|-------|----------|
| Waiting for Review | 4-48 hours (median ~24h) |
| In Review | 1-4 hours |
| Decision | Immediate after review |

---

# Part 4: Review, Release, and After

## 11. What to Do While Waiting for Review

Reviews typically take 24-48 hours. Don't obsessively refresh App Store Connect — use the time wisely.

### DO During the Wait

- **Rest.** You've been pushing hard. Take a breath.
- **Prepare the launch announcement.** Draft a message for team parents, school staff, or other FRC teams.
- **Document the process.** Write down what you learned so future team members benefit.
- **Monitor the demo account.** Make sure it doesn't get accidentally deleted or disabled.
- **Keep the Supabase backend running.** If the database goes down while Apple tests, you'll be rejected for "crashes" even though it's an infrastructure issue.

### DO NOT During the Wait

- **Do not push new TestFlight builds** (you'll confuse which build gets reviewed).
- **Do not change the demo account password** (the reviewer has the old one).
- **Do not delete or modify app listing metadata** (can trigger re-review).
- **Do not panic if it takes more than 24 hours.** 48 hours is completely normal.

### How You'll Be Notified

You'll get an email from Apple at Mr. Poole's Apple ID email when the review completes. The email says either:

- "Your app has been approved" → proceed to Section 13
- "Your app has been rejected" → proceed to Section 12

You can also check the status in App Store Connect at any time.

---

## 12. If You Get Rejected

First: **this is normal.** About 40% of first submissions get rejected for at least one issue. Rejection isn't failure — it's part of the process.

### Step 1: Read the Rejection Carefully

Apple rejections arrive through the **Resolution Center** in App Store Connect. Click the notification or go to your app → **App Store** tab → look for a red banner.

The rejection will reference a specific guideline number like "Guideline 2.1" or "Guideline 4.3". Each guideline has a specific meaning. Apple usually includes:

- Which guideline you violated
- What they saw that triggered the rejection
- What they expect to be fixed
- Sometimes: screenshots of the problem

### Step 2: Understand the Most Common Rejections

| Guideline | What It Means | Common Cause for Scouting Apps |
|-----------|--------------|-------------------------------|
| **2.1** | Information needed | Reviewer couldn't test your app (bad demo credentials, broken backend) |
| **2.3.3** | Accurate screenshots | Screenshots show features that aren't in the app |
| **4.0** | Design | App feels unpolished, confusing, or broken |
| **4.3** | Spam / minimal functionality | "This app is too simple" — common for niche apps; needs clear value prop |
| **5.1.1** | Privacy | You're collecting data without a privacy policy or consent |
| **5.1.1(v)** | Account deletion | You have accounts but no in-app way to delete one |

### Step 3: Write a Response

In the Resolution Center, you can reply to Apple. This is useful for:

- **Clarifying context** ("This is a scouting app used at robotics competitions — we've updated the description to make this clearer")
- **Pointing out that you fixed the issue** ("We've updated the demo credentials, please re-test")
- **Asking for clarification** ("Can you tell us which specific screen showed the bug?")

Keep it polite and concise. Reviewers read hundreds of responses — they appreciate clear communication.

### Step 4: Fix and Resubmit

Depending on the rejection, you may need to:

| If rejection is about... | You need to... |
|--------------------------|----------------|
| Metadata (description, screenshots) | Just update the text/images, no new build required. Submit for review again. |
| Demo account | Verify/fix the demo account, update reviewer notes. No new build required. |
| A bug in the app | Fix the code, push a new TestFlight build, select it in App Store Connect, submit again. |
| Missing privacy policy / data declaration | Update the App Privacy section in App Store Connect. No new build required. |

### Step 5: Resubmit

Click **Submit for Review** again. Resubmissions usually get reviewed faster than first submissions (sometimes same-day). The new reviewer will see your previous rejection and your fix, so be clear about what changed.

### When to Request an Expedited Review

Don't request one for a typical rejection cycle. Request one only when:

- You've been rejected 2+ times and are in a time crunch (FRC regional competition is in 3 days)
- You're fixing a critical bug affecting live users (only relevant for update releases, not first releases)
- You found a legitimate emergency

Apple allows requests through [developer.apple.com/contact/app-store/](https://developer.apple.com/contact/app-store/).

---

## 13. Releasing the App

You got approved! Congratulations. Now the final step.

### If You Chose Automatic Release

The app is already live (or will be within a few hours). Skip to Section 14.

### If You Chose Manual Release

The app status is **"Pending Developer Release"**. You're in control.

1. Log in to [appstoreconnect.apple.com](https://appstoreconnect.apple.com)
2. Go to your app → **App Store** tab
3. Find the blue **Release This Version** button
4. Click it
5. Confirm

The status changes to **"Ready for Distribution"** and the app begins propagating to all App Store regions.

### How Long Until It's Actually Live?

| Stage | Typical Duration |
|-------|------------------|
| Clicking "Release" | Instant |
| App appears in App Store search | 1-4 hours |
| App fully propagated to all regions | Up to 24 hours |

During the propagation window, the app may appear for some users but not others. If you search for the app and don't see it, wait an hour and try again.

### Verify the Release

Once propagated:

1. On your iPhone, open the **App Store**
2. Search for "Falkon Scouting"
3. Verify the app appears
4. Tap it and check that the listing looks correct
5. Tap **Get** / **Install** and verify the app downloads
6. Open the app and verify it runs

---

## 14. Post-Launch Checklist

The first 48 hours after launch are the most important for catching issues.

### First 24 Hours

- [ ] Monitor App Store Connect > **Analytics** for crash reports
- [ ] Check Supabase dashboard for error spikes
- [ ] Verify first real users can sign up and log in
- [ ] Check the App Store listing one more time for any visible issues
- [ ] Respond to any early reviews (even 1-star reviews — especially 1-star reviews)

### First Week

- [ ] Schedule a team meeting to debrief the launch process
- [ ] Document any pain points for future launches
- [ ] Review the first week's crash logs and prioritize fixes
- [ ] Plan the first update (within 2-4 weeks usually)

### Ongoing Maintenance

- [ ] Set calendar reminder for Apple Developer Program renewal (1 year from enrollment)
- [ ] Set calendar reminder for Distribution Certificate expiration (1 year from first build)
- [ ] Plan a regular release cadence (monthly? per-competition?)
- [ ] Keep the demo account active — Apple re-reviews for updates

### When to Push Your First Update

Don't rush into an update just to push something. Push an update when:

- You have a confirmed fix for a bug affecting users
- You have a meaningful new feature
- Supabase or Expo releases a security update you need
- The 2026 game season brings new scouting requirements

For the update process itself, see `APPLE_APP_STORE_GUIDE.md` Section 12.

---

## 15. Troubleshooting

### "Submit for Review" Button Is Grayed Out

**Cause**: Some required field on the version page is missing or invalid.

**Fix**: Scroll through the entire page and look for red error messages next to fields. The error usually says what's missing (e.g., "Screenshot required for iPhone 6.7\"" or "Privacy Policy URL must be a valid URL").

### Build Doesn't Appear in the "Select a Build" Modal

**Cause**: The build is still processing, has a "Missing Compliance" warning, or was pulled from TestFlight.

**Fix**:
1. Go to the **TestFlight** tab
2. Find the build
3. If status is "Processing" — wait 15-30 min
4. If status is "Missing Compliance" — click it and answer the export compliance question (or add `ITSAppUsesNonExemptEncryption: false` to `app.json` and build a new version)
5. If status is "Invalid Binary" — the build is unusable, create a new one

### "Cannot Submit: Version Already In Review"

**Cause**: A previous version of this app is still in review.

**Fix**: You can only have one version in review at a time. Either:
- Wait for the previous review to complete
- In App Store Connect, click **Remove This Version From Review** (only works if it's still in "Waiting for Review" status)

### App Was Approved But Not Appearing in Search

**Cause**: Propagation delay or cached search results.

**Fix**:
1. Wait 24 hours
2. Try searching from a different iPhone / different Apple ID
3. Search for the exact app name (not keywords)
4. Try the direct App Store URL: `https://apps.apple.com/app/id[YOUR_ASC_APP_ID]`
5. If still not appearing after 48 hours, contact [Apple Developer Support](https://developer.apple.com/contact/)

### First User Reports a Crash

**Cause**: A bug that didn't show up in TestFlight testing.

**Fix**:
1. Check App Store Connect > **Crashes** for crash logs
2. Identify the pattern (specific device model? iOS version?)
3. Reproduce locally if possible
4. Fix in code
5. Push a new TestFlight build
6. Test
7. Submit as an update

If the crash is severe (affecting most users), consider requesting an expedited review when you submit the fix.

### Rejected for Guideline 4.3 (Spam / Minimal Functionality)

**Cause**: This is a common rejection for niche apps like FRC scouting tools. Apple's reviewers may not understand why a specialized app exists.

**Fix**:
1. Don't argue — explain
2. In your Resolution Center reply, emphasize the specific audience ("used by FRC robotics teams during competitions")
3. Update the app description to be clearer about the purpose
4. Submit more screenshots showing distinct features
5. Sometimes helpful: update reviewer notes to explain what FRC is

Team 589 is NOT the only FRC team with a scouting app — you can reference similar publicly-available apps in your response to establish that this is a legitimate category.

---

## 16. Summary Checklist

Use this master checklist to track progress from "working TestFlight build" to "live on the App Store."

### Part 1: Pre-Launch Readiness (Section 3)

- [ ] TestFlight build tested by team for at least a week
- [ ] No known crashes
- [ ] Demo account created in Supabase
- [ ] Privacy policy URL live and loads correctly
- [ ] Bundle ID matches everywhere
- [ ] Apple Developer Program active

### Part 2: Submission Prep (Sections 4-8, Student Steps)

- [ ] Build to ship identified (build number written down)
- [ ] Version number bumped in `app.json` (if this is an update)
- [ ] Screenshots uploaded (iPhone 6.7" or 6.9")
- [ ] Description written (under 4000 chars)
- [ ] Keywords written (under 100 chars)
- [ ] Subtitle written (under 30 chars)
- [ ] Promotional text written (under 170 chars)
- [ ] "What's New" text written
- [ ] App icon verified (no transparency, no baked-in rounded corners)
- [ ] Demo account credentials prepared and tested
- [ ] Reviewer notes written with FRC context
- [ ] Release strategy chosen (Manual / Automatic / Scheduled)

### Part 3: Submission (Sections 9-10, With Mr. Poole)

- [ ] Signed in to App Store Connect as Mr. Poole
- [ ] Correct build selected on version page
- [ ] All metadata fields filled (no red error messages)
- [ ] App Review Information filled (demo credentials, contact info, notes)
- [ ] Version Release setting chosen
- [ ] Export Compliance answered
- [ ] Content Rights answered
- [ ] IDFA answered (No)
- [ ] **Submit for Review** clicked
- [ ] Status changed to "Waiting for Review"

### Part 4: Waiting and Release (Sections 11-13)

- [ ] Email notification received from Apple
- [ ] If rejected: rejection reason read, issue fixed, resubmitted
- [ ] If approved: **Release This Version** clicked (if manual release)
- [ ] Status changed to "Ready for Distribution"
- [ ] App verified live via App Store search (within 24 hours)
- [ ] App installed from App Store on a real iPhone
- [ ] First launch verified working

### Part 5: Post-Launch (Section 14)

- [ ] First 24 hours: crash reports monitored
- [ ] First week: any reviews responded to
- [ ] Calendar reminders set for cert/membership renewal
- [ ] Launch debriefed with team
- [ ] First update planned

---

## Quick Reference: Key Screens in App Store Connect

| What You Want | Where to Find It |
|--------------|------------------|
| Upload a new build | Happens automatically via `eas submit` |
| See all TestFlight builds | App > **TestFlight** tab |
| Edit the public listing | App > **App Store** tab > version number in sidebar |
| Submit for review | Top right of version page, blue button |
| View rejection details | App > **App Store** tab > red banner / Resolution Center |
| Release a held build | App > **App Store** tab > "Release This Version" button |
| See crash reports | App > **Analytics** or **TestFlight** > Crashes |
| Respond to reviews | App > **Ratings and Reviews** |
| View download metrics | App > **Analytics** > App Analytics |

---

## Quick Reference: Review Status Meanings

| Status | What It Means | What You Do |
|--------|--------------|-------------|
| **Prepare for Submission** | You're still editing metadata | Fill in missing fields |
| **Waiting for Review** | In Apple's queue | Wait — do not push new builds |
| **In Review** | Reviewer is looking at it | Wait — usually 1-4 hours |
| **Pending Developer Release** | Approved, held for manual release | Click "Release This Version" |
| **Ready for Distribution** | Live on App Store | Verify and celebrate |
| **Developer Removed from Sale** | You pulled it from sale | Only if you need to |
| **Rejected** | Apple found issues | Read Resolution Center, fix, resubmit |
| **Metadata Rejected** | Just the listing needs fixing | Update text/screenshots, resubmit (no new build) |

---

*For the full TestFlight beta testing workflow, see `APPLE_APP_STORE_GUIDE.md` Section 10.*
*For build creation and signing setup, see `APPLE_APP_STORE_GUIDE.md` Sections 4-8.*
*For Android publication, see `GOOGLE_PLAY_STORE_GUIDE.md`.*

*Questions? Talk to Mr. Poole or check the other guides in the `/Guides` folder.*
