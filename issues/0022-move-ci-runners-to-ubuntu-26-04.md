---
status: waiting
priority: 3
area: build (CI)
branch: tooling-nixos
created: 2026-10-24
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Move the CI runners to ubuntu-26.04

## Problem

Every workflow ran on the Ubuntu 24.04 image, pinned on branch `ci` so that all jobs of the first CI runs used the same image while GitHub moved `ubuntu-latest` from 24.04 to 26.04 (gradually, 19 October to 19 November 2026). The pin has to be moved on by hand; GitHub announced no retirement date for 24.04.

## Context

- `runs-on` in `.github/workflows/check.yml`, `seed-cache.yml` and `dependency-review.yml`; branch `tooling-nixos` sets all four to `ubuntu-26.04`, together with the move of the dev shell to nixos-26.11 and its Nix 2.35.6 in `.github/actions/nix/action.yml`.
- On 2026-12-03 the image table of [actions/runner-images](https://github.com/actions/runner-images) lists Ubuntu 26.04 (x64) with the labels `ubuntu-latest` and `ubuntu-26.04`, as a generally available image, not a beta.
- The perf gate's counts depend on the CPU and, through the kernel, possibly on the image; `check` writes the CPU model and the image (`$ImageOS $ImageVersion`) to its summary.
- Changes on 26.04: kernel 7.0, systemd 259, updated and removed preinstalled tools. CI uses only basic tools from the image (`bash`, coreutils, `sed`, `grep`, `awk`, `curl`, `xz`, `tar`, `sudo`, `lscpu`); everything else comes from the Nix dev shell.
- Source: [GitHub changelog, 2026-09-17](https://github.blog/changelog/2026-09-17-ubuntu-26-generally-available-and-latest-migration), [runner-images #14747](https://github.com/actions/runner-images/issues/14747).

## Acceptance criteria

- [x] All workflows use `ubuntu-26.04`.
- [ ] `seed-cache` and `check` pass on it; the Nix install and `nix develop .#ci` behave as on 24.04.
- [ ] The perf gate's counts on 26.04 are within the gate's tolerance of `tests/perf/baseline.json`, or the difference is explained before anything else changes.
- [x] Nothing else in the repository names the old image (`git grep ubuntu-24.04 -- ':!docs/superpowers'` names only this issue).

## Notes

- Found in the review of branch `ci` (2026-10-24). Worth doing together with issue 0021 (move the dev shell to nixos-26.11) if both fall into December.
- Waiting for the maintainer: only a push to GitHub shows whether `seed-cache` and then `check` pass on `ubuntu-26.04`, whether the Nix install and `nix develop .#ci` behave as on 24.04, and whether `check`'s perf gate stays within its tolerance of `tests/perf/baseline.json` (its summary names the CPU model and the image). Options: push branch `wp-tooling` (or the branches stacked on it) and run `seed-cache` before `check` (recommended), or go back to the 24.04 label if the image breaks a step. Once both pass, set this issue to `done`.
