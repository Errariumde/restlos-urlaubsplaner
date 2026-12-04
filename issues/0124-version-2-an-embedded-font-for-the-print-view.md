---
status: open
priority: 3
area: print, Typst export
branch:
created: 2026-11-30
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Version 2: an embedded font for the print view

## Problem

The print view prints in the app's sans-serif system fonts ([Controls, icons and fonts](../docs/dev/en/reference/controls.md), "Fonts"), while the bundled Typst templates use Libertinus Serif, a serif built into Typst ([Typst export](../docs/dev/en/reference/typst-export.md#typst-version), "Fonts"). So the browser's PDF and Typst's PDF of the same plan look different, and the print view's look depends on the fonts of the computer. It is open whether the print view should get an embedded font of its own, or whether only Typst has one.

## Context

- This is version 2 scope. Version 1 embeds no font: Typst has Libertinus Serif built in, which the templates use, the print view uses the app's sans-serif font, and a font would cost size budget ([PDF with Typst](../docs/dev/en/explanation/pdf-with-typst.md)).
- The help already takes over a quarter of the 2.5 MB budget: issue 0119 (the help takes over a quarter of the size budget).
- The Pro HTML, planned for version 2, runs Typst as WebAssembly in the page. The browser has no system fonts for it, so it must bundle the fonts its templates use.
- A bundled font needs its licence, for example `OFL-1.1`, in `REUSE.toml` and `LICENSES/`, and on the About / Licenses page.

## Acceptance criteria

- [ ] The choice is made with the Pro HTML's feasibility test, or when the standard HTML's size budget is next weighed (issue 0119, the help takes over a quarter of the size budget), and its reason stands in `docs/dev/en/explanation/pdf-with-typst.md`.
- [ ] If the print view gets a font: its size is measured against the budget, its licence is in `REUSE.toml` and `LICENSES/`, and `docs/dev/en/reference/controls.md`, "Fonts", says which font the print view uses.

## Notes

Question: does the print view get an embedded font, or does only Typst have one?

Options:
1. **The app's sans-serif font (today):** no size, no licence; the print view looks like the app and differs from Typst's PDF.
2. **One OFL font for the print view:** the browser's PDF looks the same on every computer; it costs size budget in the standard HTML, which issue 0119 (the help takes over a quarter of the size budget) weighs.
3. **Libertinus Serif in the print view:** print and Typst's PDF look alike; it costs size budget too, and a serif at the print view's small sizes may read worse on the wall sheets.

Recommendation: option 1, unless the Pro HTML bundles a font for Typst anyway; then the Pro HTML's print view may use that font at no extra size, and the standard HTML keeps the system font.
