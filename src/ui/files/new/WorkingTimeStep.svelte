<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { dayFromYmd, WEEKDAYS, type Weekday } from "../../../engine/days.ts";
  import { UNITS_PER_DAY, type Units } from "../../../engine/weight.ts";
  import Checkbox from "../../controls/Checkbox.svelte";
  import RadioGroup from "../../controls/RadioGroup.svelte";
  import { formatDate, formatDays } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import type { CountryMeta, RuleSetMeta } from "../../worker/protocol.ts";
  import { unitKind } from "../new-bases.ts";
  import type { NewAnswers } from "../new-setup.ts";

  // The second step of New, "Your working time": a radio group per weekday, the 24 and 31 December box, and the
  // smallest leave unit. For a rule set, the week starts from its preset, a line above it names a later week entry,
  // and the rule set's smallest leave unit shows as a line; there is no box, since the rule set brings its own rules.

  interface Props {
    country: CountryMeta;
    answers: NewAnswers;
    onchange: (answers: NewAnswers) => void;
    /** The rule set New starts from: it fixes the smallest leave unit and the 24 and 31 December. */
    ruleSet?: RuleSetMeta | undefined;
    /** The rule set's week on the first day of the default period, which the week starts from. */
    preset?: Readonly<Record<Weekday, Units>> | undefined;
    /** The day the rule set's week changes within the default period, for the line above the week. */
    weekChange?: number | undefined;
  }

  let { country, answers, onchange, ruleSet, preset, weekChange }: Props = $props();

  const uid = $props.id();
  /** 1 January 2024 was a Monday: the days from it name the weekdays in the UI language. */
  const MONDAY = dayFromYmd(2024, 1, 1);
  const HALF: Units = UNITS_PER_DAY / 2;
  const STEPS: readonly Units[] = [0, HALF, UNITS_PER_DAY];

  const stepLabels = $derived<Record<number, string>>({
    0: i18n.t("new.workingTime.free"),
    [HALF]: i18n.t("new.workingTime.half"),
    [UNITS_PER_DAY]: i18n.t("new.workingTime.full"),
  });

  /** The preset's week, the country's or the rule set's. */
  const week = $derived(preset ?? country.workWeek);
  /**
   * A weekday's value that is none of free, half and full is a fourth choice. With one, the week's rows share four
   * option columns, free, half, the fourth value and full, so that "full" lines up in every row.
   */
  const fourth = $derived(WEEKDAYS.some((weekday) => !STEPS.includes(week[weekday])));
  /** The columns' labels with a fourth choice; the third is the longest fourth value of the week. */
  const columns = $derived.by(() => {
    if (!fourth) return undefined;
    const others = WEEKDAYS.map((weekday) => week[weekday])
      .filter((units) => !STEPS.includes(units))
      .map((units) => formatDays(units, i18n.locale));
    const widest = others.reduce((longest, label) => (label.length > longest.length ? label : longest), "");
    return [i18n.t("new.workingTime.free"), i18n.t("new.workingTime.half"), widest, i18n.t("new.workingTime.full")];
  });

  const days = $derived(
    WEEKDAYS.map((weekday, index) => {
      const own = week[weekday];
      const option = (units: Units, column: number): { value: string; label: string; column: number } => ({
        value: String(units),
        label: stepLabels[units] ?? formatDays(units, i18n.locale),
        column,
      });
      const options = [option(0, 1), option(HALF, 2)];
      if (!STEPS.includes(own)) options.push(option(own, 3));
      options.push(option(UNITS_PER_DAY, fourth ? 4 : 3));
      return { weekday, name: formatDate(MONDAY + index, i18n.locale, "weekdayLong"), options };
    }),
  );

  const minUnits = $derived([
    { value: String(HALF), label: i18n.t("new.workingTime.halfDays"), hint: i18n.t("new.workingTime.halfDaysHint") },
    { value: String(UNITS_PER_DAY), label: i18n.t("new.workingTime.wholeDays"), hint: i18n.t("new.workingTime.wholeDaysHint") },
  ]);

  /** The rule set's smallest leave unit: whole days, half days, or a fraction of a day as the day detail writes it. */
  const fixedUnit = $derived.by(() => {
    if (ruleSet === undefined) return undefined;
    const unit = unitKind(ruleSet.minUnit);
    return i18n.t("new.workingTime.minUnitFixed", { unit, fraction: formatDays(ruleSet.minUnit, i18n.locale) });
  });

  function setDay(weekday: Weekday, value: string): void {
    onchange({ ...answers, week: { ...answers.week, [weekday]: Number(value) } });
  }
</script>

{#if weekChange !== undefined}
  <p id="{uid}-change" class="change">{i18n.t("new.workingTime.weekChange", { date: formatDate(weekChange, i18n.locale, "long") })}</p>
{/if}
<!-- The line on a later week entry describes the week it is about. -->
<fieldset class="week" aria-describedby={weekChange === undefined ? undefined : `${uid}-change`}>
  <legend class="field-label">{i18n.t("new.workingTime.week")}</legend>
  {#each days as day (day.weekday)}
    <RadioGroup
      legend={day.name}
      layout="row"
      legendSize="6.5rem"
      {columns}
      options={day.options}
      value={String(answers.week[day.weekday])}
      onchange={(value: string) => setDay(day.weekday, value)}
    />
  {/each}
</fieldset>
{#if fixedUnit !== undefined}
  <p class="unit">{fixedUnit}</p>
{:else}
  <div class="eves">
    <Checkbox
      label={i18n.t("new.workingTime.eves")}
      checked={answers.eves}
      describedby="{uid}-eves"
      onchange={(checked: boolean) => onchange({ ...answers, eves: checked })}
    />
    <p id="{uid}-eves" class="field-hint">{i18n.t("new.workingTime.evesHint")}</p>
  </div>
  <RadioGroup
    legend={i18n.t("new.workingTime.minUnit")}
    options={minUnits}
    value={String(answers.minUnit)}
    hint={i18n.t("new.workingTime.minUnitHint")}
    onchange={(value: string) => onchange({ ...answers, minUnit: Number(value) })}
  />
{/if}

<style>
  @layer components {
    .week {
      display: grid;
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    .week > legend {
      padding: 0;
      margin-block-end: var(--space-1);
    }

    .change,
    .unit {
      margin: 0;
    }

    .eves {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    /* The hint lines up with the label, after the box and its gap. */
    .eves > p {
      margin: 0;
      padding-inline-start: calc(1.125rem + var(--space-2));
    }
  }
</style>
