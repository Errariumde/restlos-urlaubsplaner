---
status: open
priority: 3
area: start screen, UI texts
branch:
created: 2026-11-25
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Small texts of the restore list

## Problem

Three texts around the recovery copies on the start screen read oddly or help too little.

- **A copy without a name and time** in the question before a deletion: "The copy “Unnamed copy”, unknown, will be deleted." A copy with changes: "last changed unknown".
- **Rows that look the same:** the same plan opened from an old file and downloaded several times leaves copies of the same content. Their rows differ in nothing visible, such as three times "P4, 25. November 2026, 06:45, Revision 2".
- **A refused copy whose text is a settings file** gets the sentence of a file: "This file contains settings. Import it under “Settings…” → “Import…”." For a copy that is wrong advice: it can only be saved as a file. Only a record that the app didn't write has such a text.

## Context

Seen in a walk through the restore in Chromium, Firefox and WebKit on 2026-11-25. The texts are `restore.discard.text`, `restore.row.time` and `open.refused.settingsFile` in `src/ui/i18n/`; the rules are in `docs/dev/en/reference/start-screen.md`, "Recovery copies".

## Acceptance criteria

- [ ] The question before a deletion reads as a sentence for a copy without a name, without a time and without both, in German and English.
- [ ] Rows of the same content can be told apart, or are one row.
- [ ] A refused copy whose text is a settings file gets no advice that is wrong for a copy.

## Notes

"Alle verwerfen…" deletes the rows that look the same at once.
