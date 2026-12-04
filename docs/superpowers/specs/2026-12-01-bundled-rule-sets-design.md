<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Rule sets that come with restlos: design

Branch `wp-bundled-rule-sets` from `wp-tooling` at `dadb96c`. Issues: 0016 (verify the interpretations in the example files); new: 0137 (update a plan from a newer rule set from restlos), for after version 1. Spec: "First start".

## Base

`wp-tooling` is not handed off yet: its Plan 1 (perf gate, eslint, Vitest) is merged at `dadb96c`, and its Plan 2 (dev shell to `nixos-26.11`, CI runners, Typst versions) can start only after the NixOS 26.11 release on 2026-12-03. This package starts on `dadb96c` in the meantime.

- **The pause:** on or after 2026-12-03 this package pauses for `tooling-nixos`, which has the CI deadline of 2026-12-16 (issue 0021, move the dev shell to nixos-26.11), at the end of a task, with every task's work committed. The package has two plans so that the first, the data, can merge before the pause.
- **The rebase** after `wp-tooling`'s hand-off: `git rebase --rebase-merges --update-refs --onto wp-tooling dadb96c <newest branch>`, where `<newest branch>` is an open plan branch of this package if there is one, else `wp-bundled-rule-sets`; `--update-refs` moves `wp-bundled-rule-sets` with it. Then `npm run check`, with the new dev shell.

## Intent

A new user's first question in New is "which rules apply to me?". restlos has seven example rule sets in `examples/rules/`, written from collective agreements with sources, versions and checked dates, but the app offers none of them: a user must have a `.regeln.json` file from their employer. Offering the real ones in New lets an employee of the public sector, a bank, the construction or insurance trade, the metal industry in Baden-Württemberg or a carnival town start with rules that fit, and see on what they rest.

The spec ("First start") asks that each rule set that comes with restlos shows its basis (agreement or law with the paragraph), the version, the date it was checked and the warning that users must check it against their own contract and that there is no guarantee. Issue 0016 asks that five interpretations in the files are checked before the app offers them.

## Goals

- New's ways-in page has a way to the rule sets that come with restlos. Its page lists them; the chosen one shows its description, each basis with its version and checked date, and the warning. Continue leads into the existing steps of a plan from a rule set.
- The five points of issue 0016 are settled with sources that were opened, and the files are corrected where needed.
- The build embeds the six rule sets; a test keeps them reading without any report entry.
- Help, reference and glossary describe the way; the spec's "First start" moves into reference.

## Non-goals

- No update of a plan from a newer bundled revision: "Regeln aus Regelwerk aktualisieren…" keeps taking a file (issue 0137, update a plan from a newer rule set from restlos).
- No new rule sets, no rule sets for other countries, no change to the file format or the engine.
- Issues 0069 (local rule sources per state) and 0075 (the local rules make the Plan settings dialog long) stay open: they touch the place step, which a bundled rule set without a state shows as a picked one does today.
- No download of a bundled rule set as a file.

## Anti-goals

- A list that reads as legal advice: every entry must show its basis, its version, when it was checked and the warning, so nobody takes a rule set for their contract unseen.
- A fictional rule set in a list of real agreements.
- A second way through New with its own steps: from its first step on, a bundled rule set has the steps, the checks, the Create and the plan of the same file picked through the file's way. It differs only where the list page is the origin, and only as "The steps" lists: Back from the first step and the dead worker's "Zurück" return to the list, the summary's row has a mark, and a failed open shows on the list.

## Constraints

- AGENTS.md: UI texts through the catalogs in both languages (`ui-texts` how-to), glossary terms, no `{@html}` with data, no network at runtime (the reference links are plain links the browser opens), sizes in rem, Firefox ESR, user docs in English and German in the same commit, reference before code, the work-package steps.
- Size budget: the page is at 1968 KB of 2560 KB (issue 0119, the help's share of the size budget, triggers at 90 %). The six files written compactly are about 33 KB.
- The rule sets age: a rule set that comes with restlos must show when its basis was last checked, and the release checklist must ask to check them.
- Gallery baselines are the maintainer's: new or changed images go into a `waiting` issue in the form of issue 0130 (approve the gallery images with the note mark and the detail's buttons).

## Approaches

1. **A way of its own and a page in the New dialog** (chosen): "Regelwerk von restlos" on the ways-in page shows a page with the list as a radio group and the chosen one's details below it; Continue opens the rule set in a worker and shows its steps. Back from its first step returns to the list with the choice kept. The existing "Aus Regelwerk…", renamed "Aus Regelwerk-Datei…", keeps opening the picker inside its click.
2. **Inside "Aus Regelwerk…":** the way opens a page with the list and a button for the own file. One more click for every employer file, and the built New run (the picker opened inside the way's click, its returns to the ways-in page) would change for a reason that has nothing to do with it.
3. **A chooser on the start screen:** reaches only first-time users, duplicates New's entry and its unsaved-changes handling, and misses users who start a second plan.

For the list itself: a radio group with the chosen one's details below (chosen) keeps one page short at 375 px and lets the user compare by arrow keys; buttons that open a details page each add a page and a Back; all details shown at once make the page about six screens long at 375 px (the public sector alone has five sources).

## Flow

```mermaid
flowchart TD
  W[Ways-in page] -->|"Regelwerk von restlos"| L[List page: radio group, warning, details of the chosen one]
  L -->|Zurück| W
  L -->|"Weiter" without a choice| E[Field error: choose a rule set] --> L
  L -->|"Weiter" with a choice| O{Worker opens the bundled text}
  O -->|rule set with an empty report| S1[First step of the rule set: place without a state, else working time]
  O -->|refusal, report entry or dead worker| F[Alert in the footer, choice kept, fresh worker for Empty] --> L
  S1 -->|Zurück| L
  S1 --> S2[Remaining steps, summary, box for calendar sources]
  S2 -->|"Plan anlegen"| P[Plan on screen, records the rule set]
  L -->|"Weiter" while reading: choice changed| C[Worker stopped, its answer dropped] --> L
  L -->|Abbrechen or Escape| X[Dialog closes, plan on screen stays]
  S1 -->|Abbrechen or Escape| X
```

## Design

### The bundled rule sets

- **Which:** the six real ones: `banken`, `bauhauptgewerbe`, `karneval-rheinland`, `metall-elektro-bw`, `oeffentlicher-dienst`, `versicherungen`. `beispiel-gmbh` stays out: it is fictional and fixes a Bavarian place, the built-in example plan already shows it, and an employer without an agreement is what Empty with its box for 24 and 31 December is for.
- **The build:** a plugin in `scripts/build/vite-restlos.ts`, next to `exampleData`, embeds them as one JSON data block that doesn't execute, with the id `rule-sets`: a list of `{ key, file }` in the order of a fixed list `BUNDLED_RULE_SETS` (the file name without `.regeln.json`), each `file` the parsed rule set written compactly through `insertDataBlock`. The dev server and the gallery get the same block.
- **The example rule sets and the bundled ones:** every file in `examples/rules/`, `beispiel-gmbh` included, stays an example rule set under the further rules of `file-format.md` ("Contract"), the steps of `holiday-data.md`, the release re-check and the `revision` rule below; the docs call them "the example rule sets". "Regelwerk von restlos" / "rule set from restlos" (glossary, UI, help, `new-plan.md`) names only the six the app offers, the files of `BUNDLED_RULE_SETS`. Where the docs now say "the rule sets that come with restlos" for all seven, they say "the example rule sets".
- **The test:** `tests/examples/rule-sets.test.ts` keeps its checks for all seven files (empty report, canonical writing, name with the year, description with the warning, references with title, version, url and checked) and adds that `BUNDLED_RULE_SETS` names existing files and leaves out exactly `beispiel-gmbh`. A test of the plugin checks the block's content against the files.
- **The page reads the block** for the list and the details, with a type guard that takes only what it shows (`contract.name`, `description`, `references`, `region.state`) and skips a malformed entry with a console error, as `src/ui/help/data.ts` does for the help's blocks. The worker reads the chosen entry's text as it reads a picked file (`engine.open`), so the reader and its checks stay the only way a rule set enters a plan.

### The way

- **On the ways-in page:** "Regelwerk von restlos" ("Rule set from restlos", the glossary term), after "Leerer Plan" and before the file's way, always shown. Its hint says that restlos brings rule sets for some collective agreements and trades, with their sources, for example the public sector, banks and construction; it says "Tarifverträge und Branchen", since the carnival rule set is company practice, not an agreement.
- **The file's way is renamed** "Aus Regelwerk-Datei…" ("From rule set file…", `new.ways.ruleSet` keeps its key), so the two ways don't differ only by "von restlos". Its hint, its behaviour and the New run stay. Everything that names the old label follows: the reference, the help (through `{ui:new.ways.ruleSet}`), the catalog text `ruleSet.panel.ownPlan` ("„Neuer Plan…“ → „Aus Regelwerk…“") with its tests in `tests/ui/allowance/rule-set-note.test.ts` and `tests/ui-dom/state/app.test.ts`, and the e2e tests.
- **The code:** `NewWay` gets `bundled`; `app.chooseWay("bundled")` shows the list page (`newMode = { kind: "bundled" }`), as `next` shows its page. A data block without entries hides the way.
- **The exact texts** are written with the `ui-texts` how-to; the wording in this design is the intent.

### The list page

`src/ui/files/new/BundledPage.svelte`, a `<form>` with one `<fieldset>` like the ways-in page, heading "Welches Regelwerk passt zu dir?" ("Which rule set fits you?") without a step line. The page has no language switch, as a rule set's steps have none.

- **The warning,** first, always shown, short and in the plain hint style, not a banner (each rule set's description already ends with the long form): check the rule set against your own employment contract and collective agreement; there is no guarantee that it is correct, complete or up to date. It is the fieldset's description.
- **The radio group:** one option per bundled rule set, labelled by its contract name in the UI language, in the order of the UI language's collation. No preset: no rule set fits most people. Each option has a short, always-shown description: "Zuletzt geprüft am {date}" ("Last checked on {date}"), the oldest `checked` of its references in the day detail's long date form, followed by " · Gilt in {state}" ("· Applies in {state}") for a rule set with a state. The group's hint says that the chosen rule set's basis shows below the list, and that without a fitting one, Back and "Leerer Plan" lead on.
- **The details** of the chosen one, below the group: a plain section, neither a live region nor part of the radios' description, so arrow keys through the group read only names and dates. It has a level-4 heading with the rule set's name; its description in the UI language; "Grundlagen" ("Basis") with one entry per reference in the file's order: the title as a link with the place step's text `new.place.source` ("{title} (Webseite, öffnet einen neuen Tab)", `target="_blank"`, `rel="noreferrer"`), the version text as written in the file, without a label (it reads "Urteil vom …" or "in der Fassung …"), and "Zuletzt geprüft am {date}"; and the place: "Gilt in {state}; das Bundesland ist damit festgelegt." for a rule set with a state, else "Das Bundesland wählst du im nächsten Schritt." Before a choice the section is absent; the group's hint says where it will show.
- **Actions:** "Abbrechen", "Zurück" (to the ways-in page, the focus on "Regelwerk von restlos") and "Weiter" (primary). "Weiter" without a choice shows the field error "Wähle ein Regelwerk." ("Choose a rule set.") and moves the focus to the group.
- **"Weiter" with a choice** stops the ways-in page's worker and starts a fresh one that opens the chosen entry's text (`app.chooseBundled(key)`). While it reads, "Weiter" is [unavailable for a moment](../../dev/en/reference/controls.md#buttons) and "Wird geladen …" shows after 300 ms in a `status` region in the dialog's footer, next to the buttons, since at 375 px "Weiter" sits about four screens below the list. Changing the choice while it reads stops that worker and drops its answer. A rule set with an empty report becomes `newMode = { kind: "ruleSet", meta, name, steps, bundled: key }` and its setup data loads as after "Plan damit anlegen".
- **A failure** shows as an alert in the footer, the choice kept, and a fresh worker loads Empty's setup data, so Back and "Leerer Plan" work as after any Back from a rule set. A refusal or a report with any entry: "„{name}“ lässt sich wegen eines Fehlers in restlos nicht öffnen. Wähle ein anderes Regelwerk oder gehe zurück." ("“{name}” can't be opened because of an error in restlos. Choose another rule set or go back."). A dead worker: the existing `new.setupFailed` text, which asks to reload the page.
- **Help:** the anchor `bundled` of the help topic `new-plan`.

### The steps

They are the steps of a plan from a rule set, unchanged: the source line "Regelwerk: {name}", the steps the rule set leaves open, the summary with its marks, the box for calendar sources, the Create through `planFromRuleSet`. The plan records the rule set (`ruleSet` with its `id`, `revision` and name), so a later file of it can update the plan. The differences from a picked rule set are exactly these, and the reference lists them in one place:

- **Back on the first step** returns to the list page with the choice kept and the focus on the chosen radio; the rule set's worker stops and a fresh one loads Empty's setup data, as Back from a picked rule set does. The ways-in page's "Wähle das Regelwerk noch einmal" hint is not set.
- **A dead worker during or before Create:** the step shows `new.setupFailed` as for a picked rule set, and its "Zurück" returns to the list page, as Back from the first step does.
- **Cancel and Escape** close the dialog, as for a picked rule set. The list's choice is kept until the dialog closes, never with `app.newAnswers`.
- **`NewMode.ruleSet.name`** is the bundled file's name, `<key>.regeln.json`, as a picked file's name would be, and `bundled` holds the key; the dialog shows the contract name, which every bundled rule set has.
- **The summary's "Regelwerk" row** of a bundled rule set has the mark "von restlos, zuletzt geprüft am {date} – prüfe es an deinem Vertrag" ("from restlos, last checked on {date} – check it against your contract"), in the style of the summary's other marks, so the warning and the date show again just before "Plan anlegen". A picked rule set's row has no mark. There is no confirmation box.

### Docs

- **Reference:** `new-plan.md` gets a section "Rule sets from restlos" (the way, the page, the block, Back) and the ways-in table's row; the spec's "First start" moves there with its built sentence "A rule set that leaves out the local rules asks for them" ([Place from a rule set](../../dev/en/reference/new-plan.md#place-from-a-rule-set) already says it), and the spec keeps only the version 3 item with its status line. `architecture.md` names the new data block beside the example's; `file-format.md`'s further rules say which files are bundled; the glossary gets "Regelwerk von restlos" / "Rule set from restlos".
- **How-tos:** `holiday-data.md`, "Rule sets that come with restlos": a changed file gets `revision` + 1, and a file is bundled through `BUNDLED_RULE_SETS`. `release.md`: a step to open every bundled rule set's references, set `checked`, and change the rule set (with its `revision`) where the basis changed.
- **Help (en and de):** `new-plan` gets the section `bundled` (what the list offers, what the details mean, the warning, that a plan takes exactly one rule set, that the steps are those of a rule set, and that an agreement not in the list goes through "Leerer Plan" or an employer's file), and `first-plan` names the way in its first step.

### Checks and tests

- Unit tests for the page's guard of the data block, for `chooseBundled`'s outcomes (rule set, refusal, report entry, dead worker) and for Back to the list.
- e2e in the three browsers: choose Metall-Elektro BW (state BW, so "Schritt 1 von 2"), create, and the toolbar's heading shows its name; choose Banken (no state, so the place step first), Back to the list with the choice kept; "Weiter" without a choice shows the error; the details show the version and checked date.
- A gallery section for the list page, before and after a choice; its images go into a `waiting` issue.
- A flow and UX review by a fresh agent before the UI tasks, and a click-through in headless Chromium and Firefox after them, as for every new UI.

## Plans

1. **`bundled-rule-sets-data`:** issue 0016's corrections and the re-check of every reference of the seven example rule sets, with their `revision`; `BUNDLED_RULE_SETS`, the `rule-sets` data block in the build, the dev server and the gallery, with its tests; the docs that describe files and build (`file-format.md`, `architecture.md`, `holiday-data.md`, `release.md`, "the example rule sets" wording). No UI change.
2. **`bundled-rule-sets-new`:** the way, the list page, `chooseBundled` and the step differences in the app state, the rename of the file's way, the summary's mark; `new-plan.md` with the spec's "First start", the glossary, the help in both languages; the gallery section with its `waiting` issue, the e2e tests, and the click-through review after the UI tasks.

## Issue 0016

The research of 2026-12-01, with every quote and source, is in `2026-12-01-bundled-rule-sets-research.md` beside this design. The calls:

1. **Metall-Elektro BW, § 27: corrected.** The MTV of 12 November 2024 says "An Werktagen, die unmittelbar vor dem ersten Weihnachtsfeiertag und vor Neujahr liegen, endet die Arbeitszeit spätestens um 12.00 Uhr"; its heading, § 27 Abs. 3 and the surcharge in § 35.4 ("soweit diese Tage nicht auf einen Sonntag fallen") all name 24 and 31 December themselves, and a Saturday 23 or 30 December isn't "unmittelbar vor" the holiday with the Sunday between. No statement of the parties and no ruling on the Sunday case were found. The rules `saturday-before-christmas` and `saturday-before-new-year` go, because the how-to's rule "Write no rule that goes beyond what its basis supports" holds; the description says that when 24 or 31 December is a Sunday we read the MTV as giving no earlier end on the Saturday before, that this is not settled, and that it is to be checked for the workplace. The 24 and 31 December rules keep `sat`: a Saturday 24 December is a Werktag right before Christmas Day. The test "the Saturdays before Christmas and New Year end at noon" turns into its opposite for 2028.
2. **Versicherungen: wording confirmed, source updated.** The cited PDF `MTV_20260501.pdf` is gone; the employers' association lists the MTV "in der seit 3. November 2026 geltenden Fassung" (`MTV_20261103.pdf`). Its § 12 ("Der 24. und 31.12. sind arbeitsfrei"; the Saturdays before Easter and Whitsun free for Saturday workers under a works agreement) and § 13 Ziff. 1 ("Die Samstage sowie der 24. und 31.12. sind keine Arbeitstage im Sinne der Urlaubsbestimmungen") read as the file quotes them. The reference's version and link move to that version. The advice to keep Saturday at 0 holds for Saturday work on top of Monday to Friday; the description gets one sentence for a works agreement that gives another weekday off in return for the Saturday: § 13 Ziff. 1 keeps Saturdays out of the leave count, so the MTV leaves open how leave is counted then, and the user is to ask the employer or works council.
3. **Karneval Rheinland: renamed** "Karneval im Rheinland (betriebliche Praxis, Vorschlag, Stand 2026)" / "Carnival in the Rhineland (company practice, suggestion, as of 2026)": "Vorschlag" stays because the values are suggestions, and "Stand 2026" keeps the year the file-format rules ask for without reading as a yearly edition.
4. **Muster AG (Augsburg): confirmed.** The Bavarian State Office for Statistics applies the Census 2022 list from 15 August 2025, and its yearbook map of 2025 and its map of 2023 both show the city of Augsburg as a community where 15 August is a public holiday. The plans keep `assumption: true` and `augsburg: true`. `beispiel-gmbh` ("nicht Augsburg", with `augsburg: false`) is correct and isn't bundled; it stays as it is.
5. **IHK Köln: cited.** The page "Rosenmontag – Feiertag im Rheinland?" opens now and says that neither Weiberfastnacht nor Rosenmontag is a public holiday and that employment contracts, works agreements or collective agreements often settle the question. It becomes a reference of the Karneval file, cited by both rules. The page has no date, so its version says so, and its `checked` is the day it is read again.

**All references of the seven example rule sets** are opened again before the six are offered, following `docs/dev/en/howto/holiday-data.md`, "Rule sets that come with restlos": each `checked` moves to that day; a newer version of a basis is read at the cited paragraph and taken over, or, when it changes a rule, the rule follows. TV-H is checked against its latest consolidated text (the file named the 2009 text; the text as amended by No. 24 of 24 May 2024 was taken over, see the calls below). Every file that changes gets `revision` + 1, so plans made from the old revision see the new one as `newer`. Issue 0016 closes with these changes, its points ticked with the outcome.

**When a newer basis needs what the model can't express,** the rule goes and the description names it under "Nicht abgebildet" / "Not modelled", as the files already do for shift plans and exact times; the engine and the file format don't change. A file whose basis no longer fits at all, or that would keep no rule, is held back: it leaves `BUNDLED_RULE_SETS`, an issue records why, and the e2e tests and help examples use other files.

## Calls

- **The base is `wp-tooling` at `dadb96c`,** with the rebase after its hand-off, because the tooling package's Plan 2 can't start before 2026-12-03 and this package needs none of it.
- **Six rule sets, without `beispiel-gmbh`,** for the reasons under "Which"; all seven stay example rule sets under the same rules, and only the six are "rule sets from restlos".
- **Two plans,** data first, so that the part the UI rests on can merge before the pause for `tooling-nixos`.
- **A way of its own, not inside "Aus Regelwerk…",** so the picker still opens inside that way's click.
- **No preset in the list,** unlike the app's other radio groups: a preset would guess the user's agreement, and GOV.UK's guidance on radios advises against a preset where the answer matters (UX review).
- **The way keeps the glossary term "Regelwerk von restlos"** rather than the UX review's "Regeln eines Tarifvertrags", which would not fit the carnival rule set; the file's way is renamed "Aus Regelwerk-Datei…" as the review proposes.
- **The details are a plain section,** the warning is short and comes back on the summary's row, and loading and failures sit in the footer: the UX review's three "must" findings (`2026-12-01-bundled-rule-sets-ux-review.md` beside this design).
- **The page reads the data block, the worker reads the text:** the list needs only names, descriptions and references, and the plan still comes only through the reader.
- **A runtime report entry is a failure,** not the open dialog's list: the test guarantees an empty report, so an entry means a broken build.
- **Updating a plan from a newer bundled revision** is issue 0137 (update a plan from a newer rule set from restlos), open, for after version 1.

### Calls made while building Plan 1 (data)

- **`beispiel-gmbh` keeps its `checked` dates and `revision` 1** while both its links open (they did on 2026-12-01): the built-in example plan and the e2e tests are made from it byte for byte, and it isn't bundled. Its CMS article now shows a later last-updated date (19 November 2026) than its `version` line; that stays until the file next changes.
- **Versicherungen, a weekday off in return for the Saturday:** the sentence point 2 of "Issue 0016" first planned ("the week must be entered as worked") was wrong, because § 13 Ziff. 1 says Saturdays are never working days for leave. The file says instead that the MTV leaves the leave count open then and to ask the employer or works council; point 2 above now says so.
- **TV-H: newer basis taken over.** The latest consolidated text is the TV-H as amended by amending agreement No. 24 of 24 May 2024 (the Hessian interior ministry publishes the amending agreements, no consolidated text; the reading version used is at oeffentlicher-dienst.info). Its § 6 Abs. 3 reads as the base text of 2009, so the rules stay; the reference moves to it, the name says "TV-H 2024", and "later amendments to the TV-H" leaves "Not checked". The Hessian agreement of 27 March 2026 doesn't touch § 6.
- **Banks, construction industry, TVöD, TV-L, AZV, BayAzV: no newer basis found** on 2026-12-01. Each cited paragraph reads as the notes quote it; only `checked` and `revision` change.

### Calls made while planning Plan 2 (New)

- **No gallery section for the list page in this package:** the gallery has no section for any page of the New dialog, and one would need the dialog's state set up outside New. Issue 0120 (rule set gallery sections) now lists the list page among its sections, before and after a choice and with the footer's alert; its images wait for the maintainer as gallery baselines do. The e2e tests run axe on the list page at 320 and 1280 px in light and dark instead, and the click-through review looks at it in both browsers.
- **Checked dates without the weekday:** "Zuletzt geprüft am 1. Dezember 2026" uses the long date form without the weekday (`longNoWeekday` of `formatDate`), since a weekday adds nothing to a checked date.
- **The state's name** on the list comes from Empty's setup data, which the ways-in page has already asked for; until it is in, the state's code shows.

### Calls made while building Plan 2 (New)

The click-through review (`2026-12-02-bundled-rule-sets-click-through.md` beside this design) had six findings; their outcomes:

- **#1, nothing visible changes after a choice: built.** A choice by pointer scrolls the details' heading into view; a choice by the arrow keys doesn't scroll, so the group doesn't move under the keyboard.
- **#2, one long paragraph with the place line last: the place line moved** right under the details' heading. Paragraphs in the description are issue 0139 (paragraphs in a rule set's description), new, since they need a convention in the file format's texts.
- **#3, the focused radio out of view after "Weiter" at a phone's width: kept.** The error and the first radio don't fit in the box together, and the error tells the next step; the reasons are in `docs/dev/en/explanation/file-operations-choices.md`. WCAG 2.4.7 (focus visible) is the criterion cited, since 2.4.11 (focus not obscured) covers content that covers the focus, not a box scrolled past it.
- **#4, the warning three times: folded into issue 0139,** because the data test pins the warning in every description and dropping it needs that decision.
- **#5, the same checked date on all six options: as designed;** the dates differ after later checks. The tests read the dates from the files instead of pinning them.
- **#6, German source titles in the English UI: unchanged.** The source titles stay the documents' own titles, since the linked page shows them.

Also decided while building:

- **An entry with any invalid reference is skipped** by the list's reader, with a logged error, as an entry with any other invalid part the list shows.
- **The field error's focus moves with `preventScroll`,** because WebKit scrolls to a focused element a frame later and would undo the error's scroll; issue 0138 (the focus scroll of `reveal` can undo a later scroll in WebKit) tracks the other fields.
- **A failed open's alert clears on Back from the list,** so the ways-in page and the next visit of the list start without it.
- **No gallery image changes:** no gallery section renders a page of the New dialog, so the renamed way "Aus Regelwerk-Datei…" and the new way change no image.
- **The manual checks** (Orca with Firefox ESR on the list, and a phone) are issue 0140 (manual checks of the rule sets from restlos), waiting for a person.

## Left to the builder

- The exact UI texts, through the `ui-texts` how-to and the UX review.
- Whether `chooseBundled` reuses the code of `#open` for a picked file or a smaller path through `engine.open`.
- The order of the tasks.

## Hand-off

**Base:** `wp-tooling` at `dadb96c`. `wp-tooling` itself isn't handed off yet: its Plan 2 (`tooling-nixos`, the dev shell on NixOS 26.11) starts with the release on 3 December 2026. After `wp-tooling`'s hand-off, this package is rebased with `git rebase --rebase-merges --update-refs --onto wp-tooling dadb96c wp-bundled-rule-sets` and checked with `npm run check` in the new dev shell; after the maintainer's merges below it, onto `main` as `docs/dev/en/howto/work-packages.md` says.

**Head:** the commit that adds this section. The two plans were merged with `--no-ff` (`f804941` data, `85ac1d3` New), each after its task reviews, a whole-plan review and one fix wave; Plan 2 also had a click-through in headless Chromium and Firefox. The package was then reviewed as a whole against its base, and its points are fixed in `beb33af`, `cbb213e`, `3547cc6` and `ee19907`. `npm run check` passed with 5432 tests; its perf gate skipped, since no file it loads changed. `npm run test:e2e` at `1a90a4c`: Chromium and Firefox 2558 passed, 64 skipped by their own conditions, 58 failed, which are exactly the 29 gallery images per browser that issue 0130 (approve the gallery images with the note mark and the detail's buttons) lists from the notes package; then WebKit with `--workers=1`: 978 passed, none failed, 362 skipped. After that only tests changed, and `e2e/new-bundled.spec.ts` passed again in all three browsers.

### What the package changes

- **New offers the rule sets from restlos:** the way "Regelwerk von restlos" ("Rule set from restlos") after "Leerer Plan" leads to a list of six rule sets (Banken, Bauhauptgewerbe, Karneval im Rheinland, Metall- und Elektroindustrie Baden-Württemberg, Öffentlicher Dienst, Versicherungen), sorted in the UI language, without a preset. Each shows when it was last checked; the chosen one shows its place line, description and every source with its version and checked date; a short warning sits above the list. "Weiter" opens the rule set in a fresh worker and leads into the steps of a plan from a rule set; Back from the first step returns to the list; the summary's "Regelwerk" row says "von restlos, zuletzt geprüft am … – prüfe es an deinem Vertrag".
- **The file's way is named "Aus Regelwerk-Datei…"** ("From rule set file…") everywhere.
- **The build embeds the six files** as the JSON data block `rule-sets` (`BUNDLED_RULE_SETS` and `ruleSetData` in `scripts/build/vite-restlos.ts`), in the app, the dev server and the gallery; the page grows by about 33 KB, to about 2000 KB of the 2560 KB budget.
- **Issue 0016 (verify the example file interpretations):** Metall-Elektro BW loses its two Saturday rules (§ 27 and § 35.4 of the MTV name 24 and 31 December themselves; the description says it's a reading to check); Versicherungen moves to the MTV in force since 3 November 2026 and says that the MTV leaves a swapped Saturday's leave count open; Karneval is named "… Vorschlag, Stand 2026" and cites IHK Köln; TV-H moves to the text as amended by agreement No. 24 of 24 May 2024. Every source of the six files was opened again on 1 December 2026; each changed file has `revision` 2. `beispiel-gmbh` (fictional, the built-in example's base) is unchanged and not bundled.
- **Docs:** `new-plan.md` "Rule sets from restlos" (the spec's "First start" moved there), the reasons in `file-operations-choices.md`, the glossary term, `architecture.md` and `file-format.md` on the block and the example rule sets, `holiday-data.md` (revision rule, how to bundle a file), `release.md` (re-check the sources before a release), the help `new-plan` and `first-plan` in both languages.

### The calls

The design's "Calls", the calls made while building Plan 1 and while planning and building Plan 2 above stand. Those a reviewer of the squash should know first: the base on an unfinished `wp-tooling`; six files without `beispiel-gmbh`; no preset in the list; a report entry at runtime is a failure, not the open dialog's list; at a phone's width the field error stays in view and the focused first radio may sit above the box (reasons in `file-operations-choices.md`); no gallery section for the list (issue 0120, rule set gallery sections, now names it).

### For the maintainer

- **Manual check:** issue 0140 (manual checks of the rule sets from restlos: Orca on the list, a phone).
- **Approval still open from the notes package:** issue 0130 (the 58 gallery images); this package changes no gallery image.
- **Legal check:** issue 0059 (checks before the first publication) now notes that restlos ships its own readings of six agreements and practices.
- **`.git/config.lock`:** inside the sandbox the path shows as a masked device; if an empty, read-only lock file is there outside the sandbox, it needs removing there.

### Issues

- **Closed:** 0016 (verify the example file interpretations).
- **Opened:** 0137 (update a plan from a newer rule set from restlos, after version 1), 0138 (the focus scroll of `reveal()` can undo a later scroll in WebKit), 0139 (paragraphs in a rule set's description), 0140 (manual checks of the rule sets from restlos, `waiting`).
- **Updated:** 0055 (move the spec into the docs: the "First start" row), 0059 (checks before the first publication: a context line), 0067 and 0118 (the file's way's new name), 0120 (rule set gallery sections: the list page).

### Next

The tooling package's Plan 2 (`tooling-nixos`: issues 0021, 0022 and 0106) starts with the NixOS 26.11 release on 3 December 2026 and must land before CI fails on 16 December 2026; then this package is rebased onto `wp-tooling`. Then the next package is chosen as `docs/dev/en/howto/work-packages.md` says ("Choose").
