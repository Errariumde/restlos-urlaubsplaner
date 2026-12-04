<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Licensing

## Licenses

The repository follows [REUSE](https://reuse.software) by the FSFE: every file has a machine-readable license and copyright statement, and every license text used is in `LICENSES/`. The "Licensing (REUSE)" [hard rule](../../../../AGENTS.md#hard-rules) sums up the table and states what a new file needs.

| Component | License (SPDX) | Stated via |
| --- | --- | --- |
| Source code, holiday data, test fixtures (including the `.ics` files in `tests/import/ical/fixtures/`), build scripts (including the generator of the logo and the icon, `scripts/brand.ts`, `scripts/brand-font.ts` and `scripts/make-brand.js`), configuration (including `REUSE.toml`) | `EUPL-1.2` | SPDX header in the file or `REUSE.toml` |
| PDF templates, example template, example data, example plan file and rule set | `MIT-0` | `REUSE.toml` |
| Artwork: the logo and the icon (`src/ui/brand/*.svg`) | `CC-BY-SA-4.0` | SPDX header in the file |
| Documentation, help texts, agent instructions (`AGENTS.md`, `CLAUDE.md`) and skills (all Markdown) | `CC-BY-4.0` | SPDX header in the file |
| Generated lockfiles (`package-lock.json`, `flake.lock`) | `CC0-1.0` | `REUSE.toml` |
| Generated test data: the python-holidays reference (`tests/reference/python-holidays-de.json`), the perf baseline (`tests/perf/baseline.json`) and the screenshot baselines of the end-to-end tests (`e2e/__screenshots__/`) | `EUPL-1.2` | `REUSE.toml` |
| Third-party files: Lucide icons (`src/ui/icons/*.svg`) | `ISC`; the Feather-derived icons among them `ISC AND MIT`; with the original copyright | `REUSE.toml`, license texts in `LICENSES/` |
| Third-party code in the built HTML: `ical.js` 2.2.1 in the engine worker | `MPL-2.0` | a `/*! … */` notice in `src/import/ical/read.ts` with the MPL-2.0 notice and the source, `https://github.com/kewisch/ical.js`, which the worker build keeps (`engineWorker` in `scripts/build/vite-restlos.ts`); the other bundled packages' notices are in the `about` block ([In the built HTML](#in-the-built-html)) |

The logo's wordmark is drawn from the outlines of the font Lexend Medium (`OFL-1.1`). Only the generator reads the font, and the wordmark is stored as path data, so no font file ships ([Logo and icon](controls.md#logo-and-icon)).

## In the built HTML

REUSE covers the files in the repository. For the bundled npm packages and the Lucide icons, the built HTML carries the `about` data block. It holds the licence text of every bundled npm package and of the Lucide icons, each with its name, version and SPDX expression, and the source URL of an `MPL-2.0` package. The build fails when the list of components doesn't match the bundles ([About](about.md)). The help's About page shows these notices ([The page](about.md#the-page)).

## Checks

- A `reuse lint` error fails the check. The command and the workflow that run `reuse lint` are in [Local setup](build-and-ci.md#local-setup) and [Workflows](build-and-ci.md#workflows).
