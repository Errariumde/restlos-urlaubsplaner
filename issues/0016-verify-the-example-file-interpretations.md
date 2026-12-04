---
status: done
priority: 3
area: examples
branch: wp-bundled-rule-sets
created: 2026-10-23
closed: 2026-12-01
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Verify the interpretations in the example files

## Problem

Five points in the example files rest on our own reading or on a source we couldn't open. On 2026-10-23 the maintainer kept them as they are, without having verified them.

## Context

- The final report of branch `file-format` (2026-10-19).
- Decision 2d of the design of 2026-10-23.

## Acceptance criteria

- [x] **Metall-Elektro BW** (`examples/rules/metall-elektro-bw.regeln.json`), § 27: when 24 or 31 December falls on a Sunday, the file treats Saturday 23 or 30 December as the day "immediately before". Confirmed or corrected. Outcome: corrected; the Saturday rules are gone, because the MTV of 12 November 2024 names only the working days immediately before the holidays, and the description says the wording gives no earlier end on the Saturday before.
- [x] **Versicherungen** (`examples/rules/versicherungen.regeln.json`): the description recommends setting Saturday to 0 required work, citing MTV § 13. Confirmed or corrected. Outcome: confirmed against § 13 Ziff. 1, and the source moved to the MTV of 3 November 2026; the description adds that the MTV leaves the leave count open when another weekday is off in return for the Saturday.
- [x] **Karneval Rheinland** (`examples/rules/karneval-rheinland.regeln.json`) keeps "Vorschlag 2026" in its name. Confirmed or changed. Outcome: renamed "Karneval im Rheinland (betriebliche Praxis, Vorschlag, Stand 2026)".
- [x] **The Muster AG plans** (City of Augsburg) set `assumption: true`. Checked against the city's official list, which can only be searched through a form. Outcome: confirmed from the Bavarian State Office for Statistics: the map in its 2025 yearbook, on the basis of the Census 2022, shows the city of Augsburg as a community where 15 August is a public holiday; the plans keep `assumption: true`.
- [x] **IHK Köln:** its page couldn't be opened, so it isn't cited. Either cited from a page that opens, or left out for good. Outcome: cited; the page "Rosenmontag – Feiertag im Rheinland?" opens and is a reference of both Karneval rules.
- [x] All of the above are done before the app offers the examples as templates ("New → From rule set"). Outcome: met: all points were settled before New offered the rule sets from restlos.

## Notes

- On 2026-12-01 every reference of the six rule sets from restlos, which New offers, was opened again and its `checked` set to that day. The TV-H reference of `oeffentlicher-dienst` moved to the text as amended by amending agreement No. 24 of 24 May 2024, whose § 6 Abs. 3 reads as before.
