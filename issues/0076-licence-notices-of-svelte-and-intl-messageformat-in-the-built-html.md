---
status: open
priority: 2
area: build, licensing
branch:
created: 2026-11-22
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Licence notices of svelte and intl-messageformat in the built HTML

## Problem

The built HTML (`dist/restlos-urlaubsplaner.html`) bundles the runtime of `svelte` (MIT) and `intl-messageformat` with its `@formatjs/*` parts (BSD-3-Clause and MIT), but carries none of their copyright and licence notices. MIT and BSD-3-Clause ask for the notice in copies of the software, and the single HTML file is the copy users get.

## Context

- `ical.js` (MPL-2.0) came into the worker's bundle with the iCal reader. Its notice is a `/*! … */` comment in `src/import/ical/read.ts`, which the worker build keeps (`comments: { legal: true }` in `engineWorker` in `scripts/build/vite-restlos.ts`); [Licensing](../docs/dev/en/reference/licensing.md) lists it.
- The page's own build minifies with Vite's defaults, which drop legal comments; the packages' files have no `/*! … */` notices to keep anyway.

## Acceptance criteria

- The built HTML carries the copyright and licence notices of every bundled package, or names where they are, in a way that the licences allow for a single-file app.
- A check fails the build when a bundled package's notice is missing, also when the worker's bundle loses the MPL notice of `ical.js`, which nothing checks yet.
- [Licensing](../docs/dev/en/reference/licensing.md) lists the notices.

## Notes

- Options: a short `/*! … */` notice per package in the code that imports it, kept by the build; or one block of notices that the build writes into the HTML from each package's `LICENSE` file, which costs some of the size budget.
