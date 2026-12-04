<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Work packages

Take a work package from the choice to the hand-off without asking the maintainer. A work package is one design, built in one or more plans. The branch rules are in [`AGENTS.md`](../../../../AGENTS.md#hard-rules), "Git", and the rules for decisions under "Working style".

## Choose

1. Read issue 0058 (version 1) and every issue with status `open`, `next`, `in-progress` or `waiting`.
2. Check each candidate against the code: still valid, already fixed or obsolete. Close fixed issues as `done` and obsolete ones as `wontfix`, each with `closed:`.
3. Choose the most valuable work toward version 1 whose prerequisites are built. Follow the order of work under "Working style" in `AGENTS.md`. Group issues that touch the same area, and keep the package small.
4. Leave out what waits for the maintainer (status `waiting`).
5. Set `status: in-progress` and `branch:` on the chosen issues.

## Design

1. Choose the base: `main`, or the newest work package branch that waits for the maintainer's merge.
2. Create the work package branch from the base: `git switch -c wp-<topic> <base>`.
3. Write the design. Answer its open questions yourself, from the sources that `AGENTS.md` names under "Project".
4. Write the base's branch name and its last commit into the design. The rebase after the maintainer's merge needs both.
5. Have a second agent that has not seen your reasoning review the design. Fix what it finds.
6. Commit the design on the work package branch.

When an earlier design already covers the package, for example a later phase of a larger design, write only the base, the scope and the calls you make.

## Plan

1. Create the plan branch from the work package branch: `git switch -c <topic>-<plan> wp-<topic>`.
2. Write the plan for the next part of the design. Split it into tasks, each small enough for one agent.
3. Commit the plan on the plan branch.

## Build

1. Give each task to a fresh agent. Name the branch and the directory, and repeat the rules under "Git" and "npm usage" in `AGENTS.md`.
2. After each task, have a second agent review it: first against the plan, then for quality. Fix what it finds before the next task starts.
3. Run `npm run check:fast` before each commit of a task, and `npm run check` before its last commit. The perf gate in it counts only when the task changed a file the gate loads; otherwise it skips within a second. Run one check or test suite at a time on the computer: two at once slow each other down, and a test's time limit can fail.
4. When all tasks are done, have a fresh agent review the whole plan branch against the design and the plan. Fix what it finds.
5. Run `npm run check`. When the plan changes the UI, also run `npm run test:e2e`.
6. Merge the plan into the work package branch: `git switch wp-<topic>`, then `git merge --no-ff <topic>-<plan>`.
7. Continue with the next plan under "Plan" until the design is built.

## Hand off

1. Have a fresh agent review the whole work package branch against its base. Fix what it finds on the work package branch.
2. Run `npm run check` and `npm run test:e2e`.
3. Add a hand-off section to the design: what the package changes, the calls it made and the issues it parked with status `waiting`.
4. Commit, and start again under "Choose". Stop when issue 0058 (version 1) is done.

The maintainer reviews the branch, pushes it and squash-merges it on GitHub.

## After the maintainer's merge

1. Wait until `main` in this clone contains the squash commit of the merged package.
2. Rebase the branches that were built on it: `git rebase --rebase-merges --update-refs --onto main <last commit> <newest branch>`. `<last commit>` is the merged package's last commit, as its follower's design names it. `<newest branch>` is the newest branch that sits on top of it.
3. Run `npm run check`.
