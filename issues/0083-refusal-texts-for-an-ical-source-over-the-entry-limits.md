---
status: open
priority: 3
area: calendar sources, UI, i18n
branch:
created: 2026-11-23
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Refusal texts for an iCal source over the entry limits

## Problem

Two refusals of "Hinzufügen" on the iCal import page of the Kalenderquellen dialog say less than they could:

- **`entries`:** a source over `LIMITS.entriesPerSource` is refused with "Die Quelle hätte mehr als 2.000 Einträge. Wähle weniger Gruppen." ("The source would have more than 2,000 entries. Choose fewer groups."). A text could name the number of entries the source would have and also point to the months of the read, as option 1 below does. The worker's refusal, the `EditFailure` `entries`, carries no count, so the page can't show one today.
- **`except`:** an entry over `LIMITS.exceptPerEntry` is refused with the `EditFailure` `except`. `sources.ics.addRefused` has no case for it, so it falls to the generic "Die Quelle konnte nicht hinzugefügt werden. Prüfe die Angaben oder lade die Seite neu." No text was ever chosen for it. A read can't give such an entry today: the reader expands a repeat with more than 400 `EXDATE` values, and `sourceFromIcs` keeps a repeat's `except` as the reader gives it.

The question: should the add's refusal carry the count, and should `except` get a text of its own?

## Context

- The page's mapping: `add` in `src/ui/plan/sources/ics-page.svelte.ts`, which passes `LIMITS.entriesPerSource` as `{max}` for every reason but `sources`.
- The texts: `sources.ics.addRefused` in `src/ui/i18n/de.json` and `src/ui/i18n/en.json`, and the table under "Adding" in `docs/dev/en/reference/calendar-sources.md`.
- The refusals: `checkEntries` and `EditFailure` in `src/engine/file/edit.ts`, sent by the worker as the `edit` of a `failed` message (`src/ui/worker/protocol.ts`).
- `sourceFromIcs` in `src/engine/file/ics-source.ts` builds the source; the reader's limits are in `docs/dev/en/reference/ical-import.md`, "Limits".

## Acceptance criteria

- One of the options below is chosen, with its reason, and the chosen texts are in both catalogs and in the reference.
- A test checks the text of each refusal the page shows for an add.

## Notes

Options:

1. **Carry the count.** The `entries` refusal gains the number of entries the source would have (for example an `EditError` with a `count`, sent along in the `failed` message), and the page shows "Die Quelle hätte {count} Einträge, erlaubt sind 2000. Wähle weniger Gruppen oder einen kürzeren Zeitraum für Wiederholungen." ("The source would have {count} entries; 2000 are allowed. Choose fewer groups or a shorter period for repeats."), with `{count}` in a `plural`. A case `except` gets its own text, for example "Ein Termin hätte mehr als 400 Ausnahmen. Wähle weniger Gruppen." ("An event would have more than 400 exceptions. Choose fewer groups.").
2. **Keep the count out.** Only the second sentence of the `entries` text changes, to "Wähle weniger Gruppen oder einen kürzeren Zeitraum für Wiederholungen.", and `except` gets the text of option 1.
3. **Leave it as it is.** `except` can't come from a read today, and "mehr als 2.000" already names the limit.

Recommendation: option 2. The count adds little to "mehr als 2.000", while pointing to the months helps the user find a way out; and a text for `except` keeps a later change to the reader from falling to the generic sentence unnoticed.

The dismissal of a time-off need for one day (issue 0043, dismiss a time-off need for one day) refuses with `except` too, and has a text of its own for it: "„{name}“ hat schon 400 Ausnahmen. Entferne eine in „Notizen und von Hand geänderte Tage“." (`needException.refused`, `docs/dev/en/reference/problems.md`, "Allowance panel"). It names a source the plan already holds, so it doesn't fit the iCal add, where the source is new; the add's `except` case is still open.
