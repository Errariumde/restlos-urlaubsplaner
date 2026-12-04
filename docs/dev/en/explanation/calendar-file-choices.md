<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar file choices

The `UID` of an event in a calendar file is the hash of a text: the plan's random `id` and what the event says of the leave or the holiday. Where the browser can't hash, an export gets random `UID`s. The facts are in [Calendar file](../reference/calendar-file.md).

## Why

- **A hash, not the contract ID with the date:** colleagues who use the same rule set share the contract ID, so their leave on the same day would collide in a shared calendar. RFC 7986 asks for `UID`s that identify nothing. The hash looks random and shows no date.
- **The plan's random `id`:** each plan has its own, so the `UID`s of two people's plans differ. "Save as" gives a new `id` and with it new `UID`s.
- **What the event says:** an edit that the event doesn't show, such as a note, keeps the `UID`. An edit that it shows, such as a moved day, gives another one. Only an exact copy has the same `UID`. It says nothing new, so the export writes it once.
- **Neither title nor language:** renaming the events never duplicates them. This is the one exception to the rule that an event never changes under its `UID`.
- **No rule or source for leave:** the spans of a day, with date, positions and kind, are unique in a plan. Charged spans of several rules are merged and carry no id.
- **Never a position in the file:** it shifts when an earlier entry is added.
- **An array with a version:** ids may contain any character, so the fields are a JSON array, which is unambiguous. Pinned keys and ids in the tests hold the form, because another form would duplicate every event.
- **The browser's hash:** `crypto.subtle` needs no hash code in the project. On 2 November 2026 it was there on a page from `file://` in Firefox ESR 153, Firefox 159 and Chromium 147. The hash isn't a security feature: it only makes the `UID` opaque and repeatable.
- **A fallback:** browsers offer `crypto.subtle` only on a page that is a secure context, so a page served over plain HTTP has none. `crypto.getRandomValues` is on every page. A file with random ids still works as a first import, and the dialog says what they mean for a second one.
- **All random or none:** a file with both kinds would update some events of an earlier import and duplicate the others.
- **Hashes only for a file:** the page hashes when it makes a file, so a change of a choice costs no hashes.
- **The years in the names, not the contract or the plan's name:** readers of a shared calendar see the calendar's name.
- **Opaque events without spans count as changed when the file is read back:** the writer writes leave opaque and holidays transparent. A calendar that drops the app's own properties then shows in the notice of changed events, instead of its leave going missing in silence.
- **Holidays carry a mark of their own:** many calendars drop `TRANSP` when it has its default value, or write every event opaque. Without the mark, every holiday of such a calendar would show as a changed event, and the notice would say that leave is missing when none is.
- **The export's zone in the file:** with it, the reader knows on which day a timed event's start lies for the person who exported it, so a timed event moved by one day in a calendar counts as changed, as an all-day event does. Without it, a move by one day near UTC can't be told from an export in a far zone, and the reader can only allow a day either way. The file thus shows the time zone chosen in the export dialog, which says roughly where its owner lives. It is written only when an event has a time, the only case the reader needs it. A floating time, and one whose `TZID` names a zone `Intl` doesn't know, such as the Windows names Outlook writes, have no instant to put in that zone, so for them the reader allows the day either way all the same.
- **A timed event read back by its start's day only:** its spans, not its times, say what it charges, and the times follow the half-day times of the export, which the reader doesn't know.
- **Spans sorted before they are checked:** RFC 5545 gives the properties of an event no order, and a calendar may write repeated ones in another order. The spans still say the same.
- **Overlapping events are none of them taken:** the reader can't know which of them the plan charged, and no day may be charged by a guess.
- **Changes counted once per set of spans as written:** a calendar that imported the file twice holds every event twice, and a change made to both copies is one change to the user. A change made to one copy leaves out nothing, because the other copy is taken.
- **A source's events transparent or opaque by type:** information and public holidays leave the person's time free, so a calendar that plans meetings shouldn't show them as busy. Mandatory leave, time off needed and a paid closure each take the time or need it free, so they show as busy.
- **A source's file without the plan's lines:** a source's events hold no spans, so the file can't be read back as leave from another plan; without the lines, "Urlaub aus anderem Plan…" sends the person to the iCal import, which reads the file as the source it was. The source's type at the calendar's level tells the reader that the shares on the events are the app's own.
- **A source's share on every event, not in the title only:** the title is in the language of the export and may be changed in a calendar; the share as a weight reads back exactly whatever the times, and an event without it shows that a calendar changed the file.
- **Repeats of whole days only:** a timed repeat's times would follow one zone and its clock changes, which the reader then has to undo for every occurrence. Single events for the chosen months avoid that, and a whole day has no times.
- **A yearly repeat without `validFrom` starts in the plan's first year:** iCal has no repeat without a start. The year the series starts in comes back as the entry's `validFrom`, and it lies no later than the months the person chose, so every day of them is in the file.
- **That start year in the series' id:** the start is the series' `DTSTART`, and the key holds the `DTSTART` as written, as every event's does, so the id says exactly what the calendar shows. The price: exported again with months that begin in an earlier year, the series starts earlier and gets a new `UID`. A calendar that updates by `UID` then holds both series, overlapping, until the person removes the old one.
- **No name in a source event's key:** names are texts in several languages and change with a rename, while the days the event says stay the same.
- **A number for a repeated key:** two entries with the same days, share and part differ only in their names, and for a source that only shows days, such as school dates, the name is what the person reads. So each gets its event; numbering in the order of the entries keeps the first event's id as it was and keeps every id the same from one export to the next, as long as the entries keep their order.
- **The export's bound is the read-back's:** a file that can be read but not added again would break the round trip the page promises, so the bound is the entries a source holds, not only the events the reader takes. The reader's step budgets are not part of the bound yet, so a source of many long weekly entries can still break it: issue 0108 (a source's calendar file can exceed what the iCal reader takes back).
- **A file of restlos without its plan's line is broken, not another calendar:** its events still hold spans, which only restlos writes, so the person learns to export it again instead of being sent to the iCal import. Two exports in one text are refused for the same reason: the reader can't take two plans as one source.

## What the reader can't see

- **A deleted event:** an event deleted in a calendar leaves no trace in the file, so its leave is missing without a notice.
- **One span kept of several:** a calendar that keeps only one of an event's `X-RESTLOS-SPAN` lines, such as the half day of leave of a day that also has half a day of mandatory leave, leaves the rest of that day out without a notice. A guard, such as spans that must start at the start of the day in an all-day event, would refuse correct files: an all-day event's spans start later when the free time lies at the start of the day. Whether real calendars keep only one value of a repeated property hasn't been tried.

## Rejected alternatives

- **The contract ID with the date:** it collides between colleagues and shows the date.
- **The same `UID` for a changed day, with a rising `SEQUENCE`:** programs that update events by `UID` would replace a changed day. With a new `UID` they show it twice, old and new. By the research of October 2026, Thunderbird, Nextcloud's web import and Apple never update on import, and classic Outlook duplicates. A separate calendar, deleted and imported again, works in every program and with either kind.
- **The worker writes the whole file:** it would have to wait for the page's hashes and know the titles of the UI language. The worker gives what the plan says, and the page adds texts and ids.
