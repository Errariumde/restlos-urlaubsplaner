---
status: open
priority: 3
area: UI state, worker
branch:
created: 2026-11-24
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A worker that stops answering without an error

## Problem

When the engine worker stops answering and no `error` event comes, the page doesn't notice. There is no alert, a Save waits for ever, and Close then does nothing, because a save still runs. The plan's recovery copy stays, and its lock is held.

## Context

- Seen on 2026-11-24 by calling `terminate()` on the plan's worker from outside the app. No browser was seen doing this by itself.
- A worker that dies with an `error` event is handled (`engineError` in `src/ui/state/app.svelte.ts`; `docs/dev/en/reference/architecture.md`, "Worker").

## Acceptance criteria

- [ ] A worker that doesn't answer for long is said in an alert, and the user can leave the plan. Its recovery copy stays.

## Notes

A limit on the wait must not hit a large plan on a slow computer. A question ("still waiting") is safer than an end.
