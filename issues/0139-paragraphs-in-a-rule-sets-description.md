---
status: open
priority: 3
area: New dialog, example rule sets
branch:
created: 2026-12-02
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Paragraphs in a rule set's description

## Problem

The details of a rule set from restlos, below the list "Welches Regelwerk passt zu dir?" in the New dialog, show the rule set's `description` as one paragraph. At 375 px it runs to about 38 lines ("Versicherungen (MTV 2026)" in English); "Öffentlicher Dienst (TVöD 2025, TV-L 2026, TV-H 2024)" makes the details about 1743 px tall at that width. The parts "Nicht abgebildet:" ("Not modelled:"), "Nicht geprüft:" ("Not checked:"), the advice on the work week and the closing warning run together, so a reader can't scan them.

The warning also appears in nearly the same words three times: in the hint above the list ("Prüfe das Regelwerk an deinem eigenen Arbeitsvertrag und Tarifvertrag. Es gibt keine Gewähr, …"), at the end of each description ("Prüfe alles an deinem eigenen Arbeitsvertrag und Tarifvertrag. Es gibt keine Gewähr, dass die Regeln stimmen, …") and in the mark on the summary's row "Regelwerk". On the details, the repetition adds length and teaches the reader to skip the sentence.

## Context

- The list page and its details: `docs/dev/en/reference/new-plan.md`, "Rule sets from restlos"; `src/ui/files/new/BundledPage.svelte`.
- The rules for an example rule set's description: `docs/dev/en/reference/file-format.md`, "Contract" (who the rule set is for, what the model can't express, the check against the user's own contract with no guarantee).
- `tests/examples/rule-sets.test.ts` requires the generic closing warning in every description, in German and English.
- The place line ("Das Bundesland wählst du im nächsten Schritt." or "Gilt in …") already sits right under the details' heading, before the description.

## Acceptance criteria

- [ ] A decision on paragraphs in a description is recorded in `docs/dev/en/reference/file-format.md` and `docs/dev/en/reference/new-plan.md`, and any other place that shows a description later follows it.
- [ ] At 375 × 740 the details of every rule set from restlos read in parts: "Nicht abgebildet", "Nicht geprüft", the work week advice and the warning each start a paragraph of their own.
- [ ] A decision on the generic closing warning in each description is recorded, and `tests/examples/rule-sets.test.ts` is adjusted if the rule changes.

## Notes

Options:

- **A paragraph convention in the file format's texts,** for example a blank line (`\n\n`) between paragraphs, shown as paragraphs by the list, today the only place the app shows a description, and by any later one. It works for every rule set, also a user's own, and keeps the text plain.
- **Splitting at known lead-ins** such as "Nicht abgebildet:" and "Nicht geprüft:": no format change, but it ties the UI to the wording of six files and both languages.
- **The closing warning:** keep it in each description (a file opened outside the list still carries it), or drop it in favour of each rule set's specific caveats, since the list's hint and the summary's mark say it already.

Recommendation: the blank-line convention, and keep the closing warning in the files, since a `.regeln.json` can travel without the list's hint.
