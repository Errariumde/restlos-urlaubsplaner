---
status: open
priority: 3
area: docs, i18n
branch:
created: 2026-11-28
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# "Checksum" in the texts and "Fingerprint" in the glossary

## Problem

`docs/dev/en/reference/glossary.md` says that UI texts and the help must use its terms. For the value computed from a plan file's content, the glossary's English term differs from the English texts:

| Where | German | English |
| --- | --- | --- |
| Glossary, row "Prüfsumme" | Prüfsumme | Fingerprint |
| Catalog text `settings.revisions` | "eine Prüfsumme" | "a checksum" |
| Help page `privacy`, "Revision record" | "eine Prüfsumme" | "a checksum" |

The German texts agree with the glossary; only the English ones differ. Which English word is right: "fingerprint", as the glossary says, or "checksum", as the texts say?

## Context

- The glossary: `docs/dev/en/reference/glossary.md`, opening sentence and the row "Prüfsumme".
- The catalog text: `settings.revisions` in `src/ui/i18n/en.json`.
- The help page: `docs/user/en/reference/privacy.md`, written from the catalog text, and its German twin.
- The mismatch is older than the help page: the catalog text had "checksum" before it.

## Acceptance criteria

- [ ] One English word is chosen for the term.
- [ ] The glossary, the catalog text and the English help page use it; a catalog change follows the `ui-texts` skill, and a change to the English page records the German page's hash again with `npm run help:sync -- de reference/privacy.md` after checking the German page against it.

## Notes

- "Checksum" says what the value is to a reader who knows the word; "fingerprint" is the glossary's word and doesn't suggest error detection.
