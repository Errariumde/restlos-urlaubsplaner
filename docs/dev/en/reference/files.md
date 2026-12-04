<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Files

The files restlos reads and writes, and what each one is for. The kinds, their file names and the `kind` field, the ban on references between files and the sources a rule set never holds are stated in the "File formats" [hard rule](../../../../AGENTS.md#hard-rules). Every key and value is in [Plan files and rule sets](file-format.md), those of the settings file under [Device settings](file-format.md#device-settings). The reasons are in [File kinds](../explanation/file-kinds.md).

## Use

| File | Use |
| --- | --- |
| plan file | one person's leave planning for one period, for example 2027 |
| rule set | the starting point for the plan files of a company or a collective agreement, shared with colleagues |
| settings file | the [device settings](#what-is-stored-where), for moving them to another browser or device |

## What is stored where

The browser's storage is a cache; the plan file is the only real record. What the app reads back from it is checked ([Security](security.md#threats-and-countermeasures), "Stored records"). Plans and rule sets are stored only in their files; [Kinds and versions](file-format.md#kinds-and-versions) lists what each file holds. The browser stores no rule set and no imported file; an imported settings file sets the device settings. Of a plan it keeps its [revision record](#revision-record), and its [recovery copy](#recovery-copy) while it has unsaved changes or after it was saved by download. A rule set on screen ([Editing a rule set](file-operations.md#editing-a-rule-set)) has neither. The app uses no `localStorage`, no `sessionStorage` and no cookies.

The browser's IndexedDB holds the revision records, the recovery copies and the device settings the user has changed:

| Setting | Field | Values | Default |
| --- | --- | --- | --- |
| the [language](multilingual-support.md#language) | `language` | `"de"`, `"en"` | the browser's language, when none is stored |
| the [mode](colors.md#mode) | `mode` | `"light"`, `"dark"`, `"auto"` | `"auto"` |
| the [colour scheme](colors.md#colour-schemes) | `scheme` | `"standard"`, `"contrast"`, `"cvd"` | `"standard"` |
| the [view](calendar-views.md) | `view` | `"tiles"`, `"columns"` | `"tiles"` |
| the [calendar weeks](calendar-views.md#calendar-weeks) | `weeks` | on or off | on |
| [Align by weekday](calendar-views.md#align-by-weekday) | `align` | on or off | off |
| the [single-key shortcuts](keyboard-shortcuts.md#views) | `shortcuts` | on or off | on |
| the recovery copies' switch | `recovery` | on or off | on |
| the [half-day times](calendar-sources.md#half-day-times) | `halves` | four times in their order | 08:00–12:00 and 12:30–16:30 |

- **Where they change:** the [settings dialog](settings.md) changes all of them, and [exports and imports](settings.md#export-and-import) them. The toolbar, the start screen, the New dialog, the shortcuts and the iCal import page each change some of them.
- **What is written:** of the settings, only one the user changes, at the change, and with an import every valid field of the file. Each setting is a record of its own, so two tabs that change different settings keep both changes. Settings changed together are written in one transaction, all or none. The recovery copies' switch is stored before its value applies, off in one transaction with the deletion of all copies; an import that sets it adds its fields to the transaction. Where no copies are possible, an import leaves it out ([Recovery](settings.md#recovery)). The [pseudo-locales](multilingual-support.md#pseudo-locales) are never stored.
- **What is read:** three things of each setting's record are checked: its envelope, the envelope's schema ([Browser storage](architecture.md#browser-storage)), and that the value is one the field can have (`validField` in `src/ui/state/settings.svelte.ts`). There is no size limit. A missing or invalid value, or a record with a newer schema, gives that setting's default.
- **At start:** the page waits for the settings and the start screen's [recovery copies](start-screen.md#reading-the-list) before it shows the app, for at most 300 ms (`src/ui/main.ts`). Until then it shows only its background, in the system's colours whatever mode or colour scheme is stored, and a file dropped in that moment gets the browser's own handling. A read that takes longer sets the settings that were not changed meanwhile, and after the first key, pointer press, click or drop only the single-key shortcuts and the recovery copies' switch of them.
- **Other tabs:** a change of the language, the mode, the colour scheme, the single-key shortcuts, the recovery copies' switch or the half-day times applies at once in the other open tabs of the app, through a `BroadcastChannel`. The other settings apply there at the next start. WebKit delivers no such message on `file://`, so there every setting waits for the next start.
- **Without the storage:** when IndexedDB is missing, fails, doesn't answer or holds a newer version's database, the app works in full, settings last until the page closes, and there are no revision records and no recovery copies. The same holds after another tab upgrades the database, and for the settings or the revision records alone after a read or write of theirs fails. The settings dialog [says so](settings.md#without-the-storage).
- **Where it is kept:** Firefox keeps one storage area per file path. A reload, `?query` and `#hash` keep it; a copy of the app under another name or in another folder starts with the defaults. The settings dialog on the start screen imports a settings file there. From research, not tested: a renamed or moved file starts empty too, and replacing the file under the same name keeps the storage. Chromium has one for every HTML file opened from disk, which survives renaming; every such file can read and overwrite it ([feasibility tests](../../../feasibility.md#storage-and-files)).
- **Records and versions:** [Browser storage](architecture.md#browser-storage).

### Recovery copy

The browser keeps one record per plan on screen, under a random key, while there is something to keep ([Recovery copies](file-operations.md#recovery-copies) says when). A rule set on screen has none, and none is offered for it. It is `CopyRecord` in `src/ui/recovery/record.ts`.

| Field | Value |
| --- | --- |
| `id`, `revision` | the plan's, as opened or last saved: the base |
| `fingerprint` | the base's [fingerprint](#revision-record); absent when the whole file isn't known |
| `text` | the plan file, with the base's `id` and `revision` |
| `neverSaved` | the plan was created in the app and never saved |
| `downloaded` | the base was written by a download |
| `changed` | the text differs from the base |
| `name` | the plan's name when the copy was written: the base of its file's name, else of the name Save as suggests |
| `time` | when the plan was last changed, in milliseconds since the epoch |

### Revision record

The browser keeps one record per plan `id` with the highest revision of that plan seen on this device. The code is `src/ui/files/revisions.ts`.

| Field | Value |
| --- | --- |
| `revision` | the revision, a whole number from 1 to 9,007,199,254,740,991 |
| `date` | the device's local day when it was recorded, an ISO date |
| `how` | `"saved"` (written into a file), `"downloaded"` or `"opened"` |
| `fingerprint` | the [fingerprint](glossary.md) of the content; absent for a plan opened without its broken parts or with a suggested part of a day |

- **When it is written:** after the user accepts an opened plan file, and after each Save and Save as, also when the plan is closed at once. After a save it holds the id, the revision and the fingerprint of the written file. It is written only when there is no record or its revision is lower. A record with the same or a higher revision stays, whatever its fingerprint.
- **Never for:** the built-in example, a plan never saved, a rule set, also one on screen, which is neither looked up nor recorded when it opens or is saved, a plan read as a calendar source, and a file that isn't accepted.
- **What is read:** the envelope and its schema as for a setting, and every field. A fingerprint is a number, a colon and 16 lower-case hexadecimal digits. A record with an invalid field counts as absent. A record with a newer schema counts as absent too, and it stays.
- **What it is for:** the [revision notes](file-operations.md#revision-notes). The settings dialog [says](settings.md#revision-record) what is kept.
- **Comparison:** a fingerprint that is absent or has another number before the colon is unknown. An unknown fingerprint never counts as different.
