<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Documentation rework, phase 3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the reasons and the project status still in the spec into explanation pages and issues, and fold in what still matters from the AI design documents. The sections are "Goals and scope", the intros of "Operation (UI/UX)" and "Output: .ics and PDF", the rejected alternatives of "PDF: variants", the feasibility table of "Architecture, technology and tests", and "Stages, risks, decisions". The design documents come in through issue 0038 (keep what matters from the AI design documents).

**Architecture:** two parts on one branch.
- **Part one (Tasks 1 and 2)** changes no repository text. Eight readers go through the design documents and list each reason, result, decision or open point that is written nowhere else, with a proposed destination. The merged list goes to the maintainer, who decides each finding.
- **Part two (Tasks 3 to 8)** moves the spec sections, each as a move commit with the unchanged text and a rewrite commit, as `docs/dev/en/howto/docs.md` describes. The approved findings go into the pages and issues they were assigned to.

Part two starts only after the maintainer has decided the findings.

**Tech Stack:** Markdown, the docs checks (`npm run check`).

**Spec:** `docs/superpowers/specs/2026-11-14-documentation-rework-design.md`, sections 3, 4 and "Phases".
- The binding list of destinations is the table in `issues/0055-move-the-spec-into-the-docs.md`.
- The move steps are in `docs/dev/en/howto/docs.md`.
- The style rules are in `docs/dev/en/reference/documentation-style.md`.
- Project rules: `AGENTS.md`.

**Decided by the maintainer:**
- **The design documents are read first** (part one), so that the new explanation pages get their reasons in the first rewrite.
- **A roadmap page,** `docs/dev/en/explanation/roadmap.md`, takes:
  - the versions, merged with the "Must" lists of "Goals and scope";
  - the risks;
  - the feasibility tests for versions 2 and 3.

  A new issue takes the two "still to check" items and the one-time legal check before the first publication.
- **No decision records.** The licences are as decided, and nobody needs their reasons, so the spec's reasoning about the licences is cut, not moved.
- **The prototype clause is cut.** The threats table's "data in `Map` or objects without prototype" is not built. The reader rejects `__proto__`, `constructor` and `prototype` as keys, and `docs/dev/en/reference/security.md` already says so.
- **One branch,** `docs-phase-3`, with no further branches. The readers of part one only read, so they need no worktrees.

**Calls made in this plan:**
- **What the readers cover:**
  - the 16 files that issue 0038 names;
  - the documentation rework design, checked against decision record 0001 (documentation model).

  The five phase plans of the documentation rework are skipped: they are carried out, and their results are the pages.
- **The findings list** is `docs/superpowers/plans/2026-11-15-documentation-rework-phase-3-findings.md`. It sits beside this plan, outside the repository's text.
- **No reason is invented.** Two cases go to the maintainer's question list in Task 2:
  - a statement on a new explanation page for which neither the spec nor an approved finding gives a reason;
  - a non-goal for which neither gives a reason.
- **Page names** from issue 0055:
  - `docs/dev/en/explanation/goals-and-scope.md`;
  - `docs/dev/en/explanation/ui-principles.md`;
  - `docs/dev/en/explanation/pdf-with-typst.md`;
  - `docs/dev/en/explanation/roadmap.md`.
- **The About / Licenses sentence of "Goals and scope"** is planned work. It joins the "Licenses in the build" paragraph of the spec's "Architecture, technology and tests" as tracking.
- **The "Sources" list of "Stages, risks, decisions" is cut.**
  - Every source whose claim remains is already cited inline, on a page or in the spec's tracking text.
  - "Svelte releases" and the Firefox release calendar back no remaining claim.
- **The "Decided" bullet on the browser baseline is cut.** It counts Safari as supported. `docs/dev/en/reference/browsers-and-file-urls.md` says that Edge and Safari are not tested and not supported, and the reference is binding.
- **The planned feature pages:** `pdf-with-typst.md` and `roadmap.md` say in their first sentence that what they describe is planned, and for which version.

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `docs-phase-3`. Don't switch branches, and don't create branches or worktrees. No task builds the app or runs e2e.
- **Subagents:** every subagent runs on Opus at medium effort, as in phases 1 to 2d. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`).
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, no `node scripts/…` calls.
  - Keep commands simple, one tool each.
- **Packages:** never add, remove or update one.
- **`npm run check`** must pass before every commit.
- **Commits:**
  - On the branch, never on `main`.
  - Never push, tag or sign.
  - Use exactly this form:
    `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`, as a Bash call of its own (changed on 2026-11-20 for the work package mode; `.claude/settings.json` turns signing off)
  - Subjects are plain sentences without prefixes. Run `git add` as its own command first.
- **SPDX headers:** every new page or issue starts with the CC-BY-4.0 HTML comment that `docs/dev/en/howto/docs.md` has.
- **Repository text stands on its own:**
  - no pointers to chats, sessions, reviews, findings ids or `docs/superpowers/`;
  - an issue number always gets a short description, for example "issue 0010 (iCal import and export)";
  - no "Ruling …".
- **Move commits:**
  - Text moves unchanged. The only edits allowed are:
    - the ones `npm run check` demands;
    - splitting a sentence, bullet or table row that mixes moving and staying parts, with as few word changes as possible.
  - The commit body lists every such edit.
  - A section with no text left gets ``Status: moved to `<path>`.``, with the page that took its main text.
  - The same commit ticks the section's row in issue 0055, changing `[ ]` to `[x]`.
- **Cutting duplicates:** a sentence, bullet or table row is deleted from the spec instead of moved when a page, an issue or `AGENTS.md` already states its fact, even in other words. Each cut is listed in the commit body with the place that states it. A sentence that says more than that place is not a duplicate.
- **Rewrite commits:**
  - Explanation register: the decision, then `## Why`, then `## Rejected alternatives` where there are any, as `docs/dev/en/explanation/architecture-choices.md` does. No must, must not or may: those belong in reference.
  - Every reason comes from the spec, from an approved finding, or from a maintainer's answer in the findings list. The commit body names the source of each reason: the spec section, or the finding's id.
  - A measurement or observation with a date is evidence. It keeps its date.
  - Developer pages use relative links; the repository root is `../../../../` from `docs/dev/en/<quadrant>/`.
- **No spec pointers in moved text:** a page never points to a spec section, whether by name or by "see below". The citation check sees only the file name.
- **Never touch:** `docs/superpowers/`, except this plan's checkboxes and the findings list. Also `tests/perf/baseline.json`, `.claude/`, and code. The one exception is the comment next to `VALGRIND` in `scripts/perf.js` that finding G4-15 adds.

## Review Focus

1. **A reason no source gives:** an invented or embellished "Why" bullet on one of the four new pages. Tasks 3 to 6 each end with a check of every reason against its named source.
2. **Planned work described as built:** on `pdf-with-typst.md` and `roadmap.md`, a sentence in the present tense about .ics, PDF, templates or the Pro HTML that doesn't say it is planned. Tasks 3 and 6 check it.
3. **A cut whose fact isn't where the commit body says:**
   - the "Decided" bullets (Task 3);
   - the licence facts (Task 4);
   - the feasibility rows and their paragraph (Task 7).

   Each task opens every named place and finds the fact.
4. **A finding that contradicts the current reference or code, written as current.** Task 2 marks the conflicts, and Task 8 checks each finding against the code or the reference page before writing it.
5. **Rule wording on an explanation page,** for example non-goals phrased as "must not". Task 4 checks the non-goals; Tasks 3, 5 and 6 search their pages for "must", "must not" and "may".

---

## Part one: the design documents

### Task 1: Read the AI design documents

**Files:** none change. Every reader returns a table in its report.

**Interfaces:**
- Produces: eight findings tables in the format below, one per group, for Task 2.

- [x] **Step 1: Dispatch eight readers at once, one per group.** They only read, so they can run at the same time in this checkout.

| Group | Files under `docs/superpowers/` |
| --- | --- |
| G1 holiday engine | `specs/2026-10-17-holiday-engine-design.md`, `plans/2026-10-18-holiday-engine.md` |
| G2 counting model | `specs/2026-10-18-counting-model-design.md`, `plans/2026-10-18-counting-model.md` |
| G3 file format | `specs/2026-10-18-file-format-design.md`, `plans/2026-10-18-file-format.md` |
| G4 required and optional parts | `specs/2026-10-23-required-and-optional-parts-design.md`, `plans/2026-10-20-open-check-and-perf-gate.md` |
| G5 CI and the docs model | `specs/2026-10-24-ci-design.md`, `plans/2026-10-24-ci.md`, `specs/2026-11-14-documentation-rework-design.md` |
| G6 feasibility tests | `specs/2026-10-24-feasibility-tests-design.md`, `plans/2026-10-24-feasibility-tests.md` |
| G7 UI main screen | `specs/2026-11-04-ui-main-screen-design.md`, `plans/2026-11-04-ui-main-screen.md` |
| G8 leave on working time | `specs/2026-11-08-leave-on-working-time-design.md`, `plans/2026-11-08-leave-on-working-time.md` |

Each reader gets this brief, with its group's files filled in:

```text
You read design and plan documents of the restlos-urlaubsplaner project. Your job is to find what in
them still matters and is written nowhere in the repository. You change nothing.

Where: /home/ai/Projekte/restlos-urlaubsplaner, branch docs-phase-3. Don't switch branches, edit files,
create branches or worktrees, or commit. Use the Read and Grep tools; run git only to read (git log,
git show, git grep). Never npx, npm exec or node_modules/.bin.

Your files: <files of the group>. Read each one completely.

Report every passage that gives a reason for a choice, a result of a test or measurement, a decision,
or an open point. Skip implementation steps, test code, task checklists, and anything about how the AI
tools worked (sessions, review rounds, subagents). A decision recorded as a "ruling" or a "call"
counts by its content.

For each passage, search whether the repository already says it, even in other words:
docs/dev/en/ (all pages), docs/feasibility.md, docs/ai-tooling.md, README.md, CONTRIBUTING.md,
AGENTS.md, CLAUDE.md, issues/*.md, docs/SPEC.md, and code comments under src/ and scripts/.
Search by the key terms, not by the exact wording.

Report a passage only when the repository doesn't say it, or says less. Also report it when what the
repository says contradicts it; that is a conflict.

Return one Markdown table with these columns, one row per finding:

| Id | Source | Finding | Kind | Already in | Destination | Why |

- Id: <group>-<n>, for example G3-4.
- Source: file name and line range.
- Finding: one or two sentences, close to the source's wording.
- Kind: reason, result, decision, open point or conflict.
- Already in: the path and heading that says part of it, or "nowhere". For a conflict, the path
  and heading that says otherwise.
- Destination: an existing page with its heading; one of the new pages
  docs/dev/en/explanation/goals-and-scope.md, ui-principles.md, pdf-with-typst.md or roadmap.md; an
  existing issue by number and title; "new issue"; or "drop". Never docs/SPEC.md.
- Why: one line. For "drop", say why: superseded by <path>, outdated, or only about the process.

After the table, list in at most five lines what you skipped as a whole, for example "all of
plans/x.md Tasks 3 to 9: implementation steps".
```

- [x] **Step 2: Check each report.** Every row has all seven columns, every "Already in" names a path or "nowhere", and no Destination is `docs/SPEC.md`. Send a report back with the gaps named until it passes.

### Task 2: Merge the findings and hand them to the maintainer

**Files:**
- Create: `docs/superpowers/plans/2026-11-15-documentation-rework-phase-3-findings.md`

**Interfaces:**
- Consumes: the eight tables from Task 1.
- Produces: the findings list with a filled-in `Decision` column, read by Tasks 3 to 8.

- [x] **Step 1: Check the "nowhere" claims.** For each row with "nowhere", search the repository for its one or two key terms. Change the row where the fact is found.
- [x] **Step 2: Merge the tables.** Merge rows that say the same thing across groups, keeping all their ids. Sort them by destination: the four new pages first, then existing pages, then issues, then "drop".
- [x] **Step 3: Add the column `Decision`, empty, to every table.**
- [x] **Step 4: Write the question list at the end of the file.**
  - Each sentence of the three "Recommendation:" paragraphs (Operation, Output, Stages) that no finding gives a reason for.
  - Each non-goal of "Goals and scope" that no finding gives a reason for.
  - Each conflict, with both sides.

  Every question says what changes with the answer.
- [x] **Step 5: Commit the findings list.**

```bash
git add docs/superpowers/plans/2026-11-15-documentation-rework-phase-3-findings.md
```

Subject: "Findings from the AI design documents for phase 3".

- [x] **Step 6: Decide the list.** Changed on 2026-11-20 for the work package mode: the main session decides each row (accept, another destination, or drop) and answers the questions, naming the source of each reason. Commit with the subject "Decisions on the phase 3 findings". A reviewer checks the decisions against the repository before part two starts.

---

## Part two: the moves

### Task 3: The roadmap and the "Decided" list

**Files:**
- Create: `docs/dev/en/explanation/roadmap.md`
- Create: `issues/0059-checks-before-the-first-publication.md`
- Modify: `docs/SPEC.md` ("Goals and scope", "Architecture, technology and tests", "Stages, risks, decisions")
- Modify: `issues/0055-move-the-spec-into-the-docs.md`

**Interfaces:**
- Produces:
  - `roadmap.md` with the headings `## Why three versions`, `## Versions` and `## Risks`;
  - issue 0059 (checks before the first publication), which Task 4 names as the home of the legal check.

- [x] **Step 1: Move commit.**
  - Move the following unchanged to `roadmap.md`:
    - the "Recommendation:" paragraph of "Stages, risks, decisions", with its "Versions" list and "Risks" table;
    - from "Goals and scope", the "Must in version 1 (standard HTML)" list and the "Must in version 2 (Pro HTML)" paragraph;
    - from the feasibility table of "Architecture, technology and tests", the rows "Typst WASM offline" and "HTML self-copy", with the table header.
  - Create issue 0059 (checks before the first publication) from `issues/_template.md`.
    - Frontmatter: `status: open`, `priority: 3`, `area: project`, `created: <today>`.
    - The text of "Still to check at project start" goes under "Acceptance criteria" as two items: the npm package name and the trademark search.
    - The sentence "No legal advice; have it checked once before the first publication if doubts remain." from the "License:" paragraph becomes a third item, but the sentence stays in the spec until Task 4 cuts it.
  - Cut the "Decided" list: each bullet is stated in the place in the table below. Open each place and confirm the fact before cutting. If a place doesn't state a fact of its bullet, stop and report it; don't cut that bullet.

    | Bullet starts with | Stated in |
    | --- | --- |
    | Project name | `README.md` title; `app.subtitle` in `src/ui/i18n/de.json` and `en.json`; `docs/dev/en/reference/architecture.md` (file name) |
    | Country-neutral core | `docs/dev/en/explanation/holiday-sources.md` |
    | Only days, no hours | `docs/dev/en/reference/counting-model.md`; `AGENTS.md`, "Counting model"; the non-goal "No hour accounts" |
    | One plan, one allowance | `docs/dev/en/reference/file-format.md`, "Types" (`otherPlan` never costs), "Leave from another plan" and "Plan"; the non-goal on carry-over |
    | License EUPL-1.2 | `docs/dev/en/reference/licensing.md` |
    | German and English from version 1 | `docs/dev/en/reference/glossary.md`; `AGENTS.md`, "i18n" |
    | Development language English | `AGENTS.md`, "Language conventions" |
    | Pro HTML with Typst is accepted | `roadmap.md`, version 2; the non-goal "No template editor" |
    | No online fetching of holidays | `docs/dev/en/reference/security.md`; the spec's ".ics export (RFC 5545)" and "Multiple calendar sources (iCal)" as tracking |
    | Svelte 5, TypeScript, Vite | `docs/dev/en/explanation/architecture-choices.md`; `docs/dev/en/reference/dependencies.md`; the spec's "Controls, icons and fonts" (icons) |
    | Option "Align by weekday" | the spec's "View 2: Month columns" and its status line |
    | Public repository on GitHub Free | `docs/dev/en/explanation/build-and-ci-choices.md`; `docs/dev/en/explanation/delivery-format.md` |
    | GitHub settings | `docs/dev/en/reference/github-settings.md` |
    | Browser baseline | cut as out of date: `docs/dev/en/reference/browsers-and-file-urls.md` |
    | Hobby project | `docs/dev/en/explanation/hobby-project.md` |
    | Three kinds of files | `docs/dev/en/explanation/file-kinds.md`; `AGENTS.md`, "File formats" |

  - Cut the "Sources" list (see "Calls made in this plan").
  - Set the status line of "Stages, risks, decisions" to ``Status: moved to `docs/dev/en/explanation/roadmap.md`.`` and tick its row in issue 0055.
  - In issue 0055, phase 3, replace the bullet "Decision records under `docs/dev/en/explanation/decisions/`, only for decisions with serious alternatives." with "No decision records beyond 0001 (documentation model): the licences need no recorded reasons, and the other choices have explanation pages."

  Subject: "Versions, risks and the open feasibility tests move to a roadmap page".

- [x] **Step 2: Run `npm run check`.** Expected: it passes. Then commit.
- [x] **Step 3: Rewrite commit for `roadmap.md`.**
  - The first sentence says that the page describes planned versions of a hobby project, not a promise; link to `hobby-project.md`.
  - `## Why three versions`: the recommendation's reason (each version is usable on its own), plus approved findings with this destination.
  - `## Versions`: one subsection per version.
    - Version 1 merges the "Must" list into the version text, with each item said once.
    - Versions 2 and 3 each end with the feasibility test that comes before them.
    - No per-item status: the spec's status lines and the issues track that.
  - `## Risks`: the table. A countermeasure that is built links to its reference page; a planned one says "planned".
  - No pointer to the spec, and no "Goals and scope".

  Subject: "Rewrite the roadmap for its quadrant".
- [x] **Step 4: Check Review Focus 1, 2 and 5 on `roadmap.md`.** Every reason traces to its source in the commit body. Search for "must", "may" and present-tense claims about features that are not built. Then run `npm run check` and commit.

### Task 4: Goals and scope

**Files:**
- Create: `docs/dev/en/explanation/goals-and-scope.md`
- Modify: `docs/SPEC.md` ("Goals and scope", "Architecture, technology and tests")
- Modify: `issues/0055-move-the-spec-into-the-docs.md`

**Interfaces:**
- Consumes: issue 0059 (checks before the first publication) from Task 3.

- [x] **Step 1: Move commit.**
  - Move the following unchanged to `goals-and-scope.md`: the opening paragraph, the "Non-goals" list, and "Target group".
  - Cut the "License:" paragraph and its table, as the maintainer decided.
  - The paragraph "Other licenses only where necessary …" has four sentences:
    - Cut the first two (the other licences, REUSE): `docs/dev/en/reference/licensing.md` states them.
    - The third, "The "About / Licenses" page names the source repository …", is planned. Move it unchanged to the end of the "**Licenses in the build:**" paragraph of "Architecture, technology and tests".
    - Cut the fourth, "No legal advice …": it is item three of issue 0059.
  - Set the status line of "Goals and scope" to ``Status: moved to `docs/dev/en/explanation/goals-and-scope.md`.`` and tick its row in issue 0055.

  Subject: "Goals, non-goals and the target group move to an explanation page".
- [x] **Step 2: Run `npm run check`.** Expected: it passes. Then commit.
- [x] **Step 3: Rewrite commit.**
  - The opening says what restlos is and whom it is for.
  - `## Non-goals`: each non-goal as a decision, with its reason where the spec, an approved finding or a maintainer's answer gives one. "No desktop wrapper" links to `delivery-format.md`. In "No legal advice", "day rules" links to `docs/dev/en/reference/day-rules-format.md`.
  - No must, must not or may.

  Subject: "Rewrite goals and scope for its quadrant".
- [x] **Step 4: Check Review Focus 1, 3 and 5.** Open `licensing.md` and confirm every licence fact of the cut paragraphs is there. Then run `npm run check` and commit.

### Task 5: The UI principles

**Files:**
- Create: `docs/dev/en/explanation/ui-principles.md`
- Modify: `docs/SPEC.md` ("Operation (UI/UX)", its intro only)
- Modify: `issues/0055-move-the-spec-into-the-docs.md`

- [x] **Step 1: Move commit.** Move the "Recommendation:" paragraph of "Operation (UI/UX)" unchanged to `ui-principles.md`. Set the section's status line to ``Status: moved to `docs/dev/en/explanation/ui-principles.md`.``; its subsections keep their own lines. Tick the row in issue 0055. Subject: "The UI principles move to an explanation page".
- [x] **Step 2: Run `npm run check`.** Expected: it passes. Then commit.
- [x] **Step 3: Rewrite commit.**
  - The recommendation becomes three plain statements:
    - one screen with a switchable calendar view and an allowance display that is always visible;
    - every action shows its cost at once;
    - nothing is blocked, and overdraft is only marked.
  - `## Why` and `## Rejected alternatives`, from the approved findings and the maintainer's answers.
  - A statement the maintainer left without a reason stays a plain statement, without a why.
  - No links to UI reference pages: phase 4 creates them.

  Subject: "Rewrite the UI principles for their quadrant".
- [x] **Step 4: Check Review Focus 1 and 5.** Then run `npm run check` and commit.

### Task 6: PDF with Typst

**Files:**
- Create: `docs/dev/en/explanation/pdf-with-typst.md`
- Modify: `docs/SPEC.md` ("Output: .ics and PDF" intro, "PDF: variants")
- Modify: `issues/0055-move-the-spec-into-the-docs.md`
- Modify: `issues/0009-template-images-and-typ-export.md` ("Context")

- [x] **Step 1: Move commit.**
  - Move the following unchanged to `pdf-with-typst.md`: the "Recommendation:" paragraph of "Output: .ics and PDF", and the line "Rejected: pdfmake and pdf-lib/jsPDF …" of "PDF: variants".
  - Set the status line of "Output: .ics and PDF" to ``Status: moved to `docs/dev/en/explanation/pdf-with-typst.md`.``. "PDF: variants" keeps `Status: planned for version 1.`
  - Tick both rows in issue 0055.
  - In issue 0009, replace "`docs/SPEC.md`, "Output: .ics and PDF" and "Own templates: workflow and help"." with two bullets: "`docs/dev/en/explanation/pdf-with-typst.md`." and "`docs/SPEC.md`, "Own templates: workflow and help"."

  Subject: "The reasons for PDF with Typst move to an explanation page".
- [x] **Step 2: Run `npm run check`.** Expected: it passes. Then commit.
- [x] **Step 3: Rewrite commit.**
  - The first sentence: PDF output and the .ics export are planned for version 1, and the Pro HTML for version 2.
  - Then the decision:
    - the .ics is generated by restlos itself;
    - Typst is the only template language;
    - the standard HTML exports a `.typ` file and a print view;
    - the Pro HTML compiles with Typst as WASM;
    - templates are made outside the app, with no editor.
  - `## Why`, from the paragraph and the approved findings.
  - `## Rejected alternatives`: pdfmake, and pdf-lib or jsPDF, with the reason the spec gives: a second template language, or templates as JavaScript.

  Subject: "Rewrite PDF with Typst for its quadrant".
- [x] **Step 4: Check Review Focus 1, 2 and 5.** Then run `npm run check` and commit.

### Task 7: The rest of the feasibility table, and the prototype clause

**Files:**
- Modify: `docs/SPEC.md` ("Architecture, technology and tests", "Threats and countermeasures")
- Modify: `issues/0055-move-the-spec-into-the-docs.md`

- [x] **Step 1: Cut the remaining rows of the feasibility table and its heading "Feasibility tests before implementation".**
  - "Browser storage with `file://`", "CSP and keyboard shortcuts" and "Web Worker from `file://`": their results are in `docs/feasibility.md`.
  - "Calendar import": `docs/feasibility.md`, "Calendar re-import", and issue 0010 (iCal import and export).
  - The paragraph "The version 1 tests ran automated and headless …" is cut when `docs/feasibility.md`, "How the tests ran" and its "Not tested" rows, state every fact of it. Otherwise the missing fact moves to that heading.
- [x] **Step 2: Update the status line of "Architecture, technology and tests".** Remove the feasibility tests from it, so that it ends "…, planned for version 1; the Pro HTML, planned for version 2." Tick the row in issue 0055.
- [x] **Step 3: In "Threats and countermeasures", delete the row "Plan file or rule set from a colleague".** `docs/dev/en/reference/security.md` states the built countermeasure, and the other one is not planned (the maintainer's decision).
- [x] **Step 4: Check Review Focus 3** for each cut row. Then run `npm run check` and commit. Subject: "The finished feasibility tests and the unplanned prototype clause leave the spec". The body lists each cut with its place.

### Task 8: The approved findings for existing pages and issues

**Files:** the pages and issues named in the findings list's `Decision` column; `issues/0038-keep-what-matters-from-the-ai-design-documents.md`. The decisions create `docs/dev/en/explanation/file-format-choices.md` and issue 0060 (logo and icon).

- [x] **Step 1: Before writing a finding, check it against the code or the reference page it touches.** A conflict that the maintainer decided for the design documents is a code question: put it into a new issue, not into a page.
- [x] **Step 2: One commit per destination page.** Write each finding in the page's register: a reason in explanation, a fact in reference. A finding for an issue goes into that issue's "Notes". Subjects name the page, for example "Reasons from the design documents for the counting choices".
- [x] **Step 3: Update issue 0038.**
  - In "Problem", add the documentation rework design to the files read.
  - Change the first acceptance criterion to the current destinations: pages under `docs/dev/en/`, `docs/feasibility.md`, `docs/ai-tooling.md` or an issue, never `docs/SPEC.md`. Then tick it.
  - The second criterion, whether the folder stays, is reserved for the maintainer. Set `status: waiting` and add under "Notes" the question, with the recommendation to keep the folder because the work package procedure writes its designs and plans there.
- [x] **Step 4: Run `npm run check`.** Expected: it passes. Then commit. Check `.git/config.lock`: a regular empty 0444 file is a sandbox leftover for the maintainer to remove.
