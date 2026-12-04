---
status: done
priority: 3
area: export, Typst
branch: tooling-nixos
created: 2026-11-27
closed: 2026-12-03
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The Typst export checked with other Typst versions

## Problem

The compile check (`tests/typst/compile.test.ts`) runs only with the Typst of the dev shell, 0.14.2. Two versions are not checked:

- **The newest release,** 0.15.1 at the time of writing: Typst 0.15 removed `.decode`, `path`, `pattern` and `pdf.embed`. The library and the built-in templates use none of them, but nothing has compiled them with 0.15.
- **Typst 0.13:** the library's first statement is meant to stop an older Typst with "restlos: braucht Typst 0.14 oder neuer / needs Typst 0.14 or later". Nobody has seen that message under 0.13, which could also fail earlier on syntax it doesn't know.

The nixpkgs pin of the dev shell has neither version.

## Context

- The rules are in `docs/dev/en/reference/typst-export.md`, "Typst version" and "The compile check".
- The dev shell's Typst comes from `flake.lock` (`docs/dev/en/reference/build-and-ci.md`); the next update follows `docs/dev/en/howto/dependency-update.md`.

## Acceptance criteria

- [x] After the next dev shell update that brings a newer Typst, `npm run check` passes with it, or the failures are fixed or parked in an issue.
- [x] The single file of each built-in template, compiled with Typst 0.13, stops with the version message, or the library is changed so it does.
- [x] `typst-export.md` says which versions were checked and when.

## Notes

Typst 0.13 can be run without changing the pin, for example from an older nixpkgs with `nix shell`, once, by the maintainer or an agent with the permission.

Done on 3 December 2026 on the branch `tooling-nixos`: the dev shell's Typst is 0.15.1, and `npm run check` passes with it. The single files of the three built-in templates and the two starters, in German and English, stopped under Typst 0.13.1 (nixpkgs `ac62194c3917d5f474c1a844b6fd6da2db95077d`) with the version message and compiled under Typst 0.14.2 (nixpkgs `da6dc0e7b26060f2f71ce3ef7088fb56ee44fa36`). `typst-export.md`, "The compile check", records both.
