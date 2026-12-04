<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# About

The build collects restlos's version, its source repository, its licence, the data status of the holiday rules, the logo and the licence of every bundled component into one data block. The help dialog's About page shows it. This page holds the About page, the data block, the list of components and the checks that keep the list true to the bundles.

## The page

`src/ui/about/AboutPage.svelte` shows the About data as a page of the [help dialog](help.md#the-dialog), beside the Contents page and the topics. The page names the source repository and links the source of each `MPL-2.0` component. It holds the licence text of every bundled component, with its `NOTICE` text where it has one.

- **Way in:** the Contents page ends, after its quadrants, with the level-3 heading "Über restlos" (`about.title`, "About restlos") and a list with one link, "Version, Feiertagsdaten und Lizenzen" (`about.link`, "Version, holiday data and licenses"). The link is numbered after the topics' links, as [The dialog](help.md#the-dialog) numbers links for "Zurück".
- **Page kind:** `{ kind: "about" }` of `HelpPage` in `src/ui/help/history.ts`. `viewOf` in `src/ui/help/view.ts` shows it from the About data, whatever the help data.
- **Focus and history:** as for a topic. The title takes the focus when the page opens. "Zurück" returns to the Contents page at its scroll position and focuses the About link. "Inhalt" shows. The page doesn't count as the last topic shown, so "Weiterlesen" keeps its topic.
- **Missing data:** without the About data ([Reading](#reading)), the dialog shows `help.missing`, as for a missing topic ([The dialog](help.md#the-dialog)).

The page's parts, in order:

1. The title "Über restlos" (`about.title`), an `<h2 tabindex="-1">`.
2. The logo.
3. The subtitle (`app.subtitle`).
4. "Version {version}" (`about.version`).
5. One line per entry of `holidays`: "Feiertage in {country}: Quellen geprüft am {date}" (`about.holidays`, "Holidays in {country}: sources checked on {date}"). When `first` and `last` differ: "Feiertage in {country}: Quellen geprüft zwischen dem {first} und dem {last}" (`about.holidaysRange`, "Holidays in {country}: sources checked between {first} and {last}"). {country} is the text of `nameKey`. The dates are in the long date form without the weekday (`longNoWeekday` of `formatDate`).
6. "Neuere Feiertagsdaten kommen mit einer neuen Version von restlos." (`about.newerData`, "Newer holiday data comes with a new version of restlos.")
7. "Quellcode und neue Versionen:" (`about.source`, "Source code and new versions:") with a link to `repository`.
8. "Fehler melden:" (`about.report`, "Report a bug:") with a link to `repository` followed by `/issues/new/choose`, GitHub's chooser of the issue forms. Blank issues are off in `.github/ISSUE_TEMPLATE/config.yml`, so it offers the issue forms, among them the bug report, and the link for reporting a vulnerability.
9. The level-3 heading "Lizenz" (`about.licenceHeading`, "License").
10. `about.licence`: restlos is free software under the EUPL 1.2 and comes without any warranty.
11. "© 2026 Die Autorinnen und Autoren von restlos-urlaubsplaner" (`about.copyright`, "© 2026 The restlos-urlaubsplaner authors").
12. The text of `licence` in a `<details>`, with the summary "Lizenztext der EUPL 1.2 (Englisch)" (`about.euplText`, "License text of the EUPL 1.2").
13. `about.euplLanguages`: the EUPL is equally valid in every official language of the EU, with a link to `https://interoperable-europe.ec.europa.eu/collection/eupl/eupl-text-eupl-12`.
14. `about.passOn`: the file may be passed on, and the licence notices on the page belong with it.
15. A list of the licences of what restlos ships besides its code (`LICENCES` in `AboutPage.svelte`), each a label and a link named after the licence:

    | Label | Link | URL |
    | --- | --- | --- |
    | `about.helpTexts` ("Hilfetexte:", "Help texts:") | CC BY 4.0 | `https://creativecommons.org/licenses/by/4.0/` |
    | `about.examples` ("Vorlagen, Beispiele und Regelwerke von restlos:", "Templates, examples and rule sets from restlos:") | MIT-0 | `https://spdx.org/licenses/MIT-0.html` |
    | `about.artwork` ("Logo und App-Symbol von restlos:", "restlos's logo and app icon:") | CC BY-SA 4.0 | `https://creativecommons.org/licenses/by-sa/4.0/` |
    | `about.wordmark` ("Schriftzug des Logos, gezeichnet aus der Schrift Lexend:", "The logo's wordmark, drawn from the Lexend typeface:") | SIL Open Font License 1.1 | `https://openfontlicense.org/` |

16. The level-3 heading "Enthaltene Software" (`about.software`, "Included software").
17. Per entry of `components`, in its order:
    - the level-4 heading "{name} {version}" (`about.component`);
    - "Lizenz:" (`about.componentLicence`, "License:") with `licence` as written, in a `<span lang="en">`;
    - for an entry with `source`, "Quellcode:" (`about.componentSource`, "Source code:") with a link to it. The link leads to the component's repository, where the tag of the version shown holds the source of what is bundled;
    - `text` in a `<details>`, with the summary "Lizenztext von {name} (Englisch)" (`about.licenceTextOf`, "License text of {name}").

The parts' rules:

- **Logo:** an `<img alt="">` with a `data:` URL of `logo`. `logoUrl` in `src/ui/about/logo.ts` puts the page's computed `color` into the wordmark's `fill="currentColor"` and throws when the SVG doesn't hold that fill exactly once. The image is `min(12rem, 60%)` wide and keeps its aspect ratio. It shows once the colour is read.
- **Logo colour:** the page reads the colour again when the app's `mode` or `scheme` setting changes, also from another tab, and on a `change` of the media queries `(prefers-color-scheme: dark)` and `(forced-colors: active)`.
- **Licence texts:** each `<details>` is closed when the page opens. The text is a `<pre lang="en">` in the body font, with `white-space: pre-wrap` and `overflow-wrap: anywhere`, so it keeps its line breaks and indents and never scrolls sideways.
- **Links:** as the help's external links ([Rendering](help.md#rendering)): `target="_blank"`, `rel="noopener noreferrer"`, the link's text, a space and a `<span>` with `help.externalNote`. A link to a URL shows the URL without `https://`; a licence link shows the licence's name.
- **Wrapping:** headings, paragraphs, list items, links and summaries wrap anywhere (`overflow-wrap: anywhere`), so a name such as `@formatjs/icu-messageformat-parser` fits at 320 px.

## The data block

- **Element:** one `<script type="application/json" id="about">` before `</body>`, which doesn't execute (`ABOUT_BLOCK_ID` in `scripts/build/about/plugin.ts`). The CSP hashes skip it.
- **Writing:** the plugin `aboutBlock` in `scripts/build/about/plugin.ts` writes the JSON compactly through `insertDataBlock` in `scripts/build/html.ts`, which escapes every `<`, so no text can end the element. It runs in the app's build, on the dev server and in the gallery's build.
- **Collecting:** `collectAbout` in `scripts/build/about/collect.ts` reads the data from the repository and `node_modules/`. The shape is `AboutData` in `src/ui/about/types.ts`.
- **Size report:** every build, the app's and the gallery's, logs the block's size, as `About data block: <n> KB`.

The block's fields:

| Field | Content | Source |
| --- | --- | --- |
| `version` | restlos's version | `version` in `package.json` |
| `repository` | the HTTPS URL of restlos's source repository | `repository` in `package.json`, normalised as under [Components](#components) |
| `holidays` | per holiday data file, in file name order: `country`, `nameKey`, and the oldest (`first`) and the newest (`last`) `checked` date of its sources, as ISO dates | the files in `src/data/holidays/` |
| `licence` | restlos's licence: `id` `EUPL-1.2` and `text` | `LICENSES/EUPL-1.2.txt` |
| `components` | one entry per component of the list, in its order, then Lucide | [Components](#components) |
| `logo` | the SVG text of the logo, unchanged | `src/ui/brand/restlos-logo.svg` |

A component's entry has `name`, `version`, `licence` (the SPDX expression as the component states it) and `text` (the licence text). An `MPL-2.0` entry also has `source`, the HTTPS URL of the component's source.

## Components

- **The list:** `PACKAGES` in `scripts/build/about/components.ts` names each bundled npm package with its bundle, `page` or `worker`, in the order the entries appear:

  | Package | Bundle |
  | --- | --- |
  | `@formatjs/fast-memoize` | page |
  | `@formatjs/icu-messageformat-parser` | page |
  | `@formatjs/icu-skeleton-parser` | page |
  | `clsx` | page |
  | `ical.js` | worker |
  | `intl-messageformat` | page |
  | `svelte` | page |

- **Bundled:** a package counts as bundled in a bundle exactly when one of its files is among the module IDs of that bundle's chunks. The package of a module ID is the path part after its last `node_modules/`, with its scope where it has one (`packageOf` in `scripts/build/about/collect.ts`).
- **A package's entry:** `name` and `version` from `node_modules/<name>/package.json`, `licence` from its `license` field. `text` is the text of the package's one licence file: a file in the package's folder named `LICENSE` or `LICENCE`, in any case, with an optional `.md` or `.txt`. A `NOTICE` file beside it, with the same endings, follows the licence text after a blank line.
- **Lucide's entry:** `LUCIDE` in `scripts/build/about/components.ts`, after the packages: `Lucide`, version `1.60.0`, licence `ISC AND MIT`, and the text of `src/ui/icons/LICENSE.txt`, lucide-static 1.60.0's `LICENSE` file, copied unchanged.
- **Known licences:** `KNOWN_LICENCES` in `scripts/build/about/components.ts`: `MIT`, `ISC`, `BSD-3-Clause` and `MPL-2.0`.
- **Source URL:** an `MPL-2.0` package's `source` comes from the `repository` field of its `package.json`, a string or an object with `url`. `sourceUrl` in `scripts/build/about/collect.ts` drops a leading `git+`, a trailing `/` and a trailing `.git`, and reads `git://` and `ssh://git@` as `https://`. Any other form, such as `github:owner/name`, or a host followed by a colon that doesn't start a port number, as in `ssh://git@github.com:owner/name.git`, gives no URL.

## Checks

- **Bundles:** the app's build fails when the packages of the page's chunks aren't exactly the list's `page` packages, or those of the worker's chunk aren't exactly its `worker` packages (`bundleProblems` in `scripts/build/about/plugin.ts`). It also fails when a bundled module's package lies in a nested `node_modules` folder, such as `node_modules/intl-messageformat/node_modules/@formatjs/fast-memoize`, because the collector reads only the copy in `node_modules/<name>`. The message names each package and its bundle, the path of a nested copy, and says to add a newly bundled package to `PACKAGES` after checking its licence, to remove one no longer bundled, or to make the build bundle the top-level copy of a nested package. The worker's plugin, `engineWorker` in `scripts/build/vite-restlos.ts`, passes its chunk's module IDs on for this. The build fails when they are missing. The gallery's build and the dev server don't run this check.
- **Notice of `ical.js`:** the worker's build fails when its code no longer holds a `/*!` comment that starts with `ical.js` and names the Mozilla Public License, v. 2.0 (`hasIcalNotice` in `scripts/build/about/plugin.ts`). The comment sits in `src/import/ical/read.ts` ([Licensing](licensing.md)).
- **Collector:** the build fails when a package's licence isn't known, when its folder has no licence file or more than one, when an `MPL-2.0` package names no source repository, when `package.json` has no version or no HTTPS repository URL, and when a holiday data file lacks its `country`, its `nameKey`, or at least one source, each with a `checked` date. The messages name the package or the file.
- **Dev server:** an error of the collector shows in the dev server's error overlay.

## Reading

- **Reader:** `aboutData` in `src/ui/about/data.ts` parses the block on its first call and keeps the result, also when it is `undefined`.
- **Guard:** `isAboutData` in the same file takes only data of the block's shape: every field of `AboutData` with its type, `source` optional, the dates of `holidays` as `YYYY-MM-DD`, and a `logo` that holds `fill="currentColor"` exactly once, so a bad logo gives the missing view instead of an error from `logoUrl`.
- **Failure:** a missing block, a block that isn't JSON and JSON that isn't the About data give `undefined` and log one error that names the block, with an `Error` after the message.
