# Git Guide for 589 Falkon Robotics Scouting App

This guide covers essential Git concepts and daily workflows for contributing to our scouting application.

---

## Table of Contents
1. [Key Concepts](#key-concepts)
2. [Daily Workflow](#daily-workflow)
3. [Common Commands Reference](#common-commands-reference)
4. [Troubleshooting](#troubleshooting)
5. [Golden Rules](#golden-rules)

---

## Key Concepts

### Local vs Remote Repository

```
┌─────────────────────────────────────────────────────────────────┐
│                         GITHUB (Remote)                         │
│                   github.com/CVHSFRC589/...                     │
│         The "official" copy everyone shares and syncs to        │
└─────────────────────────────────────────────────────────────────┘
                              ▲
                              │  push (upload) / pull (download)
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     YOUR COMPUTER (Local)                       │
│                                                                 │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────────────┐ │
│  │  Working    │───▶│   Staging   │───▶│   Local Repository  │ │
│  │  Directory  │add │    Area     │commit│   (.git folder)    │ │
│  │             │    │             │    │                     │ │
│  │ Your files  │    │ Files ready │    │ Committed history   │ │
│  │ as you edit │    │ to commit   │    │ on your machine     │ │
│  └─────────────┘    └─────────────┘    └─────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

- **Working Directory**: The actual files you see and edit on your computer
- **Staging Area**: A "preparation zone" where you select which changes to include in your next commit
- **Local Repository**: Your personal copy of the project history (stored in the hidden `.git` folder)
- **Remote Repository**: The shared repository on GitHub that the whole team uses

### What is a Commit?

A commit is a **snapshot** of your project at a specific point in time. Think of it like a save point in a video game:
- Each commit has a unique ID
- Each commit has a message describing what changed
- You can always go back to any previous commit

### What is a Branch?

A branch is an independent line of development. The `main` branch is the primary branch. For now, you'll work directly on `main`, but as you advance, you'll learn to create feature branches.

---

## Daily Workflow

### Starting Your Work Session

**ALWAYS start by pulling the latest changes from remote!**

```bash
# Step 1: Open your terminal in the project folder

# Step 2: Check your current status
git status

# Step 3: Pull latest changes from the team
git pull origin main
```

This ensures you have everyone else's latest work before you start.

### Making Changes

```bash
# Step 1: Make your code changes in your editor

# Step 2: Check what files you've modified
git status

# Step 3: Review your actual changes (optional but recommended)
git diff
```

### Staging Your Changes

Staging lets you choose exactly which changes to include in your commit.

```bash
# Option A: Stage specific files
git add filename.js
git add src/components/MyComponent.tsx

# Option B: Stage all changed files (use carefully!)
git add .
```

**Tip**: Use `git status` after staging to confirm the right files are staged (they'll appear in green).

### Committing Your Changes

```bash
# Commit with a descriptive message
git commit -m "Add score calculation to match form"
```

**Good commit messages:**
- ✅ "Fix null pointer error in team lookup"
- ✅ "Add auto-save feature to scouting form"
- ✅ "Update team list API endpoint"

**Bad commit messages:**
- ❌ "Fixed stuff"
- ❌ "asdf"
- ❌ "Changes"

### Pushing to Remote

```bash
# Upload your commits to GitHub
git push origin main
```

### Complete Daily Workflow Summary

```bash
# === START OF SESSION ===
git status              # Check current state
git pull origin main    # Get latest from team

# === DO YOUR WORK ===
# ... edit files in your editor ...

# === SAVE YOUR WORK ===
git status              # See what changed
git add .               # Stage changes (or specific files)
git status              # Verify staging
git commit -m "Your descriptive message"
git push origin main    # Share with team

# === END OF SESSION ===
```

---

## Common Commands Reference

| Command | What It Does |
|---------|--------------|
| `git status` | Shows current state (modified files, staged files, branch) |
| `git pull origin main` | Downloads and merges latest changes from remote |
| `git add <file>` | Stages a specific file for commit |
| `git add .` | Stages ALL changed files for commit |
| `git commit -m "message"` | Creates a commit with staged changes |
| `git push origin main` | Uploads your commits to GitHub |
| `git diff` | Shows unstaged changes in your files |
| `git diff --staged` | Shows staged changes (what will be committed) |
| `git log --oneline` | Shows recent commit history |
| `git restore <file>` | Discards changes in working directory (CAREFUL!) |
| `git restore --staged <file>` | Unstages a file (keeps your changes) |

---

## Troubleshooting

### Problem: "Your local changes would be overwritten by merge"

**What happened**: You have uncommitted changes, and Git won't pull because it might destroy your work.

**Safe solution - Save your work first**:
```bash
# Step 1: Stage and commit your current work
git add .
git commit -m "WIP: Save my current changes"

# Step 2: Now pull
git pull origin main

# Step 3: If there are conflicts, resolve them (see conflict section below)
```

**Alternative - Stash your changes temporarily**:
```bash
# Step 1: Stash (hide) your uncommitted changes
git stash

# Step 2: Pull the latest
git pull origin main

# Step 3: Restore your stashed changes
git stash pop
```

---

### Problem: "Failed to push - Updates were rejected"

**What happened**: Someone else pushed changes while you were working. Your local repo is behind.

**Solution**:
```bash
# Step 1: Pull the latest changes first
git pull origin main

# Step 2: Resolve any merge conflicts if they appear (see below)

# Step 3: Push again
git push origin main
```

**NEVER use `git push --force` unless a mentor approves!** Force push can delete other people's work.

---

### Problem: Merge Conflicts

**What happened**: You and a teammate edited the same lines in a file. Git can't automatically decide which version to keep.

**What you'll see in the file**:
```
<<<<<<< HEAD
your version of the code
=======
their version of the code
>>>>>>> abc123
```

**Solution**:
```bash
# Step 1: Open the conflicted file in your editor

# Step 2: Find the conflict markers (<<<<<<, =======, >>>>>>>)

# Step 3: Decide what the final code should be:
#         - Keep your version, OR
#         - Keep their version, OR
#         - Combine both versions

# Step 4: Delete the conflict markers entirely

# Step 5: Save the file

# Step 6: Stage and commit the resolved file
git add <conflicted-file>
git commit -m "Resolve merge conflict in <filename>"

# Step 7: Push
git push origin main
```

**Ask a mentor if you're unsure which version to keep!**

---

### Problem: "I committed something I shouldn't have"

**If you haven't pushed yet**:
```bash
# Undo the last commit but keep your changes
git reset --soft HEAD~1

# Now your changes are staged again - you can fix them and recommit
```

**If you already pushed**: Ask a mentor before doing anything! We need to be careful not to cause problems for the team.

---

### Problem: "I want to discard my local changes"

**Discard changes in one file** (CANNOT BE UNDONE):
```bash
git restore <filename>
```

**Discard ALL local changes** (CANNOT BE UNDONE):
```bash
git restore .
```

**Before discarding**, make sure you really don't need those changes!

---

### Problem: "I accidentally staged files I didn't want to commit"

**Solution - Unstage files** (this keeps your changes, just removes from staging):
```bash
# Unstage one file
git restore --staged <filename>

# Unstage everything
git restore --staged .
```

---

### Problem: "Git says I have changes in files I didn't edit"

**Common causes**:
1. Line ending differences (Windows vs Mac/Linux)
2. File permission changes

**Solution**:
```bash
# Check what Git thinks changed
git diff

# If it's just whitespace/line endings, you can discard
git restore <filename>
```

---

## Golden Rules

### 1. Pull Before You Start
Always `git pull origin main` before starting work. This prevents conflicts.

### 2. Commit Often
Make small, frequent commits rather than one huge commit. This makes it easier to:
- Track what changed
- Undo specific changes if needed
- Understand the project history

### 3. Write Good Commit Messages
Your teammates (and future you) will thank you.

### 4. Never Force Push to Main
`git push --force` can delete other people's work. Just don't do it.

### 5. When In Doubt, Ask
If you're not sure what a command will do, ask a mentor before running it. It's much easier to prevent problems than fix them.

### 6. Check Status Frequently
`git status` is your friend. Run it often to understand what's happening.

### 7. Don't Commit Sensitive Data
Never commit:
- Passwords or API keys
- `.env` files
- Personal information

If you accidentally commit sensitive data, tell a mentor immediately.

---

## Quick Reference Card

```
┌─────────────────────────────────────────────────────────────────┐
│                    DAILY GIT WORKFLOW                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  START:     git pull origin main                                │
│                                                                 │
│  WORK:      (edit your files)                                   │
│                                                                 │
│  CHECK:     git status                                          │
│                                                                 │
│  STAGE:     git add <files>  or  git add .                      │
│                                                                 │
│  COMMIT:    git commit -m "Describe your changes"               │
│                                                                 │
│  SHARE:     git push origin main                                │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

*Questions? Ask your mentors! We're here to help.*
