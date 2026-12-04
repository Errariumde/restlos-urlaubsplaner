<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Security

Every file from outside is untrusted, and the app has no network access. The rules for code are the "Security" [hard rule](../../../../AGENTS.md#hard-rules). The reasons are in [Security choices](../explanation/security-choices.md).

## Network access

The "Security" [hard rule](../../../../AGENTS.md#hard-rules) forbids network access at runtime. The page's [Content Security Policy](#content-security-policy) names no network source: `default-src 'none'` and `connect-src 'none'`, and the other directives allow only script hashes, `'unsafe-inline'` styles, `data:` and `blob:`. The end-to-end tests check that no request leaves the page ([Verification](#verification)).

## Threats and countermeasures

| Input / risk | Example | Countermeasure |
| --- | --- | --- |
| Plan file or rule set from a colleague | manipulated JSON, huge file, `__proto__` key | the reader's [limits](file-format.md#limits), its [checks](file-format.md#reading) and the rule for [keys](file-format.md#values). The page refuses a file larger than 10 MB plus a byte-order mark before reading it (`tooLargeToRead` in `src/ui/files/opening.ts`), and the reader checks the UTF-8 length again. |
| Display of foreign text | HTML or script in names and notes | Svelte escapes text. The ESLint rule `svelte/no-at-html-tags`, turned on by `svelte.configs.recommended` in `eslint.config.js`, reports every `{@html}`. |
| File names when saving | path characters or a device name in a file's name | `safeBase` in `src/ui/files/names.ts` turns every name of a saved file into safe characters, as [Names](file-operations.md#names) says. |
| iCal file from the internet | script in event names, endless `RRULE`, millions of events | the iCal reader's [limits](ical-import.md#limits): at most 5 MB of text, which the Kalenderquellen dialog also checks before it reads the file, 10,000 events, 50,000 kept spans and a bounded recurrence iterator. A repeat is stored as a `match`, or expanded only for the months the import page shows ([Months and zone](calendar-sources.md#months-and-zone)). `ical.js` runs only in the worker, and names are shown as text, as for every foreign text. |
| Stored records | another local HTML file in Chromium, or a person, writes the app's database | `unwrap` in `src/ui/storage/records.ts` accepts only a valid envelope with a schema that isn't newer than the app's, and `validField` in `src/ui/state/settings.svelte.ts` only a value the field can have. Anything else gives the setting's default ([What is stored where](files.md#what-is-stored-where)). `readRecord` in `src/ui/files/revisions.ts` accepts only a valid [revision record](files.md#revision-record); anything else counts as no record. `readCopy` in `src/ui/recovery/record.ts` accepts only a valid [recovery copy](files.md#recovery-copy) whose text is within the plan file's size limit, and a copy is compared only by its `id`, its revision, its fingerprint and its text or a digest of it ([Browser storage](architecture.md#browser-storage)). A plan's `id` is only ever a key of the database and part of a lock's name, `restlos-plan:{id}`. |
| Settings file | manipulated JSON, huge file, `__proto__` as a field, a field name that turns a sentence round | `readSettings` in `src/ui/settings/file.ts` refuses a text over 64 KiB before parsing it and gives only values `validField` accepts, of own keys with a known name. `shownNames` removes control and bidirectional characters from names of the file and cuts them ([Device settings](file-format.md#device-settings)). The settings dialog refuses a file larger than 64 KiB plus a byte-order mark before reading it ([Refusals](settings.md#refusals)). |
| Recovery copies | another local HTML file in Chromium, or a person at the same computer, reads the plans kept in the browser | a copy goes with a save through a handle, with the return to a base that an opened file or a handle gave, with "Nicht speichern" and with the opened download; after a download, the return to it and "Nicht speichern" leave the downloaded text ([Recovery copies](file-operations.md#recovery-copies)). A copy whose text is that of an accepted file goes too. Until the first save of a restored plan, "Nicht speichern" puts the copy back as it was restored ([Restoring a copy](file-operations.md#restoring-a-copy)). A copy that a crash, a closed tab or a dead worker left stays until it is restored and saved, discarded on the [start screen](start-screen.md#recovery-copies), or the switch is turned off. Turning the [setting](settings.md#recovery) `recovery` off deletes the copies of all tabs in one transaction with the switch, which every write reads in its own, so none outlives it. On `file:` in Chromium the setting says who can read them. |
| Messages from other tabs | another local HTML file in Chromium posts on the app's `BroadcastChannel` | a message acts only with a known field name that other tabs follow, `language`, `mode`, `shortcuts` or `recovery`, and a value `validField` accepts; any other is ignored. The content of a message on the copies' channel is ignored: the message only makes a visible start screen read its list again, one read at a time and at most one per second |
| Compromised dependency | malicious code in the bundle | the [measures against supply chain attacks](dependencies.md#measures-against-supply-chain-attacks) and the page's [Content Security Policy](#content-security-policy) |

## Content Security Policy

`insertCsp` in `scripts/build/html.ts` writes the policy into a `<meta http-equiv="Content-Security-Policy">` tag right after `<meta charset="utf-8">`. The build fails if the page has no such `<meta charset>`. The `restlos:csp` plugin in `scripts/build/vite-restlos.ts` adds the policy after the scripts and styles are inlined, to the app and to the component gallery alike. The build fails if the page still loads a script or style file.

`standardPolicy` in `scripts/build/html.ts` writes these directives, in this order:

1. `default-src 'none'`
2. `connect-src 'none'`
3. `object-src 'none'`
4. `base-uri 'none'`
5. `form-action 'none'`
6. `script-src` with the SHA-256 hash of each executable inline script, in document order (`scriptHashes`). The hash covers the script text with every CR LF and lone CR turned into LF. A `<script>` whose `type` is not JavaScript, such as the `application/json` data block, is not executed and gets no hash.
7. `style-src 'unsafe-inline'`
8. `img-src data: blob:`
9. `font-src data:`
10. `worker-src blob:`

What browsers enforce of this policy from `<meta>` and on `file://` is in the [feasibility tests](../../../feasibility.md#content-security-policy-from-meta-and-keyboard-shortcuts).

## Verification

- **Fuzzing of the reader:** `tests/engine/file/read-envelope.test.ts` runs `readFile` with fast-check on random JSON and on file-shaped JSON with random parts. No input may reach the catch-all of `readFile`, which answers an unexpected exception with `invalidCore` and an empty report. A refusal `invalidCore` must hold an Error that drops the whole file, and no Warning or Info.
- **Fuzzing of the iCal reader:** `tests/import/ical/fuzz.test.ts` runs `readIcs` with fast-check, with a fixed seed, on random strings, on random repeats and on the fixtures with lines dropped, duplicated, truncated or given random values. Every run must return groups or a refusal without throwing. Every span must have at least one day and lie in the years 1583 to 9999, the kept spans must stay within `LIMITS.sourceDays`, and every repeat within 400 exceptions.
- **Fuzzing of the settings file:** `tests/ui-dom/settings/file.test.ts` runs `readSettings` with fast-check, with a fixed seed, on random strings, on random JSON and on settings files with random fields. No input may make it throw, and every value it gives must be one the field can have.
- **Round trip:** the round trip in the "Files" row of [Test levels](test-strategy.md#test-levels) is the check against a file that the app reads back as other data than it wrote.
- **Policy in the build:** `tests/scripts/build-html.test.ts` checks that `insertCsp` puts the policy right after `<meta charset>` and that `standardPolicy` writes the directives in the order above.
- **End-to-end tests:** `npm run test:e2e` runs them. Every page opened with `openApp` or `openGallery` in `e2e/helpers.ts` fails its test on a request that is not `file:` or `blob:`, and `expectNoPageProblems` fails the test that calls it on a policy violation or an uncaught error. `e2e/shell.spec.ts` checks that the policy is the first element after `<meta charset>` and that the built page contains no `fetch(`.
- **Reports:** [`SECURITY.md`](../../../../SECURITY.md) names the private reporting channel and how reports are handled.
