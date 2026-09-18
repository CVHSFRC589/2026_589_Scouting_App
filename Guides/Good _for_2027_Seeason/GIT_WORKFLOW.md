# Git Workflow

**Replaces:** `Guides/GIT_GUIDE.md`

The original guide taught committing straight to `main`, which is the right place to
start. By March the 2026 team had eighteen active branches and was merging each other's
work without help. **This document teaches the workflow you ended up with**, not the one
you started with.

---

## The Mental Model

```
        GITHUB  (github.com/CVHSFRC589/...)
        the copy everybody shares
                  ▲   │
           push   │   │   pull / fetch
                  │   ▼
        YOUR COMPUTER

   working dir  ──add──▶  staging  ──commit──▶  local history
   the files you          what goes in         your snapshots,
   are editing            the next snapshot    not yet shared
```

Four places a change can live. Most Git confusion is not knowing which one you're
looking at. `git status` tells you, always. Run it constantly — it is free.

---

## The Daily Loop

```bash
git checkout main
git pull origin main              # start from what everyone else has

git checkout -b climb-accuracy    # your own branch, named for the work

# ... edit files ...

git status                        # what changed?
git add Frontend/app/index.tsx    # stage specific files, not `git add .`
git commit -m "Show climb accuracy on the team card"

git push -u origin climb-accuracy # first push of a new branch
git push                          # every push after that
```

Then open a Pull Request on GitHub and ask someone to look at it.

### Why a branch instead of committing to main

Because at a competition, `main` has to be the thing that works. If your half-finished
feature is on `main` and someone needs to ship a hotfix at 8am on Saturday, they now
have to ship your half-finished feature too.

A branch costs you one extra command. It buys the whole team the ability to ship without
waiting for you.

### Branch naming

Name it after the work, in lowercase with hyphens. The 2026 team's branch names were
good: `climb`, `leaderboard`, `predictions`, `matchdatatabs`, `bugFixes`.

If you can't name the branch, the change is probably two changes.

---

## Keeping a Branch Current

If you've been on a branch for more than a day, `main` has moved.

```bash
git checkout main
git pull origin main
git checkout your-branch
git merge main            # bring main's changes into your branch
```

Do this **before** you open a pull request. Resolving conflicts on your own branch is
calm. Resolving them in a PR while three people wait is not.

---

## Merge Conflicts

A conflict means two people changed the same lines and Git will not guess. That's the
tool being careful, not the tool being broken.

```
<<<<<<< HEAD
const THRESHOLD = 3;
=======
const THRESHOLD = 5;
>>>>>>> main
```

- Above `=======` is **yours**
- Below is **theirs**
- Delete the three marker lines and leave the code you want — often a combination

Then:

```bash
git add <the-file>
git commit
```

**Talk to whoever wrote the other side before you pick.** A conflict usually means two
people solved the same problem twice, and the interesting conversation is which solution
is better — not which one Git happened to show first.

### Getting out of a bad merge

```bash
git merge --abort        # mid-merge, want to start over
```

---

## Commit Messages

Say what changed and why, in the imperative:

```
Add climb accuracy to the team card
Fix leaderboard sorting when a team has no matches
Cache TBA event lists for five minutes
```

Not `update`, `fixes`, `asdf`, or `final FINAL v2`.

The audience is you in March, at an event, trying to work out which commit broke the
thing. Commit small and often — one idea per commit. Small commits are easy to
understand, easy to review, and easy to revert.

---

## Undoing Things

| Situation | Command |
|---|---|
| Unstage a file (keep the edits) | `git restore --staged <file>` |
| Throw away edits to a file | `git restore <file>` ⚠️ *cannot be undone* |
| Fix the last commit message | `git commit --amend` *(only if not pushed)* |
| Undo the last commit, keep the changes | `git reset --soft HEAD~1` |
| Stash work to switch branches fast | `git stash` then `git stash pop` |
| See what you did | `git log --oneline --graph --all` |

**If you have not pushed, almost anything is recoverable. Ask before you run something
you don't understand** — undoing a mistake is much harder than pausing to ask about it.

---

## The Rules

1. **Pull before you start.** Every session.
2. **Branch for anything bigger than a typo.**
3. **Never `git push --force` to `main`.** It deletes other people's work. There is no
   situation during a build season where you need it.
4. **Never commit secrets.** No `.env`, no API keys, no service-account JSON. If you do,
   **tell a mentor immediately** — the fix is to rotate the key, and the sooner the
   better. Deleting the file is not enough; it stays in the history.
5. **`git status` before every commit.** Know what you are about to send.
6. **Ask when unsure.** Preventing a Git problem takes a minute. Fixing one can take an
   afternoon.

---

## What `.gitignore` Is For

Files that should never be committed:

```
node_modules/          # reinstallable, enormous
.env                   # secrets
.env.local             # also secrets
*.keystore             # signing keys
google-service-account.json
.expo/
dist/
.DS_Store
```

> **Important, and it bit us in 2026:** `.gitignore` only stops files that are **not
> already tracked**. Adding `.env.local` to `.gitignore` after committing it does
> nothing — the file stays tracked and keeps updating. To actually stop tracking it:
>
> ```bash
> git rm --cached Frontend/.env.local
> git commit -m "Stop tracking .env.local"
> ```
>
> And rotate the key, because it is still in the history.

---

## Reading Someone Else's Change

Reviewing each other's pull requests is the single fastest way to learn this codebase.

```bash
git fetch origin
git log origin/main..origin/their-branch --oneline   # what commits?
git diff main...origin/their-branch                  # what actually changed?
git checkout their-branch                            # run it yourself
```

A useful review is not "looks good." It is one specific question about one specific
line. "What happens here if `matches_scouted` is zero?" is worth more than a thumbs up,
and it's a question you are qualified to ask on your first week.

---

## Quick Reference

```
START      git checkout main && git pull origin main
BRANCH     git checkout -b my-feature
CHECK      git status
STAGE      git add <file>
COMMIT     git commit -m "Clear description"
SHARE      git push -u origin my-feature
SYNC       git checkout main && git pull && git checkout - && git merge main
LOOK       git log --oneline --graph --all
```
