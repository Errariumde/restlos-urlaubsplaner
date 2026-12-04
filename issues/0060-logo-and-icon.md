---
status: open
priority: 2
area: design
branch:
created: 2026-11-20
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Logo and icon

## Problem

The logo and icon design is decided, but the repository has no SVGs yet, and the licensing rule in `AGENTS.md` has no line for artwork. The design itself is fixed and is not to be changed here; this issue brings it into the repository.

## Context

Decided:

- **Design.** The icon and the start-screen logo share the style "fine line": an upright slim ship with curved sails on a month page with real-month day boxes and blue wave lines. The logo shows six month pages (May to October), with the ship large, centred over pages 3 and 4, its keel in the water, and the name centred below as a plain wordmark.
- **Colours.** Ink `#16324f`, main sail `#d9694a`, front sail `#eab676`, water and marks `#1f7a8c`.
- **Wordmark and fonts.** The wordmark is Lexend Medium converted to outlines with `fill="currentColor"`; hence the credit for Lexend (OFL-1.1). The app itself uses system fonts.
- **Generator.** A generator script, `make-brand.mjs` (plain Node, reads `Lexend-Medium.ttf`), draws both SVGs. The maintainer has the script and the SVGs; they are not in the repository.
- **Licences.** The SVGs are CC-BY-SA-4.0; the licence text comes from `reuse download CC-BY-SA-4.0`. The licensing rule in `AGENTS.md` gets one line for artwork. The generator script that draws them is EUPL-1.2, like other code.
- **Generator fixes.** Each SVG gets its own clip-path IDs, so inlined files don't collide. Each file gets SPDX headers. Light and dark variants use fixed colours, for the `<picture>` element in the README. Coordinates are rounded to two decimals.
- **Where the logo and icon appear.** In About and Licenses, with the credit for the Lexend font (OFL-1.1); on the landing page; in the header of the documentation; as the favicon; and as the manifest icons.

## Acceptance criteria

- [x] The SVGs and the generator script are in the repository, and the script applies the four generator fixes above.
- [x] `reuse download CC-BY-SA-4.0` has added the licence text, the SVGs carry CC-BY-SA-4.0 in SPDX headers or `REUSE.toml`, the script carries EUPL-1.2, and `reuse lint` passes.
- [x] The licensing rule in `AGENTS.md` names the artwork licence in one line.
- [ ] The logo or icon is used in About and Licenses (with the Lexend OFL-1.1 credit), on the landing page, in the documentation header, as the favicon and as the manifest icons.
- [x] The light and dark variants exist with fixed colours.
- [ ] `npm run check` passes.

## Notes

Parked for the maintainer, because the logo and icon design is reserved for the maintainer (`AGENTS.md`, "Decisions"):

- **Question.** How do the generator script and the SVGs come into the repository?
- **Options.** (a) The maintainer commits them as they are, and an agent then applies the four generator fixes and the licence lines. (b) The maintainer puts them into the working tree, and an agent commits them together with the fixes.
- **Recommendation.** (b): the fixes, the licence text and the `AGENTS.md` line then come in one reviewed commit.

Open points:

- Which folders hold the generator script and the SVGs.
- Whether the README shows the logo (the light and dark variants are meant for its `<picture>`).

On 2026-11-21 option (b) was taken: the maintainer has handed the generator script and both SVGs to the agents, who commit them together with the four generator fixes, the licence text and the `AGENTS.md` line. The uses of the logo and icon wait for the pages they appear on (About, the landing page, the documentation, the manifest).

In the About package, the SVGs and the generator came into the repository. The four files are in `src/ui/brand/` (the icon, the logo and its light and dark variants); the generator is `scripts/brand.ts` (the drawing), `scripts/brand-font.ts` (the wordmark's outlines from the font) and `scripts/make-brand.js`, run as `npm run brand -- <path to Lexend-Medium.ttf>`. It applies the four generator fixes: clip-path IDs per file, the SPDX comment in each SVG, the variants with fixed wordmark colours and numbers rounded to two decimals. Apart from these fixes the output is the same as the maintainer's files, text for text. `LICENSES/CC-BY-SA-4.0.txt`, the artwork line in `AGENTS.md` and `CONTRIBUTING.md`, the artwork row in `docs/dev/en/reference/licensing.md` and the section "Logo and icon" in `docs/dev/en/reference/controls.md` came with them.

Left: the uses of the logo and the icon on the landing page, in the documentation header and as the manifest icons. They come with the GitHub Pages version.

Uses so far:

- [x] The favicon: in the About package, the build and the dev server add the icon as an SVG favicon from a `data:` URL, which the CSP's `img-src data:` already allows (`favicon` in `scripts/build/vite-restlos.ts`). Firefox and Chromium show it; WebKit keeps its default icon.
- [x] About and Licenses, with the Lexend credit: in the About package, the help dialog's About page shows the logo as an image with the wordmark in the text's colour, and names the wordmark's font, Lexend, with the SIL Open Font License 1.1 ([About](../docs/dev/en/reference/about.md#the-page)).
- [ ] The landing page.
- [ ] The documentation header.
- [ ] The manifest icons.
