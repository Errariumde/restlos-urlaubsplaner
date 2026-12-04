---
status: open
priority: 3
area: dependencies
branch:
created: 2026-12-01
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# npm audit reports cross-spawn under eslint

## Problem

`npm audit` reports 1 critical vulnerability: **cross-spawn** 7.0.6, "Command injection on Windows when spawning batch files" ([GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), affects `7.0.0 - 7.0.6`). It is pulled in by `eslint` 10.15.0 (`cross-spawn ^7.0.6`) and by nothing else.

## Context

- Found on 2026-12-01 while updating eslint for issue 0054 (npm audit reports deepmerge and minimatch in dev tools). The committed lockfile from before that update reports it too.
- ESLint is a devDependency and is not part of `dist/restlos-urlaubsplaner.html`. It loads cross-spawn on every CLI run (`lib/cli.js` requires `lib/shared/runtime-info.js`, which requires `cross-spawn` at its top), but spawns processes through it only for `--env-info` and `--inspect-config`; `npm run lint` runs `eslint .`, which uses neither. The advisory concerns Windows batch files; the dev shell and CI run on Linux. No user input reaches it.
- The fixed releases are recent: cross-spawn 7.1.2 was published on 2026-11-29 (7.1.1 on 2026-11-28, 8.0.0 on 2026-11-29). With `min-release-age=14` in `.npmrc`, 7.1.2 can be installed from 2026-12-13. It is inside eslint's range `^7.0.6`, so only `package-lock.json` changes.

## Acceptance criteria

- [ ] From 2026-12-13, cross-spawn is updated to 7.1.2 or a later 7.x release older than `min-release-age`, following `docs/dev/en/howto/dependency-update.md` (lockfile only, `npm audit` shows no cross-spawn finding), or through the monthly Dependabot npm group.

## Notes

- Not a case for skipping the 14-day delay (`docs/dev/en/howto/dependency-update.md`, step 7): nothing shipped is affected, and the affected code paths are neither run on Windows nor used by the lint script.
- No `overrides` needed: the fix is a minor release inside eslint's declared range.
