<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Plan files and rule sets

Reference for people who write plan files (`.urlaub.json`) and rule sets (`.regeln.json`) by hand, or who want to check what the app wrote. The TypeScript shape of a checked file is `AnyFile` in `src/engine/file/types.ts`. `readFile` in `src/engine/file/read.ts` reads untrusted text and returns either a refusal or the file with a report of everything it dropped, changed or noticed; `writeFile` in `src/engine/file/write.ts` writes a file in the canonical form described here. `npm run plan -- <file>` prints what the engine reads and computes for a plan file or rule set. Day rules have their own reference, [Day rules](day-rules-format.md). The settings file is under [Device settings](#device-settings). To write a file by hand, start from the [minimal examples](#minimal-examples).

A plan file or rule set holds only language-neutral values (IDs, ISO dates, weights with a slash or a decimal point) and is self-contained: it never refers to another file. [Files](files.md) says what each file is for and what is stored where. It carries no timestamp, no time zone, no working hours and nothing about the device or the person that saved it. The reasons are in [File format choices](../explanation/file-format-choices.md).

## Kinds and versions

| `kind` | File | Content |
| --- | --- | --- |
| `"plan"` | `Name.urlaub.json` | a contract, calendar sources, templates and a color scheme, plus exactly one plan |
| `"ruleSet"` | `Name.regeln.json` | the same without the plan and without anything personal, see [Rule sets](#rule-sets) |
| `"settings"` | `restlos.einstellungen.json` | the device settings, see [Device settings](#device-settings); `readFile` refuses it (`settingsFile`) |

The app recognizes a file by `schema` and `kind`, not by its name.

`schema` is `"restlos/1"`. Every change of the format gets a new schema number. A release reads every schema written by any release of its own major version, migrates older ones on load and always saves its own. A new major version (2.0.0) still reads the last schema of the previous major version and may drop older ones; its release notes say so. A minor release that introduces a new schema says in its release notes that older 1.x copies can't open its files. Nothing is promised before version 1.0.0: schema 1 may still change without migration. A release that stops reading a schema refuses its files with a sentence that names the last release that reads them and says to open the file there once and save it. No schema has been dropped, so no release has such a refusal.

Which schemas `readFile` refuses is listed under [Refused](#refused).

## Values

- **Weights** are shares of a day, written as strings: `"1"`, `"1/2"`, `"0"`, `"3/32"`. Readers accept fractions and decimal strings with a decimal point (`"0.5"`); the app writes reduced fractions. A weight lies between 0 and 1 and must be exact in 1/480 day: `"1/7"` and `"0.33"` are invalid (`"0.3"` is 144/480 and valid).
- **Amounts** (only `plan.allowance`) are written like weights but go from 0 to 10,000 days: `"30"`, `"30.5"`, `"61/2"`.
- **Weight and amount syntax:** a string has one of three forms, and nothing else is accepted:
  - an integer, `\d+`;
  - a decimal, `\d+\.\d+`;
  - a fraction, `\d+/\d+`, with a denominator other than 0 and at most 12 digits per term after leading zeros.

  In an amount, the integer part of an integer or a decimal also has at most 12 digits after leading zeros.

  There is no whitespace, decimal comma or sign, and no `.5` or `1.`. `"0,5"` and `" 1"` are syntax errors, never read as 0, 5 or 1. `parseWeight` and `parseAmount` in `src/engine/weight.ts` check the syntax, then the range, then the exactness (`WeightError` codes `syntax`, `range`, `inexact`). In a file each is reported as `invalidValue`.
- **Dates** are ISO dates (`"2027-05-07"`), **months** are `"YYYY-MM"`, **years** are whole numbers; all lie between 1583 and 9999.
- **IDs** are non-empty strings of at most 200 characters (`"christmas-eve"`). Rule, source and template IDs are unique within their list.
- **Characters** are counted as Unicode code points.
- **Keys** a file chooses itself (reference keys, language codes, option names, keys inside `theme`) are never `__proto__`, `constructor` or `prototype`; an entry with such a key is invalid.
- **Format keys** are English words (`allowance`, `required`, `take`).

### Texts

Every free text is either a plain string or a map from language code to string: `contract.name` and `description`, a rule's `label` and `note`, a source's and an entry's `name`, a reference's `title` and `version`, a template's `name`, and the `name` of a [plan reference](#plan-references).

```json
"label": { "de": "Heiligabend", "en": "Christmas Eve" }
```

A language code is two or three lowercase letters, optionally followed by lowercase subtags (`pt-br`); any language can be added without a format change. A map has at least one entry and only string values. The app shows the UI language, otherwise `en`, otherwise the first entry; a plain string is shown as it is. Texts typed in the app are plain strings, and the `text` of a plan note is always a plain string.

### Required and optional

A part of a file is required when the app can't work with the file or the entry without it and no default would be right for every file. It is optional when its absence has a default that is right for every file, or when only a feature the user may never use needs it. A missing optional part reads as its default and is not reported; a feature that needs it says so when it is used. An optional part that is present must be complete and valid like everything else. The key tables below, and the one in [Day rules](day-rules-format.md#top-level), mark every key as required or optional and give the defaults; [Minimal examples](#minimal-examples) shows two files with only the required keys.

In the tables, *yes* means: missing or invalid refuses the file when the key belongs to the file itself, and drops the part or list entry that holds it otherwise. *No* gives the default. A present optional part that is invalid is dropped alone at the file, contract or plan level; inside a list entry the entry is dropped, because reading the value as its default would make the entry do something the file doesn't say (an invalid `take`, `validFrom`, `weekdays` item or `except` date), except for values that are only shown (a rule's `label`, `note` and `references`, an entry's `name`), which are dropped alone.

Two special cases: an invalid `contract.minUnit` reads as `"1/2"` and is a Warning (`invalidMinUnit`), not an Error; an option of `contract.region.options` that isn't `true` or `false`, or that the holiday data doesn't define, is dropped alone, so a broken switch doesn't refuse the file.

## Top level

Keys in the order the app writes them:

| Key | Required | Meaning |
| --- | --- | --- |
| `schema` | yes; reading stops | `"restlos/1"`. |
| `kind` | yes; reading stops | `"plan"` or `"ruleSet"`. |
| `id` | yes | The file's identity, an ID. The app creates a random UUID version 4 at "New"; "Save as" and "New → Based on the current file" create a new one. |
| `revision` | yes | Whole number from 1, raised by 1 on every save; a new `id` starts at 1. It stays at 9,007,199,254,740,991, the largest whole number a reader accepts, once it gets there. |
| `ruleSet` | no | Plan files only: the rule set the plan was created from or last updated from, as a [plan reference](#plan-references). |
| `contract` | yes | See [Contract](#contract). |
| `sources` | no, `[]` | Calendar sources, see [Calendar sources](#calendar-sources). |
| `templates` | no, `[]` | Own PDF templates, see [Templates](#templates). |
| `theme` | no, `null` | A color scheme or `null`, see [Color scheme](#color-scheme). |
| `plan` | yes in a plan file | Plan files only, see [Plan](#plan). |

### Plan references

`ruleSet` and the `plan` of an `otherPlan` source name another file without pointing to it:

| Key | Required | Meaning |
| --- | --- | --- |
| `id` | yes | That file's `id`. |
| `name` | yes | A text up to 200 characters, for display: that file's `contract.name`, or for a [calendar file](calendar-file.md#reading-back) of an `otherPlan` source its calendar's name. |
| `revision` | yes | That file's `revision` when it was read. |

## Contract

| Key | Required | Meaning |
| --- | --- | --- |
| `name` | no | Text up to 200 characters: what the contract is (`"Beispiel GmbH (ohne Tarifvertrag, Stand 2026)"`). |
| `description` | no | Text up to 2000 characters: who it is for, what it can't express, and what the user must check. |
| `references` | no, `{}` | Map from a key (an ID) to a [reference](#references): what the contract is based on. Rules cite the keys. At most 100; left out when empty. |
| `region` | yes | See [Region](#region). |
| `minUnit` | no, `"1/2"` | A weight, the smallest leave unit, see [Smallest leave unit](#smallest-leave-unit). |
| `week` | yes | The work week with validity, see [Work week](#work-week). |
| `rules` | no, `[]` | List of day rules, see [Day rules](#day-rules). |

`name`, `description` and `references` say what the file is about and what it is based on. Files written by hand may leave them out; the example rule sets in `examples/rules/` have all three, and every one of their rules cites a reference (a test enforces it).

Further rules for the example rule sets:

- `contract.name` holds the year of the version.
- `description` has a German and an English text. It names who the rule set is for and what the model can't express. It says that the user must check it against their own contract, with no guarantee.

The rule sets from restlos are the example rule sets listed in `BUNDLED_RULE_SETS` in `scripts/build/vite-restlos.ts`: every one but `beispiel-gmbh.regeln.json`, which is fictional. The build embeds them in the page as the data block `rule-sets` ([Architecture](architecture.md#single-file-build)).

The steps for the example rule sets' references and rules are in [Holiday data](../howto/holiday-data.md#example-rule-sets).

### References

| Key | Required | Meaning |
| --- | --- | --- |
| `title` | yes | Text up to 200 characters: what the document is, including the paragraph (`"Betriebsverfassungsgesetz (BetrVG), § 87 Abs. 1 Nr. 5"`). |
| `version` | yes | Text up to 200 characters: which version of the document was read (`"in der Fassung vom …"`). |
| `url` | yes | Link starting with `https://`, up to 2000 characters. |
| `checked` | yes | ISO date on which the link was last opened and read. |

### Region

| Key | Required | Meaning |
| --- | --- | --- |
| `country` | yes | A country code of the holiday data (`"DE"`). |
| `state` | yes in a plan file when the country's data has regions, otherwise no | A region ID of that country (`"BY"`). |
| `options` | no, `{}` | Map from a local-rule ID of the selected `state` to `true` or `false` (`{ "assumption": true, "augsburg": false }`). A missing switch is off. Written with the keys sorted. |

A rule set fixes as much of the region as it knows: an agreement valid everywhere gives only the country, a company site gives everything; "New → From rule set" asks for the rest. Local rules are described in [Holiday data format](holiday-data-format.md#local-rules).

### Smallest leave unit

`minUnit` is a weight that divides one day into whole units: `"1"`, `"1/2"`, `"1/4"`, … `"1/32"`, or any other `1/n` where `n` divides 480. The contract dialog of version 1 offers only `"1"` and `"1/2"`; a handwritten file may give any other of these units. How the app plans in it: [Units](counting-model.md#units). Leave and overrides that are not a multiple of it are kept and reported (`notMultipleOfMinUnit`).

### Work week

`week` is a non-empty list of at most 100 entries with strictly increasing `from`:

| Key | Required | Meaning |
| --- | --- | --- |
| `from` | yes | ISO date from which the entry applies. The first entry also applies before its date. |
| `required` | yes, with all seven weekdays | The required work of each weekday as a weight, all seven in the order `mon`, `tue`, `wed`, `thu`, `fri`, `sat`, `sun`. |

```json
"week": [
  { "from": "2026-01-01", "required": { "mon": "1", "tue": "1", "wed": "1", "thu": "1", "fri": "1", "sat": "0", "sun": "0" } },
  { "from": "2027-09-01", "required": { "mon": "1", "tue": "1/2", "wed": "1", "thu": "1", "fri": "1", "sat": "0", "sun": "0" } }
]
```

### Day rules

`rules` holds at most 1000 day rules, written as described in [Day rules](day-rules-format.md). The app writes their keys in this order: `id`, `origin`, `label`, `match`, `validFrom`, `validUntil`, the effect (`requiredAtMost`, `requiredExactly` or `mandatory`), `part`, `note`, `references`. Besides the counting model's fields a rule in a file has:

| Key | Required | Meaning |
| --- | --- | --- |
| `label` | no | Text up to 200 characters, the rule's name. |
| `note` | no | Text up to 2000 characters, shown with the rule: for example what its basis says that the rule can't express. |
| `references` | no | List of keys of `contract.references` that the rule is based on. |
| `origin` | no | Plan files only: the `id` of the rule set the rule was copied from. |

## Calendar sources

`sources` holds at most 50 sources; the list order is the display priority. A source is stored only as its entries: no iCal text, no file content. `importOtherPlan` in `src/engine/file/other-plan.ts` makes the entries of a source of type `otherPlan` from another plan file. The [iCal reader](ical-import.md) reads an `.ics` file into groups of events, and `sourceFromIcs` in `src/engine/file/ics-source.ts` builds a source from the chosen groups ([The source](ical-import.md#the-source)).

| Key | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Unique source ID. |
| `origin` | no | Plan files only: the `id` of the rule set the source was copied from. |
| `name` | yes | Text up to 200 characters (`"Kita"`). |
| `type` | yes | One of the types below. |
| `color` | yes | A slot of the color palette, `{ "slot": "accent-3" }` (lowercase words joined by hyphens), or an own color, `{ "rgb": "#1a7f37" }` (`#` and six hexadecimal digits). |
| `visible` | no, `true` | `true` or `false`. |
| `plan` | yes for type `otherPlan` | Type `otherPlan` only: a [plan reference](#plan-references) to the other plan. |
| `entries` | no, `[]` | List of at most 2000 [entries](#entries). |

### Types

| `type` | Meaning | Entry fields | Effect |
| --- | --- | --- | --- |
| `holiday` | lowers the required work | `required` (`"0"` … `"1"`), `part` | lowering layer: the required work is at most `required` |
| `paidClosure` | paid closure | – | required work 0 |
| `mandatory` | mandatory leave | `take` (`"1/480"` … `"1"`), `part` | that share of the day is taken and charged where it overlaps the working time, like a `mandatory` day rule |
| `info` | background band, for example school holidays | – | none |
| `needed` | time off needed: the user must be free, for example the Kita closes | `take` (`"1/480"` … `"1"`), `part` | never costs; a problem on every day of the plan period where that much time is not free, see [Time off needed](#time-off-needed) |
| `otherPlan` | leave from another plan | `from`, `to`, `kind` | never costs; see [Leave from another plan](#leave-from-another-plan) |

`part` means the same in leave, overrides, rules and source entries: `"start"` or `"end"` of the day. For leave days, mandatory leave (`mandatory` rules and entries) and time off needed it is where that time lies; for required work (overrides, `holiday` entries, `requiredAtMost` and `requiredExactly` rules) it is where the free time lies, and the work lies at the other end of the day. What that costs: [Cost of a day](counting-model.md#cost-of-a-day). A rule set never contains `otherPlan` or `needed` sources: both are personal.

### Entries

An entry covers one date or the days of a repeating `match`. Keys in the order the app writes them:

| Key | Required | Meaning |
| --- | --- | --- |
| `date` | yes, exactly one of `date` and `match` | ISO date: the entry covers this one day. |
| `match` | yes, exactly one of `date` and `match` | A match as in [Day rules](day-rules-format.md#match): the entry covers every day it matches. |
| `validFrom`, `validUntil` | no | Match entries only: years, both inclusive, as for day rules. |
| `except` | no | Match entries only: list of at most 400 ISO dates that the match skips, such as an exception of an iCal series or a need dismissed for one day. |
| `name` | no | Text up to 200 characters: the event's title, for display and duplicate detection. |
| `required` or `take` | no, `required` `"0"`, `take` `"1"` | The type's share, see [Types](#types). |
| `part` | no, `"end"` | See [Types](#types). |

An `otherPlan` entry is always a date entry, written as `date`, `name`, `from`, `to`, `kind`.

Entries are kept in a fixed order: date entries by date (other-plan entries on the same date by `from`), then match entries in their list order. The reader and the writer sort them this way, so files written by hand may list them in any order.

To compute a plan, match entries are expanded over the computation window (the plan period and 60 days on either side), without the `except` dates; date entries are taken as they are. All sources of a plan together may give at most 50,000 days.

```json
{ "id": "kita", "name": "Kita", "type": "needed", "color": { "slot": "accent-4" }, "visible": true,
  "entries": [
    { "date": "2027-11-12", "name": "Pädagogischer Tag" },
    { "match": { "type": "range", "from": { "type": "fixed", "month": 9, "day": 1 }, "to": { "type": "fixed", "month": 8, "day": 31 }, "weekdays": ["tue"] },
      "validFrom": 2027, "validUntil": 2027, "except": ["2027-12-28"], "name": "Abholen", "take": "1/2", "part": "end" } ] }
```

The Kita closes on 12 November 2027, and from September 2027 to August 2028 the child must be picked up on Tuesday afternoons, except on 28 December 2027.

### Time off needed

A need of `take` at the `"end"` is covered on a day that is entirely free or whose free time at the end is at least `take`; at the `"start"` the same with the free time at the start. The whole day counts, not only its working time, and so does whatever made the time free: own leave, mandatory leave, leave from another plan, a public holiday, a source or rule that lowers the required work, or the work week. On a day of the plan period where a need is not covered, the plan reports the problem `uncoveredNeed` with the source. A need never costs anything; covering it is ordinary own leave. To dismiss it for one day, add the date to the entry's `except`, or remove a single-date entry.

Two edits write these exceptions (`needException` and `needExceptionRemove` in [Architecture](architecture.md)):

- Dismissing a day for one or more `needed` sources removes each single-date entry of that date and adds the date to the `except` of each match entry that covers it. `except` is written sorted and without duplicates. An entry that would get its 401st date refuses the whole edit, as does a file that would grow over 10 MB, written without indentation.
- Taking a dismissal back removes the date from the `except` of every match entry of one `needed` source; an `except` left empty is written as no `except`. A removed single-date entry doesn't come back. It is refused when the day it gives back would take the sources over their limit of days in the computation window.

### Leave from another plan

An `otherPlan` source holds the days another plan charged, for example the days in January that the previous year's plan already charged. It holds them as the spans that plan charged, in positions of the day:

| Key | Required | Meaning |
| --- | --- | --- |
| `date` | yes | The day. |
| `name` | no | Text up to 200 characters. |
| `from`, `to` | yes | Weights: shares of a full day measured from the start of the day, `from` < `to`. `"0"` to `"1/2"` is the morning, `"1/2"` to `"1"` the afternoon, `"0"` to `"1"` the whole day. |
| `kind` | yes | `"leave"` or `"mandatory"`: what the other plan charged it as, for display only. |

A day can have several entries, one per span. A span can lie in the middle of the day once steps are finer than ½ (`"1/4"` to `"2/4"`), which a `take` with a `part` can't express. The app writes both ends with their smallest shared denominator (`"1/4"` and `"2/4"`, `"2/8"` and `"3/8"`), so the length can be read off; `"0"` and `"1"` stay as they are. The reader accepts any weights.

In the plan that holds the source, a span is free time that never costs. Mandatory leave on it is not charged, because the other plan charged it; own leave on it is charged and reported (`leaveTakenInOtherPlan`) as far as it overlaps this plan's working time.

**Import.** `importOtherPlan` in `src/engine/file/other-plan.ts` reads a `.urlaub.json` with the same reader, computes it with its own stored sources, and keeps only:

- `plan`: its `id`, its `contract.name` (its `id` when it has no name) and its `revision`;
- `entries`: for every day of its period with a cost above 0, one entry per span it charged, that is where its leave overlaps its working time. A span is `"mandatory"` where mandatory leave was charged, also where own leave lies on the same part of the day, and `"leave"` for the rest of the charged own leave.

Nothing else of the other plan is stored: no notes, contract or allowance. The import also gives the other plan's period (`period`, its `plan.range`), which the [Kalenderquellen dialog](calendar-sources.md#leave-from-another-plan) names the new source after; the source doesn't store it. Because each plan stores what the other actually charged, a shared day is charged in exactly one plan, also when two plans import each other. The import is refused with the reader's refusal, with `notAPlan` for a rule set, with `selfImport` for a file whose `id` is the current plan's, the plan itself or a copy of it, before anything is computed, and with `limitExceeded` (`entriesPerSource`) when the plan charged more than 2000 spans. For "Update source" it gives notices: `differentPlan` when the file has another `id` than the plan imported before, `olderRevision` when its `revision` is lower than before, and `outdatedCopyOfCurrent` when it contains an older copy of the current plan as a source of its own.

A [calendar file](calendar-file.md) that restlos wrote holds the same spans. `readOwnIcs` reads it back into the same entries and plan reference, with `X-WR-CALNAME` as the name; [Reading back](calendar-file.md#reading-back) has the rules. The worker reads a text that begins with `BEGIN:VCALENDAR` that way, and any other text as a plan file ([Worker](architecture.md#worker)).

## Templates

`templates` holds at most 20 own PDF templates:

| Key | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Unique template ID. |
| `origin` | no | Plan files only: the `id` of the rule set the template was copied from. |
| `name` | yes | Text up to 200 characters. |
| `api` | yes | Whole number from 1: the version of the template data interface. |
| `typst` | yes | The Typst versions the template needs (`">=0.14"`), up to 200 characters. |
| `typ` | yes | The template's Typst source, at most 512 KB in UTF-8. |
| `images` | no, `[]` | List of images; at most 1 MB per image and 2 MB per template, decoded. An image over a limit drops only itself. |

An image of `images` (a problem of its shape drops its template):

| Key | Required | Meaning |
| --- | --- | --- |
| `name` | yes | A string of 1 to 200 characters. |
| `type` | yes | `"image/png"`, `"image/jpeg"` or `"image/svg+xml"`. |
| `data` | yes | The image in Base64. |

Of the template's text the reader checks only the shape and the size; what a template contains, and how each one is exported on its own as a Typst project, is in [Own templates](typst-export.md#own-templates). Images go only to Typst or into an `<img>` element; an SVG is never inserted as markup.

Each image of a valid shape is decoded once and checked in this order. One that fails a check drops only itself, with the Error `imageDropped` at the image (`dropped` is the image's path) and `data.reason`, and the template is kept with its other images. As with every Error, the open asks before it opens the file without the image, the plan counts as changed until it is saved, and a save writes the file without it:

1. `imageBytes`: it is over 1 MB decoded.
2. `templateImageBytes`: an image before it took the kept images over 2 MB together, so it and every later image drop.
3. `key`: its key is the key of an image kept before it, compared ignoring case: `Logo.png` after `logo.png` drops.
4. `type`: its bytes don't start as its type's do. A PNG starts with the bytes `89 50 4E 47 0D 0A 1A 0A`, a JPEG with `FF D8 FF`. An SVG is UTF-8 text without a NUL whose first tag, after an optional XML declaration, comments and whitespace (space, tab, CR, LF), is `<svg` in lower case, since XML names are case-sensitive; a byte order mark before it fails.
5. `svg`: an SVG holds, in any case, `<!DOCTYPE`, `<!ENTITY`, an element `image`, `script` or `foreignObject` with or without a namespace prefix (such as `<svg:script`), an `href` or `xlink:href` whose quoted value doesn't start with `#`, a `url(` whose target doesn't start with `#`, an `@import` anywhere, so in a `<style>` element or a `style` attribute too, or a character reference (`&#`) inside a tag or a `<style>` element. A `<!DOCTYPE` where the root should start counts here too.
6. `templateImageBytes`: it takes the kept images over 2 MB together.

The **key** of an image is what a template names in `rl-image(data, key)` and the file name under `images/` in the project zip ([The library](typst-export.md#the-library)). `imageKey(name)` in `src/engine/file/image-key.ts` makes it from the image's `name`:

1. NFKD, with combining marks removed.
2. Every character outside `A-Z`, `a-z`, `0-9`, `.`, `_` and `-` becomes `_`, then runs of `_` become one.
3. Leading `.`, `_` and `-` are removed, the result is cut to 100 characters, and the dots at its end are removed, since Windows strips them from a file name.
4. A base name (before the first `.`) that is a Windows device name (`con`, `prn`, `aux`, `nul`, `com1` to `com9`, `lpt1` to `lpt9`, in any case) gets a leading `_`, within the 100 characters and again without dots at the end.
5. Nothing left becomes `image`.

So `Logo Firma.PNG` has the key `Logo_Firma.PNG`, `Ä.png` and `A.png` both `A.png`, `../x.png` `x.png`, `a.png.` `a.png`, `...` `image` and `con.png` `_con.png`. The key of a key is the key itself. A key keeps its case; two images clash when their keys are equal ignoring case, since the zip unpacked on Windows or macOS would put both into one file. The checks of the bytes are `imageProblem` and `decodeBase64` in `src/engine/file/image-check.ts`.

## Color scheme

`theme` is the file's own color scheme, for example company colors. It is `null` or an object, stored and written back unchanged; it may nest at most 32 levels, none of its objects may have a key `__proto__`, `constructor` or `prototype`, and it counts towards the file size. What a color scheme contains is defined with the color editor.

## Plan

Plan files only. Keys in the order the app writes them:

| Key | Required | Meaning |
| --- | --- | --- |
| `range` | yes, with `from` and `to` | The plan period: `from` and `to` as months, both inclusive, `from` ≤ `to`, at most 36 months (`{ "from": "2027-01", "to": "2028-01" }`). |
| `allowance` | yes | The allowance as an amount (`"30"`), remaining leave from the previous year included: an entitlement of 30 days and 3 days of remaining leave give `"33"`. There is no automatic carry-over. |
| `days` | no, `[]` | Own leave, at most 2000 entries. |
| `overrides` | no, `[]` | Manual changes of the required work on single dates, at most 2000 entries. |
| `notes` | no, `[]` | Notes, at most 2000 entries. |

Each list has at most one entry per date and is sorted by date. The three lists are independent: removing leave never removes a note. Overrides are personal and therefore in the plan, never in the contract; a company-wide single date is a day rule with a `once` date. The day detail shows an override as a reason ([Day detail](day-detail.md)).

Two edits write these lists, one date at a time (`note` and `override` in [Architecture](architecture.md)):

- A note's text is trimmed at both ends, line breaks inside it stay; a text that is empty after trimming removes the note. A text over 2000 code points and a 2001st note are refused.
- An override holds `0` … `1` day; `0` and `1` are written without `part`, any other value with it, `"end"` when none is given. A 2001st override is refused.
- Both set a note or an override only on a day in the plan period, and remove one on any day.
- Both are refused when the file, written without indentation, would be larger than 10 MB and larger than before.

| Entry | Key | Required | Meaning |
| --- | --- | --- | --- |
| leave day | `date` | yes | ISO date. |
| leave day | `take` | yes | The leave taken, `"1/480"` … `"1"`. |
| leave day | `part` | no | Where the leave lies, `"start"` or `"end"` of the day. Partial leave without it is kept with a suggested part and reported (`partSuggested`). |
| override | `date` | yes | ISO date. |
| override | `required` | yes | The required work, `"0"` … `"1"`. |
| override | `part` | no, `"end"` | Where the free time lies. |
| note | `date` | yes | ISO date. |
| note | `text` | yes | A plain string of 1 to 2000 characters. |

```json
"plan": {
  "range": { "from": "2027-01", "to": "2028-01" },
  "allowance": "30",
  "days": [ { "date": "2027-05-07", "take": "1" }, { "date": "2027-12-23", "take": "1/2", "part": "start" } ],
  "overrides": [ { "date": "2027-11-11", "required": "1/2", "part": "end" } ],
  "notes": [ { "date": "2027-05-07", "text": "Brückentag" } ]
}
```

## Rule sets

A rule set has the same structure with `"kind": "ruleSet"`, and:

- no `ruleSet` and no `plan` (a rule set with either is refused, `kindMismatch`);
- no `origin` on rules, sources or templates (reported as an unknown field and dropped);
- no `otherPlan` or `needed` sources (dropped and reported, `personalSourceInRuleSet`);
- `contract.region` may leave out `state` and `options`.

A rule set alone can't be computed: it has no period. "Save as rule set" writes the contract, the sources other than `otherPlan` and `needed`, the templates and the color scheme of a plan file as a new rule set with a new `id` and `revision` 1. What it takes and what it can leave out is in [Rule sets, Save as rule set](rule-sets.md#save-as-rule-set).

A plan file may change every part it copied from a rule set, for example the work week for part-time work, and may add its own calendar sources. A day rule, calendar source or template without `origin` was added in the plan file.

An update of a plan file from a rule set matches the parts of a plan file and a rule set by `id` within their list. It takes a part as copied when its `origin` is the rule set's `id` or the `id` of the plan's `ruleSet`. It sets `origin` and `ruleSet` as [Rule sets, The update](rule-sets.md#the-update) says.

## Device settings

A settings file holds the [device settings](files.md#what-is-stored-where) and nothing of a plan. `src/ui/settings/file.ts` writes it (`writeSettings`) and reads it (`readSettings`). The [settings dialog](settings.md#export-and-import) calls them. The sections on reading and writing below are about plan files and rule sets.

```json
{
  "schema": "restlos/1",
  "kind": "settings",
  "settings": {
    "language": "de",
    "mode": "auto",
    "scheme": "standard",
    "view": "tiles",
    "weeks": true,
    "align": false,
    "shortcuts": true,
    "recovery": true,
    "halves": {
      "morning": {
        "from": "08:00",
        "to": "12:00"
      },
      "afternoon": {
        "from": "12:30",
        "to": "16:30"
      }
    }
  }
}
```

| Key of `settings` | Values |
| --- | --- |
| `language` | `"de"`, `"en"` |
| `mode` | `"light"`, `"dark"`, `"auto"` |
| `scheme` | `"standard"`, `"contrast"`, `"cvd"`: the id of a [colour scheme](colors.md#colour-schemes). An id this version doesn't know, such as one of a later version, is an invalid value. |
| `view` | `"tiles"`, `"columns"` |
| `weeks` | `true`, `false` |
| `align` | `true`, `false` |
| `shortcuts` | `true`, `false` |
| `recovery` | `true`, `false` |
| `halves` | `morning` and `afternoon`, each with `from` and `to`: strings `HH:MM` from `"00:00"` to `"23:59"`. Each `to` is after its `from`, and the morning ends no later than the afternoon starts. |

- **Written:** canonical JSON with all nine fields, in the order above, with the values that apply. Only `recovery` is left out while no recovery copies are [possible](settings.md#recovery). `language` is the language that shows, also when the user never chose one.
- **Missing field:** no value is read for it, and an import leaves the setting as it is. A file of an older version has no `scheme`, so its import keeps the device's colour scheme.
- **Invalid value:** no value is read for the field, and the field is named in `invalid`, in the order above. `halves` is read or invalid as a whole.
- **Unknown field:** the key of `settings` is named in `unknown`, in the order `JSON.parse` gives the keys. Its value is not looked at.
- **Ignored without a name:** other keys of the file, and other keys inside `halves`.
- **Repeated key:** the last one counts.
- **Own keys:** only the object's own keys are fields; `__proto__` and `constructor` are unknown fields like any other.
- **Names from a file:** `shownNames` prepares them, and the name of the file itself, for display. It removes control and bidirectional characters, cuts a name after 60 code points with "…" and shows an empty name as "…". It gives the first five names and the number of the others, or all six of six.

`readSettings` never throws. It checks in this order and stops at the first refusal:

| Refusal | When |
| --- | --- |
| `tooLarge` | The text is larger than 64 KiB (65,536 bytes) in UTF-8, a byte-order mark included. |
| `other` | The text, without a leading byte-order mark, is not a JSON object. |
| `plan` | `kind` is `"plan"` or `"ruleSet"`, whatever the schema. |
| `other` | `kind` is anything else than `"settings"`. |
| `newer` | `schema` is `"restlos/N"`, N a whole number over 1 without leading zeros. |
| `other` | `schema` is anything else than `"restlos/1"`. |
| `other` | `settings` is not a JSON object. |

## Reading

`readFile(text)` checks the size (the UTF-8 length; a leading byte-order mark is skipped), parses the JSON, checks `schema` and `kind`, migrates older schemas (there are none yet) and then validates every value. It returns one of three outcomes:

- **a stop**: any refusal below other than `invalidCore`, with its code and an empty report. Reading ends at the problem, because nothing reliable can follow;
- **`invalidCore`** with every Error reading found;
- **the file** with its report and `positions`.

Nothing of a refused file is loaded. Unknown keys are reported but never looked into, so a deeply nested value costs no more than parsing it.

A report entry has a `code`, the `path` of the key itself in the text that was read (`"contract.rules[2].match.month"`, `"plan.days[0].take"`), for an Error `dropped`: what is not loaded because of it (the empty string `""` is the whole file, otherwise the path of the dropped part or key), and, for some codes, `data` with what the message needs. A key that is the empty string is written in a path as two double-quote characters: an unknown top-level key `""` is reported with `path` and `dropped` both the two characters `""` (so only that key is dropped and the file loads), and an empty key inside `contract` at `contract.""`. The report carries no sentences; the app writes them in the UI language. A refusal has a `code`; a stop also has a `path` and `data` where they apply, while `invalidCore` has neither, because its report says where.

An entry whose `path` lies in a list entry or a reference also has `subject`, the values that name that part in the text that was read:

| Path lies in | `subject` |
| --- | --- |
| a rule, `contract.rules[i]` | `id` and `name`, the rule's `label` |
| a reference, `contract.references.<key>` | `id`, the key |
| a source, `sources[i]` (outside its entries) | `id` and `name` |
| a source entry, `sources[i].entries[j]` | `date` and `name` |
| a template, `templates[i]` | `id` and `name` |
| a leave day, override or note, `plan.days[i]`, `plan.overrides[i]`, `plan.notes[i]` | `date` |

Each value is in `subject` only when it is valid itself: an `id` that is a valid ID and no prototype key (`__proto__`, `constructor`, `prototype`), a `name` that is a valid text of at most 200 characters, a `date` that is a valid ISO date, kept as written. An entry whose part has no such value, or whose list entry isn't an object, has no `subject`. A reference key may contain dots, so the longest valid key that the path continues with, up to its end or a dot, is the reference. Like `data`, `subject` holds values, not sentences.

`readFile` also returns `positions`: for every kept rule, source, source entry, template, leave day, override and note, its index in the list in the text that was read. Report entries and hints use paths in that text; `textPath` in `src/engine/file/positions.ts` turns a path in the loaded file into one in the text. `positions` is never saved: `writeFile` writes only the file.

### Refused

| Code | When |
| --- | --- |
| `tooLarge` | The text is larger than 10 MB in UTF-8. Checked before parsing. |
| `notJson` | The text is not JSON. `data.line` and `data.column`, both from 1, give the first character that can't continue a JSON text, or the end of the text when it stops too early. The column counts code points, a leading byte-order mark isn't counted, and LF, CR LF and CR each end a line. `data` is left out when the scanner finds no position. |
| `unknownSchema` | The text is not a JSON object with a `schema` `"restlos/N"`, N a whole number from 1 without leading zeros. |
| `newerSchema` | N is higher than 1, the only schema `readFile` reads: the file was made with a newer version of restlos. |
| `unknownKind` | `kind` is not `"plan"`, `"ruleSet"` or `"settings"`. |
| `settingsFile` | `kind` is `"settings"`. |
| `kindMismatch` | A rule set has `plan` or `ruleSet`. |
| `invalidCore` | A required part of the file itself is missing or invalid (the Required column says which). The refusal comes with every Error reading found, each at its key; the file's own parts have `dropped: ""`. |
| `limitExceeded` | A list is longer than its limit, the plan period is longer than 36 months, or the sources of a plan give more than 50,000 days. `data.limit` names the limit: `rules`, `sources`, `templates`, `weekEntries`, `references`, `planDays`, `overrides`, `notes`, `periodMonths` or `sourceDays`. |

### Loaded with a report

| Code | Severity | Situation | What happens |
| --- | --- | --- | --- |
| `unknownField` | Error | A key the format doesn't define, including `origin` in a rule set and `validFrom`, `validUntil` or `except` on a date entry | dropped; saving writes only known keys |
| `missingValue` | Error | A required key is absent. Where exactly one of several keys is required (a rule's effect `requiredAtMost`, `requiredExactly` or `mandatory`; an entry's `date` or `match`; a range's `to` or `days`; a color's `slot` or `rgb`) and none is present, the entry stands at the object and `data.oneOf` lists the choices | what `dropped` says, see below |
| `invalidValue` | Error | A value is present but wrong: its type, range, format or order, a weekday twice in `weekdays`, `to` not after `from` in an other-plan span, `validUntil` before `validFrom`. Also an entry of a list that isn't an object (at the entry), and several keys of one choice (at the object, with `data.oneOf`) | what `dropped` says, see below; an invalid `theme` reads as `null`, an optional list that isn't a list as `[]` |
| `duplicateDate` | Error | The same date twice in `days`, `overrides` or `notes` (at `….date`) | the first valid one kept, later ones dropped without being read any further |
| `duplicateId` | Error | The same ID twice among rules, sources or templates (at `….id`) | the first kept, later ones dropped without being read any further |
| `unknownReference` | Error | A rule cites a key that `contract.references` doesn't have (`data.reference`) | the citation dropped, the rule kept |
| `textTooLong` | Error | A text over its limit (`data.limit`), in a language map at that language's key | an optional text that is only shown (a rule's `label` or `note`, an entry's `name`, `contract.name` and `description`) is dropped alone; a required one drops the part that holds it |
| `sourceTooLarge` | Error | A source with more than 2000 entries, or one of its entries with more than 400 `except` dates (`data.limit`: `entriesPerSource` or `exceptPerEntry`) | that source dropped |
| `templateTooLarge` | Error | A `typ` over 512 KB (`data.limit`: `typBytes`) | that template dropped |
| `imageDropped` | Error | A template image that fails one of the image checks of [Templates](#templates), at the image (`data.reason`: `imageBytes`, `templateImageBytes`, `key`, `type` or `svg`; `data.name`: the image's `name`) | that image dropped, the template kept |
| `unknownLocalRule` | Error | An option the holiday data doesn't define for the selected state, for example after a local rule was renamed or removed, or any option in a rule set without `state` | the option dropped |
| `personalSourceInRuleSet` | Error | An `otherPlan` or `needed` source in a rule set (`data.type`) | that source dropped |
| `invalidMinUnit` | Warning | `minUnit` present but invalid | `"1/2"` used |
| `notMultipleOfMinUnit` | Warning | A leave `take` or an override's `required` that is not a multiple of `minUnit` | kept; the engine computes it exactly |
| `partSuggested` | Warning | Partial own leave without `part` (`data.part`) | kept with a part: inside the plan period the one that frees the whole day, else the only one whose leave covers work not yet covered, else (where both free the same) the only one whose leave lies on work and not only on time without work, else `"end"` if both free the whole day, else the one the neighbouring days suggest, computed once for the whole plan without the leave of any requested day, so adjacent partial days without `part` can get other parts than one at a time would, otherwise `"end"`; outside the period always `"end"`, without a computation |
| `outsidePeriod` | Info | Leave, an override or a note outside the plan period | kept; the calendar doesn't show it |

Error means not loaded and lost when saving, Warning loaded but changed or probably wrong, Info loaded unchanged. `SEVERITY` in `src/engine/file/severity.ts` holds the same values.

Every key of an entry is checked, also after a problem, in the order the app writes them (see [Writing](#writing)), then its unknown fields in the file's order. Values that depend on a broken one are skipped, not guessed; this is the complete list:

- the fields of a `match` whose `type` is missing or unknown;
- the entries and the `plan` of a source whose `type` is missing or unknown, or that is personal in a rule set;
- the entries of a source over one of its limits (`sourceTooLarge`), which is checked before they are read;
- the `day` of a date whose `month` is invalid, and `nonLeap` unless the date it belongs to is valid;
- the order of `validFrom` and `validUntil` unless both are valid years;
- `validFrom`, `validUntil` and `except` of an entry with neither or both of `date` and `match`;
- the values of a choice (a rule's effect, an entry's `date` or `match`, a range's `to` or `days`, a color's `slot` or `rgb`) when several of its keys are present;
- `state` and `options` of a `country` that is missing or invalid;
- `options` of a plan file whose required `state` is missing or invalid;
- everything inside a `contract` or `plan` that isn't an object; without a contract, the plan's lists are checked against the `minUnit` `"1/2"`;
- the order of a work-week entry's `from` unless the previous entry's `from` is a valid date;
- `outsidePeriod` when `plan.range` is missing or invalid;
- in a refused file, the limit of 50,000 source days and the part suggestions (`partSuggested`).

What an Error drops (`dropped`) is the entry that holds the value: a rule, reference, source, source entry, template, leave day, override or note, also for a problem inside its `match` or its required texts. The exceptions:

- a problem in the shape of an image (a missing or invalid `name`, `type` or `data`, Base64 that isn't valid) drops its template;
- a problem in the `ruleSet` reference drops `ruleSet`; one in a source's `plan` or `color` drops that source;
- values that are only shown drop only themselves: an invalid or over-long `label` or `note` of a rule, a rule's `references` that isn't a list, and an invalid or over-long `name` of a source entry;
- `unknownField` drops only the key itself, and `unknownReference` and a citation that isn't a string only that citation;
- `contract.region.options` that isn't a map drops `contract.region.options`; one invalid option, and `unknownLocalRule`, drop only that option;
- an invalid `state` that isn't required (see [Region](#region)) drops `contract.region.state`;
- an invalid `theme`, `contract.references`, `contract.name` or `description` drops that key, and `contract.rules`, `sources`, `templates`, `plan.days`, `plan.overrides` or `plan.notes` that isn't a list drops that list;
- `sourceTooLarge` and `personalSourceInRuleSet` drop that source, `templateTooLarge` that template, and `imageDropped` only that image;
- a problem in a required part of the file itself drops the whole file, `""`, and refuses it ([`invalidCore`](#refused)).

An entry that is dropped, and a refused file, report their Errors, not their Warnings and Infos.

Example: a leave day `{ "date": "2027-06-01", "take": "1/4" }` without other leave around it, in a plan with `minUnit` `"1/2"`, loads with two entries, `notMultipleOfMinUnit` at `plan.days[0].take` and `partSuggested` at `plan.days[0]` with `{ "part": "end" }`.

### Checking

`checkRules(file, positions, onProgress)` runs on a loaded file and never changes it. It checks the contract rules, then each source's match entries, and gives hints:

| Code | Severity | When |
| --- | --- | --- |
| `neverApplies`, `leapYearLength`, `mixedRangeEnds` | Warning | a likely mistake in a rule or match entry, see [Day rules](day-rules-format.md#warnings) |
| `checkSkipped` | Info | added by the app when the user skips the check |

Hints are not part of the read report. Their paths are positions in the text that was read, like the paths of the read report (see `positions`), so a hint and a report entry about the same rule have the same path.

Progress: `onProgress` is called with `(0, N)` first and then once per rule or match entry. `checkCount(file)` gives N.

Steps: `checkSteps(file, positions)` gives the same hints in steps, one step per contract rule or match entry in the same order. Each step is the list of hints of its rule or entry, possibly empty, so there are N steps. `checkRules` runs on it. A caller that stops taking steps stops the check.

## Limits

| What | Limit | Exceeded |
| --- | --- | --- |
| Whole file | 10 MB (UTF-8), checked before parsing | refused (`tooLarge`) |
| Day rules / sources / templates / work-week entries / references | 1000 / 50 / 20 / 100 / 100 | refused (`limitExceeded`) |
| `days`, `overrides`, `notes` | 2000 each | refused (`limitExceeded`) |
| Entries of one source / `except` dates of one entry | 2000 / 400 | that source dropped (`sourceTooLarge`) |
| Source days after expanding all entries over the computation window | 50,000 in total | refused (`limitExceeded`) |
| Plan period | 36 months | refused (`limitExceeded`) |
| `typ` of one template | 512 KB | that template dropped (`templateTooLarge`) |
| One image / all images of a template | 1 MB / 2 MB decoded | that image dropped (`imageDropped`), the image that goes over 2 MB and every later one |
| Names, labels, reference titles and versions / descriptions, notes | 200 / 2000 characters | the text dropped, or the entry when the text is required (`textTooLong`) |
| IDs and reference keys / URLs | 200 / 2000 characters | invalid: that entry dropped (`invalidValue`), an over-long file `id` refused (`invalidCore`) |
| Settings file | 64 KiB (UTF-8), checked before parsing | refused (`tooLarge` of `readSettings`) |
| Files inside files | none: another plan is stored as entries, never embedded | |

KB and MB are binary: 1 MB is 1,048,576 bytes. Reading and checking grow at most linearly with the file; the `read:` and `check:` scenarios in `tests/perf/scenarios.ts` hold them to the "Performance" [hard rule](../../../../AGENTS.md#hard-rules). Target: the largest file within the limits reads and checks in under 2 s together in the Firefox ESR on the reference machine, an Intel Core i7-8650U. The [release checklist](../howto/release.md) measures it at each release.

## Writing

`writeFile` writes canonical JSON: two-space indentation, UTF-8 without a byte-order mark, a final line break, and keys in this order (optional keys that are absent are left out):

| Object | Key order |
| --- | --- |
| file | `schema`, `kind`, `id`, `revision`, `ruleSet`, `contract`, `sources`, `templates`, `theme`, `plan` |
| plan reference | `id`, `name`, `revision` |
| contract | `name`, `description`, `references`, `region`, `minUnit`, `week`, `rules` |
| reference | `title`, `version`, `url`, `checked` |
| region | `country`, `state`, `options` (keys sorted) |
| work-week entry | `from`, `required` (`mon` … `sun`) |
| rule | `id`, `origin`, `label`, `match`, `validFrom`, `validUntil`, the effect, `part`, `note`, `references` |
| match | `type`, then the fields in the order of [Date rules](holiday-data-format.md#date-rules) and [Match](day-rules-format.md#match) |
| source | `id`, `origin`, `name`, `type`, `color`, `visible`, `plan`, `entries` |
| entry | `date` or `match`, `validFrom`, `validUntil`, `except`, `name`, `required` or `take`, `part`; other-plan entries `date`, `name`, `from`, `to`, `kind` |
| template | `id`, `origin`, `name`, `api`, `typst`, `typ`, `images` (`name`, `type`, `data`) |
| plan | `range` (`from`, `to`), `allowance`, `days` (`date`, `take`, `part`), `overrides` (`date`, `required`, `part`), `notes` (`date`, `text`) |

When that text is larger than the [10 MB the reader accepts](#limits), `writeFile` writes the same JSON without indentation, with the final line break. A text that is larger even so is written all the same, and the reader refuses it.

Weights are written as reduced fractions (`"1/2"`, never `"0.5"`), the allowance too (`"61/2"` for 30½ days), other-plan spans with a shared denominator. `days`, `overrides` and `notes` are written sorted by date and source entries as described under [Entries](#entries), whatever the order in the model. The lists `rules`, `sources`, `entries`, `templates`, `days`, `overrides` and `notes` are always written, also when empty, and so is `theme`; `references` only when it has entries. Reading a file the app wrote gives the same file again; its report then holds only notices that still apply, such as leave outside the period.

`writeFile` writes the model as it is, except that it sorts those lists the way the reader does. Saving first raises `revision` by 1; "Save as" gives a new `id` and `revision` 1. A rule set is always written without `plan`, `ruleSet`, `origin` and `otherPlan` or `needed` sources.

## Minimal examples

The smallest files the app reads, with only the required keys, as a starting point for writing a file by hand; the app fills in the rest when it saves.

```json
{
  "schema": "restlos/1",
  "kind": "plan",
  "id": "my-plan-2027",
  "revision": 1,
  "contract": {
    "region": { "country": "DE", "state": "BY" },
    "week": [
      { "from": "2027-01-01", "required": { "mon": "1", "tue": "1", "wed": "1", "thu": "1", "fri": "1", "sat": "0", "sun": "0" } }
    ]
  },
  "plan": { "range": { "from": "2027-01", "to": "2027-12" }, "allowance": "30" }
}
```

```json
{
  "schema": "restlos/1",
  "kind": "ruleSet",
  "id": "my-rules",
  "revision": 1,
  "contract": {
    "region": { "country": "DE" },
    "week": [
      { "from": "2027-01-01", "required": { "mon": "1", "tue": "1", "wed": "1", "thu": "1", "fri": "1", "sat": "0", "sun": "0" } }
    ]
  }
}
```

Both are in `examples/minimal/`: `minimal.urlaub.json` and `minimal.regeln.json`.

## Example

The rule set `examples/rules/beispiel-gmbh.regeln.json` in a compact layout, with the description and the rule notes shortened (`…`):

```json
{
  "schema": "restlos/1",
  "kind": "ruleSet",
  "id": "9491dab8-261f-4a8e-b0d1-f92e22673b98",
  "revision": 1,
  "contract": {
    "name": { "de": "Beispiel GmbH (ohne Tarifvertrag, Stand 2026)", "en": "Beispiel GmbH (no collective agreement, as of 2026)" },
    "description": {
      "de": "Fiktives Beispiel: eine Firma ohne Tarifvertrag in einer bayerischen Gemeinde, in der Mariä Himmelfahrt ein Feiertag ist (nicht Augsburg). … Prüfe alles an deinem eigenen Arbeitsvertrag und Tarifvertrag. Es gibt keine Gewähr, dass die Regeln stimmen, vollständig oder aktuell sind.",
      "en": "A fictional example: a company without a collective agreement in a Bavarian municipality where Assumption Day is a public holiday (not Augsburg). … Check everything against your own employment contract and collective agreement. There is no guarantee that these rules are correct, complete or up to date."
    },
    "references": {
      "cms": {
        "title": "CMS: „Alle Jahre wieder“: Freistellung von der Arbeitspflicht an Weihnachten und Silvester",
        "version": { "de": "Beitrag vom 3. Dezember 2022, zuletzt geändert am 5. Juni 2026", "en": "article of 3 December 2022, last modified on 5 June 2026" },
        "url": "https://cms.law/de/deu/legal-updates/Alle-Jahre-wieder-Freistellung-von-der-Arbeitspflicht-an-Weihnachten-und-Silvester",
        "checked": "2026-10-18"
      },
      "betrvg": {
        "title": "Betriebsverfassungsgesetz (BetrVG), § 87 Abs. 1 Nr. 5",
        "version": {
          "de": "in der Fassung der Bekanntmachung vom 25. September 2001, zuletzt geändert durch Art. 1 des Gesetzes vom 19. Juli 2024 (BGBl. 2024 I Nr. 248)",
          "en": "as published on 25 September 2001, last amended by Art. 1 of the Act of 19 July 2024 (BGBl. 2024 I No. 248)"
        },
        "url": "https://www.gesetze-im-internet.de/betrvg/__87.html",
        "checked": "2026-10-18"
      }
    },
    "region": { "country": "DE", "state": "BY", "options": { "assumption": true, "augsburg": false } },
    "minUnit": "1/2",
    "week": [ { "from": "2026-01-01", "required": { "mon": "1", "tue": "1", "wed": "1", "thu": "1", "fri": "1", "sat": "0", "sun": "0" } } ],
    "rules": [
      { "id": "christmas-eve", "label": { "de": "Heiligabend: nachmittags frei", "en": "Christmas Eve: afternoon off" },
        "match": { "type": "fixed", "month": 12, "day": 24 }, "requiredAtMost": "1/2", "part": "end",
        "note": { "de": "In dieser fiktiven Firma gibt es am 24. Dezember den Nachmittag frei. …", "en": "In this fictional company the afternoon of 24 December is off. …" },
        "references": ["cms"] },
      { "id": "new-years-eve", "label": { "de": "Silvester: nachmittags frei", "en": "New Year's Eve: afternoon off" },
        "match": { "type": "fixed", "month": 12, "day": 31 }, "requiredAtMost": "1/2", "part": "end",
        "note": { "de": "In dieser fiktiven Firma gibt es am 31. Dezember den Nachmittag frei. …", "en": "In this fictional company the afternoon of 31 December is off. …" },
        "references": ["cms"] },
      { "id": "company-closure", "label": { "de": "Betriebsruhe 27. bis 30. Dezember", "en": "Company closure 27 to 30 December" },
        "match": { "type": "range", "from": { "type": "fixed", "month": 12, "day": 27 }, "to": { "type": "fixed", "month": 12, "day": 30 },
                   "weekdays": ["mon", "tue", "wed", "thu", "fri"] },
        "mandatory": "1",
        "note": { "de": "Pflichturlaub: Die Tage von Montag bis Freitag kosten Urlaub. …", "en": "Mandatory leave: the days from Monday to Friday cost leave. …" },
        "references": ["betrvg"] }
    ]
  },
  "sources": [],
  "templates": [],
  "theme": null
}
```

More examples: the seven rule sets in `examples/rules/` and the three plan files in `examples/plans/`; `muster-ag-2027.urlaub.json` and `muster-ag-2028.urlaub.json` together use every source type a plan may hold.
