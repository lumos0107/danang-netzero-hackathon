# Development workflow with Claude Code and Codex CLI

Dec 24, 2026 · @Duong

One CLI writes a change, the other reviews it, and a person merges it. Every EcoListen task follows the same eight stages, and each stage has a gate that must pass before the next one starts. This is a proposal for the team to adjust.

## The workflow at a glance

| Stage | Claude Code | Codex CLI | Gate |

|---|---|---|---|

| 1. Analyse | claude --permission-mode plan | codex -s read-only, then /plan | You agree with the plan |

| 2. Split into tasks | Writes BACKLOG.md | Same | Each task has an ID and a check |

| 3. Branch | claude -w C-12 | codex --worktree | One task, one branch, one writer |

| 4. Build and test | Failing test first, then code | Same | New test passes |

| 5. Verify | /verify | Ask it to run the app and show output | You saw it work |

| 6. Cross-review | /code-review main...<branch> | codex review --base main | No open bug that blocks merging |

| 7. Commit and PR | git commit, gh pr create | Same, with your approval | CI is green |

| 8. Merge and release | You run it | You run it | Tag builds the demo zip |

By default, let Claude Code build and Codex review, then swap when one is stuck or out of quota. That split is a working choice, not a measured result. What matters is that the reviewer did not write the code.

Never run both CLIs in the same folder at once: they overwrite each other’s edits. For two tasks in parallel, use two worktrees.

## One-time setup

Check both tools first. The commands in this note were checked against Claude Code 2.1.357 and Codex CLI 0.180.0, so update if yours are older.

claude --version && claude update
codex --version && codex update
codex doctor
gh auth status

Then add the four files below. Commit the first three, because a new worktree contains only committed files.

### AGENTS.md

This is the single source of rules for both CLIs. Codex reads it directly and stops adding instruction files at 32 KiB in total, so keep it short.

# EcoListen: rules for AI agents

## Commands
- Install: python -m pip install -r requirements-dev.txt
- Lint: ruff check . && ruff format --check .
- Test all: python -m pytest -q
- Test one file: python -m pytest -q tests/test_server.py
- Run the demo: python demo/server.py, then open http://localhost:8000

## Working rules
- One task ID from BACKLOG.md per branch. Do not widen the scope.
- Plan first when a change touches more than one module.
- Write a failing test before fixing a bug or adding behaviour.
- Never delete, skip or loosen a test to make it pass.
- Report the command you ran and its output. Do not write PASS for something you did not run.
- Do not push, merge, tag or release unless the user asks.

## Project rules
- Docs, code, commits and PRs are in English.
- The web UI supports Vietnamese, English and Korean. Every UI string needs all three (vi, en, ko).
- Label simulated detections and alerts as simulated, everywhere they appear.
- The AI output is never a biodiversity score. An alert needs human confirmation.
- Public coordinates are rounded to 0.1 degree.
- Never commit .env, API keys, raw audio, .onnx weights or exact recorder locations.
- danang-forest-acoustics/ and jeju-*/ hold published research. Do not reformat them.

## Git
- Branch: <type>/<ID>-<short-slug>, e.g. feat/C-12-language-switch
- Commit: <type>(<ID>): <imperative summary, lowercase, max 72 chars>
- Types: feat fix perf docs refactor test ci chore build style revert exp
- main changes only through a PR, squash-merged.
- The author and committer are always the person running the tool, never an AI.
- Never add Co-authored-by, Claude-Session or "Generated with" lines.
- Never use --author or --no-verify, and never change user.name or user.email.

### CLAUDE.md

Recent Claude Code versions read AGENTS.md on their own, but only when no CLAUDE.md exists. This one-line import works in both cases.

@AGENTS.md

### .claude/settings.json

Claude can choose to ignore a line in AGENTS.md. It cannot ignore a deny rule, so the hard limits go here.

{
  "permissions": {
    "ask": ["Bash(git push *)", "Bash(gh pr merge *)", "Bash(gh release *)"],
    "deny": ["Read(./.env)", "Read(./.env.*)", "Bash(git push --force *)"]
  }
}

### ~/.codex/config.toml

This file stays on your computer. If it already exists, add these two lines above its first [section].

sandbox_mode = "workspace-write"
approval_policy = "on-request"

In this mode Codex edits files freely, but the network is off and .git is read-only. Expect an approval prompt when it installs a package, commits or pushes. Avoid --dangerously-bypass-approvals-and-sandbox on your own computer.

### Commit author: always Duong

Every commit made on Duong’s computer has Duong as its only author. No AI and no other person appears as author, committer or co-author. Three settings enforce this, and all three stay on the computer, outside the repo.

1. Git identity. This GitHub no-reply address links commits to the thuyduong115 account and keeps a personal email out of a public repo.

git config --global user.name "Tran Thi Thuy Duong"
git config --global user.email "147248317+thuyduong115@users.noreply.github.com"

2. Claude Code. By default it adds a Co-Authored-By line. Add this to ~/.claude/settings.json:

{
  "attribution": { "commit": "", "pr": "", "sessionUrl": false }
}

3. A Git hook for every tool. Codex 0.180.0 also carries a co-author line, and it rejected the commit_attribution setting that older guides suggest. This hook removes such lines from any tool and blocks a commit under another identity. Save it as ~/.githooks/commit-msg:

#!/bin/sh
# I am the only author: drop co-author and AI credit lines, block other identities.
OWNER_EMAIL="147248317+thuyduong115@users.noreply.github.com"

sed -E \
  -e '/^[Cc]o-[Aa]uthored-[Bb]y:/d' \
  -e '/^Claude-Session:/d' \
  -e '/[Gg]enerated with .*(Claude|Codex)/d' \
  "$1" > "$1.clean" && cat "$1.clean" > "$1"
rm -f "$1.clean"

for who in GIT_AUTHOR_IDENT GIT_COMMITTER_IDENT; do
  case "$(git var "$who")" in
    *"<$OWNER_EMAIL>"*) ;;
    *) echo "Blocked: $who is not $OWNER_EMAIL" >&2; exit 1 ;;
  esac
done

Turn it on:

chmod +x ~/.githooks/commit-msg
git config --global core.hooksPath ~/.githooks

On Windows, run these in Git Bash. While this is on, Git skips hooks stored in a repo’s own .git/hooks. A repo that sets its own core.hooksPath skips this hook, and so does git commit --no-verify, so check before each push (stage 7).

## AI skills

Install two skills in both CLIs: Superpowers for the process and Impeccable for the interface. Add GSAP only if a screen needs complex animation. The other three overlap with these or save too little.

| Skill | Decision | Why |

|---|---|---|

| Superpowers | Install | Covers planning, test-first coding, debugging and checking before “done”, which are stages 1 to 6 here |

| Impeccable | Install | Has a mode for tools and dashboards, an accessibility audit, and harden for errors and multi-language text |

| GSAP skills | Only when needed | Teaches correct GSAP code. A map and forms need only CSS transitions |

| Taste Skill | Skip | Overlaps with Impeccable, and its full-page rules target marketing sites, such as at least eight sections |

| UI/UX Pro Max | Skip | A good style and palette library, but a second source of design rules that can contradict DESIGN.md |

| Caveman | Skip | Its own test shows replies 3% shorter than asking “Answer concisely.” Its full CLI also sends usage statistics by default |

Two design skills active at once give the agent two sets of rules for the same screen. Keep one, and let DESIGN.md hold the agreed colours, type and spacing for both CLIs.

### Install

# Superpowers in Claude Code
claude plugin install superpowers@claude-plugins-official

# Superpowers in Codex: start codex, type /plugins, search "superpowers", install

# Impeccable for both CLIs, run in the repo folder
npx impeccable install --providers=claude,codex --scope=project

# GSAP, only if you decide to use it
npx skills add https://github.com/greensock/gsap-skills

Restart both CLIs afterwards. In Codex, open /hooks and approve the Impeccable hook. If Claude Code cannot find the Superpowers marketplace, run claude plugin marketplace add anthropics/claude-plugins-official first.

### Where each skill is used

| Stage | Skill to use |

|---|---|

| 1. Analyse | Superpowers brainstorming; for a new screen, also /impeccable shape |

| 2. Split into tasks | Superpowers writing-plans, then copy the tasks to BACKLOG.md |

| 4. Build and test | Superpowers test-driven-development; systematic-debugging when stuck |

| 5. Verify | Superpowers verification-before-completion; for UI, /impeccable audit and /impeccable harden |

| 7. Before the PR | /impeccable polish, for UI changes only |

In Codex, type $impeccable instead of /impeccable. Run /impeccable init and then /impeccable document once, to create PRODUCT.md and DESIGN.md.

### Rules to add to AGENTS.md

Superpowers commits as it works and can offer to merge or push. It gives AGENTS.md priority over its own steps, so these lines keep it inside this workflow.

## Skills
- Process: Superpowers. Skip brainstorming for fixes under about 20 lines.
- Execute plans in the current session. Use subagents only when the user asks.
- UI: Impeccable only, in Operate mode for maps, dashboards and forms. Follow DESIGN.md.
- Animation: CSS transitions first. Respect prefers-reduced-motion.
- Skills never override the Git, commit author or project rules in this file.
- Answer concisely.

## Running one task

The example is task C-12, adding the language switch. Prompts work in either CLI unless a command is marked.

### 1. Analyse

Start in a read-only mode, so nothing changes while you are still deciding.

Read AGENTS.md and the code this touches. Goal: users can switch the web UI
between Vietnamese, English and Korean. Ask me about anything unclear.
Then give me: files to change, approach, risks, how we will check it,
and what is out of scope. Do not edit files yet.

For a decision that is hard to reverse, save it as docs/adr/0001-<slug>.md.

### 2. Split into tasks

Split the agreed plan into tasks of at most half a day each. Add them to
BACKLOG.md with: ID, outcome, files, acceptance check, dependency.
Each check must be a command or something I can see on screen.

| ID | Outcome | Acceptance check | Depends on |

|---|---|---|---|

| C-12 | UI switches between vi, en, ko | Test fails if any key is missing in one language | none |

| C-13 | Choice survives a page reload | Reload keeps Korean selected | C-12 |

### 3. Branch

git switch main && git pull --ff-only
git switch -c feat/C-12-language-switch

For parallel work, start with claude -w C-12 or codex --worktree instead. Rename the branch they create to the format above with git branch -m.

### 4. Build and test

Do task C-12 only. First write a test that fails because a translation key
is missing in one language, and show me the failure. Then implement until it
passes. Finish by running lint and the full test suite, and show the output.

If two attempts at the same error fail, stop. Start a fresh session with the error text and what was already tried, or hand it to the other CLI.

### 5. Verify

Tests do not prove that the screen works. In Claude Code, run /verify. In Codex, ask it to start the app and list what to click. Then check these yourself in Chrome:

- ☐ The changed flow works, including its error and empty states

- ☐ All three languages show, and Korean and Vietnamese text is not cut off

- ☐ Simulated data is labelled as simulated

### 6. Cross-review

Commit locally first (stage 7), so that the reviewer sees a stable diff. The CLI that did not write the code reviews it:

codex review --base main                       # Claude wrote it
claude -p "/code-review main...feat/C-12-language-switch"   # Codex wrote it

Give the findings to the author CLI:

Check each finding against the code. Fix the real ones with a test.
For the others, tell me why they are wrong. Do not refactor anything else.

One review round is usually enough. Run a second only if the fixes changed the logic.

### 7. Commit and open the PR

Read the diff before committing, and stage files by name so that no stray file gets in.

git diff
git add <files>
git commit
git log origin/main..HEAD --format='%h | %an | %cn | %(trailers:key=Co-authored-by,valueonly)'
git push -u origin HEAD
gh pr create --base main --title "feat(C-12): add vi/en/ko language switch"

The git log line lists author, committer and co-authors. Both names must be yours and the last column must be empty. Open the PR from your own GitHub account too, because GitHub makes the PR’s opener the author of a squash merge. The committer then shows as GitHub, which is normal.

feat(C-12): add vi/en/ko language switch

- Load UI strings from one file per language
- Fail the test suite when a key is missing in any language
- Not yet: Korean wording not reviewed by a native speaker

Refs: C-12

The PR description says what changed, how it was checked and what is still unchecked. Add a screenshot for UI changes.

### 8. Fix CI, merge, release

When CI is red, give the log to the author CLI:

gh pr checks
gh run view <run-id> --log-failed

CI failed with the log below. Reproduce it locally, find the cause, and fix
the code. Do not skip the test or change the workflow to get green.

Merge once CI is green and a teammate has looked at it. Then tag a release if the demo changed:

gh pr merge --squash --delete-branch
git switch main && git pull --ff-only
git tag v0.1.0 && git push origin v0.1.0

## CI/CD files

CI runs lint, tests and a secret scan on every PR. CD packages the demo as a GitHub Release when you push a version tag. There is no server to deploy to yet, so staging and production deploys come later.

### .github/workflows/ci.yml

name: ci
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
  pull-requests: read
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
jobs:
  python:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-python@v7
        with:
          python-version: "3.12"
      - run: python -m pip install -r requirements-dev.txt
      - run: ruff check .
      - run: ruff format --check .
      - run: python -m pytest -q
  secrets:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
      - uses: gitleaks/gitleaks-action@v3
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          GITLEAKS_ENABLE_COMMENTS: "false"

### .github/workflows/release.yml

name: release
on:
  push:
    tags: ["v*"]
permissions:
  contents: write
jobs:
  demo:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: git archive --format=zip --output=ecolisten-demo.zip HEAD:demo
      - run: gh release create "$GITHUB_REF_NAME" ecolisten-demo.zip --verify-tag --generate-notes
        env:
          GH_TOKEN: ${{ github.token }}

### Supporting files

requirements-dev.txt   ruff
                       pytest

ruff.toml              extend-exclude = ["danang-forest-acoustics", "jeju-curtailment"]

pytest.ini             [pytest]
                       testpaths = tests
                       pythonpath = demo

These workflows expect the demo in demo/ and at least one test in tests/. The team repo has neither yet, so the first PR must add them. The current demo/server.py also needs ruff check --fix ., ruff format . and two string-formatting fixes by hand before lint passes.

The repo belongs to a teammate. They need to give you write access if you don’t have it, and to protect main: require a PR and the python and secrets checks.

## Until the pitch on 29 December

- First PR: the setup files, the demo, one test and CI.

- After that, only tasks that show in the demo or fix a bug in it.

- Suggested freeze: tag the pitch version on the evening of 28 December. After that, fix only what breaks the demo.

- Download the zip from that release and run it once on the presentation laptop.

## What was and was not checked

- Checked on 24 December 2026: command-line options against the help of both CLIs; both workflow files with actionlint; the test setup with two sample tests on a copy of the demo (2 passed); the zip command; the commit hook on Linux, where it removed co-author lines and blocked commits under another identity; the six skills by reading parts of their repos, not by running them; installing Superpowers in Claude Code.

- Not checked: either CLI signed in and doing a real task, the Impeccable, GSAP and Codex skill installs, how well the skills perform on EcoListen, the workflows running on GitHub, and the versions or settings on your computer.

## Sources

- Claude Code best practices

- Claude Code: CLAUDE.md and AGENTS.md

- Claude Code: local code review

- Codex: developer commands

- Codex: AGENTS.md

- Codex: approvals and security

- EcoListen architecture

- Claude Code: attribution settings
