# Google Play Store Publishing Guide

This guide walks you through publishing the Falkon Scouting app to the Google Play Store. It is divided into three parts: steps students can do independently, steps that require Mr. Poole's Google Play Developer account, and ongoing maintenance after publication.

> **Before starting this guide**, complete everything in `PREPARE_FOR_APP_STORES_GUIDE.md`. That guide covers app icons, app name, package identifier, screenshots, descriptions, privacy policy, debug cleanup, and environment variables. All of those must be done first — this guide assumes they are finished.

---

## Table of Contents

### Part 1: Student Steps (No Account Needed)
1. [Prerequisites](#1-prerequisites)
2. [Understanding the Android Build Process](#2-understanding-the-android-build-process)
3. [Configure eas.json for Android Production](#3-configure-easjson-for-android-production)
4. [Create the Production Build](#4-create-the-production-build)
5. [Test the Production Build](#5-test-the-production-build)

### Part 2: Steps With Mr. Poole (Account Access Required)
6. [With Mr. Poole: Google Play Console Initial Setup](#6-with-mr-poole-google-play-console-initial-setup)
7. [With Mr. Poole: Create a Service Account Key](#7-with-mr-poole-create-a-service-account-key)
8. [With Mr. Poole: Upload and Release to Internal Testing](#8-with-mr-poole-upload-and-release-to-internal-testing)
9. [With Mr. Poole: Promote to Production](#9-with-mr-poole-promote-to-production)

### Part 3: After Publication
10. [Pushing Updates](#10-pushing-updates)
11. [Monitoring](#11-monitoring)
12. [Troubleshooting](#12-troubleshooting)

---

---

# Part 1: Student Steps (No Account Needed)

These steps can be completed entirely by the student team. No Google Play Developer account access is needed.

---

## 1. Prerequisites

Before you begin, make sure all of the following are true:

- [ ] You have completed **every section** of `PREPARE_FOR_APP_STORES_GUIDE.md`
- [ ] Your `app.json` has a valid Android `package` name (starts with a letter in each segment, e.g., `com.falkonrobotics.scouting`)
- [ ] Your app icon is a 1024x1024 PNG with no transparency
- [ ] Your adaptive icon foreground is a 1024x1024 PNG with the logo in the center 66%
- [ ] Your feature graphic is a 1024x500 PNG
- [ ] You have at least 2 phone screenshots (Google requires a minimum of 2)
- [ ] Your short description (80 chars) and full description (up to 4000 chars) are written
- [ ] Your privacy policy is hosted at a public URL
- [ ] `npx tsc --noEmit` passes with 0 errors
- [ ] `npx expo lint` passes with 0 errors
- [ ] Debug `console.log` statements have been removed
- [ ] Production environment variables are verified in `.env`
- [ ] All changes are committed to git
- [ ] You have an Expo account and are logged in via `npx eas login`

### Installing EAS CLI

If you haven't already installed the EAS CLI globally, do that now:

```bash
npm install -g eas-cli
```

Then log in to the Expo account that owns this project:

```bash
npx eas login
```

You need to log in with the **bcooke** Expo account (the account that owns the project). Ask Mr. Cooke or the team lead for the credentials if you don't have them.

### Verify Your Expo Project

Make sure your project is linked to the correct Expo project:

```bash
cd Frontend
npx eas whoami
```

This should show `bcooke`. If it shows a different account, log out and log in with the correct one.

Also verify the project ID in `app.json`:

```json
"extra": {
  "eas": {
    "projectId": "772e3ca8-8051-41f9-bc01-91845f8556ca"
  }
}
```

If this doesn't match, you'll get errors during the build.

### Fix the URL Scheme

Check the `scheme` field in `app.json`. If it still says `"myapp"` (the Expo default placeholder), change it to something unique:

```json
"scheme": "falkonrobotics-scouting"
```

This prevents conflicts with other apps that also left the default in place.

---

## 2. Understanding the Android Build Process

Before diving into commands, let's understand what happens when you build an Android app for the Play Store.

### What is EAS Build?

EAS Build is Expo's cloud build service. Instead of setting up Android Studio, the Android SDK, Java, Gradle, and all the other tools needed to compile an Android app on your local machine, EAS Build does all of that on Expo's servers. You run one command, and Expo's cloud compiles your code into an installable app.

```
┌──────────────────┐       ┌──────────────────┐       ┌──────────────────┐
│                  │       │                  │       │                  │
│   Your Code      │──────>│   EAS Build      │──────>│   .aab File      │
│   (TypeScript,   │ Push  │   (Expo Cloud)   │ Build │   (Android App   │
│    React Native) │       │                  │       │    Bundle)       │
│                  │       │   - Installs deps│       │                  │
└──────────────────┘       │   - Compiles Java│       └──────────────────┘
                           │   - Signs the APK│
                           │   - Bundles JS   │
                           └──────────────────┘
```

### AAB vs APK: What's the Difference?

You've probably heard of APK files — that's the traditional Android app format. But Google Play now requires a different format called **AAB (Android App Bundle)**.

| Format | Full Name | Used For | Size |
|--------|-----------|----------|------|
| **APK** | Android Package | Direct installs, sideloading, testing | Larger (contains everything) |
| **AAB** | Android App Bundle | Google Play Store submissions | Smaller (Google optimizes per device) |

### Why Google Requires AAB

When you upload an AAB to Google Play, Google generates optimized APKs for each device. A user with a small phone screen gets a smaller download (without tablet-sized assets). A user with an ARM processor gets only ARM code (without x86 code they don't need). This can reduce download size by 15-30%.

The key point: **You cannot install an AAB file directly on a phone.** It must go through Google Play (or be converted to APK using a special tool — more on that in Section 5).

### App Signing

Every Android app must be digitally signed with a cryptographic key. This proves the app came from you and hasn't been tampered with.

When you use EAS Build for the first time, Expo generates a signing key and stores it securely on their servers. You never need to manage this key yourself — EAS handles it automatically. However, if you ever need to migrate away from EAS, you can export the key.

Google Play also has its own signing layer called **Google Play App Signing**. When you upload your first AAB, Google extracts your upload key and generates a separate app signing key. This double-key system means:
- Even if your upload key is compromised, Google can issue you a new one
- Your users' installs remain valid because the app signing key (held by Google) stays the same

You don't need to do anything special for this — it happens automatically on your first upload.

---

## 3. Configure eas.json for Android Production

Your `eas.json` file tells EAS Build how to build your app and EAS Submit how to upload it. Let's look at the current configuration and make sure it's ready for Google Play.

### Current eas.json

Here is what your `eas.json` currently looks like (after the iOS App Store setup was completed):

```json
{
  "cli": {
    "version": ">= 15.0.12",
    "appVersionSource": "remote",
    "requireCommit": true
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "preview": {
      "distribution": "internal"
    },
    "production": {
      "autoIncrement": true
    }
  },
  "submit": {
    "production": {
      "ios": {
        "ascAppId": "6759428825"
      }
    }
  }
}
```

> **Note:** The `submit.production.ios` section was added during the Apple App Store setup. We'll add the Android section next to it.

### Understanding Each Section

**`cli` section:**

| Field | Value | What It Does |
|-------|-------|-------------|
| `version` | `">= 15.0.12"` | Ensures everyone uses at least this version of EAS CLI |
| `appVersionSource` | `"remote"` | Version numbers are tracked on Expo's servers, not in your local files. This prevents version conflicts when multiple people build. |
| `requireCommit` | `true` | EAS will refuse to build if you have uncommitted changes. This ensures every build corresponds to a specific git commit, so you can always trace a bug back to the exact code. |

**`build.development` profile:**
This is for local development builds. The `buildType: "apk"` setting means it produces an APK (not AAB) so you can install it directly on your phone for testing. You won't use this profile for the Play Store.

**`build.preview` profile:**
This is for sharing test builds with your team. `distribution: "internal"` means only registered devices can install it. Also not for the Play Store.

**`build.production` profile:**
This is the one you'll use for the Play Store. Let's look at it closely.

### What `autoIncrement` Does

The `autoIncrement: true` setting in the production profile automatically bumps the Android `versionCode` every time you create a new production build.

**Why this matters:** Google Play requires every new upload to have a higher `versionCode` than the previous one. If you upload version code 5 and then try to upload version code 5 again (or anything lower), Google will reject it. With `autoIncrement: true`, EAS handles this for you — you never have to manually track version codes.

Since `appVersionSource` is set to `"remote"`, the version code is stored on Expo's servers. This means if two team members both build, they won't accidentally use the same version code.

### What the `submit` Section Does

The `submit.production` section configures EAS Submit — the tool that uploads your built AAB file to Google Play. Right now it's empty (`{}`), which means you'll need to provide credentials at submit time.

### Updated eas.json for Google Play

After Mr. Poole creates a service account key (covered in Section 7), your `eas.json` should look like this:

```json
{
  "cli": {
    "version": ">= 15.0.12",
    "appVersionSource": "remote",
    "requireCommit": true
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "preview": {
      "distribution": "internal"
    },
    "production": {
      "autoIncrement": true
    }
  },
  "submit": {
    "production": {
      "android": {
        "serviceAccountKeyPath": "./google-service-account.json",
        "track": "internal"
      },
      "ios": {
        "ascAppId": "6759428825"
      }
    }
  }
}
```

**New fields in `submit.production.android`:**

| Field | Value | What It Does |
|-------|-------|-------------|
| `serviceAccountKeyPath` | `"./google-service-account.json"` | Path to the JSON key file that authenticates EAS Submit with Google Play. Mr. Poole will provide this file. |
| `track` | `"internal"` | Which release track to upload to. Start with `"internal"` (internal testing). Later you can change to `"production"`. |

> **Note:** The `ios` section stays alongside the `android` section — both platforms live under `submit.production`.

### Important: Don't Commit Sensitive Files

The `google-service-account.json` file and any signing keystores should NOT be committed to git. Add these to `Frontend/.gitignore`:

```bash
# In Frontend/.gitignore, add these lines:
google-service-account.json
*.keystore
*.jks
```

> **Note:** You don't have this file yet. Mr. Poole will create it in Section 7. For now, just make sure the rest of your `eas.json` is correct and move on to building.

---

## 4. Create the Production Build

This is the big moment — building the actual app that will go on the Play Store.

### Step 1: Final Pre-Build Checks

Run these from the `Frontend` directory:

```bash
cd Frontend

# Make sure you're logged in
npx eas whoami

# Make sure everything compiles
npx tsc --noEmit

# Make sure there are no lint errors
npx expo lint

# Make sure all changes are committed (EAS requires this)
git status
```

If `git status` shows uncommitted changes, commit them first. The `requireCommit: true` setting in `eas.json` will block the build otherwise.

### Step 2: Start the Build

Run this command:

```bash
npx eas build --platform android --profile production
```

### What Happens During the Build

Here's what EAS does after you run the command:

1. **Validates your project** — Checks `app.json`, `eas.json`, and your package name
2. **Uploads your code** — Sends your project files to Expo's cloud build servers
3. **Installs dependencies** — Runs `npm install` on the server
4. **Generates native code** — Creates the Android project files (Gradle, Java, etc.)
5. **Compiles** — Runs the Gradle build process to compile everything into an AAB
6. **Signs the app** — Applies your signing key to the AAB
7. **Uploads the artifact** — Stores the finished AAB on Expo's servers

### First-Time Build Questions

The first time you build for production, EAS may ask you some questions:

**"Would you like to create a new Android Keystore?"**
- Answer: **Yes**
- EAS will generate a signing keystore and store it securely. You don't need to manage this yourself.

**"What would you like your Android application id to be?"**
- This should auto-detect from your `app.json` `android.package` field
- Make sure it matches what you chose in `PREPARE_FOR_APP_STORES_GUIDE.md` (should be `com.falkonrobotics.scouting.rebuild`)

### How Long Does It Take?

A production Android build typically takes **10-20 minutes**. Sometimes longer if Expo's build queue is busy (especially on the free plan). You'll see a URL in the terminal that links to the build status page.

```
Build submitted! View at: https://expo.dev/accounts/bcooke/projects/.../builds/...
```

You don't need to keep your terminal open — the build runs in the cloud. You can close your laptop and come back later.

### Checking Build Status

There are three ways to check on your build:

**Option A: Follow the link from the terminal**
Click or copy the URL printed when you started the build.

**Option B: Use the EAS CLI**
```bash
npx eas build:list
```
This shows your recent builds and their status (in-progress, finished, errored).

**Option C: Expo Dashboard**
Go to [expo.dev](https://expo.dev), log in with the `bcooke` account, and navigate to the project. You'll see all builds listed there.

### Downloading the AAB File

Once the build is complete, you can download the AAB file:

**Option A: From the Expo Dashboard**
1. Go to the build page (the link from the terminal)
2. Click the "Download" button
3. Save the `.aab` file somewhere you can find it

**Option B: From the CLI**
```bash
npx eas build:list --platform android --status finished
```
This shows your finished builds. Find the most recent one and copy its URL. Or use:

```bash
npx eas build:view --platform android
```

The downloaded file will be named something like `application-xxxxxxxx.aab`. Save it — you'll need it if you choose to upload manually in Section 8.

### Common Build Errors and How to Fix Them

Here are the most common errors you might encounter:

#### Error: "Uncommitted changes"

```
Error: Build aborted — you have uncommitted changes.
```

**Fix:** Commit all your changes before building:
```bash
git add -A
git commit -m "prepare for production build"
```

#### Error: "Invalid package name"

```
Error: android.package: ... is not a valid Android package name
```

**Fix:** Your package name in `app.json` has an invalid format. Go back to `PREPARE_FOR_APP_STORES_GUIDE.md` Section 7 and fix it. Remember: each segment must start with a letter, all lowercase, no special characters.

#### Error: "SDK version mismatch"

```
Error: The installed Expo SDK version does not match...
```

**Fix:** Make sure your `sdkVersion` in `app.json` matches your installed `expo` package:
```bash
npx expo --version
```

#### Error: "Icon must be a PNG"

```
Error: Field: icon - must be a .png file
```

**Fix:** You're still pointing to a GIF file. Go back to `PREPARE_FOR_APP_STORES_GUIDE.md` Section 3 and convert your icon.

#### Error: Stale `android/` or `ios/` Directory in Project

> **This is the #1 build blocker we've hit.** During the iOS App Store upload, a stale `ios/` directory left over from a previous version of the app was checked into git. It contained an outdated `Podfile.lock` that conflicted with current dependencies, causing the build to fail repeatedly — even with `--clear-cache`.

**How to check for this:**
```bash
# From the repo root, check if native directories exist
ls Frontend/android/
ls Frontend/ios/
```

If either directory exists **and** you are using Expo managed workflow (no custom native code), these directories should NOT be there. They are generated by EAS Build in the cloud.

**How to fix:**
```bash
# Remove the stale directory from git
git rm -r Frontend/android/
# or
git rm -r Frontend/ios/

# Commit the removal
git add -A
git commit -m "Remove stale native directory from previous project version"
```

**How to prevent:** Add these to your root `.gitignore`:
```
Frontend/android/
Frontend/ios/
```

> **Why `--clear-cache` doesn't help:** The `--clear-cache` flag clears the EAS cloud build cache, but if stale native files are **in your git repo**, EAS uploads them as part of your project and uses them instead of generating fresh ones. The fix is to remove the files from git.

#### Error: Gradle build failure

If you see a long Java/Gradle stack trace, look for the actual error message (usually near the end). Common causes:
- A native dependency is incompatible with your React Native version
- A dependency requires a higher Android SDK version than configured
- Memory issues during compilation
- A stale `android/` directory is checked into git (see above)

For Gradle failures, try:
```bash
# First check for stale native directories (see above)
ls Frontend/android/

# If no stale directories, clear the build cache and retry
npx eas build --platform android --profile production --clear-cache
```

#### Error: "EAS CLI version too old"

```
Error: This command requires eas-cli >= 15.0.12
```

**Fix:** Update EAS CLI:
```bash
npm install -g eas-cli
```

---

## 5. Test the Production Build

Before submitting to Google Play, test the production build on a real device to make sure everything works correctly. This is critical — a bug that crashes the app can get you rejected.

### Why You Can't Just Install the AAB

As explained in Section 2, AAB files can't be installed directly on a phone. Google Play processes the AAB and generates device-specific APKs. To test locally, you have two options.

### Option A: Use bundletool (Recommended)

`bundletool` is Google's official tool for working with AAB files. It can generate APKs from an AAB and install them on a connected device.

**Step 1: Install bundletool**

Download it from [GitHub](https://github.com/google/bundletool/releases). It's a single JAR file. You need Java installed to run it.

On Windows:
```bash
# Download the latest bundletool jar from GitHub releases
# Save it somewhere convenient, like C:\tools\bundletool.jar
```

On Mac (via Homebrew):
```bash
brew install bundletool
```

**Step 2: Generate APKs from your AAB**

```bash
java -jar bundletool.jar build-apks \
  --bundle=application.aab \
  --output=application.apks \
  --mode=universal
```

The `--mode=universal` flag generates a single universal APK that works on all devices (instead of device-specific splits).

**Step 3: Install on your device**

Connect your Android phone via USB (with USB debugging enabled in Developer Options), then:

```bash
java -jar bundletool.jar install-apks --apks=application.apks
```

Or extract the universal APK from the `.apks` file (it's actually a ZIP archive):

```bash
# Rename .apks to .zip and extract
mv application.apks application.zip
# Extract and find the universal.apk inside
# Then install it:
adb install universal.apk
```

### Option B: Build a Preview APK Instead

If bundletool feels too complicated, you can create a separate preview build that produces an APK:

```bash
npx eas build --platform android --profile preview
```

This creates an APK file you can install directly. However, note that this is a **different build** from your production AAB — it uses the `preview` profile, not the `production` profile. It's good for a quick sanity check, but it's not exactly what will go on the Play Store.

### What to Test

Once you have the production build installed on a real device, go through every feature:

| Test | What to Check | Pass? |
|------|---------------|-------|
| **App launches** | No crash on startup, splash screen shows correctly | |
| **Login** | Can log in with valid credentials | |
| **Sign up** | Can create a new account (if applicable) | |
| **Home screen** | Leaderboard podium loads with data | |
| **Pregame** | Can select team, match number, alliance | |
| **Auto scouting** | All buttons/counters work, data saves | |
| **Tele scouting** | All buttons/counters work, data saves | |
| **Post-game** | Driver rating, comments, toggles all work | |
| **Submission** | Full scouting report submits successfully | |
| **Pit scouting** | Form loads, camera works for photos | |
| **Leaderboard** | Displays teams, sorting works | |
| **Robot Data** | Shows pit scouting data for a team | |
| **Team Data** | Shows match history | |
| **Logout** | Can log out and return to login screen | |
| **Offline behavior** | App doesn't crash when offline (shows error gracefully) | |
| **Back button** | Android back button works on all screens | |
| **Rotation** | App handles rotation properly (or is locked to portrait) | |

### Common Issues Found During Testing

- **White screen on launch** — Usually means an environment variable is missing or wrong. Check your `.env` file.
- **Network errors** — Make sure the device has internet access and your Supabase URL is correct.
- **Camera not working** — Make sure `NSCameraUsageDescription` is set (even though that's an iOS field, check that the camera permission is configured for Android too in `app.json`).
- **Buttons not responding** — Sometimes production builds minify code differently. Check for JavaScript errors in the device logs using `adb logcat`.

### If Everything Works

Congratulations! Your production build is ready. Now you need Mr. Poole's help for the next steps — setting up the Google Play Console and uploading.

---

---

# Part 2: Steps With Mr. Poole (Account Access Required)

The following sections require access to the Google Play Developer Console. **Schedule time with Mr. Poole** for these steps — he needs to be present to log in with his account.

Bring your laptop with:
- The production AAB file downloaded (from Section 4)
- Your store listing content ready (descriptions, screenshots, feature graphic, privacy policy URL — all from `PREPARE_FOR_APP_STORES_GUIDE.md`)
- Your `eas.json` open in an editor

> **Tip:** These steps will take about 30-60 minutes the first time. Don't rush it — filling out the store listing correctly prevents rejection.

---

## 6. With Mr. Poole: Google Play Console Initial Setup

### Step 1: Log In to Google Play Console

Mr. Poole opens [play.google.com/console](https://play.google.com/console) and logs in with the Google account linked to the developer account.

### Step 2: Create a New App

1. Click **"Create app"** in the top right
2. Fill in the initial details:

| Field | What to Enter |
|-------|--------------|
| **App name** | Your chosen app name (e.g., "Falkon Scouting") — max 30 characters |
| **Default language** | English (United States) |
| **App or game** | App |
| **Free or paid** | Free |

3. Check the declarations:
   - Developer Program Policies: Check the box
   - US export laws: Check the box
4. Click **"Create app"**

### Step 3: Fill Out the Dashboard Checklist

After creating the app, Google shows a dashboard with a checklist of required information. Let's go through each section.

### Step 4: Store Listing (Main Store Listing)

Navigate to **Grow > Store Listing > Main store listing** (or it may appear as **Store presence > Main store listing**).

Fill in each field:

**App Details:**

| Field | What to Enter |
|-------|--------------|
| **App name** | Your chosen name (e.g., "Falkon Scouting") |
| **Short description** | Your 80-character description from the prep guide |
| **Full description** | Your full description from the prep guide (up to 4000 characters) |

**Graphics:**

| Asset | Specification | Your File |
|-------|--------------|-----------|
| **App icon** | 512x512 PNG, no transparency | Upload your 1024x1024 icon — Google will resize it |
| **Feature graphic** | 1024x500 PNG or JPEG | Upload `feature-graphic.png` from the prep guide |
| **Phone screenshots** | Min 2, max 8, 16:9 or 9:16 | Upload your screenshots from the prep guide |
| **7-inch tablet screenshots** | Optional | Skip unless you have them |
| **10-inch tablet screenshots** | Optional | Skip unless you have them |

> **Note:** Screenshots must be between 320px and 3840px on each side. If yours are larger, resize them.

**Tip for screenshots:** Drag them into the correct order. The first screenshot is the most visible in search results.

Click **Save** when done.

### Step 5: Content Rating (IARC Questionnaire)

Navigate to **Policy > App content > Content rating** (or the dashboard checklist link).

Google uses the IARC (International Age Rating Coalition) system. You'll fill out a questionnaire about your app's content. Here's how to answer for the scouting app:

1. Click **"Start questionnaire"**
2. **Email address**: Use the team/school email
3. **Category**: Choose **"Utility, Productivity, Communication, or Other"**
4. Answer the content questions:

| Question | Answer | Why |
|----------|--------|-----|
| Does the app contain sexual content? | **No** | It's a scouting app |
| Does the app contain violence? | **No** | Tracking robot scores |
| Does the app contain references to drugs/alcohol/tobacco? | **No** | It's for FRC |
| Does the app contain crude language? | **No** | Not in the app itself |
| Does the app allow users to interact or exchange information? | **No** (or **Yes, but not publicly shared**) | Users submit scouting data, but it's not a social network. If data is only shared within the team, answer No. |
| Does the app share the user's location? | **No** | The app doesn't use location services |
| Does the app allow users to purchase digital goods? | **No** | It's free with no purchases |
| Does the app contain ads? | **No** | No ads |

5. Click **"Save"** and then **"Submit"**
6. Google will assign a content rating (likely **Everyone** or **Everyone 10+**)

### Step 6: Target Audience and Content

Navigate to **Policy > App content > Target audience and content**.

| Field | What to Select |
|-------|---------------|
| **Target age group** | Select **13-15**, **16-17**, and **18 and over**. Do NOT select any age group under 13 — this triggers much stricter requirements (COPPA compliance). |
| **Does the app appeal to children?** | **No** — it's a niche FRC tool |

> **Why 13+ matters:** Since the app collects email addresses for accounts and is designed for high school students, the 13+ age floor is appropriate and keeps you out of the "designed for children" category, which has very restrictive advertising and data collection rules.

Click **Save**.

### Step 7: Privacy Policy

Navigate to **Policy > App content > Privacy policy**.

Enter the URL of your hosted privacy policy (the one you created in `PREPARE_FOR_APP_STORES_GUIDE.md` Section 12).

Click **Save**.

### Step 8: Data Safety

Navigate to **Policy > App content > Data safety**.

This is a relatively new requirement from Google. You need to declare what data your app collects and how it's used. Here's how to fill it out for the scouting app:

**Does your app collect or share any of the required user data types?**
- Answer: **Yes**

**Data collection:**

| Data Type | Collected? | Shared? | Purpose | Optional? |
|-----------|-----------|---------|---------|-----------|
| **Email address** | Yes | No | Account management, authentication | Required |
| **Name/Username** | Yes | No | App functionality (identify who submitted data) | Required |
| **Photos** | Yes | No | App functionality (pit scouting robot photos) | Optional |
| **App interactions** | Yes | No | App functionality (scouting data) | Required |

**Is data encrypted in transit?**
- Answer: **Yes** (Supabase uses HTTPS)

**Can users request data deletion?**
- Answer: **Yes** (you can delete accounts/data through Supabase)

**Data retention:** Data is retained for the competition season. Check whichever option matches closest.

Click through the wizard, review the summary, and **Save**.

### Step 9: App Category and Contact Details

Navigate to **Grow > Store Listing** or **Store presence > Store settings**.

| Field | What to Enter |
|-------|--------------|
| **App category** | **Sports** or **Tools** (either works — Sports is more accurate for an FRC scouting app) |
| **Email address** | Mr. Poole's school email or team contact email (this is displayed publicly on the store listing) |
| **Website** | Optional — your team website if you have one (e.g., `https://589falkonroboticsscouting.com`) |
| **Phone number** | Optional — skip this |

Click **Save**.

### Step 10: Government Apps (if shown)

If Google asks "Is this a government app?", answer **No**.

### Step 11: Financial Features (if shown)

If Google asks about financial features, answer **No** to everything — the app has no purchases, no subscriptions, no financial transactions.

### Verifying the Checklist

Go back to the **Dashboard**. Check the setup checklist — all items should now have green checkmarks. If any are missing, click on them to see what's still needed.

---

## 7. With Mr. Poole: Create a Service Account Key

This is the step that lets EAS Submit upload builds to Google Play **without** Mr. Poole's password. Instead of sharing login credentials, you create a special "service account" — think of it as a robot user that can only upload builds and nothing else.

### Why This Matters

- Mr. Poole keeps his password private (as he should)
- Students can upload new builds without bothering Mr. Poole every time
- The service account key has limited permissions — it can upload builds but can't change billing, delete the app, or access other apps on the account
- **The service account key JSON file can be safely given to students** because it only has the permissions you grant it

### Step-by-Step: Create the Service Account

#### Part A: Google Cloud Console

**Step 1:** Open [console.cloud.google.com](https://console.cloud.google.com) (Mr. Poole logs in with the same Google account used for Google Play Console)

**Step 2:** Find or create the project linked to the Play Console

- If Mr. Poole has used the Play Console before, there should already be a project called something like "Google Play Console Developer" or "Google Play Android Developer"
- If not, click the project dropdown at the top of the page and look for it
- If no project exists, click **"New Project"**, name it something like "Falkon Robotics Play Console", and create it

**Step 3:** Enable the Google Play Android Developer API

1. In the Cloud Console, go to **APIs & Services > Library**
2. Search for **"Google Play Android Developer API"**
3. Click on it and click **"Enable"**
4. Wait a moment for it to activate

> **Why:** This API allows external tools (like EAS Submit) to interact with Google Play. Without it enabled, the service account key won't work.

**Step 4:** Create a Service Account

1. Go to **IAM & Admin > Service Accounts** (in the left sidebar)
2. Click **"+ Create Service Account"** at the top
3. Fill in the details:

| Field | What to Enter |
|-------|--------------|
| **Service account name** | `eas-submit` (or `falkon-scouting-upload`) |
| **Service account ID** | Auto-generated from the name (e.g., `eas-submit@your-project.iam.gserviceaccount.com`) |
| **Description** | "Used by EAS Submit to upload builds to Google Play" |

4. Click **"Create and Continue"**

**Step 5:** Grant a role

1. In the "Grant this service account access to project" step:
2. Click the **"Select a role"** dropdown
3. Choose **"Service Account User"** (under "Service Accounts")
4. Click **"Continue"**
5. Skip the "Grant users access to this service account" step — click **"Done"**

**Step 6:** Generate a JSON key

1. Find your new service account in the list and click on it
2. Go to the **"Keys"** tab
3. Click **"Add Key" > "Create new key"**
4. Choose **JSON** format
5. Click **"Create"**
6. A JSON file will automatically download to Mr. Poole's computer

> **Save this file carefully!** Name it something clear like `google-service-account.json`. This is the file students will use.

#### Part B: Google Play Console

Now you need to connect this service account to the Play Console so it has permission to upload builds.

**Step 7:** Open [play.google.com/console](https://play.google.com/console)

**Step 8:** Go to **Settings > API access** (in the left sidebar, under "Developer account")

**Step 9:** If prompted, link the Google Cloud project:
- Click **"Link"** next to the project you created/found in Step 2
- Confirm the link

**Step 10:** Find the service account in the list

After linking, you should see your service account (e.g., `eas-submit@your-project.iam.gserviceaccount.com`) listed under "Service accounts."

**Step 11:** Click **"Manage Play Console permissions"** next to the service account

**Step 12:** Grant permissions:

On the **App permissions** tab:
1. Click **"Add app"**
2. Select your Falkon Scouting app
3. Click **"Apply"**

On the **Account permissions** tab, make sure these are checked:
- **View app information and download bulk reports** (read-only)
- **Release to production, exclude devices, and use Play App Signing** (or "Release apps to production")
- **Manage testing tracks and edit tester lists**

> **Note:** The exact permission names may vary slightly depending on when you're reading this. The key permission is the ability to **release/upload** to the app.

**Step 13:** Click **"Invite user"** (or "Save changes")

**Step 14:** Accept the invitation
- There may be a confirmation step. Follow any prompts to finalize.

#### Part C: Give the Key to Students

**Step 15:** Mr. Poole gives students the `google-service-account.json` file

Students should:
1. Save it in the `Frontend/` directory (next to `eas.json`)
2. Verify it's in `.gitignore` so it never gets committed:

```bash
# Check that the file is ignored
git check-ignore Frontend/google-service-account.json
```

If it's NOT ignored, add this line to `Frontend/.gitignore`:
```
google-service-account.json
```

3. Update `eas.json` to point to the key (as shown in Section 3):

```json
"submit": {
  "production": {
    "android": {
      "serviceAccountKeyPath": "./google-service-account.json",
      "track": "internal"
    },
    "ios": {
      "ascAppId": "6759428825"
    }
  }
}
```

### Verifying the Service Account Works

You can test the service account without actually submitting by checking if EAS recognizes the key:

```bash
cd Frontend
npx eas submit --platform android --profile production --latest
```

If the key is valid, this will start the submission process (you can cancel it with Ctrl+C if you're not ready to actually submit yet). If the key is invalid, you'll see an authentication error.

---

## 8. With Mr. Poole: Upload and Release to Internal Testing

We recommend using **Internal Testing** for your first upload. Internal testing gives you a chance to verify everything works through the Play Store pipeline before going live to the public.

### Why Internal Testing First?

| Feature | Internal Testing | Production |
|---------|-----------------|------------|
| **Max testers** | 100 | Everyone |
| **Review time** | Nearly instant (usually minutes) | 1-7 days for new apps |
| **Visible on Play Store** | No — only testers with a link | Yes — public |
| **Counts as your "first upload"** | Yes — sets up app signing | Yes |
| **Can install on device** | Yes — via invite link | Yes — via Play Store |

Internal testing lets you catch store-level issues (wrong package name, missing assets, signing problems) without the stress of a public launch.

### Option A: Automated Upload with EAS Submit (Recommended)

This is the easiest method. One command uploads your build to Google Play.

**Step 1:** Make sure your `eas.json` has the service account key configured (Section 3/7)

**Step 2:** Run the submit command:

```bash
cd Frontend
npx eas submit --platform android --profile production --latest
```

The `--latest` flag tells EAS to submit the most recent production build. If you want to submit a specific build, use:

```bash
npx eas submit --platform android --profile production --id YOUR_BUILD_ID
```

You can find the build ID with `npx eas build:list`.

**Step 3:** Watch the output

EAS Submit will:
1. Download your AAB from Expo's servers
2. Authenticate with Google Play using the service account key
3. Upload the AAB to the specified track (internal testing)
4. Report success or failure

If successful, you'll see something like:

```
Submitted to Google Play! View at: https://play.google.com/console/...
```

### Option B: Manual Upload in Play Console

If EAS Submit isn't working (service account issues, etc.), you can upload manually.

**Step 1:** Open Google Play Console and navigate to your app

**Step 2:** Go to **Release > Testing > Internal testing**

**Step 3:** Click **"Create new release"**

**Step 4:** If this is your first upload, Google will ask about **Google Play App Signing**:
- Click **"Continue"** to opt in (this is required for new apps)
- Google will manage your app signing key

**Step 5:** Upload the AAB file
- Click **"Upload"** and select the `.aab` file you downloaded in Section 4
- Wait for the upload to complete
- Google will validate the AAB and show any warnings

**Step 6:** Fill in the release notes:
```
First internal testing release of Falkon Scouting.

What's included:
- Match scouting (Auto, Tele, Post-game)
- Pit scouting with photo capture
- Leaderboard and team rankings
- The Blue Alliance integration
```

**Step 7:** Click **"Review release"**, then **"Start rollout to Internal testing"**

### Setting Up Internal Testers

After uploading, you need to create a list of testers who can install the app.

**Step 1:** In Google Play Console, go to **Release > Testing > Internal testing**

**Step 2:** Click the **"Testers"** tab

**Step 3:** Click **"Create email list"**

**Step 4:** Name the list (e.g., "Falkon Robotics Team") and add email addresses:
- Add student email addresses (must be Google/Gmail accounts)
- Add Mr. Poole's email
- Add the mentor's email

**Step 5:** Check the box next to your new list to activate it

**Step 6:** Copy the **opt-in link** (shown at the bottom of the testers section)

### Installing the Internal Test Build

Share the opt-in link with your testers. Each tester needs to:

1. Open the opt-in link on their Android phone (or in a browser, then open on phone)
2. Click **"Accept"** to join the testing program
3. Click the **"Download it on Google Play"** link (this may take a few minutes to become active after the release is created)
4. Install the app from the Play Store like any normal app

> **Note:** It can take up to an hour for the internal test build to become available after you create the release. Be patient — don't keep refreshing.

### What to Test Through the Play Store

Even though you tested the AAB in Section 5, test again through the Play Store install. This catches issues like:
- App signing problems (the Play Store re-signs your app)
- Asset delivery issues
- Play Store-specific configuration problems

Run through the same test checklist from Section 5.

---

## 9. With Mr. Poole: Promote to Production

Once you've verified the internal testing build works, it's time to go public.

### Option A: Promote the Internal Testing Release

This is the simplest method — it uses the exact same build you already tested.

**Step 1:** In Google Play Console, go to **Release > Testing > Internal testing**

**Step 2:** Find your release and click **"Promote release"**

**Step 3:** Choose **"Production"** from the dropdown

**Step 4:** Review the release details. Add or update the release notes if needed:

```
Falkon Scouting v1.0.0

Built by FRC Team 589 (Falkon Robotics) for competition scouting.

Features:
- Match scouting with Auto, Tele, and Post-game phases
- Pit scouting with photo capture
- Real-time leaderboard and team rankings
- The Blue Alliance data integration
- Team comparison tools for alliance selection
```

**Step 5:** Click **"Review release"**, then **"Start rollout to Production"**

### Option B: Create a New Production Release

If you've made changes since the internal test build, create a fresh build and upload it directly to production.

**Step 1:** Build again:
```bash
npx eas build --platform android --profile production
```

**Step 2:** Submit to production by changing the track in `eas.json`:

```json
"submit": {
  "production": {
    "android": {
      "serviceAccountKeyPath": "./google-service-account.json",
      "track": "production"
    },
    "ios": {
      "ascAppId": "6759428825"
    }
  }
}
```

**Step 3:** Submit:
```bash
npx eas submit --platform android --profile production --latest
```

**Step 4:** In the Play Console, go to **Release > Production**, review the release, and click **"Start rollout to Production"**

### Google's Review Process

After you submit to production, Google reviews your app before making it public.

**What to expect:**

| Item | Details |
|------|---------|
| **Review time** | 1-3 days for most new apps. Can be up to 7 days. |
| **What they check** | Policy compliance, content rating accuracy, declared permissions match actual usage, app stability, privacy policy |
| **Notification** | You'll receive an email when the review is complete |
| **Status tracking** | Check the production release page in Play Console |

### If Your App Is Approved

You'll get an email saying your app is live on Google Play. It may take a few hours after approval for the listing to appear in search results.

Share the Play Store link with your team! You can find it in Play Console under **Store presence > Store listing** — there's a "View on Google Play" link.

### If Your App Is Rejected

Don't panic. Google will tell you **why** it was rejected. Common rejection reasons for new apps:

| Reason | What It Means | How to Fix |
|--------|--------------|------------|
| **Metadata policy violation** | Something in your title, description, or screenshots violates policies | Remove any misleading claims, fix capitalization issues, remove excessive keywords |
| **Broken functionality** | The app crashes or a core feature doesn't work | Fix the bug, rebuild, and resubmit |
| **Privacy policy issues** | Policy is missing, inaccessible, or doesn't match your data safety declaration | Update the policy URL and make sure it's publicly accessible |
| **Permissions not justified** | You request permissions (camera, storage, etc.) but don't explain why | Update your data safety section and store listing to explain each permission |
| **Impersonation** | App name or icon too similar to another app | Change the name or icon to be more unique |
| **Content rating inaccurate** | Your content rating doesn't match the app's actual content | Redo the IARC questionnaire |

**To resubmit after rejection:**
1. Fix the issues Google identified
2. If code changes are needed: build again, submit again
3. If only store listing changes are needed: update the listing and resubmit the same release
4. Google typically reviews resubmissions faster than initial submissions

---

---

# Part 3: After Publication

Congratulations — your app is on Google Play! Here's how to maintain it going forward.

---

## 10. Pushing Updates

After your app is live, you'll want to push updates for bug fixes, new features, or new FRC season changes.

### The Update Workflow

```
┌─────────┐     ┌─────────┐     ┌─────────┐     ┌──────────┐     ┌──────────┐
│  Code   │────>│ Commit  │────>│  Build  │────>│  Submit  │────>│ Release  │
│ Changes │     │ to Git  │     │ (EAS)   │     │ (EAS)    │     │ (Console)│
└─────────┘     └─────────┘     └─────────┘     └──────────┘     └──────────┘
```

### Step 1: Update the Version Number

Your `app.json` has a `version` field (e.g., `"1.0.0"`). This is the version users see on the Play Store. Bump it appropriately:

| Change Type | Version Bump | Example |
|------------|-------------|---------|
| Bug fix | Patch (third number) | 1.0.0 -> 1.0.1 |
| New feature | Minor (second number) | 1.0.0 -> 1.1.0 |
| Major overhaul (new FRC season) | Major (first number) | 1.0.0 -> 2.0.0 |

```json
"version": "1.1.0",
```

> **Note:** The `versionCode` (the integer Google uses internally) is handled automatically by `autoIncrement: true`. You only need to change the `version` string (which is what users see).

### Step 2: Commit and Build

```bash
cd Frontend

# Commit your changes
git add -A
git commit -m "v1.1.0: add new scouting feature"

# Build
npx eas build --platform android --profile production
```

### Step 3: Submit and Release

```bash
# Submit to Google Play
npx eas submit --platform android --profile production --latest
```

Then in the Play Console:
1. Go to **Release > Production**
2. Review the new release
3. Write release notes explaining what changed
4. Click **"Start rollout to Production"**

### Staged Rollouts

For updates (not the first release), Google lets you do a **staged rollout** — releasing the update to a percentage of users first.

| Percentage | When to Use |
|-----------|------------|
| 20% | Major changes you want to test cautiously |
| 50% | After monitoring 20% for a day with no issues |
| 100% | When you're confident the update is stable |

In the Play Console, when creating a production release, you'll see a "Rollout percentage" field. For a small scouting app, 100% is fine — but it's good to know the option exists.

### Update Review Times

Updates for existing apps are typically reviewed much faster than the initial submission — often within a few hours. Google already knows your app is legitimate.

---

## 11. Monitoring

Google Play Console provides tools to monitor your app's health and usage.

### Where to Find Monitoring Tools

In the Play Console, look under the **Quality** section in the left sidebar.

### Android Vitals (Crash Reports)

Navigate to **Quality > Android vitals > Crashes and ANRs**

This shows:
- **Crashes**: When the app force-closes
- **ANRs** (Application Not Responding): When the app freezes for more than 5 seconds

Each crash report includes:
- A stack trace (the code path that caused the crash)
- The device model and Android version
- How many users were affected

**Tip:** Check crash reports after every release. If a new crash appears that wasn't there before, it's likely caused by your latest changes.

### Ratings and Reviews

Navigate to **Quality > Ratings and reviews**

Users can rate your app 1-5 stars and leave written reviews. You can reply to reviews — this is a good practice, especially for negative ones.

For a team scouting app, you probably won't get many public reviews since most users are team members. But it's worth checking occasionally.

### Statistics (Downloads and Usage)

Navigate to **Statistics** in the left sidebar

This shows:
- **Installs**: How many people have installed your app
- **Uninstalls**: How many have removed it
- **Active devices**: How many devices currently have it installed
- **Update stats**: How many users have updated to the latest version

### Pre-Launch Report

Navigate to **Quality > Pre-launch report**

Google automatically runs your app on a variety of devices and Android versions before each release. The pre-launch report shows:
- Screenshots of your app on different devices
- Performance metrics
- Accessibility issues
- Security vulnerabilities

Review this after each submission — it sometimes catches issues you missed.

---

## 12. Troubleshooting

### Build Failures

**Error: "Unable to resolve module"**

```
Error: Unable to resolve module @react-native-async-storage/async-storage
```

A dependency is missing from the cloud build. Fix:
```bash
cd Frontend
npm install
npx eas build --platform android --profile production --clear-cache
```

**Error: "Execution failed for task ':app:mergeReleaseResources'"**

Usually means an image asset is in the wrong format or too large. Check that all icons and splash screens are valid PNG files.

**Error: "Build timed out"**

Free Expo accounts have limited build minutes. If builds time out:
1. Try again during off-peak hours (weekday mornings US time)
2. Consider upgrading to a paid Expo plan for faster builds
3. Check that your `node_modules` isn't accidentally being uploaded (it shouldn't be)

### Upload/Submit Failures

**Error: "The caller does not have permission"**

The service account doesn't have the right permissions. Go back to Section 7, Step 11-12, and verify the permissions in Play Console.

**Error: "Package name mismatch"**

Your AAB was built with a different package name than what's configured in Play Console. The package name in `app.json` must match exactly what you entered when creating the app in Play Console.

> **Remember:** Package names are permanent. If there's a mismatch, you may need to create a new app in Play Console with the correct package name.

**Error: "Version code already exists"**

You're trying to upload a build with the same version code as a previous upload. This shouldn't happen with `autoIncrement: true`, but if it does:

```bash
# Check the current remote version
npx eas build:version:get -p android

# Manually set a higher version
npx eas build:version:set -p android
```

**Error: "APK specifies a debuggable application"**

You're trying to upload a debug build. Make sure you're using the `production` profile, not `development` or `preview`.

### App Rejected in Review

See Section 9 for common rejection reasons and fixes.

### Signing Key Issues

**"The uploaded APK/AAB is signed with a different certificate"**

This happens if you:
- Lost your EAS signing key and generated a new one
- Switched from a different build system

For EAS-managed keys, contact Expo support. They store your keys securely and can help recover them.

To export your key (for backup):
```bash
npx eas credentials
```
Follow the prompts to download your keystore.

**"Google Play App Signing is not enabled"**

New apps must use Google Play App Signing. If you see this, it means you need to opt in during your first upload (Step 4 in Section 8, Option B).

### The App Installs But Crashes

**Check the logs:**
```bash
# Connect your phone via USB with debugging enabled
adb logcat | findstr "com.falkonrobotics"
```
(On Mac/Linux, use `grep` instead of `findstr`)

**Common crash causes in production:**
- Missing environment variables (the `.env` file is baked in at build time — make sure it was correct BEFORE building)
- Network connectivity issues
- JavaScript errors that only show up in release mode (minification can change behavior)
- Missing native modules (a dependency wasn't linked correctly)

### Version Code Conflicts

If you get "version code already in use" errors despite `autoIncrement: true`, it likely means the remote version counter on Expo's servers is out of sync with what's on Google Play (e.g., someone uploaded manually).

Fix by syncing:
```bash
# See current version
npx eas build:version:get -p android

# Set it to a higher number
npx eas build:version:set -p android
```

Enter a number higher than whatever's currently on Google Play. You can find the highest version code in Play Console under **Release > App bundle explorer**.

---

## Summary Checklist

Use this checklist to track your progress through the entire guide.

### Part 1: Student Steps
- [ ] All prerequisites from `PREPARE_FOR_APP_STORES_GUIDE.md` completed
- [ ] Logged in to EAS CLI as `bcooke`
- [ ] Project ID in `app.json` is `772e3ca8-8051-41f9-bc01-91845f8556ca`
- [ ] URL scheme in `app.json` changed from `"myapp"` to something unique
- [ ] No stale `android/` or `ios/` directories in the project (check `Frontend/android/` and `Frontend/ios/`)
- [ ] `*.keystore`, `*.jks`, and `google-service-account.json` added to `.gitignore`
- [ ] Understand AAB vs APK and why Google requires AAB
- [ ] `eas.json` production profile has `autoIncrement: true`
- [ ] `eas.json` submit section is ready (will add service account key later)
- [ ] Production build created with `eas build --platform android --profile production`
- [ ] Build completed successfully (no errors)
- [ ] AAB file downloaded
- [ ] Production build tested on a real Android device
- [ ] All screens tested and working
- [ ] Android back button works correctly
- [ ] Offline behavior doesn't crash the app

### Part 2: Steps With Mr. Poole
- [ ] Time scheduled with Mr. Poole (allow 30-60 minutes)
- [ ] Store listing content ready to paste (descriptions, screenshots, feature graphic)
- [ ] App created in Google Play Console
- [ ] Store listing filled out (name, descriptions, screenshots, feature graphic)
- [ ] Content rating (IARC questionnaire) completed
- [ ] Target audience set to 13+
- [ ] Privacy policy URL entered
- [ ] Data safety section completed
- [ ] App category and contact info set
- [ ] Google Play Android Developer API enabled in Cloud Console
- [ ] Service account created in Cloud Console
- [ ] JSON key file generated and downloaded
- [ ] Service account linked to Play Console with release permissions
- [ ] JSON key file given to students and saved in `Frontend/`
- [ ] `google-service-account.json` added to `.gitignore`
- [ ] `eas.json` updated with `serviceAccountKeyPath`
- [ ] Build uploaded to Internal Testing track
- [ ] Tester email list created
- [ ] Internal testers invited and can install the app
- [ ] Internal test build verified on tester devices
- [ ] Release promoted to Production (or new production release created)
- [ ] Production release submitted for Google review

### Part 3: After Publication
- [ ] Google review passed and app is live
- [ ] Play Store listing verified (correct name, screenshots, description)
- [ ] App can be found and installed from the Play Store
- [ ] Team members have installed the app
- [ ] Understand how to push updates (version bump, build, submit)
- [ ] Bookmarked the Play Console for monitoring
- [ ] Checked Android vitals for any crash reports
- [ ] Checked pre-launch report for any issues

---

## Quick Reference: Key Commands

Here are the commands you'll use most frequently, all run from the `Frontend/` directory:

```bash
# Log in to Expo
npx eas login

# Check who you're logged in as
npx eas whoami

# Create a production build for Android
npx eas build --platform android --profile production

# List recent builds
npx eas build:list --platform android

# View the latest build details
npx eas build:view --platform android

# Submit the latest build to Google Play
npx eas submit --platform android --profile production --latest

# Submit a specific build to Google Play
npx eas submit --platform android --profile production --id BUILD_ID

# Check the current version code
npx eas build:version:get -p android

# Set the version code manually
npx eas build:version:set -p android

# View/export your signing credentials
npx eas credentials
```

---

## Key URLs

| Resource | URL |
|----------|-----|
| Google Play Console | [play.google.com/console](https://play.google.com/console) |
| Google Cloud Console | [console.cloud.google.com](https://console.cloud.google.com) |
| Expo Dashboard | [expo.dev](https://expo.dev) |
| EAS Build Docs | [docs.expo.dev/build/introduction](https://docs.expo.dev/build/introduction/) |
| EAS Submit Docs | [docs.expo.dev/submit/android](https://docs.expo.dev/submit/android/) |
| bundletool (for testing AABs) | [github.com/google/bundletool](https://github.com/google/bundletool/releases) |
| Play Console Help | [support.google.com/googleplay/android-developer](https://support.google.com/googleplay/android-developer/) |

---

*Questions? Bring them to your next team meeting or ask Mr. Poole. You've got this — getting an app on the Play Store is a huge accomplishment!*
