<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# About restlos and the licences: design

Branch `wp-about` from `wp-bundled-rule-sets` at `aa03c55`. Issues: 0060 (logo and icon), 0076 (licence notices of svelte and intl-messageformat in the built HTML); new: 0141 (the logo on the start screen, `waiting`). Spec: "Architecture, technology and tests" (the paragraph "Licenses in the build" and the About / Licenses page), "Built-in help" (the chapter About/Licenses), "Controls, icons and fonts" (the icons' licence notice), "License compliance with REUSE" (the bundled npm packages on the About page), "Releases and updates" (the version and the data status of the holiday rules on the About page).

## Base

`wp-bundled-rule-sets` is handed off and waits for the maintainer. It sits on `wp-tooling` at `dadb96c`, which isn't handed off: its Plan 2 (`tooling-nixos`, the dev shell on NixOS 26.11, issues 0021, 0022 and 0106) starts with the NixOS release on 3 December 2026 and must land before CI fails on 16 December 2026.

- **The pause:** on or after 2026-12-03 this package pauses for `tooling-nixos` at the end of a task, with every task's work committed. `tooling-nixos` is a branch of `wp-tooling`; nothing of this package goes onto it.
- **The rebase** after `wp-tooling`'s hand-off: `git rebase --rebase-merges --update-refs --onto wp-tooling dadb96c <newest branch>`, where `<newest branch>` is an open plan branch of this package if there is one, else `wp-about`. `--update-refs` moves `wp-bundled-rule-sets` and `wp-about` with it. Then `npm run check` in the new dev shell. After the maintainer's merges, onto `main` as `docs/dev/en/howto/work-packages.md` says.

## Intent

The built HTML is the copy of restlos that people download and pass on. It bundles the code of seven npm packages and the Lucide icons, but carries the notice of only one of them, `ical.js`. MIT, BSD-3-Clause and ISC ask for the copyright and the licence text in every copy, MPL-2.0 asks to say where the source is, and the EUPL 1.2 of restlos asks a redistributor to keep its notices and to name where the source is. Nobody can see today which version they have or how current the holiday data is, and a user who wonders whether to trust a holiday needs both.

The logo and the icon are designed and fixed (issue 0060), but they are not in the repository. The About page is the first place in the app where they appear, and the icon becomes the page's favicon.

## Goals

- The help's Contents page leads to "Über restlos" ("About restlos"): the logo, the subtitle, the version, the data status of the holiday rules, the source repository, the licence of restlos with its text, the licences of the help texts, the templates and examples and the artwork, and every bundled component with its version, licence and full licence text, and for `ical.js` where its source is.
- The build collects the licence texts from the packages' own files into a JSON data block. It fails when a bundled package isn't on the list of components or a listed one isn't bundled, when a package has no licence file or a licence outside a known set, and when the worker's bundle loses the notice of `ical.js`.
- The SVGs of the icon and the logo, their light and dark variants and the generator script are in the repository, with the four generator fixes of issue 0060, the artwork licence CC-BY-SA-4.0 and its line in `AGENTS.md`.
- The built HTML and the dev server's page have the icon as their favicon.
- The spec's parts above move into reference.

## Non-goals

- The landing page, the documentation header and the manifest icons: they come with the GitHub Pages version. Issue 0060 stays open for them.
- The logo in the README: it waits with the README's screenshot and download link, which the spec's "Files in the repository" plans for version 1. The light and dark variants are made now, so that the README can use them.
- The logo on the start screen: issue 0141 (the logo on the start screen) asks the maintainer, because the places of the logo are a part of its design.
- The SPDX bill of materials and the `release` workflow: they come with the release package.
- Translated licence texts: the components' licences exist only in English. The EUPL 1.2 is equally valid in every official language of the EU (its Article 13); the page carries its English text and links to the official page with all language versions. The texts around them are in both languages.

## Anti-goals

- A list of components that someone keeps by hand without a check: it would drift from what the build bundles, and the page would then claim a compliance it doesn't have.
- Licence texts or the logo rendered as markup: every text is rendered as text, never through `{@html}`.
- A page that costs much of the size budget: the logo is stored once, and each licence text once.
- Anything that loads: the repository's link and `ical.js`'s source link are plain links that the browser opens in a new tab.

## Constraints

- `AGENTS.md`: UI texts through the catalogs in both languages (`ui-texts` how-to), no `{@html}` with data, no network at runtime, the CSP unchanged, sizes in rem, Firefox ESR, no new package, REUSE headers, reference before code, the work-package steps.
- **CSP:** `img-src data: blob:` already allows an SVG favicon and an `<img>` from a `data:` URL; no directive changes.
- **Size budget:** the page is at about 2019 KB of 2560 KB. Issue 0119 (the help takes over a quarter of the size budget) asks for a decision at 90 %, 2304 KB. This package adds about 70 KB: the licence texts about 40 KB (MPL-2.0 16.7 KB, EUPL-1.2 13.8 KB, the others about 1–2 KB each), the logo about 20 KB once its numbers are rounded, the favicon about 6 KB.
- **The Lucide licence:** the icons came from lucide-static 1.60.0 (`npm pack`, not installed). Its `LICENSE` file comes from the same tarball, from the npm cache (`npm pack lucide-static@1.60.0 --offline`) or else from the registry; it is copied, never installed.
- **The Lexend font** is read only by the generator, from `nixpkgs#lexend` (`nix build --no-link --print-out-paths --inputs-from . nixpkgs#lexend`, run as a command of its own). It doesn't enter the dev shell or the repository, so no check can rerun the generator.
- **Gallery baselines are the maintainer's:** new or changed images go into a `waiting` issue in the form of issue 0130 (approve the gallery images with the note mark and the detail's buttons).
- **SVG comments in the page:** the SVGs carry their SPDX header as a comment. The logo reaches the page only inside the `about` block, where `insertDataBlock` writes every `<` as `\u003c`, and the favicon only percent-encoded in an attribute, so no `<!--` lands in a script.

## Approaches

**Where the page lives:**

1. **A page of the help dialog** (chosen). The Contents page ends with a section that links to it. The page sits beside the Contents page and the topics in the dialog's history, so "Zurück" and "Inhalt" work as they do now. The help can already be reached from the start screen, both toolbars and the key `?`, and the spec plans About/Licenses as a chapter of the help.
2. **A dialog of its own,** with entries in the File menu, the More menu (for a plan and for a rule set) and on the start screen. Four menus change, with their e2e tests, for a page that is opened rarely. It adds a second way to reach information that belongs with the help.
3. **A Markdown help topic** with placeholders for the build's data. The version, the data status and the licence texts are build data, not prose: new placeholder kinds would go through the converter, the twin check and later the website, for one page, and the licences would stand in English inside a German page's Markdown.

**Where the list of components comes from:**

1. **A list in the build plus a check against the bundles** (chosen). The dev server, the tests and the build read the same list, in the same order. The build compares it with the packages of the page's and the worker's bundles and fails on any difference.
2. **Only from the bundles' module IDs.** The dev server has no bundle, so its About page would differ from the build's, and the order would follow the bundler.
3. **A `/*! … */` notice per package in the code that imports it** (issue 0076's first option). The notices would be invisible to users and would have to be written by hand from each licence file.

**How the logo shows:**

1. **An `<img>` with a `data:` URL** (chosen). The page makes the URL from the one logo text, replacing `currentColor` with the page's resolved text colour. One copy of the logo, and the wordmark follows the mode as it would inline.
2. **Inline SVG elements through a parser,** as the icons are rendered. `parseIcon` takes only Lucide's stroked shapes; the logo has groups, clip paths, transforms and fills, so the parser and `Icon.svelte` would need a second, larger grammar.
3. **The light and the dark variant as two images.** Twice the size, and the variants' fixed wordmark colours wouldn't follow the high-contrast and colour vision schemes that come later.

## Flow

```mermaid
flowchart TD
  E[Any way into the help: start screen, toolbars, More menu, key ?] --> C[Contents page]
  C -->|link in the last section| A[About page]
  A -->|Zurück| C2[Contents page, the focus on the About link]
  A -->|Inhalt| C3[Contents page]
  A -->|repository or source link| T[New browser tab; the help stays open]
  A -->|summary of a licence text| D[The text opens below its heading]
  A -->|Schließen or Escape| X[Help closes; the focus goes back to its opener]
```

What the page shows, at 375 px:

```text
Hilfe
Über restlos                                   (level-2 title, takes the focus)
[logo: six month pages, the ship, "restlos"]
Urlaub rund um Feiertage und Brückentage planen
Version 0.0.0
Feiertage in Deutschland: Quellen zuletzt geprüft am 18. Oktober 2026
Quellcode: github.com/errariumde/restlos-urlaubsplaner (Webseite, öffnet einen neuen Tab)

Lizenz                                         (level 3)
restlos ist freie Software unter der EUPL 1.2, ohne Gewährleistung.
▸ Lizenztext der EUPL 1.2
Hilfetexte: CC BY 4.0. Vorlagen, Beispiele und Regelwerke von restlos: MIT-0.
Logo und Symbol: CC BY-SA 4.0; der Schriftzug ist aus der Schrift Lexend
gezeichnet (SIL Open Font License 1.1).

Enthaltene Software                            (level 3)
@formatjs/fast-memoize 3.1.7                   (level 4)
Lizenz: MIT
▸ Lizenztext von @formatjs/fast-memoize
…
ical.js 2.2.1
Lizenz: MPL-2.0
Quellcode: github.com/kewisch/ical.js (Webseite, öffnet einen neuen Tab)
▸ Lizenztext von ical.js
…
Lucide 1.60.0
Lizenz: ISC AND MIT
▸ Lizenztext von Lucide
```

## Design

### The brand files

- **Where:** `src/ui/brand/` holds `restlos-icon.svg`, `restlos-logo.svg` (the wordmark in `currentColor`), `restlos-logo-light.svg` and `restlos-logo-dark.svg`. The build reads the first two: the icon for the favicon, the logo for the `about` block. No module of the app imports an SVG of this folder. The landing page and the README take them later from the same folder.
- **The generator** moves to `scripts/make-brand.js` (plain Node, ESM like the other scripts, passing ESLint), run as `npm run brand -- <path to Lexend-Medium.ttf>`, and writes the four files into `src/ui/brand/`. The design stays as it is; only the four fixes of issue 0060 change the output:
  1. **Clip-path IDs per file:** `restlos-icon-c1`, `restlos-logo-c1` and so on, so that files inlined on one page don't collide.
  2. **SPDX header in each SVG:** a comment before `<svg>` with `SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors` and `SPDX-License-Identifier: CC-BY-SA-4.0`.
  3. **Light and dark variants with fixed colours:** the wordmark in the ink `#16324f` on light, in the paper `#f7f7f4` on dark.
  4. **Coordinates rounded to two decimals,** written without trailing zeros, so `29.650000000000002` becomes `29.65` and `3.800` becomes `3.8`.
- **Testable without the font:** the number rounding, the ID prefixes and the writing of the SVG files are functions of their own, which a unit test imports; only the script's entry reads the font.
- **The first run** reproduces the maintainer's files from `.superpowers/sdd/logo-inbox/` (untracked, outside the repository's text): apart from the four fixes, the drawing must not change. A side-by-side render of the old and new files in a headless browser checks it, and the plan's review compares them by eye.
- **Licences:** `reuse download CC-BY-SA-4.0` adds the text. The script carries EUPL-1.2. The licensing rule in `AGENTS.md` gets one line: artwork (the logo and the icon) is CC-BY-SA-4.0. `licensing.md` gets the row, with the Lexend credit, and says that the wordmark is drawn from Lexend's outlines, so no font file ships.
- **`logo-inbox/`** stays where it is. It isn't part of the repository and only the maintainer removes it.

### The favicon

- A plugin in `scripts/build/vite-restlos.ts` adds `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,…">` to the page's `<head>`, with the icon's text percent-encoded, in the app's build and on the dev server. The gallery doesn't need it.
- Firefox and Chromium show SVG favicons, including on `file://`. WebKit shows none and keeps its default, which is acceptable.
- An e2e test checks the link and that loading the page reports no CSP violation.

### The data block

A plugin in `scripts/build/about/` writes one JSON data block that doesn't execute, with the id `about`, through `insertDataBlock`, in the app's build, on the dev server and in the gallery's build. It holds:

- **`version`:** `version` of `package.json`.
- **`repository`:** the HTTPS URL of the source repository, from a new `repository` field in `package.json` (`https://github.com/errariumde/restlos-urlaubsplaner`, as `SECURITY.md` names it).
- **`holidays`:** per country data file in `src/data/holidays/`, its `country`, its `nameKey`, and the oldest and the newest `checked` date of its sources.
- **`licence`:** restlos's own, `EUPL-1.2`, with the text of `LICENSES/EUPL-1.2.txt`.
- **`components`:** one entry per component of the list below, in its order, each with a display name, the version, the SPDX expression, the licence text and, where needed, the source URL.
- **`logo`:** the text of `restlos-logo.svg`.

**The list of components** is a constant beside the plugin, in this order: `@formatjs/fast-memoize`, `@formatjs/icu-messageformat-parser`, `@formatjs/icu-skeleton-parser`, `clsx`, `ical.js`, `intl-messageformat` and `svelte`, each marked as bundled in the page or in the worker, and then Lucide, from a file in the repository. Measured on 2026-12-02 with in-memory builds: the page chunk's module IDs hold the six packages other than `ical.js`, and the worker's only `ical.js`. Svelte's runtime imports `esm-env`, but its constants are folded in and none of its modules is among the chunk's module IDs; a package counts as bundled exactly when it is among them.

- **A package's entry:** its name and version from its `package.json` in `node_modules/`, its `license` field, and the text of its licence file: exactly one file in the package's folder whose name, ignoring case, is `LICENSE` or `LICENCE` with an optional `.md` or `.txt`. A `NOTICE` file beside it, with the same endings, is added after the licence text.
- **Lucide's entry:** version 1.60.0, `ISC AND MIT`, the text of `src/ui/icons/LICENSE.txt` (lucide-static 1.60.0's `LICENSE`, copied unchanged). REUSE treats files named `LICENSE*` as licence files and doesn't ask for a header.
- **Known licences:** `MIT`, `ISC`, `BSD-3-Clause`, `MPL-2.0`. A package with another one fails the build, and the message says to check what the licence asks of a single-file app and then add it. An `MPL-2.0` package needs a `repository` URL in its `package.json`, which becomes the entry's source URL, normalised to `https://…` without `git+` and `.git`.
- **The check against the bundles,** in the app's build only: the packages under `node_modules/` among the page chunk's module IDs must be exactly the list's page packages, and those of the worker's chunk exactly its worker packages. Any difference fails the build and names each package and the bundle. The worker's plugin passes its module IDs on for this.
- **The notice of `ical.js`:** the worker's build fails when its code no longer holds the `/*!` comment with the MPL-2.0 notice of `src/import/ical/read.ts`. The comment stays: the notice belongs in the code that carries `ical.js`, and the About page names it for people.
- **Errors** fail the build, and on the dev server show in the error overlay, as the help's do.
- **Size report:** the build logs the block's size, as for the help's blocks.
- **Reading:** `src/ui/about/data.ts` parses the block on its first call and keeps the result. A type guard takes only what the page shows. A missing or malformed block gives `undefined` and logs one error, as `src/ui/help/data.ts` does.

### The About page

- **A page of the help dialog:** `HelpPage` gets the kind `about`, and `HelpView` gets the kind `about` with the block's data. Without the data, the page shows `help.missing`, as for a missing topic, with "Zurück" and "Inhalt" hidden and the focus on "Schließen". A new component, `src/ui/about/AboutPage.svelte`, renders it.
- **The way in:** the Contents page ends, after the quadrants, with a level-3 heading "Über restlos" ("About restlos") and a list with one link, "Version, Feiertagsdaten und Lizenzen" ("Version, holiday data and licences"). It is numbered for "Zurück" as the other links are. The page doesn't count as the last topic shown, so "Weiterlesen" stays as it was.
- **Focus and history:** as for a topic: the title `<h2 tabindex="-1">` takes the focus when the page opens; "Zurück" from it restores the Contents page's scroll position and focuses the About link.
- **The title:** "Über restlos" ("About restlos").
- **The logo:** an `<img alt="">`, decorative, since the title names the page. Its `data:` URL comes from the block's `logo` with `currentColor` replaced by the computed `color` of the page's text, so the wordmark has the text's colour in every mode and scheme. It is at most 20rem wide and keeps its aspect ratio. The URL is made when the page mounts and again when the app's mode setting, `prefers-color-scheme` or `forced-colors` changes while the page shows; the colour schemes that come later add their own trigger.
- **The facts,** each a paragraph: the subtitle `app.subtitle`; "Version {version}"; per country "Feiertage in {country}: Quellen zuletzt geprüft am {date}", or, when the dates differ, "… Quellen geprüft zwischen dem {first} und dem {last}", in the long date form without the weekday (`longNoWeekday` of `formatDate`); "Quellcode: " with the repository link.
- **"Lizenz"** ("Licence", level 3): one sentence that restlos is free software under the EUPL 1.2 and comes without warranty, as the licence says; the EUPL text in a `<details>`; the licences of the help texts (CC BY 4.0), the templates, examples and rule sets from restlos (MIT-0) and the logo and icon (CC BY-SA 4.0), with the Lexend credit (SIL Open Font License 1.1).
- **"Enthaltene Software"** ("Included software", level 3): one level-4 heading per component, "{name} {version}"; the line "Lizenz: {licence}" ("Licence: {licence}") with the SPDX expression as written, such as `ISC AND MIT` for Lucide, whose licence text says which icons are MIT; for an entry with a source URL, the line "Quellcode: " with the link; then its text in a `<details>`. No separator such as "·", which screen readers read aloud.
- **Narrow screens:** headings, links and licence lines wrap anywhere (`overflow-wrap: anywhere`), so a name such as `@formatjs/icu-messageformat-parser` fits at 320 px.
- **Licence texts:** a native `<details>` with a `<summary>` "Lizenztext von {name}" ("Licence text of {name}") and the text in a `<pre>` with `white-space: pre-wrap` and `overflow-wrap: anywhere`, so nothing scrolls sideways on a phone. `lang="en"` on each text. All are closed when the page opens.
- **Links:** as the help's external links, `target="_blank"`, `rel="noopener noreferrer"`, with `help.externalNote` after the text. The link text is the URL without `https://`.
- **Texts:** the exact wording is written with the `ui-texts` how-to; the wording in this design is the intent.

### Docs

- **Reference:** a new page `docs/dev/en/reference/about.md` describes the page, the data block, the list of components and the checks. `help.md` gets the page kind, the Contents page's last section and the change under "Planned" (the About page is built, as a page of the dialog, not a topic). `licensing.md` gets the artwork row and a section on the notices in the built HTML. `architecture.md` names the `about` block and the favicon under "Single-file build". `controls.md` points the icons' licences to the About page as well. `releases.md` says that the About page shows the version and the data status.
- **The spec's parts move** as `docs/dev/en/howto/docs.md` says, each with its status line and issue 0055's row: "Licenses in the build" to `about.md` and `licensing.md`; the About/Licenses chapter of "Built-in help" and the icons' notice of "Controls, icons and fonts" as built; the bundled-packages bullet of "License compliance with REUSE"; the version and data status line of "Releases and updates".
- **Explanation:** the reasons of the three approaches go to `help-choices.md` (a page of the dialog, not a topic or a dialog of its own) and to `architecture-choices.md` (the list with its check, the logo as an image).
- **How-tos:** `release.md` adds "check the About page: version and data status". `holiday-data.md` notes that the data status on the About page comes from the sources' `checked` dates.
- **`AGENTS.md`:** the artwork line.
- **No user page:** the About page is itself part of the help, and the website's About comes with the website.

### Checks and tests

- Unit tests for the collector against the real `node_modules/` (every entry has a version, a known licence and a text; the MPL entry has its source), for the data status of the holiday files, for the bundle check with made-up module IDs (a missing and an extra package), for the block's guard, and for the generator's number rounding and ID prefixes.
- DOM tests of the page (the facts, the date range form, the `<details>`, `help.missing` without data) and of the Contents page's link with "Zurück".
- e2e in the three browsers: open the help, follow the link, the title has the focus, open a licence text, "Zurück" focuses the link; axe on the page at 320 and 1280 px in light and dark, and once with forced colours; the logo's wordmark colour after a mode switch; the favicon link and no CSP violation.
- A gallery section for the About page; its images go into a `waiting` issue.
- A UX review by a fresh agent before the UI task, and a click-through in headless Chromium and Firefox after it, as for every new UI.

## Plans

1. **`about-brand`:** the generator with the four fixes, the four SVGs, the CC-BY-SA-4.0 text, `REUSE.toml`, the `AGENTS.md` line, `licensing.md`'s artwork row, the favicon plugin with its e2e test, `architecture.md` on the favicon; issue 0060 updated.
2. **`about-data`:** `repository` in `package.json`, the Lucide licence file, the list of components, the collector with its checks, the `ical.js` notice check, the `about` block in the build, the dev server and the gallery, `src/ui/about/data.ts`, the unit tests; `about.md` on the block and the checks, `licensing.md` on the notices, `architecture.md` on the block. No UI change.
3. **`about-page`:** the page kind, `AboutPage.svelte`, the Contents section, the UI texts, the gallery section with its `waiting` issue, the DOM and e2e tests, the UX review and the click-through; `about.md` on the page, `help.md`, `controls.md`, `releases.md`, the explanations, the spec's moves with issue 0055, the how-tos; issue 0076 closed.

## Calls

- **The base is `wp-bundled-rule-sets` at `aa03c55`,** the newest package that waits for the maintainer, with the rebase above; this package needs nothing of `tooling-nixos`.
- **The About page is a page of the help dialog,** reached from the Contents page's last section, for the reasons under "Approaches". No menu changes.
- **The list of components is a constant with a check against both bundles,** for the reasons under "Approaches"; the spec's "collected automatically" holds for the texts, and the check holds the list to what is bundled.
- **Known licences are the four the list has now.** A new licence needs a look at what it asks of a single-file app, and a new package waits for the maintainer anyway.
- **The full texts of the EUPL 1.2 and of each component's licence, and only links for CC BY 4.0, CC BY-SA 4.0, MIT-0 and the OFL:** MIT, BSD-3-Clause, ISC and MPL-2.0 ask for their text in the copy, and the EUPL text helps whoever passes the file on. CC BY 4.0 and CC BY-SA 4.0 accept a link to the licence, MIT-0 asks for nothing, and the OFL covers the font software, which doesn't ship: only outlines drawn from it do. The links are plain links: `https://creativecommons.org/licenses/by/4.0/`, `https://creativecommons.org/licenses/by-sa/4.0/`, `https://spdx.org/licenses/MIT-0.html` and `https://openfontlicense.org/`.
- **The data status is the range of the sources' `checked` dates,** one date when they agree: the newest date alone would claim more than was checked, and the oldest alone would hide a recent check.
- **The `/*!` notice of `ical.js` stays in the worker, with a check,** as issue 0076 asks.
- **The logo is an `<img>` from one stored text** with the text colour put in at runtime, for the reasons under "Approaches"; the light and dark variant files are for the README and the landing page.
- **The icon is the favicon now,** since the single HTML can carry it; the manifest icons wait for the Pages version.
- **The brand files sit in `src/ui/brand/`,** next to the icons, since the app imports them; the generator joins the other scripts as `scripts/make-brand.js` with `npm run brand`.
- **The logo isn't put on the start screen:** issue 0060 doesn't list the start screen among the logo's places, although the generator calls it the start screen logo. Issue 0141 (the logo on the start screen) asks the maintainer, with the recommendation to show the logo in place of the heading's text, the heading's accessible name staying "restlos".
- **Three plans,** so that the brand files can merge before the pause and the build data has its tests before the UI builds on it.

### Calls made after the design review

A fresh agent reviewed this design against the repository. Its points and their outcomes:

- **Where the logo comes from:** only through the `about` block, so the app imports no SVG and the logo is stored once.
- **`esm-env` in the page:** measured, not bundled: its constants are folded in and none of its modules is among the page chunk's module IDs. The list stays at seven packages, and the check counts exactly the chunks' module IDs.
- **Lucide's licence words:** the page shows every SPDX expression as written, on a line of its own; Lucide's licence text says which icons are MIT.
- **The generator's tests:** the rounding, the ID prefixes and the writing are functions a test imports without the font.
- **The logo's colour:** made again on changes of the mode setting, `prefers-color-scheme` and `forced-colors`, not of `prefers-color-scheme` alone; e2e adds a forced-colours run.
- **Narrow screens and screen readers:** headings, links and licence lines wrap anywhere, and no "·" separator is read aloud.
- **`REUSE.toml` for Lucide's licence file:** not needed, since REUSE treats `LICENSE*` files as licence files.

### Calls made after the UX review

A fresh agent reviewed the About page's design for its users (someone checking the version before a bug report, someone passing the file on, someone checking whether the holiday data is current) and for keyboard and screen reader use. What changes:

- **The logo is smaller:** at most `min(12rem, 60%)` wide, about 72 px tall on a phone, so the facts stay in the first screen also at 200 % text.
- **Licence texts in the body font,** not a monospace one: their lines break at about 75 characters, and in a monospace font at 320 px each would break into two or three pieces. The text itself isn't reflowed, since the MPL's numbered and indented sections must keep their shape.
- **English says "license":** the English UI is American English ("color"), so its texts say "License" and "license text"; the developer docs keep "licence".
- **The German summaries say "(Englisch)",** so nobody opens a licence text expecting German: "Lizenztext von {name} (Englisch)". The SPDX expression has `lang="en"`.
- **The EUPL in every language:** below its text, a line says that the EUPL is equally valid in every official language of the EU and links to `https://interoperable-europe.ec.europa.eu/collection/eupl/eupl-text-eupl-12`. The non-goal above is corrected.
- **The licence names link out:** CC BY 4.0, MIT-0, CC BY-SA 4.0 and the SIL Open Font License 1.1, with `help.externalNote`.
- **Three facts more:** "Fehler melden: " with the repository's issues page (`{repository}/issues`), since "Quellcode" doesn't say where bugs go; the source line reads "Quellcode und neue Versionen: "; and one line that newer holiday data comes with a new version of restlos.
- **One sentence for passing the file on:** that the file may be passed on and that the licence notices on this page belong to it.
- **One date without "zuletzt":** "Feiertage in {country}: Quellen geprüft am {date}"; a range says "zwischen dem {first} und dem {last}".
- **The bug report template** (`.github/ISSUE_TEMPLATE/bug.yml`) points to "Hilfe → Über restlos" / "Help → About restlos" instead of "Über" / "About", which no menu has.
- **The Orca check** in issue 0142 (manual checks of the About package) adds whether a summary says collapsed or expanded and opens with Enter and Space; a summary holds no heading.
- **Not taken:** reflowing the licence texts (it could break the MPL's structure), a button that copies the version (selectable text is enough for version 1), and the variant (HTML file or Pages) beside the version, which waits for the Pages version.
- **Tests don't pin the version** (today's build says 0.0.0): they read it from `package.json`.

### Calls made while building Plan 1 (brand files and favicon)

Plan 1 (`about-brand`) was merged with `--no-ff` after its task reviews, a whole-plan review and one fix wave.

- **The port draws what the maintainer's generator drew:** the new icon and logo equal the maintainer's files once both are normalised (numbers rounded to two decimals, clip-path IDs prefixed), as two separate comparisons showed. A test compares the committed icon, and the logo without its wordmark, with the generator's output, so an edit of `scripts/brand.ts` without `npm run brand` fails.
- **The outline reader has no unit test:** it needs Lexend, which no check has. The design asks only the font-free parts to be testable, and the comparison above covers the port.
- **The favicon carries the icon's SPDX comment,** about 120 bytes, so the licence notice travels with the artwork.
- **The favicon showing in a real browser** is issue 0142 (manual checks of the About package), `waiting`: headless browsers may never request a favicon, so the e2e test checks the link and that no CSP violation fires. The About page's manual checks join it in Plan 3.
- **No full e2e run for this plan:** it changes no UI component; the shell tests ran in the three browsers. The full run comes after Plan 3 and at the hand-off.
- **The plugins' read-a-file boilerplate** (`exampleData`, `ruleSetData`, `favicon`) stays three copies for now; a shared helper can come with a fourth.
- **`reuse lint` read an SPDX example in this package's Plan 1 as a licence:** the plan's line was reworded, nothing deleted.

### Calls made while building Plan 2 (data block)

Plan 2 (`about-data`) was merged with `--no-ff` after its task reviews, a whole-plan review and one fix wave.

- **The block is 69.4 KB,** the page 2095.4 KB of 2560 KB: about 10 KB above the estimate, mostly the logo. Issue 0119 (the help's share of the size budget) asks for a decision at 2304 KB, which is still about 209 KB away.
- **The bundle check runs in `generateBundle` of a normal plugin,** before vite-plugin-singlefile (an `enforce: "post"` plugin) deletes the inlined chunks. If it ever ran after them, every page package would read as "listed but not bundled" and the build would fail loudly, not pass. A test pins that the app's plugin runs the check and the gallery's doesn't.
- **A holiday file needs at least one source** for the data status; the collector's error names the file.
- **`sourceUrl` refuses scp-style addresses** (`git@host:a/b`, `ssh://git@host:a/b`) and keeps a numeric port.
- **The page's reader repeats the help reader's few lines** (`logError`, the read): a shared helper can come with a third data block.
- **Left as they are:** the whole-block test checks the holiday's country and leaves the dates to the unit test; the guard checks dates by their shape only, since the build writes the block; the `ical.js` notice check fails before the worker's files are watched, as the existing script-text check does.

### Calls made while building Plan 3 (the page)

Plan 3 (`about-page`) was merged with `--no-ff` after its task reviews, a click-through in headless Chromium and Firefox (`2026-12-02-about-click-through.md` beside this design), a whole-plan review and one fix wave.

- **The logo's colour is read in an `{@attach}` attachment,** not an `$effect` with `bind:this`: it reruns on the mode and the data and removes its `matchMedia` listeners itself. Its space isn't reserved: the attachment sets the state before the first paint in practice, and the title takes the focus without scrolling.
- **The data guard checks the logo:** a block whose logo doesn't hold the wordmark's fill exactly once falls back to the missing view, instead of breaking the dialog.
- **The gallery sets `color-scheme` and `dir` in `$effect.pre`,** as the app does, so the About page reads its text colour after the mode applies. No other section reads colour or direction when it mounts; the images of issue 0130 (approve the gallery images with the note mark and the detail's buttons) fail already and couldn't show a change, which issue 0143 says.
- **The gallery's texts sit in `src/gallery/i18n/`,** where the gallery's keys live, not in the app's catalogs.
- **Ten gallery images,** light, dark, forced colours and the page scrolled to its end, each in Chromium and Firefox, from fixed sample data; they wait in issue 0143 (approve the gallery images of the About page).
- **"Fehler melden" opens GitHub's form chooser** (`{repository}/issues/new/choose`) rather than the issues list, since blank issues are off and the chooser offers the bug report: the click-through's first finding, which changes the UX review's call.
- **"Logo und App-Symbol von restlos"** names restlos's own artwork, so the line doesn't read as the interface's icons, which the page lists under Lucide: the click-through's fourth finding.
- **Left as they are:** an open licence text closes only at its summary, as a native `<details>` does, and the texts keep their own line breaks, which leave short lines at a phone's width (the click-through's second and third findings; the design keeps the texts unchanged).
- **Tests:** the help's Back test follows the last topic link again, and the About path has its own test; the About test scrolls the Contents page to its end so that the restored scroll compares exactly; the help guides' tests expect the Contents page's last section. A test checks the wordmark after the app's mode is set to dark before the help opens.
- **The user help's "Outdated holiday data"** names the About page as the place that shows when the sources were last checked, in both languages.
- **The e2e run of the merged plan:** Chromium and Firefox pass but for the 58 images of issue 0130; WebKit passes (986 passed, 375 skipped by their own conditions).

## Left to the builder

- The exact UI texts, through the `ui-texts` how-to and the UX review.
- How the page reads the resolved text colour, with the triggers under "The About page".
- The plugin's file layout under `scripts/build/about/`, and whether the favicon plugin shares it.
- The order of the tasks within each plan.

## Hand-off

**Base:** `wp-bundled-rule-sets` at `aa03c55`, which sits on `wp-tooling` at `dadb96c`. Neither is merged yet: `wp-bundled-rule-sets` is handed off, and `wp-tooling`'s Plan 2 (`tooling-nixos`, the dev shell on NixOS 26.11) starts with the release on 3 December 2026. After `wp-tooling`'s hand-off, both stacked packages move with `git rebase --rebase-merges --update-refs --onto wp-tooling dadb96c wp-about` (`--update-refs` takes `wp-bundled-rule-sets` along), then `npm run check` in the new dev shell; after the maintainer's merges below it, onto `main` as `docs/dev/en/howto/work-packages.md` says.

**Head:** the commit that adds this section. The three plans were merged with `--no-ff` (`c033bea` brand files and favicon, `c882574` data block, `23d7dda` page), each after its task reviews, a whole-plan review and one fix wave; Plan 3 also had a UX review before it and a click-through after it. The package was then reviewed as a whole against its base, and its points are fixed in `92bec9d`. `npm run check` passed there. `npm run test:e2e` at `92bec9d`: Chromium and Firefox 2600 passed, 64 skipped by their own conditions, 58 failed, which are exactly the 29 gallery images per browser that issue 0130 (approve the gallery images with the note mark and the detail's buttons) lists; then WebKit with `--workers=1`: 986 passed, none failed, 375 skipped. The page is 2105.6 KB of the 2560 KB budget.

### What the package changes

- **The About page:** the help's Contents page ends with a section "Über restlos" ("About restlos"), whose link "Version, Feiertagsdaten und Lizenzen" opens a page of the help dialog with the logo, the subtitle, the version, the data status of the holiday rules ("Feiertage in Deutschland: Quellen geprüft am …", a range when the sources' dates differ), that newer data comes with a new version, links to the source and to GitHub's issue forms, restlos's licence (EUPL 1.2, its full text and the link to all its language versions, a copyright line, the sentence that the file may be passed on), the licences of the help texts, the templates and examples, the artwork and the Lexend wordmark, and every bundled component with its version, its SPDX expression, its source where MPL-2.0 asks for it, and its licence text in a closed `<details>`. "Zurück", "Inhalt" and the focus work as for a topic.
- **Licence notices in the built HTML (issue 0076):** the build collects the licence files of the seven bundled npm packages and Lucide's into the JSON data block `about`, and fails when the page's or the worker's bundle holds a package the list doesn't name, lacks one it names, holds a nested copy, when a package has no licence file or an unknown licence, or when the worker loses `ical.js`'s `/*!` notice.
- **The logo and the icon (issue 0060, partly):** the maintainer's drawing, generated by `scripts/make-brand.js` (`npm run brand -- <font>`) into `src/ui/brand/` with clip-path IDs per file, SPDX headers (CC-BY-SA-4.0), light and dark variants and rounded numbers; the icon is the page's favicon, the logo shows on the About page with its wordmark in the text colour. The landing page, the documentation header and the manifest icons wait for the GitHub Pages version.
- **Docs:** the new reference page `about.md`; `help.md`, `controls.md` ("Logo and icon"), `licensing.md`, `architecture.md`, `releases.md`, `security.md`, `build-and-ci.md`; the reasons in `help-choices.md` and `architecture-choices.md`; the how-tos `release.md` and `holiday-data.md`; `AGENTS.md`'s artwork licence and command; the help's "Outdated holiday data" in both languages; the bug template's pointer to "Hilfe → Über restlos". The spec's About and licence parts moved (issue 0055's rows).

### The calls

The design's "Calls" sections hold every call with its reason. Those a reviewer of the squash should know first: the About page as a page of the help, not a dialog with menu entries; a fixed list of components checked against both bundles, not a list derived at build time; the logo as an image with the text colour put in, not inline SVG; full licence texts for restlos and the components, links for CC BY 4.0, CC BY-SA 4.0, MIT-0 and the OFL; the data status as a range of the sources' checked dates; the gallery section from fixed sample data; the start screen keeps its text heading (issue 0141).

### For the maintainer

- **Decision:** issue 0141 (the logo on the start screen), with a recommendation.
- **Manual checks:** issue 0142 (manual checks of the About package: the favicon in Firefox ESR and Chromium, Orca on the way in, the headings, a licence text's summary and a link, a phone).
- **Approval:** issue 0143 (approve the gallery images of the About page, ten images); issue 0130 (the 58 images of the notes package) is still open.
- **`.git/config.lock`:** an empty, read-only lock file from 2 December 2026 13:46 is in the checkout again; it breaks `git config` writes and needs removing outside the sandbox.

### Issues

- **Closed:** 0076 (licence notices of svelte and intl-messageformat in the built HTML).
- **Opened:** 0141 (the logo on the start screen, `waiting`), 0142 (manual checks of the About package, `waiting`), 0143 (approve the gallery images of the About page, `waiting`).
- **Updated:** 0060 (logo and icon: back to `open`, the uses left for the Pages version), 0055 (move the spec into the docs: five rows), 0119 (the help's share of the size budget: the About block's 69.4 KB and the page's size), 0124 (version 2: an embedded font for the print view: "the About page").

### Next

The tooling package's Plan 2 (`tooling-nixos`: issues 0021, 0022 and 0106) starts with the NixOS 26.11 release on 3 December 2026 and must land before CI fails on 16 December 2026; then this package and `wp-bundled-rule-sets` are rebased onto `wp-tooling`. Then the next package is chosen as `docs/dev/en/howto/work-packages.md` says ("Choose").
