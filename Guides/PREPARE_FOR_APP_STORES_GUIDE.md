# Prepare for App Stores Guide - Common Steps for Android and iOS

Before you start the store-specific submission process (see `GOOGLE_PLAY_STORE_GUIDE.md` and `APPLE_APP_STORE_GUIDE.md`), there are several preparation steps that apply to **both** stores. Completing everything in this guide first will make the store-specific steps go much faster.

None of these steps require Mr. Poole's account access — this is all work the student team can do independently.

---

## Table of Contents

1. [Overview: What the Stores Require](#1-overview-what-the-stores-require)
2. [Pre-Flight Code Quality Checklist](#2-pre-flight-code-quality-checklist)
3. [Convert the App Icon from GIF to PNG](#3-convert-the-app-icon-from-gif-to-png)
4. [Create the Android Adaptive Icon](#4-create-the-android-adaptive-icon)
5. [Convert the Splash Screen from GIF to PNG](#5-convert-the-splash-screen-from-gif-to-png)
6. [Choose a Real App Name](#6-choose-a-real-app-name)
7. [Fix the Package Name / Bundle Identifier](#7-fix-the-package-name--bundle-identifier)
8. [Remove Debug Code](#8-remove-debug-code)
9. [Verify Production Environment Variables](#9-verify-production-environment-variables)
10. [Write the App Description](#10-write-the-app-description)
11. [Take Screenshots](#11-take-screenshots)
12. [Create a Privacy Policy](#12-create-a-privacy-policy)
13. [Create a Feature Graphic (Android Only)](#13-create-a-feature-graphic-android-only)
14. [Decide on iPad Support (iOS Only)](#14-decide-on-ipad-support-ios-only)
15. [Update app.json — Final Version](#15-update-appjson--final-version)
16. [Run the Final Verification](#16-run-the-final-verification)
17. [Summary Checklist](#17-summary-checklist)

---

## 1. Overview: What the Stores Require

Both Google Play and the Apple App Store have requirements for apps before they'll accept them. Here's a side-by-side comparison of what you'll need:

| Requirement | Google Play | Apple App Store |
|-------------|-------------|-----------------|
| **App Icon** | 512x512 PNG (no transparency) | 1024x1024 PNG (no transparency, no alpha) |
| **Adaptive Icon** (Android only) | 1024x1024 foreground PNG + background color | N/A |
| **App Name** | Max 30 characters | Max 30 characters (12-15 visible under icon) |
| **Package / Bundle ID** | Reverse domain, each segment starts with a letter | Reverse domain, each segment starts with a letter |
| **Screenshots** | Min 2, phone-sized | Min 3 per required device size |
| **Description** | Short (80 chars) + Full (4000 chars) | Promotional (170 chars) + Full (4000 chars) |
| **Privacy Policy** | Required (URL) | Required (URL) |
| **Feature Graphic** | 1024x500 PNG | N/A |
| **Build Format** | AAB (Android App Bundle) | IPA |
| **Content Rating** | IARC questionnaire | Apple's age rating questionnaire |

Expo handles a lot of the heavy lifting — it generates multiple icon sizes from a single image, manages code signing, and builds the correct binary format. But you need to provide the right source assets.

---

## 2. Pre-Flight Code Quality Checklist

Before preparing store assets, make sure the code itself is ready. Run all four checks from the `BUG_FIX_GUIDE_PT2.md`:

```bash
cd Frontend

# 1. TypeScript — should show 0 errors
npx tsc --noEmit

# 2. Lint — should show 0 errors (warnings are OK but try to minimize)
npx expo lint

# 3. Tests — should pass
npx jest --no-watchAll

# 4. Dependencies — should show 0 vulnerabilities (or only low-severity ones)
npm audit
```

### Why This Matters for the Stores

- **Apple** will reject your app if it crashes on launch. Type errors and runtime bugs cause crashes.
- **Google** runs automated testing on your app. Console errors and warnings get flagged.
- Both stores can reject apps for "incomplete" feeling — lint warnings often point to dead code and unfinished features that reviewers notice.

### What "Good Enough" Looks Like

| Tool | Ideal | Acceptable for First Release |
|------|-------|------------------------------|
| `tsc --noEmit` | 0 errors | 0 errors (non-negotiable) |
| `expo lint` | 0 errors, 0 warnings | 0 errors, some warnings OK |
| `jest` | All tests pass | Tests pass (or failing tests are for non-critical features) |
| `npm audit` | 0 vulnerabilities | No critical or high vulnerabilities |

---

## 3. Convert the App Icon from GIF to PNG

### The Problem

The current app icon in `app.json` is:

```json
"icon": "./assets/images/Gears_589.gif"
```

Both Apple and Google require **PNG** format for app icons. GIF files will cause the build to fail or produce a broken icon.

### What the Stores Need

| Store | Size | Format | Transparency | Notes |
|-------|------|--------|-------------|-------|
| Apple App Store | 1024x1024 px | PNG | No alpha channel allowed | Apple applies rounded corners automatically — do NOT round them yourself |
| Google Play | 512x512 px | PNG | No transparency | Google applies rounded corners automatically too |
| Expo (source) | 1024x1024 px | PNG | No transparency | Expo generates ALL needed sizes from this single image |

### Step-by-Step: Create the Production Icon

**Step 1: Decide on the icon design**

The current icon is `Gears_589.gif` — the team's gear logo. You can keep the same design, just convert it to the right format. Or this is a great opportunity to make a polished icon.

Good app icons:
- Are simple and recognizable at small sizes (the icon appears as small as 29x29 on some iOS screens)
- Use bold colors that stand out against both light and dark wallpapers
- Don't include text (it becomes unreadable at small sizes)
- Fill most of the square — avoid tiny logos floating in a big empty space

**Step 2: Create the icon file**

You have several options:

**Option A: Use Figma (recommended)**
1. Create a new Figma file
2. Create a 1024x1024 frame
3. Set the background to your desired color (Falkon blue `#0071BC` would look great)
4. Place and center the gear logo
5. Export as PNG (make sure "Include background" is on — no transparency!)

**Option B: Use an online converter**
1. Go to a site like ezgif.com, cloudconvert.com, or convertio.co
2. Upload `Gears_589.gif`
3. Convert to PNG
4. Download the result
5. Resize to 1024x1024 using any image editor (Preview on Mac, Paint on Windows, or an online tool like squoosh.app)

**Option C: Use the command line (if you have ImageMagick installed)**
```bash
# Convert GIF to PNG
magick convert assets/images/Gears_589.gif assets/images/icon.png

# Resize to 1024x1024
magick convert assets/images/icon.png -resize 1024x1024 -background "#0071BC" -gravity center -extent 1024x1024 assets/images/icon.png
```

**Step 3: Verify the icon**

Open the new PNG and check:
- [ ] It's exactly 1024x1024 pixels
- [ ] It's a PNG file (not a renamed GIF)
- [ ] There's no transparency (the background should be a solid color, not a checkerboard pattern)
- [ ] The logo is visible and centered
- [ ] It looks good at small sizes (zoom out or shrink the preview window)

**Step 4: Save it to the right location**

Save the new icon as `Frontend/assets/images/icon.png` (or whatever name you choose).

**Step 5: Update app.json**

```json
"icon": "./assets/images/icon.png",
```

### How to Check for Transparency (Alpha Channel)

This is a common gotcha — your PNG might look like it has a solid background but still contain an alpha channel in the file metadata. Apple will reject icons with alpha channels.

**On Mac:**
```bash
# Check if PNG has alpha channel
sips -g hasAlpha assets/images/icon.png

# If hasAlpha is "yes", remove it:
sips -s format png --setProperty formatOptions 100 assets/images/icon.png
```

**On Windows (using Python):**
```python
from PIL import Image
img = Image.open("assets/images/icon.png")
print(img.mode)  # Should be "RGB", not "RGBA"
# If RGBA, convert:
img.convert("RGB").save("assets/images/icon.png")
```

**Online:**
Upload to squoosh.app — it will show you the image mode. Re-export without alpha.

---

## 4. Create the Android Adaptive Icon

### What Are Adaptive Icons?

Starting with Android 8.0, Android uses "adaptive icons" — icons made of two layers:

```
┌─────────────────────────┐
│                         │
│   ┌─────────────────┐   │
│   │                 │   │
│   │   ┌─────────┐   │   │
│   │   │  LOGO   │   │   │
│   │   │ (safe   │   │   │
│   │   │  zone)  │   │   │
│   │   └─────────┘   │   │
│   │   Foreground    │   │
│   └─────────────────┘   │
│       Background        │
└─────────────────────────┘
```

- **Background layer**: A solid color (or an image). This fills the entire icon area.
- **Foreground layer**: Your logo/artwork. This sits on top of the background.
- **Safe zone**: The inner 66% of the foreground. Different Android devices crop the icon to different shapes (circle, squircle, rounded square, etc.), so your logo must fit within this safe zone to avoid being clipped.

### Why This Matters

The current config uses the GIF for the adaptive icon:

```json
"android": {
  "adaptiveIcon": {
    "foregroundImage": "./assets/images/Gears_589.gif",
    "backgroundColor": "#ffffff"
  }
}
```

This has two problems:
1. GIF format (needs to be PNG)
2. The foreground image should be 1024x1024 with the actual logo centered in the inner 66%

### Step-by-Step: Create the Adaptive Icon

**Step 1: Create the foreground image**

1. Create a 1024x1024 canvas (in Figma, Photoshop, GIMP, etc.)
2. Imagine a centered circle with a diameter of about 680 pixels (66% of 1024) — this is the safe zone
3. Place your gear logo **inside** that imaginary circle
4. The area outside the safe zone should be transparent (yes, transparency is OK for the *foreground* layer — Android composites it over the background)
5. Export as PNG with transparency

**Step 2: Choose a background color**

The background color is already set to `#ffffff` (white). You might want to change this to Falkon blue (`#0071BC`) or another team color so the icon stands out.

Alternatively, you can use a background **image** instead of a solid color:

```json
"android": {
  "adaptiveIcon": {
    "foregroundImage": "./assets/images/adaptive-icon-foreground.png",
    "backgroundImage": "./assets/images/adaptive-icon-background.png",
    "backgroundColor": "#0071BC"
  }
}
```

For simplicity, a solid `backgroundColor` is fine.

**Step 3: Test your adaptive icon**

There's a great online tool for previewing adaptive icons:
- Search for "Android adaptive icon preview tool" or "maskable.app"
- Upload your foreground image
- The tool shows how it looks in circle, squircle, and rounded square masks
- Make sure your logo isn't getting clipped in any shape

**Step 4: Save and update app.json**

Save the foreground as `Frontend/assets/images/adaptive-icon-foreground.png`, then update:

```json
"android": {
  "adaptiveIcon": {
    "foregroundImage": "./assets/images/adaptive-icon-foreground.png",
    "backgroundColor": "#0071BC"
  },
  "package": "com.falkonrobotics.scouting"
}
```

---

## 5. Convert the Splash Screen from GIF to PNG

### The Problem

The splash screen (the image shown while the app loads) also uses the GIF:

```json
"splash": {
  "image": "./assets/images/Gears_589.gif",
  "resizeMode": "contain",
  "backgroundColor": "#ffffff"
}
```

### How to Fix

Convert the splash image to PNG using the same methods from Section 3. The splash screen image doesn't have strict size requirements, but a good size is **1284x2778 pixels** (iPhone 14 size) or at least **1024x1024**.

The splash screen works differently from the icon — it uses `resizeMode: "contain"` which scales the image to fit inside the screen while preserving aspect ratio, and fills the rest with `backgroundColor`. So your splash image can be just the logo on a transparent background, and the background color handles the rest.

**Step 1: Create the splash image**

Option A (simple): Use the same 1024x1024 logo PNG you created for the icon.

Option B (polished): Create a taller image with the logo centered and maybe "Falkon Scouting" text below it.

**Step 2: Save and update app.json**

```json
"splash": {
  "image": "./assets/images/splash.png",
  "resizeMode": "contain",
  "backgroundColor": "#0071BC"
}
```

> **Note:** There's already a `splash.png` in the assets/images folder. Check if it's suitable — if so, you can just point to it and skip creating a new one.

---

## 6. Choose a Real App Name

### The Problem

The current app name is `"Rebuilt-Scouting-App"`. This is what appears:
- Under the icon on the user's home screen
- In the app store listing
- In the phone's Settings > Apps list

"Rebuilt-Scouting-App" is an internal development name — it tells users nothing about what the app does or who made it.

### Choosing a Good Name

Here are some options — pick one as a team!

| Name | Pros | Cons |
|------|------|------|
| **Falkon Scouting** | Team identity, clear purpose | Longer |
| **589 Scouting** | Short, team number recognition | Less descriptive to outsiders |
| **FRC 589 Scout** | Clear FRC context | Slightly long |
| **Falkon Scout** | Clean, brandable | Could be confused with Boy Scouts |
| **ScoutBot 589** | Fun, techy | Less professional |

### Rules for App Names

| Rule | Google Play | Apple App Store |
|------|-------------|-----------------|
| Max length | 30 characters | 30 characters |
| Visible under icon | ~12-15 characters | ~12-15 characters |
| Can include numbers | Yes | Yes |
| Can include special chars | Limited | Limited |
| Must be unique on store | No (but helps discoverability) | No (but helps discoverability) |

### How to Update

In `Frontend/app.json`, change:

```json
"name": "Falkon Scouting",
```

The `slug` can stay as-is (it's only used internally by Expo):

```json
"slug": "Rebuilt-Scouting-App",
```

---

## 7. Fix the Package Name / Bundle Identifier

### The Problem

This is the most critical change in this guide. The current identifiers are:

```json
"ios": {
  "bundleIdentifier": "com.589scouting.RebuiltScoutingApp"
},
"android": {
  "package": "com.589scouting.RebuiltScoutingApp"
}
```

The problem: `589scouting` starts with a **digit**. Both Android and iOS follow Java/reverse-domain naming rules where each segment must start with a **letter**.

### Why This Matters SO MUCH

> **The package name / bundle identifier is PERMANENT.** Once your app is published under a particular identifier, you can NEVER change it. If you want a different identifier later, you'd have to publish an entirely new app — losing all your ratings, reviews, and existing installs.

Since this is your first publication, now is the time to get it right.

### Choosing a Good Identifier

The format is `com.yourorganization.appname`. All lowercase, no special characters, each segment starts with a letter.

| Option | Notes |
|--------|-------|
| `com.falkonrobotics.scouting` | Clean, uses team name |
| `com.frc589.scouting` | Starts with "frc" (letter), includes team number |
| `com.team589.scouting` | Also starts with a letter |
| `com.falkonrobotics.scoutingapp` | More specific |

### How to Update

Choose one identifier and use it for **both** platforms. In `Frontend/app.json`:

```json
"ios": {
  "supportsTablet": true,
  "bundleIdentifier": "com.falkonrobotics.scouting",
  "infoPlist": {
    "NSCameraUsageDescription": "We need camera access to photograph robots during pit scouting."
  }
},
"android": {
  "adaptiveIcon": {
    "foregroundImage": "./assets/images/adaptive-icon-foreground.png",
    "backgroundColor": "#0071BC"
  },
  "package": "com.falkonrobotics.scouting"
}
```

> **Tip:** Using the same base identifier for both platforms makes your life easier. It's not required, but there's no reason to differ.

### Decision: Discuss as a Team

Pick a package name and get agreement from the whole team and Mr. Poole before making the change. Write it down somewhere! You'll use it in both store-specific guides.

Our chosen package name: `____________________________`

---

## 8. Remove Debug Code

Before building for the store, clean up development artifacts that shouldn't ship to real users.

### console.log Statements

Open `Frontend/data/processing.tsx` — it has about 12 `console.log` and `console.error` calls. These show up in the device logs and can:
- Leak sensitive information (API payloads, user data)
- Slightly slow down the app
- Look unprofessional if a tech-savvy user checks the logs

**What to remove:**
- `console.log` calls that dump request/response data
- `console.log(response.json)` on line 103 (this is also a bug — see `BUG_FIX_GUIDE_PT2.md` Section 7)
- Debug `console.log` calls in screen components

**What to keep:**
- `console.error` calls inside `catch` blocks (these help with debugging production crashes)
- Any logging that goes to your actual error reporting service (if you set one up)

### How to Find All Debug Logs

Run this search from the Frontend directory:

```bash
# Find all console.log statements (not in node_modules)
npx expo lint 2>&1 | grep "console"
```

Or use your editor's global search for `console.log` across all `.tsx` and `.ts` files.

### Commented-Out Code

While you're cleaning up, also look for large blocks of commented-out code. For example, in `RobotData.tsx` there's a comment `// Change the JSX to this:` that's actually rendering as visible text (see `BUG_FIX_GUIDE_PT2.md` Section 4). Remove commented-out code — that's what git history is for.

---

## 9. Verify Production Environment Variables

### The Problem

Your app uses environment variables for API keys and URLs. Make sure the production values are correct.

### Check Your .env File

Open `Frontend/.env` and verify:

```bash
# Supabase - should point to your PRODUCTION Supabase project
EXPO_PUBLIC_SUPABASE_URL=https://zrgralboiwmbunmsrehz.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_actual_key_here

# The Blue Alliance - should be a valid API key
EXPO_PUBLIC_TBA_API_KEY=your_actual_tba_key_here
```

> ⚠️ **The Supabase URL and key shown here are the 2026 project's.** If your team is on a
> different Supabase project — a new organization account, a fresh 2027 project, or a
> rebuilt copy — **both values are different**. Find yours at
> **Supabase Dashboard → your project → Project Settings (gear icon) → API Keys**, and
> copy the **Project URL** and the **Publishable key**. On older projects the same two
> live under **Project Settings → API** as the Project URL and the **anon/public** key
> (a long `eyJ...` JWT). Never use the **Secret** / `service_role` key in `.env`.
> See [FRONTEND_CONNECTION_GUIDE.md](./FRONTEND_CONNECTION_GUIDE.md#where-these-come-from).


### Important Checks

- [ ] The Supabase URL points to your **production** project (not a dev/testing project)
- [ ] The Supabase key is the **publishable** (anon) key, NOT the service role key
- [ ] The TBA API key is valid and not rate-limited
- [ ] The backend URL in `processing.tsx` (`https://589falkonroboticsscouting.com/tests`) is the production server

### Security Reminder

The `.env` file should NOT be committed to git. Verify it's in `.gitignore`:

```bash
# Check that .env is ignored
git check-ignore Frontend/.env
```

If it's not ignored, add it to `.gitignore` before your next commit.

> **Note:** Variables prefixed with `EXPO_PUBLIC_` are embedded in the JavaScript bundle and visible to anyone who decompiles your app. This is fine for the Supabase anon key (it's designed to be public), but never put secret keys here.

---

## 10. Write the App Description

Both stores need a description of your app. Write these now so they're ready when you get to the store setup with Mr. Poole.

### Short Description (Google Play: 80 chars / Apple: 170 chars promotional text)

This appears in search results and store cards. Keep it punchy:

> **Example:** "FRC competition scouting app for FIRST Robotics Team 589 Falkon Robotics"

That's 73 characters — fits both stores.

### Full Description (Both stores: up to 4000 chars)

Write a clear description of what the app does. Here's a template:

```
Falkon Scouting is a competition scouting app built by FRC Team 589
(Falkon Robotics) for use at FIRST Robotics Competition events.

WHAT IT DOES
- Scout robot performance during qualification matches
- Record autonomous, teleoperated, and endgame data
- Collect pit scouting data (drivetrain, intake, climb capabilities)
- View team leaderboards and rankings
- Access match data from The Blue Alliance
- Compare team statistics for alliance selection

WHO IT'S FOR
This app is designed for FRC team members who scout at competitions.
It connects to a shared database so all scouts' observations are
combined into team-level statistics.

FEATURES
- Multi-step match scouting workflow (Pregame, Auto, Tele, Post)
- Pit scouting with photo capture
- Real-time leaderboard with sortable rankings
- Integration with The Blue Alliance for official match data
- Team comparison and match projection tools

Built with React Native and Expo by the students of CVHS FRC Team 589.
```

### Apple-Specific: Keywords (100 chars total)

Apple lets you specify search keywords (comma-separated, max 100 characters total). These help people find your app:

```
FRC,scouting,FIRST,robotics,competition,alliance,match,team,589
```

### Apple-Specific: Subtitle (30 chars)

A short tagline shown under the app name in the App Store:

> "FRC Competition Scouting Tool"

### Save These Somewhere

Create a file to keep all your store listing content together. You could create `Frontend/store-listing.md` or just keep it in a shared Google Doc. You'll copy-paste this content into the store dashboards when you're with Mr. Poole.

---

## 11. Take Screenshots

Both stores require screenshots of your app in action. Take these on a **real device** or **emulator/simulator** for the best quality.

### What to Capture

Take 5-6 screenshots showing the key screens:

1. **Login screen** — Shows the app's branding
2. **Home screen** — The leaderboard podium
3. **Pregame screen** — Team/match selection
4. **Scouting screen** (Auto or Tele) — The main scouting interface
5. **Leaderboard** — Team rankings
6. **Robot Data** — Pit scouting results for a team

### How to Take Screenshots

**On a physical Android device:**
- Press Power + Volume Down simultaneously
- Or swipe down the notification shade and tap the screenshot button
- Screenshots save to your Photos/Gallery

**On Android Emulator:**
- Click the camera icon in the emulator toolbar
- Or press Ctrl+S (Windows) / Cmd+S (Mac)

**On iOS Simulator:**
- Press Cmd+S to save a screenshot to your Desktop
- Or go to File > Save Screen

**On a physical iPhone:**
- Press Side Button + Volume Up simultaneously

### Size Requirements

| Store | Device Size | Pixel Dimensions | Required? |
|-------|------------|-----------------|-----------|
| **Google Play** | Phone | At least 320px, 16:9 or 9:16 | Yes (min 2) |
| **Apple** | 6.7" (iPhone 15 Pro Max) | 1290 x 2796 | Yes |
| **Apple** | 6.5" (iPhone 14 Plus) | 1284 x 2778 | Recommended |
| **Apple** | iPad Pro 12.9" | 2048 x 2732 | Required if `supportsTablet: true` |

### Tips for Good Screenshots

- Use the app with **realistic data** — don't show empty screens or "Team 0"
- Make sure the status bar shows a full battery and good signal (small detail, but reviewers notice)
- Consider adding a colored background or captions around your screenshots using Figma — many popular apps do this
- Take them in **portrait** orientation (that's what most people expect)

### Save Your Screenshots

Create a folder to organize them:

```
Frontend/
  store-assets/
    screenshots/
      01-login.png
      02-home.png
      03-pregame.png
      04-scouting.png
      05-leaderboard.png
      06-robot-data.png
    icon.png
    adaptive-icon-foreground.png
    feature-graphic.png
```

> **Note:** Don't commit large screenshot files to git unless you want to. You can add `store-assets/` to `.gitignore` if preferred.

---

## 12. Create a Privacy Policy

Both stores require a privacy policy URL. This isn't optional — your app will be rejected without one.

### Why You Need One

Your app collects:
- **Email and password** (for Supabase authentication)
- **Username and team number** (stored in user metadata)
- **Scouting data** (match observations, pit scouting notes)
- **Photos** (robot pictures from pit scouting, stored in Supabase)

Any app that collects user data needs a privacy policy explaining what you collect and why.

### What to Include

A privacy policy for a school robotics project doesn't need to be a 20-page legal document. Here's a simple template:

```markdown
# Privacy Policy for Falkon Scouting

**Last updated: [DATE]**

## Overview
Falkon Scouting is developed by FRC Team 589 (Falkon Robotics) at
Chino Valley Unified School District. This app is used for scouting
robots at FIRST Robotics Competition events.

## What We Collect
- **Account information**: Email address, username, and team number
  (used for authentication and identifying who submitted scouting data)
- **Scouting data**: Match observations, pit scouting notes, and
  driver ratings (used for team analysis during competitions)
- **Photos**: Robot photos taken during pit scouting (stored securely
  and used only within the app)

## How We Use Your Data
All data collected is used solely for FRC competition scouting purposes.
We do not sell, share, or distribute your personal information to third
parties.

## Data Storage
Data is stored in Supabase (hosted on AWS). Access is restricted to
authenticated users through Row Level Security policies.

## Data Retention
Scouting data is retained for the duration of the competition season.
Account data may be deleted upon request.

## Children's Privacy
This app is intended for high school students (ages 13+) participating
in FIRST Robotics Competition. We do not knowingly collect data from
children under 13.

## Contact
For questions about this privacy policy, contact:
[Mr. Poole's school email or team email]

## Changes
We may update this policy from time to time. Changes will be posted here.
```

### Where to Host It

The stores need a **URL** that links to your privacy policy. Options:

**Option A: GitHub Pages (recommended — free and version-controlled)**
1. Create a file `docs/privacy-policy.md` in your repo (or use the repo's wiki)
2. Enable GitHub Pages in your repo settings (Settings > Pages > Source: main branch, /docs folder)
3. Your policy will be available at `https://cvhsfrc589.github.io/2026_589_Scouting_App/privacy-policy`

**Option B: Google Doc**
1. Create a Google Doc with the policy text
2. Click Share > "Anyone with the link can view"
3. Use that link as your privacy policy URL

**Option C: Your team website**
If `589falkonroboticsscouting.com` is your team's domain, host it there.

### Save the URL

Write down the privacy policy URL — you'll enter it in both store dashboards:

Our privacy policy URL: `____________________________`

---

## 13. Create a Feature Graphic (Android Only)

Google Play requires a "feature graphic" — a banner image displayed at the top of your store listing.

### Requirements

- **Size**: 1024 x 500 pixels
- **Format**: PNG or JPEG
- **Content**: Should represent your app — think of it as a billboard

### Design Tips

- Use your team colors (Falkon blue `#0071BC`)
- Include the app name and maybe the team logo
- Keep text minimal and large (people see this on small phone screens)
- Don't put important content in the corners — Google may overlay buttons on them

### Example Layout

```
┌──────────────────────────────────────┐
│                                      │
│     [GEAR LOGO]                      │
│                                      │
│     FALKON SCOUTING                  │
│     FRC Team 589                     │
│                                      │
│     Scout. Analyze. Win.             │
│                                      │
└──────────────────────────────────────┘
  1024 x 500 px, Falkon Blue background
```

Create this in Figma, Canva, or any design tool. Save as `store-assets/feature-graphic.png`.

---

## 14. Decide on iPad Support (iOS Only)

### The Problem

Your `app.json` has:

```json
"ios": {
  "supportsTablet": true,
}
```

When `supportsTablet` is `true`, Apple **requires** iPad screenshots in your store listing, and reviewers will test your app on an iPad simulator. If the app doesn't look good on iPad (stretched layouts, tiny text, wasted space), they may reject it.

### Your Options

**Option A: Disable iPad support (recommended for first release)**

If the app hasn't been tested or optimized for iPad, set:

```json
"ios": {
  "supportsTablet": false,
}
```

iPad users can still install iPhone-only apps — they just run in a smaller window with black bars. This is fine for a scouting app.

**Option B: Keep iPad support and create iPad screenshots**

If the app looks good on iPad (test it in the iPad simulator!), keep it enabled. But you'll need:
- iPad Pro 12.9" screenshots (2048 x 2732 pixels)
- To verify every screen looks good at iPad resolution

### Recommendation

For your first app store release, **turn off iPad support**. You can always enable it in a future update after optimizing the layouts. One less thing to worry about.

---

## 15. Update app.json — Final Version

After completing all the steps above, your `app.json` should look something like this (with your team's actual choices filled in):

```json
{
  "expo": {
    "sdkVersion": "54.0.0",
    "name": "Falkon Scouting",
    "slug": "Rebuilt-Scouting-App",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "falkonscouting",
    "userInterfaceStyle": "automatic",
    "newArchEnabled": true,
    "splash": {
      "image": "./assets/images/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#0071BC"
    },
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "com.falkonrobotics.scouting",
      "infoPlist": {
        "NSCameraUsageDescription": "We need camera access to photograph robots during pit scouting."
      }
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/images/adaptive-icon-foreground.png",
        "backgroundColor": "#0071BC"
      },
      "package": "com.falkonrobotics.scouting"
    },
    "web": {
      "bundler": "metro",
      "output": "static",
      "favicon": "./assets/images/favicon.png"
    },
    "plugins": [
      "expo-router",
      "expo-font"
    ],
    "experiments": {
      "typedRoutes": true
    },
    "extra": {
      "router": {
        "origin": false
      },
      "eas": {
        "projectId": "f1d2a8dc-5f31-4f8a-84ed-763fecb4a30e"
      }
    },
    "owner": "589scouting"
  }
}
```

### What Changed from the Original

| Field | Before | After | Why |
|-------|--------|-------|-----|
| `name` | `"Rebuilt-Scouting-App"` | `"Falkon Scouting"` | User-friendly store name |
| `icon` | `Gears_589.gif` | `icon.png` | Stores require PNG |
| `scheme` | `"myapp"` | `"falkonscouting"` | Unique deep link scheme |
| `splash.image` | `Gears_589.gif` | `splash.png` | PNG format |
| `splash.backgroundColor` | `"#ffffff"` | `"#0071BC"` | Team branding |
| `ios.supportsTablet` | `true` | `false` | Simplify first release |
| `ios.bundleIdentifier` | `com.589scouting...` | `com.falkonrobotics...` | Valid identifier |
| `ios.infoPlist.NSCameraUsageDescription` | Generic | Specific | Better for Apple review |
| `android.adaptiveIcon.foregroundImage` | `Gears_589.gif` | `adaptive-icon-foreground.png` | PNG, proper safe zone |
| `android.adaptiveIcon.backgroundColor` | `"#ffffff"` | `"#0071BC"` | Team branding |
| `android.package` | `com.589scouting...` | `com.falkonrobotics...` | Valid package name |
| `web.favicon` | `Gears_589.gif` | `favicon.png` | PNG format |

### Commit Your Changes

After updating everything, commit:

```bash
git add Frontend/app.json Frontend/assets/images/icon.png Frontend/assets/images/adaptive-icon-foreground.png Frontend/assets/images/splash.png
git commit -m "prepare app for store submission: icons, name, identifiers"
```

---

## 16. Run the Final Verification

Before moving on to the store-specific guides, do one final check:

```bash
cd Frontend

# 1. Make sure the app still builds
npx expo export --platform web

# 2. Run lint
npx expo lint

# 3. Run TypeScript
npx tsc --noEmit

# 4. Start the development server and test on a real device
npx expo start
```

Test every screen on a real device:
- [ ] Login and sign up
- [ ] Home screen loads leaderboard
- [ ] Pregame team selection works
- [ ] Full scouting flow (Pregame > Auto > Tele > Post) completes without errors
- [ ] Pit Scouting with photo capture works
- [ ] Leaderboard displays and sorts correctly
- [ ] Robot Data shows pit scouting info
- [ ] Team Data shows match history
- [ ] Logout works

---

## 17. Summary Checklist

Use this checklist to track your progress. Complete everything here before starting the store-specific guides.

### Assets
- [ ] App icon created (1024x1024 PNG, no transparency)
- [ ] Android adaptive icon foreground created (1024x1024 PNG, logo in center 66%)
- [ ] Splash screen image converted to PNG
- [ ] Web favicon converted to PNG
- [ ] Feature graphic created (1024x500 PNG, Android only)
- [ ] Screenshots taken (at least 5 key screens)

### Configuration
- [ ] `app.json` `name` updated to final app name
- [ ] `app.json` `icon` points to new PNG file
- [ ] `app.json` `splash.image` points to new PNG file
- [ ] `app.json` `ios.bundleIdentifier` uses valid identifier (starts with letter in each segment)
- [ ] `app.json` `android.package` uses valid identifier (matches iOS for simplicity)
- [ ] `app.json` `android.adaptiveIcon.foregroundImage` points to new PNG
- [ ] `app.json` `ios.supportsTablet` set to team's decision
- [ ] `app.json` `ios.infoPlist.NSCameraUsageDescription` is specific and user-friendly

### Content
- [ ] Short description written (80 chars)
- [ ] Full description written (up to 4000 chars)
- [ ] Keywords chosen (Apple, 100 chars)
- [ ] Subtitle written (Apple, 30 chars)
- [ ] Privacy policy written and hosted at a public URL

### Code Quality
- [ ] `npx tsc --noEmit` passes with 0 errors
- [ ] `npx expo lint` passes with 0 errors
- [ ] `npx jest --no-watchAll` tests pass
- [ ] `npm audit` shows no critical/high vulnerabilities
- [ ] Excessive `console.log` statements removed
- [ ] Production environment variables verified
- [ ] All changes committed to git

### Team Decisions
- [ ] App name agreed upon: ____________________________
- [ ] Package name / bundle identifier agreed upon: ____________________________
- [ ] Privacy policy URL ready: ____________________________

---

Once everything above is checked off, you're ready to move on to the store-specific guides:

- **Android**: See `GOOGLE_PLAY_STORE_GUIDE.md`
- **iOS**: See `APPLE_APP_STORE_GUIDE.md`

Nice work getting to this point — you're almost at the finish line!
