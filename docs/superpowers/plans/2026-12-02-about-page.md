<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# About: the page – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The help dialog gets the page "Über restlos" ("About restlos"), reached from the Contents page's last section, showing the logo, the version, the data status of the holiday rules, where to get the source and report bugs, the licences and every bundled component's licence text; the docs, the spec's moves and the issues follow.

**Architecture:** `src/ui/about/AboutPage.svelte` renders the `AboutData` that `aboutData()` reads from the build's block (Plan 2). The help's page model gets the kind `about` beside `contents` and `topic`, so the dialog's history, "Zurück", "Inhalt" and the focus landing work as they do for topics. The logo is an `<img>` from a `data:` URL whose wordmark gets the page's computed text colour.

**Tech Stack:** Svelte 5 (runes), TypeScript, ICU catalogs (`src/ui/i18n/de.json`, `en.json`), Vitest with `svelte/server` rendering, Playwright with axe.

**Spec:** `docs/superpowers/specs/2026-12-02-about-design.md` ("The About page", "Docs", "Checks and tests", the calls after the design review and after the UX review, "Plans" item 3). Read it before starting.

## Global Constraints

- Branch `about-page`, in the main checkout `/home/ai/Projekte/restlos-urlaubsplaner`. Commit only on this branch; never on `main`; never push, tag or sign; don't switch branches or create worktrees.
- Commit with `git add …` in one Bash call and a plain `git commit -m "…" -m "…"` in a Bash call of its own. End each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Run tools only through npm scripts (`npm run …`), never `npx`, not even `npx --no-install`. Type check with `npm run typecheck`.
- `npm run check:fast` before each commit of a task, `npm run check` before its last commit; one check or test suite at a time; long e2e runs with `nice -n 19 taskset -c 0-3`.
- Svelte components: use the Svelte MCP server's docs and run its autofixer on each new or changed component (`CLAUDE.md`).
- UI texts only through the catalogs, in both languages, with the `ui-texts` how-to (`docs/dev/en/howto/ui-texts.md`); the English UI is American English ("license", "color").
- No `{@html}`; every text of the block is rendered as text. Sizes in rem (px only for borders and marks up to 16 px). Firefox ESR features only.
- External links as the help's: `target="_blank"`, `rel="noopener noreferrer"`, the link's text, a space and a `<span>` with `help.externalNote`. A URL's link text is the URL without `https://`.
- Tests never pin the version: they read it from `package.json` (today's build says 0.0.0).
- Gallery images are the maintainer's: new ones go into a `waiting` issue in the form of issue 0130 (approve the gallery images with the note mark and the detail's buttons).
- Repository text stands on its own: no pointers to chats or sessions; a reference such as "issue 0076" gets a short description next to it. Docs follow `docs/dev/en/reference/documentation-style.md` and `docs/dev/en/howto/docs.md`.

## Review Focus

- **The About page opened while the help data is missing:** the About page rests on its own block; the Contents page that leads to it is the help's. `viewOf` gives the about view whenever the about block reads, and `help.missing` without it. Task 2's unit test pins both.
- **"Zurück" from the About page after scrolling the Contents page:** the scroll position and the focused link come back, as after a topic. Task 2's e2e test scrolls before following the link.
- **A mode switch while the page shows:** the wordmark must follow. Task 2's e2e test switches `prefers-color-scheme` while the mode is automatic and compares the image's colour with the text colour.
- **320 px with 200 % text:** nothing scrolls sideways, also the longest package name and the EUPL page's URL. Task 2's e2e test measures the content's scroll width.
- **A licence text holding `<`, `&` or `</script>`:** shown as text. Task 1's DOM test feeds one in.

---

### Task 1: The page component and its texts

**Files:**
- Create: `src/ui/about/AboutPage.svelte`, `src/ui/about/logo.ts`
- Modify: `src/ui/i18n/de.json`, `src/ui/i18n/en.json`
- Test: `tests/ui-dom/about/about-page.test.ts`, `tests/ui-dom/about/logo.test.ts`

**Interfaces:**
- Consumes: `AboutData` from `src/ui/about/types.ts`; `formatDate(day, locale, "longNoWeekday")` from `src/ui/i18n/format.ts`; `dayFromIso` from `src/engine/days.ts`; `i18n`.
- Produces:
  - `logoUrl(svg: string, colour: string): string` in `src/ui/about/logo.ts` — `data:image/svg+xml,` and the SVG percent-encoded, its one `fill="currentColor"` replaced by `fill="<colour>"`; throws when the SVG doesn't hold it exactly once.
  - `AboutPage.svelte` with props `{ data: AboutData; locale: Locale }`.
  - Catalog keys (exact texts below).

The texts (German, English):

| Key | de | en |
| --- | --- | --- |
| `about.title` | Über restlos | About restlos |
| `about.link` | Version, Feiertagsdaten und Lizenzen | Version, holiday data and licenses |
| `about.version` | Version {version} | Version {version} |
| `about.holidays` | Feiertage in {country}: Quellen geprüft am {date} | Holidays in {country}: sources checked on {date} |
| `about.holidaysRange` | Feiertage in {country}: Quellen geprüft zwischen dem {first} und dem {last} | Holidays in {country}: sources checked between {first} and {last} |
| `about.newerData` | Neuere Feiertagsdaten kommen mit einer neuen Version von restlos. | Newer holiday data comes with a new version of restlos. |
| `about.source` | Quellcode und neue Versionen: | Source code and new versions: |
| `about.report` | Fehler melden: | Report a bug: |
| `about.licenceHeading` | Lizenz | License |
| `about.licence` | restlos ist freie Software unter der EUPL 1.2 und kommt ohne jede Gewährleistung. | restlos is free software under the EUPL 1.2 and comes without any warranty. |
| `about.euplText` | Lizenztext der EUPL 1.2 (Englisch) | License text of the EUPL 1.2 |
| `about.euplLanguages` | Die EUPL gilt gleichwertig in allen Amtssprachen der EU, auch auf Deutsch: | The EUPL is equally valid in every official language of the EU: |
| `about.passOn` | Du darfst diese Datei weitergeben. Die Lizenzhinweise auf dieser Seite gehören dazu. | You may pass this file on. The license notices on this page belong with it. |
| `about.helpTexts` | Hilfetexte: | Help texts: |
| `about.examples` | Vorlagen, Beispiele und Regelwerke von restlos: | Templates, examples and rule sets from restlos: |
| `about.artwork` | Logo und Symbol: | Logo and icon: |
| `about.wordmark` | Schriftzug des Logos, gezeichnet aus der Schrift Lexend: | The logo's wordmark, drawn from the Lexend typeface: |
| `about.software` | Enthaltene Software | Included software |
| `about.component` | {name} {version} | {name} {version} |
| `about.componentLicence` | Lizenz: | License: |
| `about.componentSource` | Quellcode: | Source code: |
| `about.licenceTextOf` | Lizenztext von {name} (Englisch) | License text of {name} |

The page, in this order, inside one `<div class="about-page">`:

1. `<h2 tabindex="-1" data-help-title>` with `about.title`.
2. The logo: `<img alt="">`, `width: min(12rem, 60%)`, `height: auto`. It renders only once the colour is read (no first frame in a wrong colour); its `src` is `logoUrl(data.logo, <computed color of the page's div>)`, made again in an `$effect` that reads `settings.values.mode` and listens to `matchMedia("(prefers-color-scheme: dark)")` and `matchMedia("(forced-colors: active)")` changes, removing the listeners when the page goes.
3. Paragraphs: `app.subtitle`; `about.version`; per entry of `data.holidays`, `about.holidays` when `first` equals `last`, else `about.holidaysRange`, the country through `i18n.t(nameKey)` and the dates as `formatDate(dayFromIso(…), locale, "longNoWeekday")`; `about.newerData`; `about.source` and the link to `data.repository`; `about.report` and the link to `${data.repository}/issues`.
4. `<h3>` `about.licenceHeading`; `about.licence`; a `<details>` with `<summary>` `about.euplText` and `<pre lang="en">` `data.licence.text`; `about.euplLanguages` and the link to `https://interoperable-europe.ec.europa.eu/collection/eupl/eupl-text-eupl-12`; `about.passOn`; a `<ul>` of four items, each a label and a link whose text is the licence's name: `about.helpTexts` → "CC BY 4.0" `https://creativecommons.org/licenses/by/4.0/`; `about.examples` → "MIT-0" `https://spdx.org/licenses/MIT-0.html`; `about.artwork` → "CC BY-SA 4.0" `https://creativecommons.org/licenses/by-sa/4.0/`; `about.wordmark` → "SIL Open Font License 1.1" `https://openfontlicense.org/`.
5. `<h3>` `about.software`; per component: `<h4>` `about.component`; a paragraph `about.componentLicence` and `<span lang="en">` with the licence; with a `source`, a paragraph `about.componentSource` and its link; a `<details>` with `<summary>` `about.licenceTextOf` and `<pre lang="en">` its `text`.

Styles in `@layer components`, in the manner of `src/ui/help/HelpContents.svelte` (the same heading sizes and spacing tokens): headings, paragraphs, list items and links wrap anywhere (`overflow-wrap: anywhere`); the `<pre>` has `white-space: pre-wrap`, `overflow-wrap: anywhere`, `font-family: inherit` and the body's font size; a `<summary>` holds text only, never a heading. Labels and their links are separated by a space.

- [x] **Step 1: Write the failing tests**

`tests/ui-dom/about/logo.test.ts`:
```ts
it("puts the colour into the wordmark and encodes the SVG", () => {
  const svg = '<svg><path fill="#16324f"/><path fill="currentColor"/></svg>';
  const url = logoUrl(svg, "rgb(1, 2, 3)");
  expect(url.startsWith("data:image/svg+xml,")).toBe(true);
  expect(decodeURIComponent(url.slice("data:image/svg+xml,".length))).toBe('<svg><path fill="#16324f"/><path fill="rgb(1, 2, 3)"/></svg>');
  expect(url).not.toMatch(/[<>"#\s]/);
});
it("refuses an SVG without exactly one currentColor fill", () => { /* none → throws; two → throws */ });
it("works with the committed logo", () => { /* readFileSync("src/ui/brand/restlos-logo.svg") gives a URL without "currentColor" */ });
```

`tests/ui-dom/about/about-page.test.ts`, rendering with `render` from `svelte/server` as `tests/ui-dom/help/help-contents.test.ts` does, with both catalogs registered and `i18n.override` set per test:
```ts
const DATA: AboutData = { version: "1.2.3", repository: "https://github.com/errariumde/restlos-urlaubsplaner",
  holidays: [{ country: "DE", nameKey: "country.DE", first: "2026-10-18", last: "2026-10-18" }],
  licence: { id: "EUPL-1.2", text: "EUPL <text> & more" },
  components: [{ name: "ical.js", version: "2.2.1", licence: "MPL-2.0", text: "MPL </script> text", source: "https://github.com/kewisch/ical.js" },
               { name: "Lucide", version: "1.60.0", licence: "ISC AND MIT", text: "ISC text" }],
  logo: '<svg><path fill="currentColor"/></svg>' };

it("shows the title, version, data status and links in German", () => {
  // headings h2 "Über restlos", h3 "Lizenz" and "Enthaltene Software", h4 "ical.js 2.2.1" and "Lucide 1.60.0", in this order;
  // "Version 1.2.3"; "Feiertage in Deutschland: Quellen geprüft am 18. Oktober 2026";
  // links github.com/errariumde/restlos-urlaubsplaner and …/issues, each target="_blank" rel="noopener noreferrer" with "(Webseite, öffnet einen neuen Tab)"
});
it("gives the range when the dates differ, in English", () => { /* last "2026-12-01": "Holidays in Germany: sources checked between 18 October 2026 and 1 December 2026" */ });
it("puts each licence text in a closed details with an English pre", () => {
  // three <details> without "open"; summaries "Lizenztext der EUPL 1.2 (Englisch)", "Lizenztext von ical.js (Englisch)", "Lizenztext von Lucide (Englisch)";
  // each <pre lang="en">; the texts escaped: "EUPL &lt;text> &amp; more" and "MPL &lt;/script> text"; no <h…> inside a <summary>
});
it("names each component's licence in English and links ical.js's source only", () => { /* <span lang="en">ISC AND MIT</span>; one link to github.com/kewisch/ical.js */ });
it("links the EUPL's languages and the four licences", () => { /* the five URLs of Task 1's list, each once */ });
it("renders no image before the colour is read", () => { /* server render: no <img */ });
```

Write the bodies left as comments with the assertions they name.

- [x] **Step 2: Run them and see them fail**

Run: `npm test -- tests/ui-dom/about/`
Expected: FAIL, the modules don't exist (the data test of Plan 2 still passes).

- [x] **Step 3: Add the texts** to both catalogs with the `ui-texts` how-to.

- [x] **Step 4: Implement `logo.ts` and `AboutPage.svelte`**, then run the Svelte autofixer on the component.

- [x] **Step 5: Run the tests**

Run: `npm test -- tests/ui-dom/about/`
Expected: PASS.

- [x] **Step 6: Check and commit**

Run: `npm run check`. Expected: passes. The catalog check passes only if every new key is used; the component uses them all.

```bash
git add src/ui/about/AboutPage.svelte src/ui/about/logo.ts src/ui/i18n/de.json src/ui/i18n/en.json tests/ui-dom/about/about-page.test.ts tests/ui-dom/about/logo.test.ts
```
```bash
git commit -m "Add the About page component" -m "The page shows the logo, the version, the data status of the holiday rules, where to get the source and report bugs, restlos's licence and each bundled component's licence text in a closed details. Part of issue 0076 (licence notices of svelte and intl-messageformat in the built HTML).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: The page in the help dialog

**Files:**
- Modify: `src/ui/help/history.ts`, `src/ui/help/view.ts`, `src/ui/help/HelpDialog.svelte`, `src/ui/help/HelpContents.svelte`
- Test: `tests/ui/help/view.test.ts` (create, or extend if it exists), `tests/ui-dom/help/help-contents.test.ts`, `e2e/about.spec.ts` (create)

**Interfaces:**
- Consumes: `AboutPage.svelte`, `aboutData()` (Plan 2), the keys `about.title` and `about.link` (Task 1).
- Produces:
  - `HelpPage` gains `{ readonly kind: "about" }`.
  - `HelpView` gains `{ readonly kind: "about"; readonly data: AboutData }`; `viewOf(data: HelpData | undefined, page: HelpPage, about: AboutData | undefined): HelpView` — for `about` pages: the about view with the data, else `missing`, whatever the help data; the other pages as now. `landingOf` lands on an about page's title.
  - `HelpContents.svelte` gains the prop `onabout: (linkIndex: number) => void` and ends with `<h3>` `about.title` and a `<ul>` with one link `about.link`, `href="#about"`, numbered after the topics' links (`data-help-link`), its click `preventDefault`ed as the topic links are.
  - `HelpDialog.svelte`: reads `aboutData()` while open, renders `AboutPage` for the about view, follows the link with `help.history.follow({ kind: "about" }, { scrollTop, linkIndex })`; `HelpBar`'s `atContents` is true only on the Contents page and the missing view, so "Inhalt" shows on the About page.

- [x] **Step 1: Write the failing tests**

`tests/ui/help/view.test.ts`:
```ts
it("shows the about page from its own data", () => {
  expect(viewOf(HELP, { kind: "about" }, ABOUT)).toEqual({ kind: "about", data: ABOUT });
  expect(viewOf(undefined, { kind: "about" }, ABOUT)).toEqual({ kind: "about", data: ABOUT });
  expect(viewOf(HELP, { kind: "about" }, undefined)).toEqual({ kind: "missing" });
});
it("lands on the about page's title", () => {
  expect(landingOf({ kind: "about", data: ABOUT }, HelpHistory.start({ kind: "about" }), undefined)).toEqual({ kind: "page", anchor: undefined });
});
// plus the existing behaviours of viewOf and landingOf, if no test file has them yet
```

`tests/ui-dom/help/help-contents.test.ts`: the last heading is "Über restlos" / "About restlos" after the quadrants; its one link is "Version, Feiertagsdaten und Lizenzen" with `href="#about"` and the index after the last topic's (with and without "Weiterlesen").

`e2e/about.spec.ts` (German UI, 1280 × 800 unless a test sets another; helpers from `e2e/helpers.ts`):
```ts
test("the Contents page leads to the About page and back", …);
// openApp; "Hilfe"; scroll the Contents page's box down a little; click "Version, Feiertagsdaten und Lizenzen":
// h2 "Über restlos" has the focus; "Version <package.json's version>" shows; a line "Feiertage in Deutschland: Quellen geprüft …";
// "Inhalt" shows; "Zurück" restores the scroll position and focuses the link; expectNoPageProblems
test("a licence text opens with the keyboard", …);
// on the About page: focus the summary "Lizenztext von ical.js (Englisch)", press Enter: its details is open and the text
// holds "Mozilla Public License"; Space closes it
test("the links open a new tab and say so", …);
// the repository and issues links: target="_blank", rel contains noopener and noreferrer, text ends with "(Webseite, öffnet einen neuen Tab)"
test("the wordmark follows the text colour", …);
// emulateMedia colorScheme "light"; open the About page; decode the img's src: its currentColor fill equals the page div's
// computed color; emulateMedia colorScheme "dark": the src changes to the new computed color
test("passes axe", …);
// bypassCSP as other axe tests do; at 320 and 1280 px, light and dark, and once with forcedColors "active": axeViolations is empty
test("fits 320 px with 200 % text", …);
// viewport 320 × 640, root font-size 200 % as e2e/help.spec.ts's phone test does; open every details; the dialog's content box's
// scrollWidth is at most its clientWidth
```

- [x] **Step 2: Run the unit and DOM tests and see them fail**

Run: `npm test -- tests/ui/help/view.test.ts tests/ui-dom/help/help-contents.test.ts`
Expected: FAIL on the new cases.

- [x] **Step 3: Implement** the page kind, the view, the Contents section, the dialog's wiring and the bar; run the Svelte autofixer on the changed components.

- [x] **Step 4: Run the unit and DOM tests**

Run: `npm test -- tests/ui/help/ tests/ui-dom/help/ tests/ui-dom/about/`
Expected: PASS.

- [x] **Step 5: Run the e2e tests**

Run: `nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/about.spec.ts e2e/help.spec.ts`
Expected: pass in Chromium, Firefox and WebKit. `e2e/help.spec.ts` still passes: its Contents page now has one more section.

- [x] **Step 6: Check and commit**

Run: `npm run check`. Expected: passes.

```bash
git add src/ui/help/history.ts src/ui/help/view.ts src/ui/help/HelpDialog.svelte src/ui/help/HelpContents.svelte tests/ui/help/view.test.ts tests/ui-dom/help/help-contents.test.ts e2e/about.spec.ts
```
```bash
git commit -m "Show the About page in the help" -m "The Contents page ends with a section that leads to the About page, which the dialog's history, Back and Contents treat like a topic.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: The gallery section

**Files:**
- Create: `src/gallery/sections/AboutSection.svelte`, `src/gallery/sections/about-sample.ts`, `issues/0143-approve-the-gallery-images-of-the-about-page.md`
- Modify: `src/gallery/params.ts` (`"about"` after `"help"` in `SECTIONS`), `src/gallery/Gallery.svelte`, `src/ui/i18n/de.json` and `en.json` (`gallery.section.about`, and `gallery.about.open` if the section has an opener as the help's has), `e2e/gallery.spec.ts`

**Interfaces:**
- Consumes: `AboutPage.svelte`, `HelpBar.svelte`, `Dialog.svelte`.
- Produces: `aboutSample(): AboutData` — fixed values, so the images don't change with each release or dependency update: version "1.2.3", the real repository URL, one country with two different dates (the range form), two components (one with a source, one with `ISC AND MIT`) with short made-up licence texts, the EUPL's text cut to its first paragraph, and the real logo (`src/ui/brand/restlos-logo.svg` imported as text, which the gallery may do).

- [x] **Step 1: Build the section** as `src/gallery/sections/HelpSection.svelte` does: the help dialog open from the start, named "Hilfe" as a label, `AboutPage` with the sample, the bar with "Zurück" and "Inhalt" shown; the title takes the focus.

- [x] **Step 2: Add it to the gallery's tests**

In `e2e/gallery.spec.ts`: `show` waits for the dialog for `about` as for `help`; `about` joins the screenshot lists that hold `help` (light, dark and forced colours). The axe test covers it through `allCombinations()`.

- [x] **Step 3: Write the new baselines only**

Run: `npm run build:gallery`, then `nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox --update-snapshots=missing`
Expected: the new `about-*` images are written for Chromium and Firefox; no existing image changes (`git status` shows only new files under `e2e/__screenshots__/`). The 58 failing images of issue 0130 may still fail; they are not this task's. Look at each new image and check that it shows the page as designed.

- [x] **Step 4: The issue for the images**

`issues/0143-approve-the-gallery-images-of-the-about-page.md`, `status: waiting`, in the form of issue 0130: the new image files by name, what each shows, and that the maintainer approves them or asks for changes.

- [x] **Step 5: Check and commit**

Run: `npm run check`. Expected: passes.

```bash
git add src/gallery src/ui/i18n/de.json src/ui/i18n/en.json e2e/gallery.spec.ts e2e/__screenshots__ issues/0143-approve-the-gallery-images-of-the-about-page.md
```
```bash
git commit -m "Add the About page to the component gallery" -m "Its images wait for the maintainer in issue 0143 (approve the gallery images of the About page).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: Docs, the spec's moves and the issues

**Files:**
- Modify: `docs/SPEC.md`, `issues/0055-move-the-spec-into-the-docs.md`, `docs/dev/en/reference/about.md`, `docs/dev/en/reference/help.md`, `docs/dev/en/reference/controls.md`, `docs/dev/en/reference/releases.md`, `docs/dev/en/reference/licensing.md`, `docs/dev/en/explanation/help-choices.md`, `docs/dev/en/explanation/architecture-choices.md`, `docs/dev/en/howto/release.md`, `docs/dev/en/howto/holiday-data.md`, `.github/ISSUE_TEMPLATE/bug.yml`, `issues/0076-licence-notices-of-svelte-and-intl-messageformat-in-the-built-html.md`, `issues/0060-logo-and-icon.md`, `issues/0142-manual-checks-of-the-about-package.md`

- [x] **Step 1: Move the spec's parts unchanged** (`docs/dev/en/howto/docs.md`, steps 5–7), in one commit:
  - "Architecture, technology and tests", the paragraph "**Licenses in the build:** …" → `about.md`; the status line no longer lists the About / Licenses page as not built.
  - "Built-in help": the chapter About/Licenses is built, as the help dialog's About page: the status line and the "Chapters still to write" line lose it.
  - "Controls, icons and fonts": the table row "Icons | license notice on the license page" → `controls.md`, "Icons"; the status line loses the icons' licence notice.
  - "License compliance with REUSE": the bullet "REUSE covers the files in the repository. The npm packages bundled into the HTML are collected during the build and listed on the "About / Licenses" page (see License)." → `licensing.md`; the status line keeps the rest as planned.
  - "Releases and updates": the bullet "The version and the data status of the holiday rules are shown on the "About" page." → `releases.md`; the status line says so.
  - Each section's row in issue 0055 (move the spec into the docs) names the destination, moved.
  Run `npm run check`, then commit: `Move the spec's About and licence parts into the reference`.

- [x] **Step 2: Rewrite the moved text and complete the docs** (second commit, as the docs how-to's step 8 says):
  - `about.md`: a section "The page" before "The data block": the way in (the Contents page's last section and its link), the page's parts in order with their catalog keys, the logo and its colour triggers, the `<details>` and `<pre lang="en">`, the links, the missing view, focus and history; the moved paragraph rewritten into it.
  - `help.md`: "The dialog" names the About page beside the Contents page and the topics ("Pages", "Inhalt", the Contents page's last section); "Planned" drops "About with the licences", which is built as a page of the dialog, not as a topic.
  - `controls.md`, "Icons": the icons' licence notice is on the About page; "Logo and icon": the logo shows on the About page.
  - `releases.md`: the About page shows the version and the data status, with a link to `about.md`.
  - `licensing.md`: the moved bullet in the section on the built HTML.
  - `help-choices.md`: why the About page is a page of the help dialog, not a topic or a dialog of its own (the design's "Approaches"). `architecture-choices.md`: why the list of components has a check against the bundles, and why the logo is an image with the text colour put in (the design's "Approaches").
  - `release.md`: a step to open the About page of the built file and check the version and the data status. `holiday-data.md`: the About page shows the sources' `checked` dates as the data status.
  - `.github/ISSUE_TEMPLATE/bug.yml`: the version field's description "Hilfe → Über restlos / Help → About restlos".
  - Issue 0076 (licence notices of svelte and intl-messageformat in the built HTML): every criterion ticked, `status: done`, `closed: 2026-12-02`, `branch: wp-about`.
  - Issue 0060 (logo and icon): the About page among the uses done; the rest (the landing page, the documentation header, the manifest icons) stays open.
  - Issue 0142 (manual checks of the About package): the checks of the About page in the form of issue 0140: Orca with Firefox ESR on the way in, the headings, a summary (does it say collapsed or expanded, and do Enter and Space open and close it?) and a link; and a phone (the page at a phone's width, a licence text opened).
  Run `npm run check`, then commit: `Describe the About page as built`.

### Task 5: The click-through

Not an implementation task: the controller has a fresh agent click through the built page in headless Chromium and Firefox (`docs/dev/en/reference/browsers-and-file-urls.md` and the existing click-through reports' way), at 1280 and 375 px, light and dark, German and English, and report findings with exact steps; the controller rules on each and fixes what it takes before the plan's final review.
