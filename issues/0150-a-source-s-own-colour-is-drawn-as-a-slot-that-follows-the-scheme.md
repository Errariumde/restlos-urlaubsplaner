---
status: done
priority: 3
area: docs, ui, colours
branch: wp-colour-schemes
created: 2026-12-04
closed: 2026-12-04
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A source's own colour is drawn as a slot that follows the scheme

## Problem

`docs/dev/en/reference/colors.md` ("High contrast") and the help topic `colors` in both languages (`docs/user/*/reference/colors.md`, "Own colors of sources") say that a calendar source with its own colour (`{ "rgb": … }` in the file) keeps that colour in every scheme. The app never draws that colour: `sourceAccent` in `src/ui/calendar/cell-lanes.ts` gives such a source the accent slot of its place in the sources list, and the cells, the day detail, the legend, the sources list and the print draw that slot, as `docs/dev/en/reference/calendar-sources.md` says for the sources dialog ("Farbe aus der Datei, gezeigt wie Farbe {n}"). So the source's line changes with the scheme like any slot.

## Context

Noticed while documenting the print palette per scheme (`docs/dev/en/reference/print.md`, "Paper"), on the branch `colour-schemes-builtin`.

## Acceptance criteria

- [x] Either the reference and the help topic say what is built (an own colour is kept in the file and drawn like the slot of the source's place, which follows the scheme), with `npm run help:sync -- de reference/colors.md` re-recorded,
- [ ] or the app draws the own colour in every scheme, and the reference pages of the cells, the legend and the print say so.

## Notes

- The first option is a docs fix. The second is a design call: an own colour isn't checked against a scheme's contrast and distance targets, which is why the slots exist.

## Resolution

The first option: `docs/dev/en/reference/colors.md` ("Colour schemes") and the help topic `colors` in both languages now say that an own colour stays in the file and the source is drawn like the slot of its place, which follows the scheme. The slots are what each scheme's contrast and distance targets cover. Drawing own colours in every scheme belongs to issue 0144 (own colour schemes and their editor).
