<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Holidays and day rules

Public holidays and day rules change the required work of a day. The public holidays come from the holiday data built into restlos, for the plan's place of work. The day rules are part of the plan. Some types of calendar sources act on a day as they do. For each day, the [day detail](day-detail#reasons) names what decided its required work.

## Public holidays {#holidays}

restlos has holiday data for Germany only. It holds the statutory public holidays of each federal state and is correct from the year 2000 on. It holds no school holidays. A calendar source can show them ([Calendar sources](calendar-sources#ics)). 24 and 31 December are not public holidays. A plan models them as day rules ([Day rules](#rules)).

The plan's state decides which holidays apply. It is chosen in the step of the place of work in the dialog [New plan](new-plan#place) and in [Plan settings](plan-settings#place), or it comes from a rule set that has one, or from the plan on screen for the next period.

Some holidays apply only in a part of a state. They are local holidays, each with a checkbox in these places, and they apply only when the box is checked. The data holds no lists of municipalities, because those lists change. A local holiday applies by the place of work, not by the place of residence.

| State | Local holiday |
| --- | --- |
| Bavaria | Augsburger Friedensfest (Augsburg Peace Festival), 8 August, only in the City of Augsburg |
| Bavaria | Mariä Himmelfahrt (Assumption Day), 15 August, only in predominantly Catholic municipalities |
| Saxony, Thuringia | Fronleichnam (Corpus Christi), only in certain municipalities |

In Saarland, Assumption Day applies statewide, without a checkbox.

A public holiday lowers the required work to 0. In the calendar, a holiday has the background {ui:legend.holiday}, a holiday colour with dots. A holiday with a full day of required work shows as a working day.

## Day rules {#rules}

A day rule has one of three effects on the days it matches:

- **At most a value:** it lowers the required work to at most this value. A day that already needs less is left alone.
- **Exactly a value:** it sets the required work to this value, after all lowering layers, the public holidays included. Only a change by hand of the single date comes later. When several such rules give one day different values, the lower one wins, and the day has a problem.
- **Mandatory leave:** this share of the day is taken automatically and charges the allowance where it overlaps the working time. Mandatory leave changes only with its rule or calendar source. The calendar's actions and the leave bar change only own leave.

For a value below a full day, the rule says at which end of the day its effect lies: for the required work where the free time lies, with the work at the other end, and for mandatory leave where the leave lies. Without it, the effect lies at the end of the day, as on 24 December when the work stops at noon. Mandatory leave that lies wholly on time without work, on a day with required work, costs nothing, and the day has a problem.

A rule matches a fixed date every year, a day relative to Western or Orthodox Easter, a weekday before or after a date, the n-th weekday of a month, a single date, or a range of consecutive days, optionally only on some weekdays. It can be limited to a range of years.

Where the day rules of a plan come from:

- **{ui:new.workingTime.eves}:** this box in the step of the working time of the dialog [New plan](new-plan#working-time), in the steps of {ui:new.ways.empty}, gives the plan two day rules. On 24 and 31 December the required work is at most half a day, with the free half at the end of the day.
- **A rule set:** a plan from a rule set takes the rule set's day rules ([From a rule set](new-plan#rule-set)).
- **The next period:** the plan for the next period takes the day rules of the plan on screen ([Next period](new-plan#next-period)).
- **By hand:** a day rule can be written into the list `rules` of a plan file or a rule set.

No other dialog makes or edits a day rule: [Plan settings](plan-settings) doesn't edit them, and neither does a rule set on screen ([Edit a rule set](rule-sets#edit)). After a file is opened, the check lists likely mistakes in its day rules and in the entries of its calendar sources with a date rule or a range as Warnings, such as a rule that applies to no day ([Opening a file](files#open)).

In the calendar, a working day that a day rule frees wholly has the background {ui:legend.free}. A day with required work above 0 and below a full day has the background {ui:legend.halfRequired}. Mandatory leave has stripes. The day detail names each day rule of the day by its label, else by its ID, with its value ([Reasons](day-detail#reasons)).

Three types of calendar sources act like day rules:

- a calendar source of days off like a holiday lowers the required work to at most its share, as a public holiday does;
- a paid closure lowers the required work to 0;
- mandatory leave from a calendar source counts like mandatory leave from a day rule.

The other types of calendar sources don't change the required work ([Calendar sources](calendar-sources#ics)). Why the lowest required work wins is explained in [How restlos counts leave](counting).

## Outdated holiday data {#outdated}

The holiday data can become outdated. Laws change public holidays, and the municipalities of a local holiday change too. For Assumption Day in Bavaria, the Bavarian State Office for Statistics has used the 2022 census since 2025, which changed eight municipalities according to bayern.de. restlos fetches no holiday data, since it has no network access at runtime. The help's page {ui:about.title} shows when the sources of the holiday data were last checked.

Day rules and calendar sources, such as those from iCal files, can add a holiday that the data misses. Only a day rule with an exact value can undo a holiday of the data, and a change by hand of the single date comes last. This follows the order of the layers of the [required work](day-detail#required):

- **A holiday missing from the data:** a calendar source of days off like a holiday, or a day rule that lowers the required work, lowers it to its share or value, and with 0 as a public holiday does. The lowest value of all lowering layers wins. The calendar shows the days that such a calendar source frees, wholly or in part, as holidays.
- **A holiday in the data that doesn't apply:** no lowering layer can raise the required work that a public holiday lowers to 0, and no calendar source can either. A day rule that sets the required work to exactly a value comes after all lowering layers and sets the day's required work. No dialog of the app makes such a rule. It is written by hand into the plan file or the rule set.
- **Last:** a change by hand of the single date comes after the day rules. {ui:detail.override} in the [day detail](day-detail#by-hand) sets it for one day of a plan, also to a full day on a public holiday. The plan file keeps it in the list `overrides`.
