<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Counting part-time work

Part-time work is commonly counted in one of two ways: a weekday without work has required work 0 and the allowance is reduced, or every working day has required work ½. restlos can count either, since both are a work week. It doesn't decide which way applies to a contract, and it doesn't compute the allowance: the allowance is the number entered in the plan, kept to the nearest 1/480 day. A day's cost is the overlap of its leave with its working time, as [How restlos counts leave](counting) explains.

This page describes the law and the courts only as far as their texts say it. It is no legal advice.

## Free weekdays and a reduced allowance

In the first way, each weekday without work is {ui:new.workingTime.free}, and each working day is {ui:new.workingTime.full}. A day of leave on a working day then costs a full day of the allowance. A free weekday has no work, so leave there would cost nothing, and the calendar's actions set none there. The allowance counts the person's own working days, and so it is lower for fewer working days.

That matches how the Federal Leave Act (Bundesurlaubsgesetz, BUrlG) and the Federal Labour Court count leave. § 3 BUrlG sets the leave at a minimum of 24 Werktage a year, and Werktage are all calendar days that are neither Sundays nor public holidays. According to a judgment of the Federal Labour Court (Bundesarbeitsgericht) of 3 December 2019, file number 9 AZR 33/19, the section assumes work on six days of the week, and the legal leave falls or rises when the work is spread over fewer or more days of the week. The court divides the 24 Werktage by 312 Werktage and multiplies the result by the days with a duty to work in the year. It counts the working days, not the hours. The same judgment says that a law, or an agreement that § 13 BUrlG allows, can lead to another calculation.

As an example of that formula, with the law's 24 Werktage: a four-day week has 4 × 52 = 208 days with work in a year, and 24 × 208 ÷ 312 = 16 days of leave.

## Required work ½ on every day

In the second way, every working day is {ui:new.workingTime.half}. A full day of leave on such a day costs ½ of a day of the allowance. The allowance thus counts full days: as an example, an allowance of 10 days covers 20 such days off. In restlos, the work of a {ui:new.workingTime.half} weekday lies at the start of the day, so leave that lies only in the afternoon costs nothing, and the day has a problem.

## The same time off, other numbers

Both ways can describe the same days off. They differ in what one day of the allowance stands for: one of the person's own working days in the first way, a full day of work in the second. restlos subtracts each day's cost from the allowance as entered, so the number only means something together with the work week it was entered for.

## A change within the year

According to the same judgment of the Federal Labour Court, the legal leave of a year in which the number of working days changes is computed for each period of employment with its own working days. A rule set can hold a work week with start dates, and restlos counts each day by the week that holds on it. The plan still has one allowance for its whole period, the one entered.

## Partial entitlements and rounding

§ 5 BUrlG gives one twelfth of the yearly leave for each full month of employment in three cases: for the times of a calendar year for which the employee gains no full entitlement because the waiting period isn't completed in that year, when the employment ends before the waiting period is completed, and when it ends after the waiting period in the first half of a calendar year. In these cases, fractions of leave days that make at least half a day are rounded up to full days, as § 5 Abs. 2 states.

restlos rounds no allowance to whole days. It keeps the number entered, with at most two decimal places, to the nearest 1/480 day, its smallest unit: 16.67 days, for example, is kept as 8002/480 days.
