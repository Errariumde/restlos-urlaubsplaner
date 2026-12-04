---
status: waiting
priority: 2
area: build (Nix)
branch: tooling-nixos
created: 2026-10-24
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Move the dev shell to nixos-26.11

## Problem

`flake.nix` follows `nixos-26.05`, which NixOS supports until 2026-12-31. Its successor 26.11 is due at the end of November 2026 (branch-off planned for 2026-11-16, release for 2026-11-23, nixpkgs#567567). Once `nixos-26.11` exists, Dependabot opens a pull request that moves `flake.nix` to it, probably with its monthly run on 2026-12-01. The maintainer decided (2026-10-24) to take that pull request only as the notice and to make the move by hand. CI warns from 2026-12-01 and fails from 2026-12-16 (`npm run nixos-release`, `docs/dev/en/reference/build-and-ci.md`, "NixOS release check").

## Context

- `flake.nix`: `inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.05"`.
- `docs/dev/en/howto/dependency-update.md`, step 8: the update procedure.

## Acceptance criteria

- [x] `flake.nix` follows `nixos-26.11`, and `flake.lock` is updated, on a branch of its own (not by merging Dependabot's pull request).
- [ ] Dependabot's pull request for `nixos-26.11` is closed once the move is merged (Dependabot may close it itself).
- [x] `@playwright/test` equals the new `playwright-driver` version.
- [x] The Nix version and tarball hash in `.github/actions/nix/action.yml` follow the new nixpkgs.
- [x] If Node or Valgrind changed, `tests/perf/baseline.json` is updated with the maintainer's approval.
- [x] `npm run check` and `npm run nixos-release` pass.

## Notes

- After this, the same move comes every six months: 27.05 is due at the end of May 2027, and CI fails for 26.11 from 2027-06-16.
- Status on the branch `tooling-nixos`: `flake.nix` follows `nixos-26.11` (nixpkgs `ddb397f`), `@playwright/test` is 1.64.1 like the shell's `playwright-driver`, CI installs Nix 2.35.6 and runs on ubuntu-26.04, and the perf baseline was written with the new tools after the maintainer's approval (issue 0127, perf baselines for the note, override and exception edits, the list of both, and the nixos-26.11 tools). `npm run check` passes, and `npm run nixos-release` reports NixOS 26.11 as supported until 2027-06-30.
- Waiting for the maintainer, who pushes: the first CI run of the branch on GitHub, on ubuntu-26.04 (issue 0022, move the CI runners to ubuntu-26.04), and closing Dependabot's pull request for `nixos-26.11` once the move is merged, unless Dependabot closes it itself.
