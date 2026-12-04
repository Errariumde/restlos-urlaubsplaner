---
status: waiting
priority: 3
area: files, revision record
branch:
created: 2026-11-24
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Save after an older revision writes a higher number

## Problem

Save raises the revision of the file that was opened by 1. The browser's revision record keeps the highest revision of the plan seen on this device. Someone who opens revision 2 on purpose, while the record says 5, and saves gets a revision 3. Every later open of that file says that it is older than revision 5, until its number has passed the record's. Its suggested name, `Plan.rev3.urlaub.json`, can also be the name of a file that exists.

The question for the maintainer: which number does Save write then?

## Context

- The record: `docs/dev/en/reference/files.md`, "Revision record". The notes: `docs/dev/en/reference/file-operations.md`, "Revision notes".
- The rule "raised by 1": `docs/dev/en/reference/file-operations.md`, "Save" and "Names", and `docs/dev/en/reference/file-format.md`, "Top level" and "Writing". `prepareSave` in the engine applies it.

## Options

1. **As built:** Save raises the file's own revision by 1, and the record keeps the highest one. The note after an older file's open is always true, and the built rule stays. The note comes again at each open until the number has passed the record's, and the suggested name can meet an existing file. The browser asks before it overwrites one through its save picker.
2. **Save sets the record to the revision it wrote:** the saved file has no note at its next open. The file with the highest number, which may be the user's newest work, then counts as newer and raises the record again when it is opened, and after that the saved file has its note back. Two tabs could also lower each other's record.
3. **Save writes max(own, record) + 1:** in the example, revision 6. The note comes once, at the open of the older file, and the numbers and suggested names stay unique on this device. It changes the rule "raised by 1", so `file-operations.md` and `file-format.md` change with it. The page has to ask the record before the worker writes, and without storage the rule of option 1 still applies. A revision of a hostile or damaged file, once recorded, would carry over into the plan's next save.

No option finds diverged copies. When two people edit copies of one revision, the copy that was saved more often has the higher number and opens without a note, whatever it lacks. That would need more in the file than one number, such as the fingerprint of the revision it was made from.

## Recommendation

Option 3, adopted together with the change of `file-operations.md` and `file-format.md`. It ends the repeated note, which is the only one that tells the user nothing new.

## Acceptance criteria

- [ ] The maintainer has chosen an option, and it is noted here.
- [ ] For option 3: the engine and the page write max(own, record) + 1, at most the largest revision, both reference pages say so, and tests cover a save after an older open, a save without storage, and Save as, which still starts at revision 1.

## Notes
