<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Licensing

## Licenses

The repository follows [REUSE](https://reuse.software) by the FSFE: every file has a machine-readable license and copyright statement, and every license text used is in `LICENSES/`. The "Licensing (REUSE)" [hard rule](../../../../AGENTS.md#hard-rules) sums up the table and states what a new file needs.

| Component | License (SPDX) | Stated via |
| --- | --- | --- |
| Source code, holiday data, test fixtures (including the `.ics` files in `tests/import/ical/fixtures/`), build scripts, configuration (including `REUSE.toml`) | `EUPL-1.2` | SPDX header in the file or `REUSE.toml` |
| PDF templates, example template, example data, example plan file and rule set | `MIT-0` | `REUSE.toml` |
| Documentation, help texts, agent instructions (`AGENTS.md`, `CLAUDE.md`) and skills (all Markdown) | `CC-BY-4.0` | SPDX header in the file |
| Generated lockfiles (`package-lock.json`, `flake.lock`) | `CC0-1.0` | `REUSE.toml` |
| Generated test data: the python-holidays reference (`tests/reference/python-holidays-de.json`), the perf baseline (`tests/perf/baseline.json`) and the screenshot baselines of the end-to-end tests (`e2e/__screenshots__/`) | `EUPL-1.2` | `REUSE.toml` |
| Third-party files: Lucide icons (`src/ui/icons/*.svg`) | `ISC`; the Feather-derived icons among them `ISC AND MIT`; with the original copyright | `REUSE.toml`, license texts in `LICENSES/` |
| Third-party code in the built HTML: `ical.js` 2.2.1 in the engine worker | `MPL-2.0` | a `/*! … */` notice in `src/import/ical/read.ts` with the MPL-2.0 notice and the source, `https://github.com/kewisch/ical.js`, which the worker build keeps (`engineWorker` in `scripts/build/vite-restlos.ts`); the notices of the other bundled packages are open in issue 0076 (licence notices of svelte and intl-messageformat in the built HTML) |

## Checks

- A `reuse lint` error fails the check. The command and the workflow that run `reuse lint` are in [Local setup](build-and-ci.md#local-setup) and [Workflows](build-and-ci.md#workflows).
