<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# How restlos counts leave

Every day has a required work value: how much work is owed that day. Leave takes a share of the day off. Its cost is how much of that leave overlaps the day's working time. restlos computes in whole units, 480 to a day. The [day detail](day-detail) shows these values for one day.

## Cost as the overlap with the working time

Leave on time that is free anyway costs nothing. Take 24 December with work until noon. Half a day of leave in the afternoon costs nothing there. It changes nothing, and the day has a problem. Half a day in the morning costs ½, and the whole day is free.

So a day never costs more than the work it frees. A full day of leave on that 24 December costs ½ as well.

## Units smaller than a day

Whole units keep sums of shares exact, however many days a plan adds up. A day has 480 units, and 480 = 2⁵ · 3 · 5. So halves, quarters and every further halving down to 1/32 day are whole numbers of units, and so are thirds and fifths.

Planning down to 1/32 day therefore needs no change to the file format or the calculation. Existing plan files need no conversion either.

The calendar's clicks, keys and ranges set full days, and half days where the plan's [smallest leave unit](plan-settings#working-time) allows them. The day detail's [leave bar](day-detail#leave-bar) offers the plan's smallest leave unit, with at most 32 parts to a day. A finer unit is drawn in its smallest multiple that gives at most 32 parts.

Two other ways were rejected:

- **Floating-point numbers:** sums of fractions such as ⅓ or 1/10 are not exact in that form, so totals would drift.
- **A fixed set of 0, ½ and 1:** finer leave, a ¾ day or a part-time weekday could not be expressed. Adding them later would change the file format and the calculation.

## The lowest required work wins

The required work starts from the work week's value for the weekday. Layers on top of it are public holidays, paid closures, calendar sources of the type that gives a day off like a holiday, and day rules that lower the required work ([Required work](day-detail#required)). How part-time work can be counted is explained in [Counting part-time work](part-time-counting).

The lowest of these values decides. So none of these layers can make a day more expensive.

A day rule that sets the required work to exactly a value comes after these layers. When several such rules give one day different values, the lower one wins, and the day has a problem. That matches the lowering layers, where a rule never makes a day more expensive.

A change by hand of the single date comes last.

## Own leave under mandatory leave

Mandatory leave comes from day rules and calendar sources. The calendar's actions and the leave bar change only own leave. On different parts of the day, own and mandatory leave add up. On the same time they count once, so the cost is never more than the working time.

Own leave that lies wholly under mandatory leave therefore costs nothing extra. It isn't reported as a problem, and the leave bar locks such parts.
