---
status: open
priority: 3
area: help
branch:
created: 2026-11-28
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Search in the help

## Problem

The help dialog has no search. Its Contents page lists every topic, grouped as "Erste Schritte", "Anleitungen", "Nachschlagen" and "Hintergrund", in the order of `docs/user/help.json`. About 20 topics fit one Contents page, which a reader scans in a few seconds. Once the help passes about 40 topics, the list gets too long to scan, and a search field becomes worth its cost.

## Context

- The dialog and its Contents page: `docs/dev/en/reference/help.md`, "The dialog"; `src/ui/help/HelpDialog.svelte` and `src/ui/help/HelpContents.svelte`.
- The help data is a closed tree per language in the HTML (`src/ui/help/tree.ts`), so a search runs over data the page already holds, with no network.
- The help has 23 topics: the tutorial, the how-tos, the reference topics of the dialogs and the explanations.

## Acceptance criteria

- [ ] Decided when the help passes about 40 topics: a search, or a reason why the Contents page still suffices.
- [ ] If a search is built: it finds topics by title and text in the UI's language, it works with the keyboard and a screen reader (a result count in a live region), and it needs no new package and no network.

## Notes

- Options: a field on the Contents page that filters its list by title; a full-text search over the tree with the matching section's anchor; the website's own search for the online docs only.
- Recommendation: start with filtering by title and section headings, since it fits the Contents page and costs little.
