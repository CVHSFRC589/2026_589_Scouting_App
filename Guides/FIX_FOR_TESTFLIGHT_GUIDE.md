# Fix Dependency Vulnerabilities for TestFlight

This guide walks you through fixing the npm audit vulnerabilities in the Frontend project so that the app passes the code quality checklist required before uploading to TestFlight. You'll learn what's wrong, why it happened, and exactly how to fix it.

**Before you start:** Read through the entire guide first so you understand the full picture. Then come back and do each step.

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Understanding the Problem](#2-understanding-the-problem)
3. [The Big Win: Remove eas-cli from package.json](#3-the-big-win-remove-eas-cli-from-packagejson)
4. [Run npm audit fix (Safe Fixes)](#4-run-npm-audit-fix-safe-fixes)
5. [Add Overrides for Remaining Vulnerabilities](#5-add-overrides-for-remaining-vulnerabilities)
6. [Clean Install](#6-clean-install)
7. [Verify the Fix](#7-verify-the-fix)
8. [Understanding What We Did and Why](#8-understanding-what-we-did-and-why)
9. [Troubleshooting](#9-troubleshooting)
10. [Summary Checklist](#10-summary-checklist)

---

## 1. Prerequisites

Before starting, make sure you have:

- [ ] Terminal open in the `Frontend` directory
- [ ] Node.js v18 or higher installed (`node --version`)
- [ ] All your current work committed to git (this guide changes `package.json`)
- [ ] An internet connection (npm needs to download packages)

---

## 2. Understanding the Problem

### What npm audit Found

When you run `npm audit`, it reports **69 vulnerabilities**:

| Severity | Count | What It Means |
|----------|-------|---------------|
| **Critical** | 2 | Serious security flaws that could be actively exploited |
| **High** | 65 | Significant security issues that should be fixed |
| **Moderate** | 2 | Lower-risk issues, but still worth addressing |

### Why This Matters for TestFlight

The `PREPARE_FOR_APP_STORES_GUIDE.md` checklist requires:

> `npm audit` shows no critical or high vulnerabilities

Apple won't reject your app specifically for npm audit issues (Apple doesn't run `npm audit` on your code). **But** these vulnerabilities represent real problems in your dependency tree that could:

- Cause your EAS Build to fail if a vulnerable package breaks during installation
- Create security holes if any of these packages handle user data
- Signal to reviewers that the project isn't well-maintained (if they dig into your code)

More practically: fixing these now means your project is in a clean, healthy state before you start the build-submit-review cycle. You do NOT want to be debugging dependency issues while waiting on Apple's review queue.

### Where Are the Vulnerabilities Coming From?

Here's the critical insight: **the vast majority of these vulnerabilities are NOT in your app code.** They come from packages buried deep inside other packages (called "transitive dependencies").

```
Your package.json
  └── eas-cli (YOU installed this)
        └── @expo/multipart-body-parser
        │     └── dicer ← HIGH vulnerability
        └── form-data ← CRITICAL vulnerability
        └── node-forge ← HIGH vulnerability (3 CVEs)
        └── nanoid ← MODERATE vulnerability
        └── tar ← HIGH vulnerability (4 CVEs)
        └── minimatch ← HIGH vulnerability
        └── ajv ← MODERATE vulnerability

  └── eslint
        └── ajv ← MODERATE vulnerability
        └── minimatch ← HIGH vulnerability

  └── jest / react-native / expo
        └── minimatch ← HIGH vulnerability
        └── glob ← HIGH vulnerability
```

Notice the pattern? One package — `eas-cli` — is responsible for the **majority** of the vulnerabilities. And here's the thing: **eas-cli should not be in your `package.json` at all.**

---

## 3. The Big Win: Remove eas-cli from package.json

### Why eas-cli Doesn't Belong in package.json

`eas-cli` is a **command-line tool** — you run it in your terminal to build and submit your app. It is NOT a library that your app imports or uses at runtime. Think of it like `git` — you use `git` from the command line, but you wouldn't install `git` as a dependency of your JavaScript project.

Here's the difference:

| Package Type | Example | Where It Goes |
|-------------|---------|---------------|
| **Runtime dependency** | `react`, `expo`, `@supabase/supabase-js` | `dependencies` in package.json |
| **Dev tool used in code** | `jest`, `eslint`, `typescript` | `devDependencies` in package.json |
| **CLI tool used in terminal** | `eas-cli` | Installed **globally** with `npm install -g` |

When `eas-cli` is in your `package.json`, npm installs it (and ALL of its 200+ sub-dependencies) into your project's `node_modules`. That pulls in `dicer`, `form-data`, `node-forge`, `tar`, and dozens of other packages that have nothing to do with your scouting app. Those packages bring the vulnerabilities with them.

### How This Happened

Someone on the team probably ran:

```bash
npm install eas-cli
```

instead of:

```bash
npm install -g eas-cli
```

That `-g` flag is critical — it means "install globally" (available everywhere on your computer) instead of "install into this project."

The `APPLE_APP_STORE_GUIDE.md` in Section 1 even says:

> **EAS CLI installed globally**: Run `npm install -g eas-cli` if you haven't already

### Step-by-Step: Remove eas-cli and Install It Globally

**Step 1: Open `Frontend/package.json` in your code editor**

**Step 2: Find and remove the eas-cli line**

In the `dependencies` section (around line 23), find this line:

```json
"eas-cli": "^18.0.1",
```

**Delete the entire line.** Make sure you don't leave a dangling comma. Your dependencies section should go from this:

```json
"dependencies": {
    "@expo/vector-icons": "^15.0.3",
    "@react-native-async-storage/async-storage": "2.2.0",
    "@react-navigation/native": "^7.0.14",
    "@supabase/supabase-js": "^2.90.1",
    "eas-cli": "^18.0.1",           // ← DELETE THIS LINE
    "expo": "^54.0.0",
```

To this:

```json
"dependencies": {
    "@expo/vector-icons": "^15.0.3",
    "@react-native-async-storage/async-storage": "2.2.0",
    "@react-navigation/native": "^7.0.14",
    "@supabase/supabase-js": "^2.90.1",
    "expo": "^54.0.0",
```

**Step 3: Save the file**

**Step 4: Install eas-cli globally**

Run this in your terminal:

```bash
npm install -g eas-cli
```

This installs `eas-cli` on your computer (not in the project). You can now run `eas` commands from any directory.

**Step 5: Verify it works**

```bash
eas --version
```

You should see something like `eas-cli/18.x.x` (the exact number may vary). If you see an error, see the [Troubleshooting](#9-troubleshooting) section.

### What This Fixes

Removing `eas-cli` from `package.json` eliminates these vulnerable packages from your project:

| Package | Severity | CVEs |
|---------|----------|------|
| `form-data` 4.0.0-4.0.3 | **Critical** | Unsafe random for boundary |
| `dicer` | **High** | HeaderParser crash |
| `node-forge` <=1.3.1 | **High** | 3 ASN.1 vulnerabilities |
| `tar` <=7.5.7 | **High** | 4 path traversal / symlink vulnerabilities |
| `nanoid` <3.3.8 | **Moderate** | Predictable generation |

Plus dozens of `minimatch` and `glob` copies that `eas-cli` was pulling in.

**This single change eliminates roughly 30-40 of the 69 vulnerabilities.**

---

## 4. Run npm audit fix (Safe Fixes)

After removing `eas-cli`, there are still some vulnerabilities left in packages like `eslint`, `jest`, `expo`, and `react-native`. Some of these have safe fixes available.

### What Does "npm audit fix" Do?

`npm audit fix` looks at your dependency tree and tries to update packages to patched versions **without breaking anything**. It only makes changes that are compatible with your existing version ranges. Think of it as the "safe mode" fix.

### Run It

```bash
cd Frontend
npm audit fix
```

### What This Typically Fixes

| Package | Issue | What npm audit fix Does |
|---------|-------|------------------------|
| `@isaacs/brace-expansion` 5.0.0 | Uncontrolled resource consumption | Updates to patched version |
| `node-forge` <=1.3.1 | ASN.1 vulnerabilities | Updates to 1.3.2+ |

You'll see output like:

```
added X packages, removed Y packages, changed Z packages, and audited XXXX packages
```

**Some warnings are OK. Errors are not OK.** If you see errors, check [Troubleshooting](#9-troubleshooting).

---

## 5. Add Overrides for Remaining Vulnerabilities

After Steps 3 and 4, you'll still have vulnerabilities from `minimatch`, `glob`, and `ajv` that are buried deep inside `eslint`, `jest`, `expo`, and `react-native`. These packages haven't released updates yet that use the patched versions.

### What Are Overrides?

npm `overrides` let you force a specific version of a transitive dependency, even if the parent package asked for a different version. It's like telling npm: "I know `eslint` asked for `minimatch@9.x`, but I want you to use `minimatch@10.2.2` instead because it has the security fix."

```
Without overrides:                    With overrides:
eslint                                eslint
  └── minimatch@9.0.3 (vulnerable)     └── minimatch@10.2.2 (patched!)

jest                                  jest
  └── glob@10.3.10                      └── glob@10.4.6
       └── minimatch@9.0.3                  └── minimatch@10.2.2
           (vulnerable)                      (patched!)
```

### Why This Is Safe for Our App

These overrides are safe because:

1. **`minimatch`** 10.2.2 is backwards-compatible with 9.x for the glob-matching functionality that `eslint` and `jest` use
2. **`glob`** 10.4.6 is a patch update within the same major version
3. These packages are only used during **development** (linting, testing) — they do NOT run inside your scouting app on users' phones

### Step-by-Step: Add Overrides to package.json

**Step 1: Open `Frontend/package.json`**

**Step 2: Add an `overrides` section**

Add the `overrides` block right after the `devDependencies` section (before the closing `}`). Your file should end like this:

```json
  "devDependencies": {
    "@babel/core": "^7.20.0",
    "@types/jest": "^29.5.14",
    "@types/node": "^22.10.10",
    "@types/react": "^19.2.0",
    "@types/react-dom": "^19.1.0",
    "@types/react-native": "^0.73.0",
    "@types/react-test-renderer": "^18.0.7",
    "eslint": "^9.0.0",
    "eslint-config-expo": "~10.0.0",
    "jest": "^29.7.0",
    "jest-expo": "~54.0.16",
    "react-test-renderer": "19.1.0",
    "ts-jest": "^29.2.5",
    "typescript": "~5.9.2"
  },
  "overrides": {
    "minimatch": "^10.2.2",
    "glob": "^10.4.6"
  },
  "private": true
}
```

### What Each Override Does

| Override | Why |
|----------|-----|
| `"minimatch": "^10.2.2"` | Fixes the ReDoS vulnerability (GHSA-3ppc-4f35-3m26) in all copies of `minimatch` across the entire dependency tree |
| `"glob": "^10.4.6"` | Fixes the ReDoS vulnerability via `@isaacs/brace-expansion` (GHSA-7h2j-956f-4vf2) in all copies of `glob` |

### Why We're NOT Overriding `ajv`

The `ajv` vulnerability is **moderate** severity and only triggers when the `$data` option is used — which `eslint` doesn't do in our configuration. Overriding `ajv` from version 6.x to 8.x would be a **major version jump** that could break `eslint`. The risk of breaking our linter is higher than the risk of this moderate vulnerability.

**Rule of thumb**: Override patch/minor versions freely. Be cautious with major version overrides.

---

## 6. Clean Install

Now that you've made all the changes to `package.json`, do a clean install to make sure everything resolves correctly.

### Step 1: Delete node_modules and package-lock.json

```bash
cd Frontend
rm -rf node_modules package-lock.json
```

### Why Delete package-lock.json?

The `package-lock.json` file "locks" every package to a specific version. When you make big changes (removing `eas-cli`, adding overrides), the lock file can conflict with your new `package.json`. Deleting it forces npm to resolve everything fresh.

### Step 2: Fresh Install

```bash
npm install
```

This will:
1. Read your updated `package.json` (without `eas-cli`, with overrides)
2. Resolve all dependencies from scratch
3. Create a new `package-lock.json`
4. Install everything into a fresh `node_modules`

You may see some **warnings** — that's OK. Look for these specifically:

| Output | OK? |
|--------|-----|
| `npm warn ERESOLVE overriding peer dependency` | Yes — this is npm telling you it's using your overrides |
| `npm warn deprecated package@version` | Yes — some packages are old but still functional |
| `npm error ERESOLVE unable to resolve dependency tree` | **NO** — see [Troubleshooting](#9-troubleshooting) |

### Step 3: Run npm audit fix

Run the safe fix one more time on the fresh install:

```bash
npm audit fix
```

---

## 7. Verify the Fix

### Check 1: Run npm audit

```bash
npm audit
```

**What you should see**: Significantly fewer vulnerabilities. The ideal result is `0 vulnerabilities`. Realistically, you may still see a few moderate-severity issues from `ajv` in `eslint` — that's acceptable.

**What "good enough" looks like for TestFlight:**

| Severity | Acceptable Count |
|----------|-----------------|
| Critical | 0 |
| High | 0 |
| Moderate | 0-2 (from `ajv` in `eslint`) |
| Low | Any |

### Check 2: Make Sure the App Still Runs

```bash
npx expo start --clear
```

The `--clear` flag clears Expo's cache, which is important after changing dependencies. Scan the QR code with your phone and verify:

- [ ] App launches without crashing
- [ ] Login works
- [ ] Home screen loads
- [ ] Navigate to a few different screens

### Check 3: Run the Linter

```bash
npx expo lint
```

This confirms that `eslint` still works correctly with the `minimatch` override.

### Check 4: Run TypeScript

```bash
npx tsc --noEmit
```

This confirms no type errors were introduced.

### Check 5: Verify eas-cli Works Globally

```bash
eas --version
eas whoami
```

- `eas --version` should print a version number (e.g., `eas-cli/18.x.x`)
- `eas whoami` should show `589scouting` (your Expo account)

If `eas` isn't recognized, see [Troubleshooting](#9-troubleshooting).

### Check 6: Test That EAS Build Still Works (Dry Run)

You don't need to actually build — just confirm EAS can read your project:

```bash
cd Frontend
eas build:configure
```

If this completes without errors, EAS is correctly reading your project configuration even though `eas-cli` is no longer in `package.json`.

---

## 8. Understanding What We Did and Why

Here's a summary of every change and the reasoning:

### Change 1: Removed eas-cli from package.json

| | Before | After |
|---|--------|-------|
| **Where eas-cli lives** | `node_modules/eas-cli/` (200+ sub-packages) | Installed globally on computer |
| **Vulnerabilities from eas-cli** | ~30-40 | 0 |
| **Can still run `eas build`?** | Yes | Yes (from global install) |
| **App bundle size affected?** | No (eas-cli was never bundled into the app) | No |

### Change 2: npm audit fix

| | Before | After |
|---|--------|-------|
| **@isaacs/brace-expansion** | 5.0.0 (vulnerable) | Patched version |
| **node-forge** | <=1.3.1 (3 CVEs) | 1.3.2+ (patched) |

### Change 3: Added overrides

| | Before | After |
|---|--------|-------|
| **minimatch copies in project** | ~24 copies, most vulnerable | All forced to ^10.2.2 (patched) |
| **glob copies in project** | ~10 copies, most vulnerable | All forced to ^10.4.6 (patched) |

### What's Left (and Why It's OK)

After all fixes, you may still see moderate-severity `ajv` vulnerabilities in `eslint`. Here's why this is acceptable:

1. `ajv` is only used by `eslint` during development (linting your code)
2. The vulnerability requires the `$data` option, which our ESLint config doesn't use
3. Upgrading `ajv` from v6 to v8 would break `eslint` (major version change)
4. `eslint` v10 will fix this — but `eslint-config-expo` doesn't support v10 yet
5. **This package never runs on users' phones** — it only runs on your development computer

---

## 9. Troubleshooting

### "eas: command not found" After Global Install

**Cause**: Your terminal doesn't know where globally installed npm packages live.

**Fix on Windows (PowerShell or Command Prompt):**

Close and reopen your terminal. If that doesn't work:

```bash
# Check where npm installs global packages
npm config get prefix

# The output (e.g., C:\Users\YourName\AppData\Roaming\npm)
# needs to be in your system PATH
```

Add that path to your system PATH environment variable:
1. Search "Environment Variables" in Windows Settings
2. Under "User variables", find `Path`
3. Click Edit > New
4. Paste the path from the npm command above
5. Click OK, close all terminals, and reopen

**Fix on Mac/Linux:**

```bash
# Add to your shell profile (~/.bashrc, ~/.zshrc, etc.)
export PATH="$PATH:$(npm config get prefix)/bin"

# Then reload
source ~/.zshrc  # or ~/.bashrc
```

### "ERESOLVE unable to resolve dependency tree" During npm install

**Cause**: The overrides might conflict with a specific package.

**Fix**:

```bash
# Try installing with the legacy peer deps flag
npm install --legacy-peer-deps
```

If that works, the app is fine — some packages just have overly strict peer dependency requirements. This flag tells npm "install anyway, I know what I'm doing."

### eslint Breaks After Adding Overrides

**Cause**: The `minimatch` override might not be compatible with the version of eslint being used.

**Fix**: Remove just the `minimatch` override and keep the `glob` one:

```json
"overrides": {
    "glob": "^10.4.6"
}
```

Then reinstall:

```bash
rm -rf node_modules package-lock.json
npm install
```

This is a more conservative approach. You'll have some remaining `minimatch` vulnerabilities, but `eslint` will definitely work.

### npm audit Still Shows Lots of Vulnerabilities

**Cause**: `eas-cli` might still be in `node_modules` from before.

**Fix**: Make absolutely sure you:

1. Removed the `"eas-cli"` line from `package.json`
2. Deleted `node_modules` AND `package-lock.json`
3. Ran `npm install` fresh

Check with:

```bash
# This should show nothing (eas-cli not in project)
ls node_modules/eas-cli 2>/dev/null && echo "STILL HERE" || echo "GONE (good!)"
```

### App Crashes After Dependency Changes

**Cause**: A cached bundle from the old dependencies.

**Fix**:

```bash
# Clear ALL caches and restart
npx expo start --clear
```

If that doesn't work, the nuclear option:

```bash
rm -rf node_modules package-lock.json
npm install
npx expo start --clear
```

### EAS Build Fails After Removing eas-cli from package.json

**Cause**: This shouldn't happen — EAS Build runs on cloud servers that have their own `eas-cli`. But if it does...

**Fix**: `eas-cli` is never used during the actual build process. The EAS cloud server has its own build tools. The `eas` command on your computer just uploads the project and tells the server to build it. As long as `eas` is installed globally, everything works.

If you're getting an error specifically about `eas-cli` during the build, the error is probably about something else. Read the full error message carefully.

---

## 10. Summary Checklist

Use this checklist to track your progress through the fix:

### Preparation
- [ ] Current work committed to git
- [ ] Terminal open in `Frontend` directory

### Step 3: Remove eas-cli
- [ ] Removed `"eas-cli": "^18.0.1"` line from `package.json` `dependencies`
- [ ] No dangling comma left behind
- [ ] Ran `npm install -g eas-cli` to install globally
- [ ] Verified with `eas --version`

### Step 4: Safe Fixes
- [ ] Ran `npm audit fix`

### Step 5: Add Overrides
- [ ] Added `overrides` section to `package.json` with `minimatch` and `glob`
- [ ] JSON is valid (no syntax errors — check with an online JSON validator if unsure)

### Step 6: Clean Install
- [ ] Deleted `node_modules` directory
- [ ] Deleted `package-lock.json`
- [ ] Ran `npm install` (completed without errors)
- [ ] Ran `npm audit fix` one more time

### Step 7: Verification
- [ ] `npm audit` shows 0 critical and 0 high vulnerabilities
- [ ] App launches with `npx expo start --clear`
- [ ] App works on a real device (login, navigate, basic features)
- [ ] `npx expo lint` still works
- [ ] `npx tsc --noEmit` still passes
- [ ] `eas --version` works (global install)
- [ ] `eas whoami` shows `589scouting`

### Final
- [ ] All changes committed to git:
  ```bash
  git add Frontend/package.json Frontend/package-lock.json
  git commit -m "fix npm audit vulnerabilities: remove eas-cli, add overrides"
  ```

---

## Quick Reference: Your Final package.json

After all changes, your `package.json` should look like this (the key differences from before are marked with comments):

```json
{
  "name": "2026_589_scouting_app",
  "main": "expo-router/entry",
  "version": "1.0.0",
  "scripts": {
    "start": "expo start",
    "reset-project": "node ./scripts/reset-project.js",
    "android": "expo run:android",
    "ios": "expo run:ios",
    "web": "expo start --web",
    "test": "jest --watchAll",
    "lint": "expo lint",
    "testAPI": "jest '/Users/christiankantchev/Documents/ReefscapeScoutingApp/Scouting-App-2025/Reefscape-Scouting-App/data/tests/processing.tests.tsx'"
  },
  "jest": {
    "preset": "ts-jest"
  },
  "dependencies": {
    "@expo/vector-icons": "^15.0.3",
    "@react-native-async-storage/async-storage": "2.2.0",
    "@react-navigation/native": "^7.0.14",
    "@supabase/supabase-js": "^2.90.1",
    // NOTE: eas-cli removed — install globally with: npm install -g eas-cli
    "expo": "^54.0.0",
    "expo-constants": "~18.0.13",
    "expo-font": "~14.0.11",
    "expo-image": "^3.0.11",
    "expo-image-picker": "~17.0.10",
    "expo-linking": "~8.0.11",
    "expo-router": "~6.0.22",
    "expo-splash-screen": "~31.0.13",
    "expo-status-bar": "~3.0.9",
    "expo-system-ui": "~6.0.9",
    "expo-web-browser": "~15.0.10",
    "react": "19.1.0",
    "react-dom": "19.1.0",
    "react-native": "0.81.5",
    "react-native-chart-kit": "^6.12.0",
    "react-native-gesture-handler": "~2.28.0",
    "react-native-keyboard-aware-scroll-view": "^0.9.5",
    "react-native-reanimated": "~4.1.1",
    "react-native-safe-area-context": "~5.6.0",
    "react-native-screens": "~4.16.0",
    "react-native-svg": "15.12.1",
    "react-native-url-polyfill": "^3.0.0",
    "react-native-web": "^0.21.0",
    "react-native-worklets-core": "^1.6.2"
  },
  "devDependencies": {
    "@babel/core": "^7.20.0",
    "@types/jest": "^29.5.14",
    "@types/node": "^22.10.10",
    "@types/react": "^19.2.0",
    "@types/react-dom": "^19.1.0",
    "@types/react-native": "^0.73.0",
    "@types/react-test-renderer": "^18.0.7",
    "eslint": "^9.0.0",
    "eslint-config-expo": "~10.0.0",
    "jest": "^29.7.0",
    "jest-expo": "~54.0.16",
    "react-test-renderer": "19.1.0",
    "ts-jest": "^29.2.5",
    "typescript": "~5.9.2"
  },
  "overrides": {
    "minimatch": "^10.2.2",
    "glob": "^10.4.6"
  },
  "private": true
}
```

> **Note**: JSON does not support comments. The `// NOTE:` comment above is just for this guide — do NOT include comments in your actual `package.json`.

---

## What to Do Next

Once all vulnerabilities are resolved and verified:

1. **Commit your changes** (see checklist above)
2. **Push to remote**: `git push`
3. Continue with the `APPLE_APP_STORE_GUIDE.md` — you're ready to build for TestFlight!

---

*For general dependency troubleshooting, see `FIXING_FRONTEND_DEPENDENCIES.md`.*
*For TestFlight submission steps, see `APPLE_APP_STORE_GUIDE.md`.*
*For the full pre-submission checklist, see `PREPARE_FOR_APP_STORES_GUIDE.md`.*

*Questions? Ask Mr. Poole or check the other guides in the `/Guides` folder.*
