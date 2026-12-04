<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Goals and scope

restlos is a personal vacation planner for one person, delivered as a single HTML file that runs offline. It calculates public holidays, plans leave with a click and shows the allowance live. It exports the leave as .ics. Exporting the plan for a PDF is planned for version 1 ([Roadmap](roadmap.md)).

A plan file holds everything for one person's planning period, a copy of the rules included. Rules can be shared as a rule set per company or collective agreement. The next year is created as a new file based on the old one.

restlos is for employees, initially in Germany, who plan their annual leave including bridge days. They pass the plan on to their calendar, their partner or their boss.

## Non-goals

- **No team or approval workflow, no accounts, no server, no synchronization:** restlos has none of these. It is one offline file without network access at runtime: its Content Security Policy sets `connect-src 'none'` ([Security](../reference/security.md)). The data stays on the device ([Delivery format](delivery-format.md)). And restlos is a personal planner for one person.
- **No hour accounts:** restlos has no hour accounts.
- **No automatic carry-over of remaining leave:** restlos has no automatic carry-over. The allowance includes the previous year's remaining days, entered by hand ([Plan](../reference/file-format.md#plan)).
- **No lunar or other non-Gregorian calendars in the rule core:** the rule core has none. Such holidays come from an iCal calendar source, which is planned for version 1. A country-neutral core costs hardly any extra effort as long as it is limited to Gregorian and Easter-based rules ([Holiday sources](holiday-sources.md)).
- **No template editor in the app:** restlos has no template editor. Own templates are written with Typst outside the app and loaded into a plan.
- **No desktop wrapper (.exe, Tauri, Electron):** restlos has no desktop wrapper. The reasons are in [Delivery format](delivery-format.md).
- **No comparison of several contracts in one view:** restlos shows one plan at a time. A plan file holds exactly one plan (the "File formats" [hard rule](../../../../AGENTS.md#hard-rules)), and restlos is a personal planner for one person. Another person's leave days, for example a partner's, come as a calendar source.
- **No formal requirements management:** restlos has none. The size budget ([Single-file build](../reference/architecture.md#single-file-build)) and the [release checklist](../howto/release.md) apply.
- **No load-time target besides the one for the largest file:** restlos has one load-time target only. The target is in [Limits](../reference/file-format.md#limits); the release checklist measures it.
- **No legal advice:** restlos gives no legal advice. The user maps the rules of a collective agreement or a company with [day rules](../reference/day-rules-format.md). The project can't vouch for anyone's contract or law. So the rule sets that come with restlos say that the user checks them against their own contract, with no guarantee.
- **No tracking, no external fonts and no CDNs in the help or on the documentation website:** the help, which is part of the HTML, has none of these, and the website, planned for version 1, has none either.
