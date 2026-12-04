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

# Version 2: fonts users give to Typst

## Problem

A person who writes their own Typst template may want a font of their own, such as their employer's. The bundled templates use only Libertinus Serif, which is built into Typst ([Typst export](../docs/dev/en/reference/typst-export.md#typst-version), "Fonts"). It is open whether users can give Typst fonts of their own, and if so how.

## Context

- This is version 2 scope. Version 1 embeds no font: Typst has Libertinus Serif built in, which the templates use, the print view uses the app's sans-serif font, and a font would cost size budget ([PDF with Typst](../docs/dev/en/explanation/pdf-with-typst.md)).
- The `.typ` export is compiled with the person's own Typst, which sees the fonts installed on their computer or uploaded to typst.app. A template that names such a font works there without anything from restlos. The bundled templates name no font but Libertinus Serif, and the compile check passes `--ignore-system-fonts`.
- The Pro HTML, planned for version 2, runs Typst as WebAssembly in the page. The browser has no system fonts for it, so it sees only the fonts the page hands it.
- A plan file already carries its templates and their images as Base64, with size limits on every import ([Typst export](../docs/dev/en/reference/typst-export.md#own-templates)).

## Acceptance criteria

- [ ] The choice is made with the Pro HTML's feasibility test and its reason stands in `docs/dev/en/explanation/pdf-with-typst.md`.
- [ ] If users can give fonts: the reference names where they are kept, their size limit and how the licence note is shown, and the security reference covers the import.

## Notes

Question: can users give Typst fonts of their own, and if so, where are they kept?

Options:
1. **None:** Typst's built-in fonts and the Pro HTML's bundled fonts only.
2. **Only the `.typ` export:** nothing to build, since the person's own Typst sees the fonts on their computer; the Pro HTML stays at its bundled fonts.
3. **Font files in the plan file:** in the Pro HTML, font files the person picks are kept in the plan file as Base64, with a size limit and a licence note, as template images are; the plan file then compiles the same on every device.
4. **Font files per device:** kept in the browser's storage; the plan file stays small, but a plan opened on another device compiles with other fonts.

Recommendation: decide with the Pro HTML's feasibility test; lean to option 3 with a size limit, since a plan file already carries its templates and images.
