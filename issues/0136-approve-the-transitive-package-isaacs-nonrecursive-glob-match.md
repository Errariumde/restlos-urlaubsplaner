---
status: done
priority: 2
area: dependencies
branch: wp-tooling
created: 2026-12-01
closed: 2026-12-04
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Approve the transitive package @isaacs/nonrecursive-glob-match

## Problem

The eslint update for issue 0054 (npm audit reports deepmerge and minimatch in dev tools) adds a new transitive package to `package-lock.json`. `docs/dev/en/howto/dependency-update.md` (step 5) says to list new transitive packages and ask; this issue asks the maintainer.

Question: is `@isaacs/nonrecursive-glob-match` 1.1.0 accepted as a transitive dev dependency?

## Context

- Package: `@isaacs/nonrecursive-glob-match` 1.1.0, published 2026-11-05 by isaacs, minimatch's author. Licence BlueOak-1.0.0, which is already in the tree through minimatch 10. No install script and no dependencies of its own. Marked `dev` in the lockfile; nothing of it reaches `dist/restlos-urlaubsplaner.html`.
- Why it comes in: minimatch 11 depends on it (`^1.1.0`). Every eslint release past the minimatch advisory ([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), denial of service via globparts amplification) requires minimatch 11 (eslint 10.15.0 and `@eslint/config-array` 0.23.6 require `^11.0.5`), so the typescript-eslint version doesn't matter: eslint alone pulls it in.
- The update is committed on `tooling-gate` (dbd1acf, eslint 10.13.0 → 10.15.0, typescript-eslint 8.72.0 → 8.73.0). It is reverted if the maintainer picks option (b).

## Acceptance criteria

- [x] The maintainer has picked an option, and the tree matches it.

## Notes

Options:

- **(a) Accept it.** Keep eslint 10.15.0 and typescript-eslint 8.73.0 with the package in the lockfile.
- **(b) Revert** to eslint 10.13.0 / typescript-eslint 8.72.0, reopen issue 0054 and accept the moderate minimatch denial-of-service finding in dev tools.
- **(c) An `overrides` entry:** ruled out, because it cannot remove a dependency of minimatch 11.

Recommendation: (a). The package is small, from the author of minimatch, which the tree already trusts, and it removes the minimatch finding.

Decision: on 2026-12-04 the maintainer accepted option (a). eslint 10.15.0 and typescript-eslint 8.73.0 stay, with `@isaacs/nonrecursive-glob-match` 1.1.0 in the lockfile as a transitive dev dependency. The tree already matches.
