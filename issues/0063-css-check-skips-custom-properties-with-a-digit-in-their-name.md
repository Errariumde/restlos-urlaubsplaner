---
status: open
priority: 3
area: checks, CSS
branch:
created: 2026-11-21
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# CSS check skips custom properties with a digit in their name

## Problem

The CSS check (`scripts/css-rules.ts`) checks no rule on a declaration whose property name contains a digit. A custom property such as `--space-2: #fff` or `--accent-1: repeating-linear-gradient(45deg, …)` outside `src/ui/styles/tokens.css` passes, although the colour rule and the gradient rule should fail it. Custom properties without a digit, such as `--r-border`, are checked.

## Context

`declarationErrors` finds declarations with the pattern `/(?:^|[{;}])\s*([a-zA-Z-]+)\s*:\s*([^;{}]*)(?=[;}])/g`. The name class `[a-zA-Z-]` has no digits, so `--space-2:` never matches. The rules the check enforces are listed in `docs/dev/en/reference/controls.md`, "Styles".

## Acceptance criteria

- [ ] A test in `tests/scripts/css-rules.test.ts` shows that a literal colour and a repeating gradient without `in srgb` in a custom property with a digit in its name (`--space-2`, `--accent-1`) fail outside `tokens.css`.
- [ ] The existing tests still pass, and `npm run check` passes on the current styles.
- [ ] `controls.md`, "Styles", no longer names the gap.

## Notes

Likely fix: allow digits after the first character of the name, for example `([a-zA-Z-][\w-]*)`. Then check that no selector or value in the current styles is taken for a declaration.
