<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Counting model

How the engine computes a day's required work and the cost of its leave. The unit, the cost as an overlap, the order of the layers and the offer of the calendar's actions are set by the "Counting model" [hard rule](../../../../AGENTS.md#hard-rules). How weights, `take` and `part` are written is in [Plan files and rule sets](file-format.md#values). The reasons are in [Counting choices](../explanation/counting-choices.md).

## Cost of a day

`evaluateLeave` in `src/engine/counting/leave.ts` computes the cost in day positions: 0 is the start of the day, 480 its end.

- **Leave** lies at the start or the end of the day, as its `part` says; a full day covers the whole day. Leave from another plan lies at its span.
- **Working time** is one block as long as the required work. On a day with less work, the free time lies at the end unless the layer that decides the required work says `part: "start"` ([Part](day-rules-format.md#part)).
- **Work week:** its entries have no `part`, so on a part-time weekday the work lies at the start of the day (issue 0047, a part for work-week entries).
- **Cost:** the overlap of own and mandatory leave with the working time. Mandatory leave is not charged where another plan's leave lies, and own leave not where charged mandatory leave lies, so the cost is never more than the working time (`DayLeave` in `src/engine/counting/leave.ts`). Leave from another plan costs nothing in this plan.

| Day | Leave | Cost | Result |
| --- | --- | --- | --- |
| normal working day | full | 1 | full day off |
| normal working day | ½, either part | ½ | half day off |
| 24 Dec, work ½ in the morning | ½ afternoon | 0 | nothing changes; problem `leaveOnFreeTime` |
| 24 Dec, work ½ in the morning | ½ morning | ½ | full day off |
| 24 Dec, work ½ in the morning | full | ½ | full day off |
| Friday ½ from the work week | as on 24 Dec | | |
| ¾ day (free at the end) | ½ afternoon | ¼ | free from noon |
| ¾ day (free at the end) | ½ morning | ½ | ¼ is worked |
| ¾ day (free at the end) | full | ¾ | full day off |
| weekend, holiday | any | 0 | not selectable; problem `leaveWithoutRequiredWork` when it comes from a file |

The problems are reported by `computePlan` in `src/engine/counting/plan.ts`. The calendar's actions set no own leave on a day without required work, and the leave bar books no own leave that lies only on time without work.

Where partial leave lies also decides:

- whether the day joins a [stretch](#stretches), an unbroken run of time off;
- how it overlaps mandatory leave on the same day, see [Mandatory leave](#mandatory-leave);
- where the day cell and the day detail draw it. Half days are shown as morning or afternoon.

## Units

`UNITS_PER_DAY` in `src/engine/weight.ts` is 480. 480 = 2⁵ · 3 · 5, so ½, ⅓, ¼, ⅕, ⅙, ⅛, 1/16 and 1/32 are whole numbers of units.

- **Smallest leave unit:** the calendar plans in the open plan's `minUnit` ([Smallest leave unit](file-format.md#smallest-leave-unit)). Under a unit that ½ is no multiple of, such as `"1"`, H changes nothing and the hint line says that the plan has no half days (`src/ui/calendar/keyboard.svelte.ts`). The selection bar then offers no half day (`halfDayFits` in `src/ui/calendar/range.ts`).
- **Leave bar:** the day detail's leave bar splits the day into parts of `minUnit`, at most 32. A finer unit is drawn in its smallest multiple that gives at most 32 parts (`partCount` in `src/ui/calendar/leave-switch.ts`).
- **Display:** `formatDays` in `src/ui/i18n/format.ts` is the one function that writes day amounts. It is exact for every multiple of 1/480: the whole days, then the fraction in lowest terms, as a Unicode glyph where one exists ("12¾"), else as numerator/denominator, after a no-break space when whole days come first ("3/32", "1 3/32").
- **Day cell:** the fill of each share covers an area of the cell proportional to the share (`src/ui/calendar/day-leave.ts`).
- **Tests:** property tests in `tests/engine/counting/leave.test.ts` and `tests/engine/counting/plan.test.ts` compute with random multiples of 1/32 and of 1/480.

## Required work

`requiredWork` in `src/engine/counting/required.ts` computes a day's required work in the order of the "Counting model" [hard rule](../../../../AGENTS.md#hard-rules). The minimum is taken over the base value from the work week and every lowering layer that applies: built-in public holidays (0), `holiday` sources (their `required`, `"0"` … `"1"`), `paidClosure` sources (0) and `requiredAtMost` rules. Forced rules (`requiredExactly`) and the manual override of a single date: [Effects](day-rules-format.md#effects).

Where the free time lies when several layers give the same value: [Part](day-rules-format.md#part). The source types are listed in [Types](file-format.md#types). Mandatory leave, time off needed, `info` sources and leave from another plan are no layers: they don't change the required work.

Dismissing a time-off need for one day adds the date to the entry's exceptions, or removes a single-date entry of that date; the required work stays as it is ([Time off needed](file-format.md#time-off-needed), [Problems, Allowance panel](problems.md#allowance-panel)).

The result, `RequiredWork`, records where the value comes from:

- `value`: the required work;
- `freePart`: where the free time lies when `value` is below a full day;
- `layers`: every contribution of the day, each with its source: the work-week entry (`entryFrom`), public holidays (`ruleId`), `holiday` and `paidClosure` sources (`sourceId`), `requiredAtMost` and `requiredExactly` rules (`ruleId`) and the override;
- `decidedBy`: the layer that decides the value;
- `conflictingRules`: the IDs of `requiredExactly` rules with different values on the day, else empty.

## Mandatory leave

Mandatory leave comes from `mandatory` day rules ([Effects](day-rules-format.md#effects)) and `mandatory` sources ([Types](file-format.md#types)).

- **Changes:** the calendar's actions and the leave bar change only own leave (`changeFor` in `src/ui/calendar/range.ts`, `src/ui/calendar/leave-switch.ts`). Mandatory leave changes only with its rule or source.
- **With own leave:** on different parts of the day they add up; on the same part see [Part](day-rules-format.md#part). Own leave that lies wholly under mandatory leave is not reported as a problem, and the leave bar locks such parts.
- **With leave from another plan:** see [Leave from another plan](file-format.md#leave-from-another-plan).
- **On time without work:** mandatory leave that lies wholly on time without work, on a day with required work, costs nothing and is reported as `mandatoryOnFreeTime` ([Kinds](problems.md#kinds)).

## Work week

The work week is a list of entries with start dates ([Work week](file-format.md#work-week)). The list has no end date: the rules describe ongoing employment, and there is no separate state for days before or after it.

Part-year work is expressed with a work-week entry whose values are all `"0"`, or with a day rule. Those days count as off.

## Totals

`computePlan` in `src/engine/counting/plan.ts` returns the totals as `PlanTotals`:

- **Planned:** the sum of the costs of all days in the plan period, own and mandatory leave.
- **Remaining:** allowance − planned. It may be negative.
- **Per calendar year:** the costs summed by the calendar year of the day, within the plan period. Every calendar year the period touches has an entry, in ascending order.

Days outside the plan period never cost anything.

## Stretches

`findStretches` in `src/engine/counting/stretches.ts` finds the stretches; `computePlan` returns every stretch with at least one day in the plan period.

- **Timeline:** laid end to end, the days' working times form one timeline. A stretch is a maximal interval on it without remaining work. Any work ends a stretch.
- **Days:** inside a stretch every day is wholly free. The first day adds its free time at the end, the last day its free time at the start.
- **Days off:** the length of the interval, in units.
- **Cost:** the cost inside the interval. Every unit of cost lies in exactly one stretch, so the costs of all stretches add up to planned.
- **Listed:** a stretch is listed (`listed`) when its cost is above 0 or it holds a paid closure. A paid closure is a day with required work 0 and a base value above 0 that has a `paidClosure` source or a `requiredAtMost` or `requiredExactly` rule of 0 (`closure`). A stretch of only weekends, public holidays, `holiday` sources or leave from another plan is not listed.
- **Beyond the period:** a stretch reaches beyond the plan period in both directions, up to `STRETCH_MARGIN_DAYS` (60) days. Only the cost inside the period counts.

Examples for 2027, where Ascension Day is Thursday 6 May and 24 and 31 December have `requiredAtMost` ½:

| Leave | Stretch | Cost → days off |
| --- | --- | --- |
| ½ on Fri 7 May, `start` | Thu 6 May to Fri 7 May noon | ½ → 1 ½ |
| ½ on Fri 7 May, `end` | Fri 7 May noon to Sun 9 May; Thursday is a separate stretch that is not listed | ½ → 2 ½ |
| full Mon 27 to Thu 30 Dec, ½ on Fri 31 Dec, `start` | Fri 24 Dec noon to Sun 2 Jan 2028 | 4 ½ → 9 ½ |
| as above, and ½ on Fri 24 Dec, `start` | Fri 24 Dec to Sun 2 Jan 2028 | 5 → 10 |

## Leave law

What the help states about German leave law, in [Counting part-time work](../../../user/en/explanation/part-time-counting.md). restlos applies none of it: the person enters the allowance, and no allowance is rounded to whole days. Each fact names its source and the day it was read.

- **§ 3 BUrlG** (the Federal Leave Act, Bundesurlaubsgesetz), the law's text at gesetze-im-internet.de, which shows no date of change (29 November 2026):
  - The leave is at least 24 Werktage a year.
  - Werktage are all calendar days that are neither Sundays nor public holidays.
- **§ 5 BUrlG**, the law's text at gesetze-im-internet.de, which shows no date of change (29 November 2026):
  - Abs. 1 gives one twelfth of the yearly leave for each full month of employment in three cases: (a) for the times of a calendar year for which the employee gains no full entitlement because the waiting period isn't completed in that year; (b) when the employment ends before the waiting period is completed; (c) when it ends after the waiting period in the first half of a calendar year.
  - Abs. 2: fractions of leave days that make at least half a day are rounded up to full days.
- **The Federal Labour Court (Bundesarbeitsgericht), judgment of 3 December 2019, 9 AZR 33/19** (29 November 2026):
  - Rn. 12: § 3 BUrlG assumes a duty to work on six days of the calendar week; when the work is spread over fewer or more days of the week, the leave falls or rises accordingly. The leave is 24 Werktage × the days with a duty to work in the year ÷ 312 Werktage. When the days with work change within the year, the leave is computed for each period with its own days.
  - Rn. 13: a law, or an agreement that § 13 BUrlG allows, can lead to another calculation.
  - Rn. 36: the calculation counts working days, not hours.
