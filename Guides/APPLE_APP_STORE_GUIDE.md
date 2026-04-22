# Apple App Store Publication Guide

This guide walks you through publishing the Falkon Scouting app to the Apple App Store. It covers everything from understanding iOS code signing to submitting your app for review and managing updates after publication.

**Before you start:** Complete everything in `PREPARE_FOR_APP_STORES_GUIDE.md` first. That guide covers shared preparation steps (icons, app name, bundle identifier, descriptions, screenshots, privacy policy, and code cleanup) that both Apple and Google require. This guide assumes all of that is done.

---

## Table of Contents

### Part 1: Student Steps (No Account Needed)
1. [Prerequisites](#1-prerequisites)
2. [Understanding iOS Code Signing](#2-understanding-ios-code-signing)
3. [Understanding the iOS Build Process](#3-understanding-the-ios-build-process)
4. [Configure eas.json for iOS](#4-configure-easjson-for-ios)
5. [Prepare iOS-Specific Metadata](#5-prepare-ios-specific-metadata)

### Part 2: Steps With Mr. Poole (Account Access Required)
6. [With Mr. Poole: Verify Apple Developer Program](#6-with-mr-poole-verify-apple-developer-program)
7. [With Mr. Poole: Register the App in App Store Connect](#7-with-mr-poole-register-the-app-in-app-store-connect)
8. [With Mr. Poole: Create the Production Build](#8-with-mr-poole-create-the-production-build)
9. [With Mr. Poole: Submit to App Store Connect](#9-with-mr-poole-submit-to-app-store-connect)
10. [With Mr. Poole: TestFlight Beta Testing](#10-with-mr-poole-testflight-beta-testing)
11. [With Mr. Poole: Submit for App Store Review](#11-with-mr-poole-submit-for-app-store-review)

### Part 3: After Publication
12. [Pushing Updates](#12-pushing-updates)
13. [Monitoring](#13-monitoring)
14. [Troubleshooting](#14-troubleshooting)
15. [Summary Checklist](#15-summary-checklist)

---

# Part 1: Student Steps (No Account Needed)

These steps can be completed entirely by students without needing access to Mr. Poole's Apple Developer account. Do all of this first so that when you schedule time with Mr. Poole, you can move through the account-dependent steps quickly.

---

## 1. Prerequisites

Before starting this guide, make sure you have completed **every item** in `PREPARE_FOR_APP_STORES_GUIDE.md`. That guide covers:

- [ ] App icon converted from GIF to PNG (1024x1024, no alpha channel)
- [ ] Splash screen converted to PNG
- [ ] App name finalized (e.g., "Falkon Scouting")
- [ ] Bundle identifier fixed (current `com.589scouting.RebuiltScoutingApp` is invalid -- must start each segment with a letter, e.g., `com.falkonrobotics.scouting`)
- [ ] App description written (short + full)
- [ ] Screenshots taken (at least 3 for iPhone)
- [ ] Privacy policy created and hosted at a public URL
- [ ] Debug code removed (`console.log` statements cleaned up)
- [ ] Environment variables verified for production
- [ ] `supportsTablet` decision made (recommend `false` for first release)
- [ ] `app.json` fully updated
- [ ] Code quality checks pass (`tsc --noEmit`, `expo lint`, `jest`, `npm audit`)

### Additional Requirements for This Guide

You will also need:

- [ ] **EAS CLI installed globally**: Run `npm install -g eas-cli` if you haven't already
- [ ] **An Expo account**: You should already be logged into the `589scouting` Expo organization. Verify with `eas whoami`
- [ ] **The latest code committed and pushed**: EAS Build requires a clean git working directory (your `eas.json` has `"requireCommit": true`)
- [ ] **A computer with internet access**: iOS builds happen on EAS servers (in the cloud), not on your local machine, so you do NOT need a Mac

> **Important**: You do NOT need a Mac to build for iOS using EAS Build. This is one of the biggest advantages of using Expo/EAS -- the build happens on Apple's and EAS's infrastructure in the cloud. You only need a Mac if you want to use Xcode directly, which we are not doing.

---

## 2. Understanding iOS Code Signing

This section is **conceptual only** -- you do not need to do anything manually here. But understanding code signing will save you a lot of confusion later, because it is the single most confusing part of iOS development.

### Why Apple Requires Code Signing

Every app that runs on an iPhone must be "code signed." This is Apple's way of ensuring:

1. **Identity**: The app came from a known, registered developer (not some random person)
2. **Integrity**: The app hasn't been tampered with since the developer built it
3. **Trust**: The developer agreed to Apple's rules and paid the $99/year fee

Think of it like a wax seal on a letter in medieval times -- it proves who sent it and that nobody opened it along the way.

### What Are Certificates?

A **certificate** is a digital file that proves your identity as a developer. Apple issues these through their Developer portal. There are two types:

| Certificate Type | Purpose | When It's Used |
|-----------------|---------|----------------|
| **Development** | Testing on your own devices | During development, installing directly to a plugged-in iPhone |
| **Distribution** | Publishing to App Store or TestFlight | When building the final app for submission |

For publishing to the App Store, you need a **Distribution certificate**.

### What Are Provisioning Profiles?

A **provisioning profile** is a file that ties together three things:

```
┌─────────────────────────────────────────────────┐
│              Provisioning Profile                │
│                                                  │
│  ┌──────────────┐                               │
│  │ Certificate  │  Who is allowed to build?     │
│  └──────────────┘                               │
│  ┌──────────────┐                               │
│  │   App ID     │  Which app is this for?       │
│  │  (Bundle ID) │  (com.falkonrobotics.scouting)│
│  └──────────────┘                               │
│  ┌──────────────┐                               │
│  │   Devices    │  Which devices can run it?    │
│  │  (or "any"   │  (App Store = any device)     │
│  │   for store) │                               │
│  └──────────────┘                               │
└─────────────────────────────────────────────────┘
```

For App Store distribution, the provisioning profile says "this app, signed by this developer, can be distributed to anyone through the App Store."

### Development vs Distribution

| | Development | Distribution |
|---|---|---|
| **Who can install?** | Only specific registered devices (up to 100) | Anyone (via App Store or TestFlight) |
| **Certificate type** | Development certificate | Distribution certificate |
| **Profile type** | Development provisioning profile | App Store provisioning profile |
| **Purpose** | Testing during development | Publishing to the App Store |

### The GREAT News: EAS Handles This Automatically

Here is the best part: **you do not need to manually create certificates, provisioning profiles, or touch the Apple Developer portal for code signing.** EAS Build manages all of this for you.

When you run `eas build --platform ios`, EAS will:

1. Log into the Apple Developer portal (using Mr. Poole's credentials)
2. Create a Distribution certificate (if one doesn't exist)
3. Create an App Store provisioning profile (if one doesn't exist)
4. Download both files
5. Use them to sign your app
6. Store the credentials securely on EAS servers for future builds

This is a massive time-saver. Doing this manually involves Keychain Access, Certificate Signing Requests, downloading files from the Apple portal, and configuring Xcode -- none of which you need to do.

### The Catch

**Mr. Poole's Apple Developer credentials are needed during the first build** so that EAS can log into the Apple Developer portal and create/download the signing certificates. After the first successful build, EAS caches these credentials on their servers, so future builds may not need Mr. Poole to be present.

This is why Part 2 of this guide requires scheduling time with Mr. Poole.

---

## 3. Understanding the iOS Build Process

### What EAS Build Does

When you run `eas build --platform ios --profile production`, here is what happens behind the scenes:

```
Your Computer                    EAS Cloud Servers                Apple
─────────────                    ──────────────────               ─────
     │                                  │                           │
     │  1. Upload project files         │                           │
     │ ────────────────────────────►    │                           │
     │                                  │                           │
     │                                  │  2. Fetch signing certs   │
     │                                  │ ─────────────────────────►│
     │                                  │                           │
     │                                  │  3. Certs returned        │
     │                                  │ ◄─────────────────────────│
     │                                  │                           │
     │                                  │  4. Install dependencies  │
     │                                  │     (npm install)         │
     │                                  │                           │
     │                                  │  5. Run expo prebuild     │
     │                                  │     (generate native iOS  │
     │                                  │      project files)       │
     │                                  │                           │
     │                                  │  6. Build with Xcode      │
     │                                  │     (compile Swift/ObjC)  │
     │                                  │                           │
     │                                  │  7. Code sign the app     │
     │                                  │                           │
     │  8. Build complete!              │                           │
     │ ◄────────────────────────────    │                           │
     │     (download link for .ipa)     │                           │
```

### What Is an IPA File?

An `.ipa` file (iOS App Store Package) is the iOS equivalent of Android's `.aab` file. It is a compressed archive that contains:

- Your compiled app code
- All assets (images, fonts, etc.)
- The code signature
- The provisioning profile
- App metadata (Info.plist)

You cannot install an `.ipa` directly on an iPhone (unlike Android APKs). Instead, it must go through one of these channels:

| Channel | Purpose |
|---------|---------|
| **App Store** | Public distribution to all iPhone users |
| **TestFlight** | Beta testing (up to 10,000 testers) |
| **Ad Hoc** | Direct install to up to 100 registered devices |
| **Enterprise** | Internal company distribution (requires separate $299/year program) |

We will use **TestFlight** for testing and **App Store** for final publication.

### Why You Cannot Build iOS Locally on Windows

iOS apps can only be compiled using Apple's Xcode toolchain, which runs only on macOS. Since our team uses Windows computers, we have two options:

1. **EAS Build (what we use)**: Upload the project to EAS servers, which run macOS and Xcode in the cloud. This is the easiest and recommended approach.
2. **Xcode on a Mac**: If someone on the team has a Mac, they could build locally. But this requires manual code signing setup, which is significantly more complicated.

EAS Build is the clear winner here. It costs nothing for the free tier (which includes a limited number of builds per month), and the `589scouting` Expo account should be set up for this.

### Build Times

Expect these approximate build times:

| Stage | Time |
|-------|------|
| Uploading project | 1-3 minutes |
| Waiting in queue | 0-15 minutes (depends on EAS load) |
| Installing dependencies | 2-5 minutes |
| Compiling native code | 5-15 minutes |
| **Total** | **15-30 minutes** |

You can monitor the build progress in your terminal or at [expo.dev](https://expo.dev) under the `589scouting` account.

---

## 4. Configure eas.json for iOS

### Current Configuration

Your current `eas.json` looks like this:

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
    "production": {}
  }
}
```

### What Each Section Means

| Section | Purpose |
|---------|---------|
| `cli.version` | Minimum EAS CLI version required |
| `cli.appVersionSource: "remote"` | EAS tracks the version number on its servers (you don't have to manually bump `buildNumber` in `app.json`) |
| `cli.requireCommit: true` | EAS won't build unless all changes are committed to git -- this is a safety net |
| `build.production.autoIncrement: true` | Automatically increments the iOS `buildNumber` (and Android `versionCode`) each build -- Apple requires each upload to have a higher build number |
| `submit.production` | Configuration for `eas submit` -- currently empty, which means it will prompt for credentials interactively |

### Adding the iOS Submit Configuration

After Mr. Poole creates the app in App Store Connect (Step 7), you will get a numeric **App Store Connect App ID** (also called the "Apple ID" for the app -- not to be confused with Mr. Poole's Apple ID email). You will need to add it to the submit section.

Update `eas.json` to look like this:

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
        "ascAppId": "YOUR_APP_STORE_CONNECT_APP_ID"
      }
    }
  }
}
```

Replace `YOUR_APP_STORE_CONNECT_APP_ID` with the actual numeric ID after Mr. Poole creates the app (Step 7). It will be a number like `6504837291`.

### Where Do Apple Credentials Go?

You might notice there is no Apple ID or password in `eas.json`. That is intentional. **Apple credentials are entered interactively** when you run `eas build` or `eas submit`. EAS prompts you in the terminal:

```
? What Apple account do you want to log in with? > [Mr. Poole enters email]
? Password? > [Mr. Poole enters password]
? Two-factor authentication code? > [Mr. Poole enters 2FA code from his phone]
```

This is more secure than storing credentials in a file. After the first build, EAS caches the signing certificates (not the password) on its servers, so future builds may only need the Apple ID and password if the session has expired.

> **Important**: Never put Apple credentials in `eas.json`, `.env`, or any file that gets committed to git.

### Commit Your eas.json Changes

Once you have updated `eas.json` (you can leave `ascAppId` as a placeholder for now and update it after Step 7):

```bash
cd Frontend
git add eas.json
git commit -m "configure eas.json for iOS App Store submission"
```

---

## 5. Prepare iOS-Specific Metadata

The Apple App Store requires several pieces of metadata that Google Play does not. Prepare all of these now so they are ready when you get to App Store Connect with Mr. Poole.

### Keywords (100 characters total, comma-separated)

Apple lets you specify keywords that help people find your app in App Store search. These are different from your description -- they are hidden metadata that only Apple's search algorithm sees.

**Rules:**
- Maximum 100 characters total (including commas and spaces)
- Comma-separated
- Don't repeat words that are already in your app name (Apple already indexes those)
- Use singular forms (Apple matches plurals automatically)
- Don't include "app" or "free" (Apple ignores these)

**Example:**

```
FRC,scouting,FIRST,robotics,competition,alliance,match,team,589,robot,pit
```

That is 73 characters -- you have room for more. Brainstorm additional terms someone might search for:

```
FRC,scouting,FIRST,robotics,competition,alliance,match,team,589,robot,pit,score,ranking
```

That is 87 characters -- still under the 100-character limit.

**Write yours here:** `____________________________`

### Subtitle (30 characters maximum)

The subtitle appears directly under your app name in the App Store. It should be a short tagline that describes what the app does.

**Examples:**
- "FRC Competition Scouting Tool" (29 characters)
- "FRC Match & Pit Scouting" (24 characters)
- "Scout Robots at FRC Events" (26 characters)

**Write yours here:** `____________________________`

### Support URL (required)

Apple requires a URL where users can get help with your app. Options:

| Option | URL Example |
|--------|------------|
| Team website | `https://589falkonroboticsscouting.com/support` |
| GitHub Issues page | `https://github.com/CVHSFRC589/2026_589_Scouting_App/issues` |
| Team email | Can use a `mailto:` link, but a real webpage is better |
| Google Form | Create a simple support form and link to it |

**Write yours here:** `____________________________`

### Marketing URL (optional)

A link to your app's marketing page. This could be the same as your team website or a dedicated landing page. This is optional -- you can skip it for the first release.

### App Review Contact Information

When Apple reviews your app, they may need to contact you with questions. You must provide:

| Field | What to Enter |
|-------|--------------|
| **First Name** | Mr. Poole's first name (or team lead) |
| **Last Name** | Mr. Poole's last name (or team lead) |
| **Phone Number** | School phone number or Mr. Poole's contact number |
| **Email** | Mr. Poole's school email or team email |

### App Review Notes

This is a text field where you can leave notes for the Apple reviewer. This is **critical** if your app requires login. The reviewer needs to be able to test your app, and they will not create an account.

**What to include:**

```
This is a scouting app used by FRC (FIRST Robotics Competition) Team 589
for recording robot performance data at competitions.

DEMO ACCOUNT:
Email: reviewer@example.com
Password: [create a test password]

NOTES:
- The app is designed for use during FRC competitions. Some features
  (like match scouting) require an active competition event to display
  real data. The leaderboard and robot data screens will show data from
  our most recent competition.
- The app uses the camera for taking photos of robots during pit scouting.
  This feature can be tested by navigating to any team's pit scouting page.
- "The Blue Alliance" integration pulls official FRC match data from
  thebluealliance.com.
```

> **Action Item**: Before submitting for review, create a test account in your Supabase auth system specifically for the Apple reviewer. Use a simple email/password combination. Make sure this account has access to see some sample data so the reviewer can actually test the app.

### Export Compliance

Apple asks: "Does your app use encryption?"

The answer is **Yes** -- because your app uses HTTPS to communicate with Supabase. HTTPS uses TLS encryption.

But don't worry -- this is standard encryption that is exempt from export regulations. Here is exactly what to select:

| Question | Answer |
|----------|--------|
| "Does your app use encryption?" | **Yes** |
| "Does your app qualify for any of the exemptions provided in Category 5, Part 2 of the U.S. Export Administration Regulations?" | **Yes** |
| "Does your app implement or access encryption that is not covered by exemptions?" | **No** |

In simpler terms: you select **"Yes, but my app only uses standard encryption (HTTPS/TLS)"** which qualifies for an exemption. Nearly every modern app selects this option because nearly every app uses HTTPS.

You can also add a key to your `app.json` under `ios.infoPlist` to skip this question on every build:

```json
"ios": {
  "infoPlist": {
    "NSCameraUsageDescription": "We need camera access to photograph robots during pit scouting.",
    "ITSAppUsesNonExemptEncryption": false
  }
}
```

Setting `ITSAppUsesNonExemptEncryption` to `false` tells Apple "my app only uses exempt encryption (standard HTTPS)" and skips the compliance prompt in App Store Connect. This is the correct value for our app.

### Save All Your iOS Metadata

Create a section in your store listing document (or `Frontend/store-listing.md`) with all of the above information so it is ready to copy-paste during the App Store Connect setup:

```markdown
## Apple App Store Metadata

**Keywords:** FRC,scouting,FIRST,robotics,competition,alliance,match,team,589,robot,pit,score,ranking
**Subtitle:** FRC Competition Scouting Tool
**Support URL:** [your URL]
**Marketing URL:** [optional]
**Review Contact:** [name, email, phone]
**Review Notes:** [see above template]
**Demo Account:** reviewer@example.com / [password]
**Export Compliance:** Standard encryption exemption (ITSAppUsesNonExemptEncryption = false)
```

---

# Part 2: Steps With Mr. Poole (Account Access Required)

> **IMPORTANT**: The steps in Part 2 require Mr. Poole's Apple Developer account credentials. Schedule a time to work through these steps together. iOS requires more account interaction than Android because of code signing, App Store Connect setup, and TestFlight configuration.
>
> **Estimated time needed with Mr. Poole**: 1-2 hours for the first session (Steps 6-9), plus a follow-up session for Steps 10-11 after beta testing.

---

## 6. With Mr. Poole: Verify Apple Developer Program

### Check the Membership

Have Mr. Poole log into [developer.apple.com](https://developer.apple.com) and navigate to **Account > Membership**.

Verify:

| Item | What to Check |
|------|--------------|
| **Membership type** | Apple Developer Program (NOT "Apple Developer" without "Program" -- the free tier can't publish to the App Store) |
| **Status** | Active |
| **Expiration date** | Make sure it won't expire before your competition season ends |
| **Cost** | $99/year (Apple charges annually) |
| **Account holder** | Mr. Poole's name or the school/organization name |

### Account Type: Individual vs Organization

Apple offers two account types:

| Type | Cost | Requirements | App Store Display |
|------|------|-------------|-------------------|
| **Individual** | $99/year | Apple ID + payment | Shows Mr. Poole's personal name as developer |
| **Organization** | $99/year | Apple ID + D-U-N-S number + payment | Shows organization name (e.g., "CVHS Falkon Robotics") |

**What is a D-U-N-S number?** It is a unique 9-digit identifier for businesses, issued by Dun & Bradstreet. Schools and school clubs can get one for free, but it takes 1-2 weeks.

**Recommendation**: Either type works. If Mr. Poole already has an Individual account, that is fine for now. If you have time, an Organization account looks more professional because the App Store listing shows "CVHS Falkon Robotics" instead of a person's name.

### If the Program Is Not Active

If Mr. Poole does not have an active Apple Developer Program membership:

1. Go to [developer.apple.com/programs/enroll/](https://developer.apple.com/programs/enroll/)
2. Sign in with an Apple ID
3. Follow the enrollment steps
4. Pay the $99 annual fee
5. Enrollment is usually approved within 48 hours (sometimes instantly)

> **Note**: You cannot proceed with any of the remaining steps until the Apple Developer Program membership is active. Plan accordingly.

---

## 7. With Mr. Poole: Register the App in App Store Connect

This step has two parts: first register the Bundle ID in the Developer portal, then create the app in App Store Connect.

### Step 1: Register the Bundle ID

The Bundle ID is the unique identifier for your app (e.g., `com.falkonrobotics.scouting`). You decided on this in the prep guide -- now it needs to be registered with Apple.

1. Go to [developer.apple.com](https://developer.apple.com) and sign in
2. Navigate to **Certificates, Identifiers & Profiles** (in the left sidebar or under "Program resources")
3. Click **Identifiers** in the left sidebar
4. Click the **+** (plus) button to register a new identifier
5. Select **App IDs** and click **Continue**
6. Select **App** (not "App Clip") and click **Continue**
7. Fill in:
   - **Description**: `Falkon Scouting` (this is just for your reference in the portal)
   - **Bundle ID**: Select **Explicit** and enter your bundle identifier (e.g., `com.falkonrobotics.scouting`)
8. Under **Capabilities**, you don't need to enable anything special. The default capabilities are sufficient for our app.
9. Click **Continue**, then **Register**

### Step 2: Create the App in App Store Connect

Now go to [appstoreconnect.apple.com](https://appstoreconnect.apple.com) and sign in with the same Apple ID.

1. Click **My Apps** (or **Apps** in the top navigation)
2. Click the **+** button in the top-left corner
3. Select **New App**
4. Fill in the following:

| Field | What to Enter | Notes |
|-------|--------------|-------|
| **Platforms** | Check **iOS** | You can add macOS later if wanted |
| **Name** | `Falkon Scouting` (or your chosen app name) | Must be unique on the App Store (max 30 chars) |
| **Primary Language** | English (U.S.) | |
| **Bundle ID** | Select the one you just registered | It should appear in the dropdown |
| **SKU** | `falkonscouting2026` | Any unique string -- it's an internal identifier, not shown to users |
| **User Access** | Full Access | |

5. Click **Create**

### Step 3: Note the App Store Connect App ID

After creating the app, you will be taken to the app's page in App Store Connect. Find the **Apple ID** (also labeled "App Store Connect App ID" in some places). It is a numeric ID like `6504837291`.

**Write it down!** Students need this ID to update `eas.json`:

```
Our App Store Connect App ID: ____________________________
```

Go back to `eas.json` and update the submit section:

```json
"submit": {
  "production": {
    "ios": {
      "ascAppId": "6504837291"
    }
  }
}
```

(Replace with your actual ID.)

### Step 4: Fill in App Information

While you are in App Store Connect, start filling in the app's metadata. Navigate through the tabs:

**App Information tab:**
- **Subtitle**: Enter the 30-character subtitle you prepared
- **Category**: Select **Utilities** as the primary category (or **Education** if you prefer)
- **Secondary Category**: Optional -- **Education** works if you used Utilities as primary
- **Content Rights**: Select "This app does not contain, show, or access third-party content"
- **Age Rating**: Click **Edit** and answer the questionnaire. For a scouting app, all answers should be "None" or "No" -- this should result in a 4+ rating.

**Pricing and Availability tab:**
- **Price**: Free
- **Availability**: Make available in all territories (or just United States if you prefer)

**App Privacy tab:**
- **Privacy Policy URL**: Enter the URL from the prep guide
- **Data collection**: Click **Get Started** and declare what data you collect:
  - **Contact Info** > Email Address (used for account creation)
  - **User Content** > Photos or Videos (robot photos from pit scouting)
  - **Identifiers** > User ID (username/team number)
  - For each data type, indicate: collected, linked to user, used for "App Functionality"
  - You are NOT using data for tracking, advertising, or analytics

> **Note**: You do not need to fill in the screenshots, description, and build information right now -- those come in Step 11 when you submit for review. But you can start filling them in if you want.

---

## 8. With Mr. Poole: Create the Production Build

This is the step where EAS Build compiles your app into an `.ipa` file. The **first build** requires Mr. Poole because EAS needs Apple Developer credentials to create code signing certificates.

### Before You Build

Double-check these items:

- [ ] All code changes are committed and pushed (`git status` shows clean working directory)
- [ ] `app.json` has the correct `bundleIdentifier` (the one you registered in Step 7)
- [ ] `eas.json` is updated with the `ascAppId`
- [ ] Your Expo account is logged in: run `eas whoami` -- should show `589scouting`

### Run the Build

Open a terminal in the `Frontend` directory and run:

```bash
cd Frontend
eas build --platform ios --profile production
```

### What Happens Next

EAS will walk you through several prompts. Here is what to expect:

**Prompt 1: Apple Developer credentials**

```
Accessing Apple Developer Portal...
? What Apple account do you want to log in with? >
```

**Mr. Poole enters his Apple ID email address.**

```
? Password? >
```

**Mr. Poole enters his Apple ID password.** (The password is hidden -- no characters will appear as he types.)

**Prompt 2: Two-Factor Authentication (likely)**

```
? Two-factor authentication code? >
```

**Mr. Poole checks his iPhone/Mac for the 6-digit verification code and enters it.**

> **Tip**: Make sure Mr. Poole has his trusted device nearby. Apple sends 2FA codes to trusted devices (iPhone, iPad, or Mac signed into the same Apple ID).

**Prompt 3: Code Signing (first build only)**

```
? Do you want to let EAS handle code signing for you? > Yes
```

**Select Yes.** EAS will then:
- Create a new Apple Distribution certificate
- Create a new App Store provisioning profile
- Download both and store them on EAS servers

You may also see:

```
? Generate a new Apple Distribution Certificate? > Yes
? Generate a new Apple Provisioning Profile? > Yes
```

**Select Yes to both.**

**After the prompts:**

EAS uploads your project and starts the cloud build. You will see output like:

```
Build details: https://expo.dev/accounts/589scouting/projects/.../builds/...
Waiting for build to complete. You can press Ctrl+C to exit.
Build in progress...
```

You can follow the link to watch the build progress in your browser, or wait in the terminal.

### Build Complete

When the build finishes successfully, you will see:

```
Build finished.

🍎 iOS build:
https://expo.dev/accounts/589scouting/projects/.../builds/...
```

The link will take you to the build page where you can download the `.ipa` file.

### How to Download the .ipa File

1. Click the build link in the terminal output (or go to [expo.dev](https://expo.dev), navigate to the project, and find the build under **Builds**)
2. Click **Download** to save the `.ipa` file to your computer
3. Save it somewhere safe -- you might need it for submission or Transporter

> **Note**: You do not need to download the `.ipa` if you plan to use `eas submit` (Option A in Step 9), because EAS Submit can automatically find and upload the latest build.

### Common Build Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `"Error: Git working directory is not clean"` | Uncommitted changes | Run `git add .` and `git commit -m "message"` |
| `"Apple Developer account not found"` | Wrong Apple ID or expired membership | Verify account at developer.apple.com |
| `"Maximum number of certificates generated"` | Apple limits you to 3 distribution certificates | Go to developer.apple.com > Certificates, revoke an old one, and retry |
| `"Invalid bundle identifier"` | Bundle ID in `app.json` doesn't match what's registered in Apple's portal | Register the exact Bundle ID in Step 7, or fix `app.json` |
| `"Provisioning profile does not match"` | Mismatch between certificate and profile | Let EAS regenerate both by selecting "Generate new" when prompted |
| `"Build failed: Unable to install dependencies"` | npm dependency issue | Run `npm install` locally, fix any errors, commit, and retry |
| `"Build timeout"` | Build took too long | Retry -- EAS sometimes has queue delays |

### About Credential Caching

After the first successful build, EAS stores:
- The Distribution certificate (securely encrypted on EAS servers)
- The provisioning profile

This means **future builds may not require Mr. Poole's presence**. EAS will use the cached credentials. However, the cached session may expire (Apple sessions typically last a few weeks to a few months), at which point EAS will prompt for Apple ID credentials again.

**Bottom line**: After the first build, students can probably run subsequent builds on their own. But keep Mr. Poole's availability in mind in case credentials need to be re-entered.

---

## 9. With Mr. Poole: Submit to App Store Connect

After the build succeeds, you need to upload the `.ipa` file to App Store Connect. There are two ways to do this.

### Option A: Use EAS Submit (Recommended)

This is the easiest method. Run:

```bash
cd Frontend
eas submit --platform ios
```

EAS will prompt for which build to submit. Select the latest production build from the list.

EAS will then prompt for Apple credentials (Mr. Poole enters these):

```
? What Apple account do you want to log in with? > [Mr. Poole's Apple ID]
? Password? > [Mr. Poole's password]
```

If you configured `ascAppId` in `eas.json` (Step 4), EAS knows which App Store Connect app to upload to. If not, it will ask you to enter the App Store Connect App ID.

After submission, you should see:

```
Successfully submitted build to Apple App Store Connect!
```

### Option B: Use Transporter (Requires a Mac)

If `eas submit` is giving you trouble, you can upload manually using Apple's **Transporter** app:

1. Open the **Mac App Store** on any Mac
2. Search for **Transporter** (by Apple) and install it (free)
3. Open Transporter and sign in with Mr. Poole's Apple ID
4. Download the `.ipa` file from EAS (see Step 8)
5. Drag the `.ipa` file into the Transporter window
6. Click **Deliver**

Transporter will validate and upload the build. This typically takes 5-10 minutes depending on file size and internet speed.

### After Upload: Build Processing

After the upload (via either method), the build goes through Apple's processing pipeline:

1. **Uploading**: Your `.ipa` is sent to Apple's servers
2. **Processing**: Apple validates the binary, checks code signing, and runs automated tests (15-30 minutes)
3. **Available**: The build appears in App Store Connect under the **TestFlight** tab

You will receive an email at the Apple ID email address when processing is complete.

### "Missing Compliance" Warning

After the build is processed, you will likely see a yellow warning banner in App Store Connect that says:

> **Missing Compliance** - Manage export compliance information for this build.

This is the export compliance question from Step 5. To resolve it:

1. In App Store Connect, go to your app
2. Click **TestFlight** in the top navigation
3. Find the build and click on it
4. Click **Manage** next to the "Missing Compliance" warning
5. Answer: "Yes, but it only uses exempt encryption" (or words to that effect)
6. Submit

Alternatively, if you added `ITSAppUsesNonExemptEncryption: false` to your `app.json` (as recommended in Step 5), this warning will not appear -- Apple reads that flag from the binary and automatically marks compliance as complete.

### Troubleshooting Upload Issues

| Issue | Fix |
|-------|-----|
| `"Could not find app with bundle identifier"` | The bundle ID in your build doesn't match what's registered in App Store Connect. Go back to Step 7 and verify. |
| `"Invalid Binary"` | The `.ipa` has an issue -- check that the build completed successfully, that the provisioning profile is correct, and that the bundle ID matches |
| `"App Store Connect failed to process"` | Wait 30 minutes and check again. Processing sometimes takes longer than expected. If it still fails, rebuild and resubmit. |
| `"Authentication failed"` | Apple ID credentials are wrong or 2FA timed out. Try again with Mr. Poole. |

---

## 10. With Mr. Poole: TestFlight Beta Testing

Before submitting to the App Store for public release, you should test the production build using TestFlight. This is Apple's official beta testing platform, and it is an incredibly useful tool.

### What Is TestFlight?

TestFlight is an Apple app that lets you distribute beta versions of your app to testers before it goes live on the App Store. Think of it as a "soft launch" -- you can find and fix bugs before real users see the app.

### Internal vs External Testing

| | Internal Testers | External Testers |
|---|---|---|
| **Who** | People in the Apple Developer team | Anyone with an email address |
| **Limit** | Up to 25 people | Up to 10,000 people |
| **Review required?** | No -- available immediately | Yes -- Apple does a quick TestFlight review (24-48 hours) |
| **Best for** | Core team members (students, Mr. Poole) | Wider testing with other teams or parents |

For your first round of testing, **internal testers** is the way to go. It is faster (no review wait) and limited to your team.

### Step 1: Add Internal Testers

Mr. Poole does this in App Store Connect:

1. Go to [appstoreconnect.apple.com](https://appstoreconnect.apple.com)
2. Click **Users and Access** in the top navigation
3. Click the **+** button to add new users
4. For each student tester:
   - Enter their **Apple ID email** (the email they use for their personal Apple ID / iCloud)
   - Set their role to **App Manager** or **Developer** (either works for TestFlight)
   - Click **Invite**
5. Each invited person receives an email and must accept the invitation

Alternatively, in the app's **TestFlight** tab:
1. Click **Internal Group** (or create a new group like "Team 589 Testers")
2. Click the **+** next to Testers
3. Select the team members or add new ones by email

### Step 2: Enable the Build for Testing

1. In App Store Connect, go to your app > **TestFlight** tab
2. Find the build you uploaded in Step 9
3. Make sure it says "Ready to Test" (not "Processing" or "Missing Compliance")
4. If there is a "Missing Compliance" warning, resolve it (see Step 9)
5. The build should automatically become available to internal testers

### Step 3: Students Install TestFlight and the App

Each tester (student) does the following on their **iPhone**:

1. **Download TestFlight** from the App Store (it is a free app by Apple)
2. Open the **invitation email** from App Store Connect and tap **Accept**
3. Open **TestFlight**
4. The Falkon Scouting app should appear in the list
5. Tap **Install**
6. The app installs on the home screen with an orange dot indicating it is a beta version

### Step 4: Test the App

Test every feature systematically. Here is a checklist:

- [ ] App launches without crashing
- [ ] Login/signup works
- [ ] Home screen leaderboard loads data
- [ ] Match scouting full flow works (Pregame > Auto > Tele > Post)
- [ ] Data submits successfully to Supabase
- [ ] Pit scouting works, including taking a robot photo with the camera
- [ ] Leaderboard sorts correctly
- [ ] Robot Data page shows pit scouting info
- [ ] Team Data shows match history
- [ ] The Blue Alliance data loads
- [ ] Logout works
- [ ] App works on different iPhone models (test on the oldest iPhone anyone has)
- [ ] App works on different iOS versions (oldest supported version)

### Step 5: Provide Feedback Through TestFlight

TestFlight has a built-in feedback mechanism:

1. **Screenshot feedback**: Take a screenshot while using the app, and TestFlight will prompt you to annotate and submit feedback
2. **Shake to report**: Shake the iPhone while the app is running to bring up a feedback form
3. **Crash reports**: If the app crashes, TestFlight automatically collects a crash report and sends it to App Store Connect

Mr. Poole can view all feedback and crash reports in App Store Connect under the TestFlight tab.

### How Long to Beta Test

For your first release, test for **at least 3-5 days** with the team. This gives you time to:

- Find crash-causing bugs that only happen on certain devices
- Verify data is being stored correctly in Supabase
- Test during an actual competition practice or scrimmage if timing allows
- Get feedback on the user experience from people who didn't build the app

If you find bugs during testing, fix them, and push a new build using the process below.

### Step 6: Pushing Updated Builds During TestFlight Testing

When testers find bugs or you want to push improvements during the TestFlight testing period, you do NOT need Mr. Poole for every update (as long as the cached Apple credentials haven't expired). Here is the full process from code fix to updated TestFlight build:

**1. Fix the code and commit**

Make your changes in the code, then commit and push:

```bash
cd Frontend
git add -A
git commit -m "fix: describe what you fixed"
git push
```

> **Remember**: `eas.json` has `"requireCommit": true`, so EAS will refuse to build if you have uncommitted changes. Always commit first.

**2. Build a new version**

```bash
eas build --platform ios --profile production
```

You do NOT need to bump the `version` in `app.json` for TestFlight updates. EAS automatically increments the `buildNumber` for you (because `"autoIncrement": true` is set in `eas.json`). Apple uses the build number -- not the version number -- to distinguish between TestFlight builds.

| Field | When to Change | Who Changes It |
|-------|---------------|----------------|
| `version` (e.g., "1.0.0") | Only when submitting a new version to the App Store | You, manually in `app.json` |
| `buildNumber` (e.g., 1, 2, 3...) | Every build | EAS, automatically |

So if you are on version `1.0.0` and push 5 TestFlight builds during testing, they will be `1.0.0 (1)`, `1.0.0 (2)`, `1.0.0 (3)`, etc.

**3. Submit the new build to TestFlight**

After the build succeeds:

```bash
eas submit --platform ios --latest
```

The `--latest` flag tells EAS to submit the most recent successful build. You can also select a specific build if prompted.

**4. Wait for processing**

After submission, Apple processes the build (usually 5-15 minutes). You will see the new build appear in App Store Connect under the **TestFlight** tab with status "Processing." Once it changes to "Ready to Test," testers will be notified.

**5. Testers get the update**

TestFlight handles updates automatically:

- If testers have **automatic updates enabled** in TestFlight settings, the new build downloads in the background and installs the next time they open the app
- If automatic updates are off, testers will see an **Update** button next to the app in TestFlight
- Testers do NOT need to uninstall and reinstall -- TestFlight replaces the old build in place

**6. If EAS asks for Apple credentials again**

Apple login sessions expire after a few weeks. If `eas build` or `eas submit` prompts for Apple credentials and Mr. Poole is not available, you are stuck until he can enter them. Plan accordingly -- try to batch your TestFlight updates rather than pushing every small fix individually.

**Quick reference -- the complete update cycle:**

```bash
# 1. Fix code and commit
git add -A && git commit -m "fix: description" && git push

# 2. Build
eas build --platform ios --profile production

# 3. Submit (after build succeeds)
eas submit --platform ios --latest
```

That's it -- three commands. The whole cycle takes about 20-40 minutes (mostly waiting for the cloud build and Apple processing).

### TestFlight Build Expiration

TestFlight builds expire after **90 days**. After that, testers can no longer open the app. This is by design -- beta builds are temporary. Once you publish to the App Store, testers should switch to the official release.

---

## 11. With Mr. Poole: Submit for App Store Review

This is the final step -- submitting your app for Apple's review. Once approved, it will be live on the App Store for anyone to download.

> **Deeper dive available**: For a more detailed walkthrough of this transition -- including release strategies (manual vs automatic vs phased), how to write reviewer notes that prevent rejection, what to do while waiting for review, and how to handle rejection -- see **`TESTFLIGHT_TO_APP_STORE_GUIDE.md`**. That guide is focused specifically on the TestFlight → App Store step and complements the shorter treatment here.

### Step 1: Prepare the App Store Listing

In App Store Connect, go to your app and click the **App Store** tab. You will see a section for your current version (1.0). Fill in everything:

**Screenshots:**
1. Click the **iPhone 6.7"** section (this covers iPhone 15 Pro Max / iPhone 14 Pro Max)
2. Drag and drop or upload your screenshots (minimum 3, maximum 10)
3. If you set `supportsTablet: false` in `app.json`, you do NOT need iPad screenshots
4. If `supportsTablet: true`, you also need to upload **iPad Pro 12.9"** screenshots (2048 x 2732)
5. Screenshots should be in the order you want them displayed (first one is most important)

**App Description:**
- **Promotional Text**: Up to 170 characters. This can be changed anytime without a new review. Use the short description from the prep guide.
- **Description**: Up to 4000 characters. This can only be changed with a new version submission. Use the full description from the prep guide.
- **Keywords**: Enter the comma-separated keywords from Step 5 (max 100 characters)

**What's New in This Version:**
- For version 1.0, write something like: "Initial release of Falkon Scouting -- FRC competition scouting app for Team 589."

**App Icon:**
- This is automatically pulled from your build (from the `icon` field in `app.json`). You should see it displayed. Verify it looks correct.

### Step 2: Select the Build

1. Scroll down to the **Build** section on the App Store page
2. Click the **+** button (or "Select a build")
3. Choose the build you uploaded and tested via TestFlight
4. If you see multiple builds, select the one with the highest build number (the most recent)

### Step 3: Fill in App Review Information

Scroll down to the **App Review Information** section:

| Field | What to Enter |
|-------|--------------|
| **Sign-in required** | Yes (check this box) |
| **User name** | `reviewer@example.com` (or whatever demo account you created) |
| **Password** | The password for the demo account |
| **First name** | Contact person's first name |
| **Last name** | Contact person's last name |
| **Phone number** | Contact phone number |
| **Email address** | Contact email |
| **Notes** | See the review notes you prepared in Step 5 |

> **CRITICAL**: If your app requires login and you do NOT provide demo credentials, Apple WILL reject your app. This is one of the most common rejection reasons. Create the demo account before submitting.

### Step 4: Version Release Settings

At the top of the version page, you will see a **Version Release** section:

| Option | Meaning |
|--------|---------|
| **Automatically release this version** | As soon as Apple approves it, it goes live |
| **Manually release this version** | After Apple approves, you decide when to make it live |
| **Automatically release after a specific date** | Schedule a launch date |

**Recommendation**: For your first release, choose **"Manually release this version"**. This way, after Apple approves it, you have control over exactly when it goes live. You might want to coordinate the launch with a competition or team event.

### Step 5: Submit for Review

1. Review everything one final time -- screenshots, description, review credentials, build
2. Click **Submit for Review** (blue button in the top-right corner)
3. You may be asked to confirm export compliance and content rights one more time
4. Click **Submit**

Your app status will change to **"Waiting for Review"**.

### Review Timeline

| Status | Meaning | Typical Duration |
|--------|---------|-----------------|
| **Waiting for Review** | In Apple's queue | A few hours to 1-2 days |
| **In Review** | A human reviewer is looking at your app | A few hours |
| **Pending Developer Release** | Approved! Waiting for you to release (if manual) | Until you click "Release" |
| **Ready for Distribution** | Live on the App Store | Immediate |
| **Rejected** | Apple found issues that need to be fixed | See below |

**Typical total review time**: 24-48 hours. Sometimes as fast as a few hours. During busy periods (like right after WWDC or holidays), it can take up to a week.

### Common Rejection Reasons and How to Fix Them

| Rejection Reason | What It Means | How to Fix |
|-----------------|---------------|------------|
| **Crashes on launch** | The app crashed when the reviewer opened it | Fix the crash, rebuild, resubmit. Check crash logs in App Store Connect. |
| **Placeholder content** | The reviewer saw "Lorem ipsum", "TODO", "Test", or empty screens | Remove all placeholder text. Make sure screens show real data or clear empty states (e.g., "No matches scouted yet"). |
| **Inadequate permission descriptions** | Your `NSCameraUsageDescription` is too vague | Update the description to clearly explain WHY you need the camera. Our current one ("We need camera access to photograph robots during pit scouting.") should be fine. |
| **Login required with no demo credentials** | Reviewer couldn't test the app because they couldn't log in | Add demo credentials to the App Review Notes (Step 3 above) |
| **Broken links or features** | A feature didn't work during review | Test everything before submitting. Make sure the backend (Supabase) is running and accessible. |
| **Bugs or poor performance** | The app was sluggish or had visible bugs | Fix the issues. If it's a performance problem, check your Supabase queries and image loading. |
| **Insufficient app description** | The description was too vague or didn't match what the app does | Rewrite the description to clearly explain the app's purpose and features |
| **Metadata mismatch** | Screenshots or description don't match what the app actually does | Update screenshots and description to accurately reflect the current app |
| **IPv6 network incompatibility** | Apple tests on IPv6-only networks | This is rarely an issue with Expo/Supabase, but if it is, it usually means a hardcoded IP address somewhere in your code |

### How to Respond to a Rejection

If your app is rejected:

1. **Don't panic** -- rejections are common, especially for first submissions
2. Go to App Store Connect > your app > **App Store** tab
3. You will see the rejection reason in the **Resolution Center** (look for a yellow/red banner)
4. Read the rejection reason carefully -- Apple usually explains exactly what's wrong
5. Fix the issue
6. If it's a code fix: create a new build (Step 8), upload it (Step 9), select the new build
7. If it's a metadata fix: update the description, screenshots, or review notes
8. Click **Reply** in the Resolution Center to explain what you fixed (optional but recommended)
9. Click **Submit for Review** again

Each re-submission goes through the same review process, but Apple often prioritizes re-submissions so the turnaround can be faster (sometimes same-day).

---

# Part 3: After Publication

Congratulations -- your app is on the App Store! But the work doesn't stop here. This section covers maintaining the app after launch.

---

## 12. Pushing Updates

### When to Update

You should push an update when you:
- Fix bugs found by users
- Add new features
- Update the scouting form for a new FRC game season
- Fix security vulnerabilities
- Update Expo SDK or dependencies

### How to Push an Update

**Step 1: Bump the version number**

Update the `version` field in `app.json`:

```json
"version": "1.1.0"
```

Use semantic versioning:
- **1.0.0 --> 1.0.1**: Bug fix (patch)
- **1.0.0 --> 1.1.0**: New feature (minor)
- **1.0.0 --> 2.0.0**: Major changes, new season (major)

The `buildNumber` (iOS) is auto-incremented by EAS (`autoIncrement: true` in `eas.json`), so you don't need to manage that manually.

**Step 2: Commit all changes**

```bash
git add .
git commit -m "v1.1.0: fix leaderboard sorting bug"
git push
```

Remember: `eas.json` has `requireCommit: true`, so the build will fail if you have uncommitted changes.

**Step 3: Create a new build**

```bash
cd Frontend
eas build --platform ios --profile production
```

If EAS's cached Apple credentials are still valid, this may work without Mr. Poole. If the session has expired, EAS will prompt for Apple credentials again -- in that case, you need Mr. Poole.

**Step 4: Submit the build**

```bash
eas submit --platform ios
```

**Step 5: Update the App Store listing**

In App Store Connect:
1. Your app will automatically have a new version section
2. Update the "What's New" field describing the changes
3. Update screenshots if the UI changed
4. Select the new build
5. Submit for review

> **Important**: Every update goes through App Review, just like the initial submission. There is no way to skip the review. Plan for 24-48 hours of review time.

### EAS Update (Over-the-Air Updates)

For JavaScript-only changes (no native code changes), you can use **EAS Update** to push changes instantly without going through App Review:

```bash
eas update --branch production --message "fix typo in scouting form"
```

This is much faster than a full build + review cycle. However, it only works for JavaScript/TypeScript changes. If you changed anything in `app.json`, added a new native module, or updated the Expo SDK, you need a full build.

| Change Type | Full Build Required? | EAS Update OK? |
|------------|---------------------|---------------|
| Fix a typo in a label | No | Yes |
| Change a color/style | No | Yes |
| Fix a JavaScript bug | No | Yes |
| Add a new Expo package | Yes | No |
| Change `app.json` config | Yes | No |
| Update Expo SDK version | Yes | No |

---

## 13. Monitoring

### App Store Connect Analytics

App Store Connect provides analytics about your app:

1. Log into [appstoreconnect.apple.com](https://appstoreconnect.apple.com)
2. Go to your app
3. Click **Analytics** or **App Analytics** in the navigation

Available metrics:

| Metric | What It Tells You |
|--------|------------------|
| **Impressions** | How many times your app appeared in search results |
| **Product Page Views** | How many people tapped on your app to view the listing |
| **Downloads** | How many people installed the app |
| **Active Devices** | How many devices are actively using the app |
| **Sessions** | How many times the app was opened |
| **Crashes** | How many times the app crashed (and on which OS version / device) |
| **Retention** | What percentage of users come back after 1 day, 7 days, 30 days |

### Crash Reports

Crash reports are especially important:

1. In App Store Connect, go to your app
2. Click **Crashes** in the analytics section (or go to **Xcode > Organizer** if you have a Mac)
3. View crash logs grouped by type
4. Each crash report shows: device model, iOS version, and a stack trace

The stack trace tells you where in the code the crash happened. Use this to prioritize bug fixes.

### Ratings and Reviews

Users can rate and review your app on the App Store:

1. In App Store Connect, go to your app > **Ratings and Reviews**
2. You can respond to reviews (this shows publicly)
3. Responding to negative reviews is good practice -- it shows you care about user experience

### TestFlight for Testing Updates

Even after publication, continue using TestFlight for new versions:

1. Build the update
2. Upload to App Store Connect
3. Test via TestFlight with internal testers
4. Once verified, submit the same build for App Store review

This workflow ensures bugs don't reach your public users.

---

## 14. Troubleshooting

### Expired Certificates

**Problem**: After about a year, your Apple Distribution certificate expires. Builds will fail with a signing error.

**Fix**:
1. This requires Mr. Poole's Apple Developer account access
2. Run `eas build --platform ios --profile production`
3. When prompted, tell EAS to generate a new certificate
4. Or go to [developer.apple.com](https://developer.apple.com) > Certificates and revoke the expired one, then let EAS create a new one

> **Pro tip**: Set a calendar reminder for certificate expiration. Apple Distribution certificates last 1 year.

### "Invalid Binary" Errors

**Problem**: You uploaded a build to App Store Connect, but it shows as "Invalid Binary."

**Common causes and fixes:**

| Cause | Fix |
|-------|-----|
| Icon has alpha channel (transparency) | Re-export icon as RGB PNG without alpha (see prep guide Section 3) |
| Bundle ID mismatch | Make sure `app.json` bundle ID matches what's registered in Apple's Developer portal |
| Missing required device capabilities | Check `app.json` for correct configuration |
| Expired provisioning profile | Rebuild with `eas build` -- EAS will regenerate the profile |
| SDK version too old | Update Expo SDK to a supported version |

### Provisioning Profile Problems

**Problem**: Build fails with "provisioning profile" errors.

**Fixes:**
1. Run `eas credentials` to view and manage your iOS credentials
2. Try removing the existing provisioning profile: `eas credentials --platform ios` and select "Remove provisioning profile"
3. Rebuild -- EAS will create a new provisioning profile automatically
4. If that doesn't work, go to [developer.apple.com](https://developer.apple.com) > Profiles, delete the old profile, and rebuild

### iPad Crashes (supportsTablet Issues)

**Problem**: If `supportsTablet` was set to `true` but the app wasn't designed for iPad, Apple's reviewers may test on iPad and find issues.

**Symptoms:**
- Stretched or distorted layouts on iPad
- Touch targets too small on iPad
- App crashes on iPad due to untested screen sizes

**Fix:**
1. Set `"supportsTablet": false` in `app.json` under the `ios` section
2. Rebuild and resubmit
3. This forces the app to run in iPhone compatibility mode on iPads (smaller window with black bars)

### How to Expedite a Review

Apple allows you to request an **expedited review** in special circumstances:

1. Go to [developer.apple.com/contact/app-store/](https://developer.apple.com/contact/app-store/) (or search "Apple expedited review request")
2. Select "Request an Expedited App Review"
3. Explain why you need it -- valid reasons include:
   - Critical bug fix that affects all users
   - Time-sensitive event (e.g., your app needs to be ready for a specific competition)
   - Security vulnerability

**Do NOT abuse this.** Apple tracks expedite requests, and if you request one for a non-urgent update, they may deny future requests. Reserve this for genuine emergencies.

### Build Fails with "Requires a Mac"

**Problem**: Something in the project configuration requires a local Mac to build.

**This should not happen with EAS Build**, since EAS provides macOS build servers. If you see this error:
1. Make sure you are running `eas build` (not `expo build` -- that's the old, deprecated command)
2. Check that your `eas.json` build profile doesn't have `"distribution": "simulator"` (that would build for the iOS Simulator, not a real device)
3. Verify your Expo SDK version is supported by EAS

### Apple Developer Program Renewal

The Apple Developer Program costs $99/year. If it expires:
- Existing apps remain on the App Store for a short grace period, then get removed
- You cannot submit new builds or updates
- TestFlight builds stop working

**Set a calendar reminder** for the renewal date. Mr. Poole should renew at least 2 weeks before expiration to avoid any disruption.

### EAS Credential Session Expiration

**Problem**: `eas build` or `eas submit` fails with "Apple session expired" or asks for credentials again.

**Fix**: This is normal. Apple sessions expire after a few weeks. Just re-enter Mr. Poole's credentials when prompted. This is NOT the same as certificate expiration -- the certificates themselves are still valid and cached on EAS.

---

## 15. Summary Checklist

Use this master checklist to track your progress through the entire guide.

### Part 1: Student Steps

**Prerequisites:**
- [ ] All items in `PREPARE_FOR_APP_STORES_GUIDE.md` completed
- [ ] EAS CLI installed (`npm install -g eas-cli`)
- [ ] Logged into Expo (`eas whoami` shows `589scouting`)
- [ ] Code committed and pushed to git
- [ ] Understand iOS code signing (conceptual level)

**Configuration:**
- [ ] `eas.json` production profile verified (`autoIncrement: true`)
- [ ] `eas.json` submit section ready (placeholder for `ascAppId` if needed)
- [ ] `ITSAppUsesNonExemptEncryption: false` added to `app.json` (optional but recommended)

**iOS Metadata Prepared:**
- [ ] Keywords written (max 100 characters, comma-separated)
- [ ] Subtitle written (max 30 characters)
- [ ] Support URL chosen
- [ ] App Review contact information ready
- [ ] App Review notes written (including demo account info)
- [ ] Export compliance answer prepared (standard encryption exemption)
- [ ] Demo account created in Supabase for Apple reviewer

### Part 2: Steps With Mr. Poole

**Account Verification (Step 6):**
- [ ] Apple Developer Program membership is active
- [ ] Account type noted (Individual or Organization)
- [ ] Expiration date noted: ____________________________

**App Store Connect Setup (Step 7):**
- [ ] Bundle ID registered at developer.apple.com
- [ ] App created in App Store Connect
- [ ] App Store Connect App ID noted: ____________________________
- [ ] `eas.json` updated with `ascAppId`
- [ ] App Information filled in (category, age rating, privacy)

**Production Build (Step 8):**
- [ ] `eas build --platform ios --profile production` completed successfully
- [ ] Apple credentials entered (Mr. Poole)
- [ ] Code signing certificates created by EAS
- [ ] Build downloaded or noted for submission

**Submit to App Store Connect (Step 9):**
- [ ] Build uploaded via `eas submit` or Transporter
- [ ] Build appears in App Store Connect under TestFlight
- [ ] "Missing Compliance" resolved (if applicable)

**TestFlight Testing (Step 10):**
- [ ] Internal testers added in App Store Connect
- [ ] Students installed TestFlight app on their iPhones
- [ ] Students installed the beta app via TestFlight
- [ ] Full testing checklist completed:
  - [ ] App launches without crashing
  - [ ] Login/signup works
  - [ ] Home screen leaderboard loads
  - [ ] Match scouting flow works end-to-end
  - [ ] Pit scouting with photo capture works
  - [ ] Leaderboard sorts correctly
  - [ ] Robot Data displays correctly
  - [ ] The Blue Alliance data loads
  - [ ] Logout works
- [ ] Tested for at least 3-5 days
- [ ] Bugs found and fixed (if any)
- [ ] New build uploaded and tested (if bugs were fixed)

**App Store Submission (Step 11):**
- [ ] Screenshots uploaded (iPhone 6.7")
- [ ] App description and promotional text entered
- [ ] Keywords entered
- [ ] "What's New" text entered
- [ ] Build selected from TestFlight
- [ ] App Review credentials provided (demo account)
- [ ] Review notes provided
- [ ] Version release setting chosen (recommend "Manual")
- [ ] Submitted for review

**Post-Submission:**
- [ ] App reviewed and approved by Apple
- [ ] App released on the App Store (click "Release" if manual)
- [ ] Verified app appears in App Store search
- [ ] Verified app installs correctly from the App Store

### Part 3: After Publication

- [ ] Calendar reminder set for certificate expiration (1 year from first build)
- [ ] Calendar reminder set for Apple Developer Program renewal date
- [ ] Team knows the update process (bump version, build, submit, review)
- [ ] Mr. Poole's availability plan for credential re-entry (if session expires)

---

## Quick Reference: Key URLs

| Resource | URL |
|----------|-----|
| Apple Developer Portal | [developer.apple.com](https://developer.apple.com) |
| App Store Connect | [appstoreconnect.apple.com](https://appstoreconnect.apple.com) |
| EAS Build Dashboard | [expo.dev](https://expo.dev) |
| Expo Documentation - EAS Build | [docs.expo.dev/build/introduction/](https://docs.expo.dev/build/introduction/) |
| Expo Documentation - EAS Submit | [docs.expo.dev/submit/introduction/](https://docs.expo.dev/submit/introduction/) |
| Apple App Review Guidelines | [developer.apple.com/app-store/review/guidelines/](https://developer.apple.com/app-store/review/guidelines/) |
| Request Expedited Review | [developer.apple.com/contact/app-store/](https://developer.apple.com/contact/app-store/) |

---

## Quick Reference: Key Commands

```bash
# Check which Expo account you're logged into
eas whoami

# Build for iOS (production)
eas build --platform ios --profile production

# Submit to App Store Connect
eas submit --platform ios

# View/manage iOS credentials
eas credentials --platform ios

# Push an OTA update (JavaScript-only changes)
eas update --branch production --message "description of change"

# Check build status
eas build:list --platform ios
```

---

## Glossary

| Term | Definition |
|------|-----------|
| **IPA** | iOS App Store Package -- the compiled app file for iOS |
| **Bundle ID** | A unique identifier for your app (e.g., `com.falkonrobotics.scouting`) |
| **Code Signing** | The process of digitally signing your app to prove it came from a trusted developer |
| **Certificate** | A digital file issued by Apple that proves your developer identity |
| **Provisioning Profile** | A file that links your certificate, app ID, and device permissions |
| **App Store Connect** | Apple's web portal for managing your app listing, builds, TestFlight, analytics, and more |
| **TestFlight** | Apple's beta testing platform for distributing pre-release builds |
| **EAS** | Expo Application Services -- cloud build and submit tools provided by Expo |
| **ASC App ID** | The numeric ID assigned to your app in App Store Connect |
| **SKU** | Stock Keeping Unit -- an internal identifier for your app (not shown to users) |
| **OTA Update** | Over-The-Air update -- pushing JavaScript changes without a full app rebuild |
| **2FA** | Two-Factor Authentication -- Apple requires this for all Developer accounts |
| **D-U-N-S Number** | A unique 9-digit business identifier required for Organization developer accounts |

---

*For shared preparation steps (icons, names, screenshots, etc.), see `PREPARE_FOR_APP_STORES_GUIDE.md`.*
*For a focused walkthrough of the TestFlight → App Store transition, see `TESTFLIGHT_TO_APP_STORE_GUIDE.md`.*
*For Android publication, see `GOOGLE_PLAY_STORE_GUIDE.md`.*

*Questions? Talk to Mr. Poole or check the other guides in the `/Guides` folder.*
