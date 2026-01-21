# Fixing Frontend Dependencies

This guide walks you through resolving dependency conflicts when setting up the Frontend project on a new machine. You'll learn why these issues occur and how to fix them.

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Understanding the Problem](#2-understanding-the-problem)
3. [The Errors You'll See](#3-the-errors-youll-see)
4. [Why These Errors Happen](#4-why-these-errors-happen)
5. [Fixing Peer Dependency Conflicts](#5-fixing-peer-dependency-conflicts)
6. [Fixing Expo Compatibility Warnings](#6-fixing-expo-compatibility-warnings)
7. [Complete Fix Summary](#7-complete-fix-summary)
8. [Verifying Your Fix](#8-verifying-your-fix)
9. [Troubleshooting](#9-troubleshooting)

---

## 1. Prerequisites

Before starting, make sure you have:

- [ ] Node.js v18 or higher installed
- [ ] Git repository cloned
- [ ] Terminal open in the `Frontend` directory

---

## 2. Understanding the Problem

When you clone this project and run `npm install`, you may encounter **peer dependency conflicts**. This happens because some packages in `package.json` expect different versions of React than what the project uses.

### What is a Peer Dependency?

A **peer dependency** is when a package says "I need you to also have package X installed at version Y." Unlike regular dependencies (which npm installs automatically), peer dependencies must be satisfied by YOUR project's dependencies.

```
┌─────────────────────────────────────────────────────────────┐
│  Your Project (package.json)                                │
│  └── react: "19.1.0"                                        │
│                                                             │
│  react-test-renderer says:                                  │
│  "I need react@^18.2.0 as a peer dependency"                │
│                                                             │
│  ❌ CONFLICT: You have React 19, but I need React 18!       │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. The Errors You'll See

When running `npm install` for the first time, you'll see an error like this:

```
npm error ERESOLVE unable to resolve dependency tree
npm error
npm error While resolving: reefscape-scouting-app@1.0.0
npm error Found: react@19.1.0
npm error node_modules/react
npm error   react@"19.1.0" from the root project
npm error
npm error Could not resolve dependency:
npm error peer react@"^18.2.0" from react-test-renderer@18.2.0
```

**Translation**: The `react-test-renderer` package at version 18.2.0 requires React 18, but our project uses React 19.

There are actually **three related packages** that all need to be updated together. You might only see one error message, but all three must be fixed at the same time:

1. `react-test-renderer` - expects React 18
2. `@types/react` - TypeScript types for React 18
3. `@types/react-dom` - TypeScript types for React DOM 18

> **⚠️ Important**: You must fix ALL THREE packages before running `npm install` again. Fixing just one will cause a different error to appear.

---

## 4. Why These Errors Happen

Our project uses **React 19**, which was released in late 2024. However, some dev dependencies in `package.json` were set up when the project used React 18:

| Package | Current Version | Expects | Problem |
|---------|----------------|---------|---------|
| `react-test-renderer` | 18.2.0 | React 18 | Our project uses React 19 |
| `@types/react` | ~18.3.12 | React 18 | React Native 0.81 expects React 19 types |
| `@types/react-dom` | ^18.3.5 | React 18 | Should match React version |

### Why Wasn't This Caught Before?

The original developer likely:
1. Had `node_modules` already installed from when the project used React 18
2. Upgraded React without updating all related packages
3. Never deleted `node_modules` to do a fresh install

When YOU clone the repo fresh, npm tries to install everything from scratch and catches these conflicts.

---

## 5. Fixing Peer Dependency Conflicts

> **⚠️ IMPORTANT: Make ALL THREE changes below BEFORE running `npm install`!**
>
> If you only change one or two packages, you'll get a different error. All three must be updated together.

You need to update three packages in `Frontend/package.json` to match React 19.

### Step 1: Open package.json

Open `Frontend/package.json` in your code editor.

### Step 2: Find the devDependencies Section

Look for this section (around line 46):

```json
"devDependencies": {
    "@babel/core": "^7.20.0",
    "@types/jest": "^29.5.14",
    "@types/node": "^22.10.10",
    "@types/react": "~18.3.12",        // ← Change this
    "@types/react-dom": "^18.3.5",     // ← Change this
    "@types/react-native": "^0.73.0",
    "@types/react-test-renderer": "^18.0.7",
    "expo-cli": "^6.3.12",
    "jest": "^29.7.0",
    "jest-expo": "~52.0.3",
    "react-test-renderer": "18.2.0",   // ← Change this
    "ts-jest": "^29.2.5",
    "typescript": "~5.3.3"
}
```

### Step 3: Update the Three Packages

Change these three lines:

| Before | After |
|--------|-------|
| `"@types/react": "~18.3.12"` | `"@types/react": "^19.1.0"` |
| `"@types/react-dom": "^18.3.5"` | `"@types/react-dom": "^19.1.0"` |
| `"react-test-renderer": "18.2.0"` | `"react-test-renderer": "19.1.0"` |

> **Note**: We use `^` (caret) for both `@types/react` and `@types/react-dom` so npm can resolve them to compatible versions (e.g., both at 19.2.x). Using `~` (tilde) would restrict updates too much and cause conflicts.

### Step 4: Your Updated devDependencies

After changes, it should look like:

```json
"devDependencies": {
    "@babel/core": "^7.20.0",
    "@types/jest": "^29.5.14",
    "@types/node": "^22.10.10",
    "@types/react": "^19.1.0",         // ✓ Updated (note the ^)
    "@types/react-dom": "^19.1.0",     // ✓ Updated (note the ^)
    "@types/react-native": "^0.73.0",
    "@types/react-test-renderer": "^18.0.7",
    "expo-cli": "^6.3.12",
    "jest": "^29.7.0",
    "jest-expo": "~52.0.3",
    "react-test-renderer": "19.1.0",   // ✓ Updated
    "ts-jest": "^29.2.5",
    "typescript": "~5.3.3"
}
```

### Step 5: Verify All Three Changes

Before saving, double-check that you changed ALL THREE lines:

- [ ] `@types/react` changed from `~18.3.12` to `^19.1.0` (note: use `^` not `~`)
- [ ] `@types/react-dom` changed from `^18.3.5` to `^19.1.0`
- [ ] `react-test-renderer` changed from `18.2.0` to `19.1.0`

### Step 6: Save and Install

Save the file and run:

```bash
npm install
```

The peer dependency errors should now be resolved!

---

## 6. Fixing Expo Compatibility Warnings

After `npm install` succeeds, when you run `npx expo start`, you'll see warnings like:

```
The following packages should be updated for best compatibility with the installed expo version:
  @expo/vector-icons@14.1.0 - expected version: ^15.0.3
  expo-camera@16.1.11 - expected version: ~17.0.10
  ...
```

### What Do These Warnings Mean?

Expo SDK 54 expects specific versions of its related packages. When versions don't match, you might experience:
- Unexpected bugs
- Missing features
- Crashes on certain devices

### Understanding Version Specifiers

Before fixing, understand what the symbols mean:

| Symbol | Meaning | Example |
|--------|---------|---------|
| `^` | Compatible with version | `^15.0.3` = any 15.x.x |
| `~` | Approximately equivalent | `~17.0.10` = any 17.0.x |
| None | Exact version | `15.12.1` = exactly this |

### Full List of Required Updates

Update these in the `dependencies` section of `package.json`:

| Package | Current | Change To |
|---------|---------|-----------|
| `@expo/vector-icons` | `^14.1.0` | `^15.0.3` |
| `expo-camera` | `~16.1.11` | `~17.0.10` |
| `expo-constants` | `~17.1.7` | `~18.0.13` |
| `expo-font` | `~13.3.2` | `~14.0.11` |
| `expo-linking` | `~7.1.7` | `~8.0.11` |
| `expo-router` | `~5.1.5` | `~6.0.22` |
| `expo-splash-screen` | `~0.30.10` | `~31.0.13` |
| `expo-status-bar` | `~2.2.3` | `~3.0.9` |
| `expo-system-ui` | `~5.0.11` | `~6.0.9` |
| `expo-web-browser` | `~14.2.0` | `~15.0.10` |
| `react-native` | `0.81.4` | `0.81.5` |
| `react-native-gesture-handler` | `~2.24.0` | `~2.28.0` |
| `react-native-reanimated` | `~3.17.4` | `~4.1.1` |
| `react-native-safe-area-context` | `5.4.0` | `~5.6.0` |
| `react-native-screens` | `~4.11.1` | `~4.16.0` |
| `react-native-svg` | `15.11.2` | `15.12.1` |
| `react-native-web` | `^0.20.0` | `^0.21.0` |

And in `devDependencies`:

| Package | Current | Change To |
|---------|---------|-----------|
| `jest-expo` | `~52.0.3` | `~54.0.16` |
| `typescript` | `~5.3.3` | `~5.9.2` |

### Using Expo's Auto-Fix Command

Instead of manually updating each package, Expo provides a command to fix compatibility:

```bash
npx expo install --fix
```

This command:
1. Reads your `package.json`
2. Checks each package against Expo SDK 54 requirements
3. Updates versions automatically
4. Runs `npm install`

### Important: Test After Updating

Major version updates (like `expo-router` 5→6 or `react-native-reanimated` 3→4) may include **breaking changes**. After updating:

1. Run `npx expo start --clear` to clear the cache
2. Test all major features of the app
3. Watch the console for new errors or warnings
4. Check the Expo changelog for migration guides if something breaks

---

## 7. Complete Fix Summary

Here's the complete process to fix all dependency issues:

### Quick Fix (Recommended)

```bash
# 1. Navigate to Frontend directory
cd Frontend

# 2. Manually fix the three peer dependency conflicts in package.json
#    (See Step 3 in Section 5 above)

# 3. Install dependencies
npm install

# 4. Let Expo fix the remaining compatibility issues
npx expo install --fix

# 5. Clear cache and start
npx expo start --clear
```

### Manual Fix (If You Want Full Control)

1. Edit `package.json` with ALL changes from Sections 5 and 6
2. Delete `node_modules` and `package-lock.json`:
   ```bash
   rm -rf node_modules package-lock.json
   ```
3. Fresh install:
   ```bash
   npm install
   ```
4. Start Expo:
   ```bash
   npx expo start --clear
   ```

---

## 8. Verifying Your Fix

### Check 1: npm install Completes Without Errors

```bash
npm install
```

You should see:
```
added XXXX packages, and audited XXXX packages in XXs
```

Some warnings are OK. **Errors are not OK.**

### Check 2: Expo Starts Without Compatibility Warnings

```bash
npx expo start
```

You should NOT see the "packages should be updated" warning.

### Check 3: App Loads on Your Device

1. Scan the QR code with your phone
2. App should load in Expo Go
3. Navigate through the app to test basic functionality

---

## 9. Troubleshooting

### "Cannot find module" Errors

**Cause**: Corrupted `node_modules` folder.

**Fix**:
```bash
rm -rf node_modules package-lock.json
npm install
```

### Still Getting Peer Dependency Errors

**Cause 1**: You didn't change all three packages.

**Fix**: Go back to Section 5 and verify you changed ALL THREE with correct specifiers:
- `@types/react` → `^19.1.0` (use `^` not `~`)
- `@types/react-dom` → `^19.1.0`
- `react-test-renderer` → `19.1.0`

**Cause 2**: npm cache may have stale data.

**Fix**:
```bash
npm cache clean --force
rm -rf node_modules package-lock.json
npm install
```

### Expo Still Shows Compatibility Warnings

**Cause**: `npx expo install --fix` didn't run or didn't complete.

**Fix**:
```bash
npx expo install --fix
```

### App Crashes After Updates

**Cause**: Breaking changes in updated packages.

**Fix**:
1. Check the Expo SDK 54 release notes
2. Look for migration guides for major updates (especially `expo-router` and `react-native-reanimated`)
3. Search the error message on GitHub issues

### Port Already in Use

**Cause**: Previous Expo instance still running.

**Fix** (Windows):
```bash
netstat -ano | findstr :8081
taskkill /PID <PID_NUMBER> /F
```

**Fix** (Mac/Linux):
```bash
lsof -i :8081
kill -9 <PID>
```

---

## Understanding package.json Version Numbers

A quick reference for reading version numbers:

```
"package-name": "~1.2.3"
                  │ │ │
                  │ │ └── Patch: Bug fixes (safe to update)
                  │ └──── Minor: New features, backwards compatible
                  └────── Major: Breaking changes (careful!)
```

| Specifier | Meaning | Installs |
|-----------|---------|----------|
| `1.2.3` | Exact | Only 1.2.3 |
| `~1.2.3` | Patch updates | 1.2.x (e.g., 1.2.4, 1.2.99) |
| `^1.2.3` | Minor updates | 1.x.x (e.g., 1.3.0, 1.99.0) |
| `*` | Any version | Latest (dangerous!) |

---

## References

- [Expo SDK 54 Release Notes](https://expo.dev/changelog)
- [npm Peer Dependencies Explained](https://docs.npmjs.com/cli/v10/configuring-npm/package-json#peerdependencies)
- [React 19 Upgrade Guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide)

---

*Questions? Ask a mentor or check the other guides in this folder.*
