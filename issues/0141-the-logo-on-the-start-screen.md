---
status: waiting
priority: 3
area: design, start screen
branch:
created: 2026-12-02
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The logo on the start screen

## Problem

The start screen shows the app's name "restlos" as a text heading (`docs/dev/en/reference/start-screen.md`, "Start screen"). The logo of issue 0060 (logo and icon) shows six month pages, the ship and the name as a wordmark; it was first drawn as a logo for the start screen, but its place there was never decided. Issue 0060 lists the places of the logo and the icon: About and Licenses, the landing page, the documentation header, the favicon and the manifest icons. The start screen isn't among them. Where the logo appears is part of its design, which `AGENTS.md` reserves for the maintainer ("Decisions" under "Working style").

## Context

- The About page of the help shows the logo as an `<img>` made from `src/ui/brand/restlos-logo.svg`, with the wordmark in the page's text colour. It is in the built HTML already, so the start screen could show it without growing the file.
- The start screen's heading has `tabindex="-1"` and takes the focus when Close brings the start screen back.

## Acceptance criteria

- [ ] The maintainer has decided whether the start screen shows the logo, and how.

## Notes

- **Question.** Does the start screen show the logo?
- **Options.**
  - (a) The logo in place of the heading's text: the heading keeps the accessible name "restlos" and its focus, and the logo is the visible name, at most about 20rem wide.
  - (b) The logo above the heading, which stays as it is: the name then shows twice.
  - (c) No logo on the start screen: the start screen stays as it is.
- **Recommendation.** (a): the logo was drawn for the start screen, it costs no size there, and the heading's name and focus stay as they are.
