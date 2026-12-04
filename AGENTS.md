<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# AGENTS.md – restlos-urlaubsplaner

Instructions for AI coding agents (Claude Code, Codex, Cursor, Copilot, …) working in this repository.

## Project

restlos is an offline vacation planner delivered as a single HTML file (plus a GitHub Pages web app). German and English UI. Hobby project, open source.

- **Authority:** Reference pages in `docs/dev/en/reference/` describe what is built. They are authoritative: if code and reference disagree, or a page is unclear, decide as "Decisions" under "Working style" says. Issue 0055 (move the spec into the docs) lists the phases and each section's destination; `docs/dev/en/howto/docs.md` has the steps for a move. `docs/SPEC.md` is being emptied. A section whose status line says "implemented" is authoritative until it moves; everything else in it is tracking for planned work. Follow `SPEC.md` when a task implements a part of it; move that part into reference in the same commit; never change existing code toward it unasked. Docs and code never cite `SPEC.md`. If new code or a new doc needs a spec section, move that section into reference first and cite the reference page. Issues may cite it. Explanation pages and decision records say why; they are not requirements.
- **AI tooling rationale:** `docs/ai-tooling.md`.

## Language conventions

- Code, identifiers, file-format keys, comments, commit messages, documentation, and issues/PRs you write: English.
- UI texts, help and bundled templates: German and English via message catalogs; never hard-code user-visible strings.
- Domain terms follow the glossary in `docs/dev/en/reference/glossary.md` (e.g. Soll = required work, Kontingent = allowance).

## Text in the repository

- Everything in the repository must make sense from the repository alone: no pointers to chats, sessions, review rounds, rulings or files outside it. Write the reason or the rule itself.
- A short reference never stands alone: a decision number such as "D4" or an issue number such as "issue 0032" always gets a short description next to it, for example "issue 0032 (light/dark switch not instant in Firefox ESR)".
- `docs/superpowers/` holds design and plan documents written with AI tools. Treat it as outside the repository and as if it could disappear at any time: nothing else links to it or depends on it. **Only the maintainer may delete it or anything in it; agents never do.**
- `npm run check` fails on links into `docs/superpowers/`, on rulings and on review files from outside the repository. It also fails on `docs/…` paths, Markdown link targets, anchors and spec section names that don't resolve, on citations of the spec outside `issues/`, `docs/superpowers/`, the spec and its checks with their tests, apart from the authority rule and the move steps of the docs how-to, on missing or malformed spec status lines and on breaks of the docs style rules.

## Documentation

- `docs/user/<language>/` holds the end-user docs, which feed the in-app help and the website: English (`en/`) is the source, German (`de/`) is required at the same paths and changes in the same commit, further languages are optional. `docs/dev/en/` holds the developer docs, in English.
- Pages sit in `tutorials/`, `howto/`, `reference/` or `explanation/` (Diátaxis); a folder appears with its first page. Normative statements live only in reference, rationale only in explanation; a page that mixes them is a defect.
- User pages link to each other by topic ID, which is the file name, not by path.
- Style rules: `docs/dev/en/reference/documentation-style.md`. Procedure: `docs/dev/en/howto/docs.md`. `npm run check` runs the docs, citation and spec status checks.

## Working style

- Small, reviewable steps. Engine functions get tests before UI builds on them.
- Order of work: feasibility tests (`docs/feasibility.md`) → engine (holidays, counting model, file format) → UI → exports.
- Run `npm run check` before declaring a task done.
- **Work packages:** agents work on their own, one work package after another, until issue 0058 (version 1) is done. The steps are in `docs/dev/en/howto/work-packages.md`.
- **Decisions:** agents don't stop to ask the maintainer.
  - A call that can be undone and keeps to the reference and the spec: make it, and write it with its reason into the work package's design. When code and reference disagree, the reference holds unless it is wrong about what is built; fix the other side in the same commit. When a page is unclear, take the reading that fits the code and make the page clear.
  - A call reserved for the maintainer: park it in an issue with `status: waiting` that states the question, the options and a recommendation, and work around it. Reserved are a new package, raising the performance baseline, a licence change, a change to the security rules or the agent permissions, the logo and icon design, and deleting anything in `docs/superpowers/`.
  - A check only a person can do, such as the Orca screen reader check, a phone, or Firefox ESR behaviour that automation can't reach: automate what you can, and park the rest the same way.

## Issue tracking

- Follow-up work found during a task goes into `issues/` as a new file (see `issues/README.md`, copy `issues/_template.md`). Do not fix it in place unless it is trivial and inside the current task's scope; mention new issues in your summary.
- Before creating an issue, check `issues/` for an existing one on the same topic and update that instead.
- When a commit fixes an issue, set `status: done`, `closed:` and `branch:` in that same commit.
- Agents set `next` or `in-progress` and `branch:` on the issues they choose for a work package. `waiting` marks an issue that needs the maintainer; agents work around it.

## Hard rules

- **Counting model:** 1 day = 480 integer units. No floats for day fractions, no assumption "only 0, ½, 1". Cost per day = the overlap of the leave with the day's working time (never more than min(taken, required)). Required work = minimum of all lowering layers, then forced rules, then manual override. In UI v1 the day detail's leave bar offers the plan's smallest leave unit, while H and the range actions offer half and full days; data model, engine and leave bar must work down to 1/32.
- **Performance:** no wall-clock assertions in tests. `npm run perf` (part of `npm run check`) is the gate: it counts instructions with Cachegrind, without garbage collection, at 4×, 8× and 16× each scenario's base size, and fails when a scenario grows faster than its input (work16 / work8 over 2.2, or the increment ratio (work16 − work8) / (work8 − work4) over 3.3), costs more than 5 % over `tests/perf/baseline.json` or makes the garbage collector run. Engine code that processes input of variable size gets a scenario in `tests/perf/scenarios.ts` in the same commit. Never raise the baseline or the growth limits in `scripts/perf-verdict.ts` without the maintainer's approval; `npm run perf -- --update` writes it. Outside CI, the gate skips when no file it loads, nor Node or Valgrind, changed since its last pass in this checkout; `npm run perf -- --no-cache` runs it anyway.
- **Dates:** the engine uses integer day numbers, never JavaScript `Date` (enforced by ESLint).
- **File formats:** plan file `.urlaub.json` = copy of a rule set + exactly one plan; rule set `.regeln.json` = the same without a plan (never with "leave from another plan" or "time off needed" sources); device settings export `.einstellungen.json`. No references between files; a `kind` field identifies the file. Language-neutral values (IDs, ISO dates, decimal point). Weights such as `take` are written as fraction strings (`"1/2"`); decimal strings (`"0.5"`) are accepted on read.
- **i18n:** ICU MessageFormat catalogs (de, en); no string concatenation of sentences.
- **Security:** no `{@html}` with data, no `eval`/`new Function`, no network access at runtime (CSP `connect-src 'none'`), data reaches Typst only as JSON: a `.json` file, or in a `.typ` a raw block of ASCII-only JSON without a backtick, checked before writing; images in a `.typ` only as Base64 decoded by `@preview/based`, size limits on all imports.
- **Dependencies:** only packages listed in `docs/dev/en/reference/dependencies.md`. A new package waits for the maintainer (see "Decisions" under "Working style"). Exact versions, `npm ci`, `.npmrc` keeps `ignore-scripts=true` and `min-release-age=14`. `@playwright/test` must match the `playwright-driver` version from the Nix dev shell.
- **Git:**
  - Commit only on a branch, never on `main`. Checking out, reading and comparing `main` are fine.
  - One agent: before the first change of a task, create the task's branch (`git switch -c <topic> <base>`) and do all of the work in this checkout. The base is `main`, or for a work package the base its how-to names.
  - Work packages: the design on `wp-<topic>`, each plan on `<topic>-<plan>`, made from it and merged back with `git merge --no-ff` after the plan's final review. The maintainer pushes a finished work package and squash-merges it on GitHub.
  - Agents that work at the same time: each gets a worktree outside the repository, with a branch of its own made from the task's branch and merged back into it.
  - Comparing versions: `git diff` and `git show <rev>:<path>`. To build or test another version, use a worktree on a detached HEAD (`git worktree add --detach <dir> <rev>`), in which nobody commits.
  - No worktree checks out the branch `main`. Remove each worktree when its work is done.
  - Never push, tag or sign: the maintainer reviews, signs and pushes. Always commit unsigned: `git -c commit.gpgsign=false commit …` turns signing off whatever the Git configuration says (Claude Code: see `CLAUDE.md`); never use the maintainer's keys or SSH agent.
- **npm usage:** run tools through npm scripts (`npm run …`), never `npx`: without a TTY, npx installs missing packages without asking, bypassing the lockfile. `ignore-scripts=true` also skips `pre*`/`post*` scripts, so don't rely on them.
- **Sizes:** rem for font sizes, spacing, anything that holds text, and breakpoints, also the width limits in code (`src/ui/state/width.ts`); px only for what must not grow with the text: borders, outlines, shadows, patterns and marks up to 16 px. `npm run check` fails on font sizes and breakpoints in px and on px boxes over 16 px. The reason is in `docs/dev/en/explanation/ui-principles.md`, "Why".
- **Browsers:** only features available in the current Firefox ESR. A feature only newer browsers have may add to a function behind feature detection, as long as the function works fully in the ESR ([reading](docs/dev/en/reference/browsers-and-file-urls.md#supported-browsers)). Playwright's Firefox is not the ESR; check ESR behaviour manually with `firefox-esr` from the dev shell.
- **Licensing (REUSE):** every new file gets SPDX headers (`SPDX-FileCopyrightText`, `SPDX-License-Identifier`) or an entry in `REUSE.toml`. Code, data and configuration: EUPL-1.2; templates/examples: MIT-0; artwork (the logo and the icon in `src/ui/brand/`): CC-BY-SA-4.0; documentation (Markdown, including agent instructions and skills): CC-BY-4.0; generated lockfiles: CC0-1.0. Missing license texts are added with `reuse download <SPDX-ID>`. `reuse lint` must pass.

## Environment

- Work inside the Nix dev shell (`nix develop`, or direnv with `use flake`). It provides Node.js, Typst, REUSE, language servers, Firefox ESR, Playwright browsers and Valgrind (Linux).
- Commands: `npm ci`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run check` (lint, typecheck, test, the catalog, CSS, reference, citation, spec status, docs style and help checks, `reuse lint` and perf), `npm run check:fast` (everything `npm run check` runs but the perf gate). `npm run build` and `npm run build:gallery` build the app and the component gallery; `npm run test:e2e` builds both and runs the Playwright tests in Chromium, Firefox and WebKit. `npm run reference:python` regenerates the python-holidays reference after rule changes. `npm run reference:typst` rewrites the field table of the Typst data reference from its schema. `npm run help:topics` writes the help's topic ID module, and `npm run help:sync -- <language> <page>` records that a checked translation of a help page matches its English page. `npm run plan -- <file>` prints what the engine reads and computes for a plan file or rule set. `npm run brand -- <font>` regenerates the logo and the icon from Lexend Medium. `npm run orca` prints the steps of the screen reader check, and `npm run orca -- <log>` checks what Orca said. `npm run perf` runs the performance gate (Valgrind from the dev shell).

## Repository-specific procedures

Step-by-step procedures live as how-tos in `docs/dev/en/howto/`, readable by humans and every agent. The skills in `.claude/skills/*/SKILL.md` (Agent Skills format) point to them.

- `holiday-data` – adding or changing holiday rules
- `ui-texts` – adding or changing UI texts in both languages
- `dependency-update` – updating npm packages and the Nix dev shell safely
- `release` – release checklist
- `docs` – writing or moving documentation
- `triage` – proposing which issues to do on the next branch; started only by the maintainer (`/triage` in Claude Code) (a full skill, not a pointer)

`docs/dev/en/howto/work-packages.md` has no skill: it is the procedure for working on your own, from choosing a work package to the hand-off.
