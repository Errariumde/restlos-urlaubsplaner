<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Counting choices

Every day has a required work value: how much work is owed. The user takes a share of the day off, and the cost is how much of that leave overlaps the day's working time. The engine calculates in integer units, 480 to a day. Version 1 sets full and half days with the calendar's clicks, keys and ranges; the day detail's leave bar offers the plan's smallest leave unit. The rules are in [Counting model](../reference/counting-model.md).

## Why

- **Integer units:** sums of shares stay exact, however many days a plan adds up.
- **480 to a day:** 480 = 2⁵ · 3 · 5, so halves, quarters and every further halving down to 1/32 day are whole numbers of units, and so are thirds and fifths. Planning down to 1/32 day works without changing the file format or the calculation, and without migrating data.
- **Cost as the overlap with the working time:** leave on time that is free anyway costs nothing, such as half a day on the afternoon of 24 December when work ends at noon. A day never costs more than the work it frees.
- **A work week with start dates:** a contract with a switch to part-time stays one file.
- **Own leave under mandatory leave is no problem:** own leave that lies wholly under mandatory leave costs nothing extra.
- **Mandatory leave on time without work is reported:** a rule author can't otherwise tell that a rule does nothing on a day. The sentence points to the rule or source, because the day itself can't change it.
- **The lower of two `requiredExactly` values:** when two `requiredExactly` rules give one day different values, the lower one wins. That matches the lowering layers, where a rule can never make a day more expensive.
- **A time-off need measured on the whole day:** free time from lowered required work covers a need as well as leave does. So the whole day counts, not only its working time.
- **`leapYearLength` as a warning, not an error:** a survey on 2026-10-18 of python-holidays 0.97 and date-holidays 3.37.0 covered all countries, subdivisions and categories from 2000 to 2040. It found no fixed-date multi-day holiday that crosses the end of February. Everything on 29 February is Easter-based, lunar or a substitute day, so a warning is enough.

## Rejected alternatives

- **Floats for shares of a day:** sums of fractions such as ⅓ or 1/10 are not exact in binary floating point, so totals would drift.
- **A fixed set of "only 0, ½, 1":** finer leave, a ¾ day or a part-time weekday could not be expressed, and adding them later would change the file format and the calculation.
- **`"full"` and `"half"` as values:** a word names only the shares it was made for. Every finer share would need a new word and a new case in the engine, where a weight string such as `"1/4"` covers any share.
