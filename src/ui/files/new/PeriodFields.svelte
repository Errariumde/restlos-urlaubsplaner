<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts" generics="T extends { period: PeriodChoice }">
  import type { YearMonth } from "../../../engine/counting/types.ts";
  import { dayFromYmd } from "../../../engine/days.ts";
  import RadioGroup from "../../controls/RadioGroup.svelte";
  import Select from "../../controls/Select.svelte";
  import { formatDate } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { endYearChoices, yearChoices, type PeriodChoice } from "../new-setup.ts";

  // The period controls of New: the presets with their range, and a year select or the custom period's first and
  // last month. Empty's third step, the next period's page and the Plan settings dialog use them. The years offered
  // are those of today's month, with the chosen years added, so a period preset from a plan far off still shows.

  interface Props {
    /** The answers, of which these controls change the period. */
    answers: T;
    onchange: (answers: T) => void;
    /** Today's month: it sets the years offered and whether the year's hint shows. */
    today: YearMonth;
    /** The code of the period's error (`order`, `tooLong` or `years`), shown below the last month or the year. */
    periodError?: string | undefined;
    /** A text of the period's error in place of the one `periodError` names, such as the Plan settings dialog's refusals. */
    periodMessage?: string | undefined;
    /** The year select of a preset, for the focus on an error. */
    yearElement?: HTMLSelectElement | undefined;
    /** The custom period's last month select, for the focus on an error. */
    lastMonthElement?: HTMLSelectElement | undefined;
    /** Whether the year's hint on the October preset may show: only where the preset follows today's month. */
    yearHint?: boolean;
  }

  let { answers, onchange, today, periodError, periodMessage, yearElement = $bindable(), lastMonthElement = $bindable(), yearHint = true }: Props = $props();

  const choice = $derived(answers.period);
  /** The year the presets show: a preset's own year, or the custom period's first. */
  const year = $derived(choice.kind === "custom" ? choice.from.year : choice.year);

  /** `years` with `chosen` added in order, as select options. */
  function optionsWith(years: readonly number[], chosen: number): { value: string; label: string }[] {
    const all = years.includes(chosen) ? [...years] : [...years, chosen].sort((a, b) => a - b);
    return all.map((value) => ({ value: String(value), label: String(value) }));
  }

  const years = $derived(optionsWith(yearChoices(today), year));
  const endYears = $derived(optionsWith(endYearChoices(today), choice.kind === "custom" ? choice.to.year : year));
  const months = $derived(
    Array.from({ length: 12 }, (_, index) => ({ value: String(index + 1), label: formatDate(dayFromYmd(2000, index + 1, 1), i18n.locale, "month") })),
  );

  const presets = $derived([
    { value: "calendarYear", label: i18n.t("new.period.calendarYear"), hint: i18n.t("new.period.calendarYearRange", { year: String(year) }) },
    {
      value: "yearAndJanuary",
      label: i18n.t("new.period.yearAndJanuary"),
      hint: i18n.t("new.period.yearAndJanuaryRange", { year: String(year), next: String(year + 1) }),
    },
    { value: "custom", label: i18n.t("new.period.custom") },
  ]);

  const periodText = $derived(periodMessage ?? (periodError === undefined ? undefined : i18n.t("new.period.error", { code: periodError })));

  /** A preset keeps the year; the custom period starts as that year's January to December. */
  function chooseKind(kind: string): void {
    let period: PeriodChoice;
    if (kind === "custom") period = { kind, from: { year, month: 1 }, to: { year, month: 12 } };
    else if (kind === "calendarYear" || kind === "yearAndJanuary") period = { kind, year };
    else return;
    onchange({ ...answers, period });
  }

  function chooseYear(value: string): void {
    if (choice.kind !== "custom") onchange({ ...answers, period: { kind: choice.kind, year: Number(value) } });
  }

  function setEnd(end: "from" | "to", part: "year" | "month", value: string): void {
    if (choice.kind !== "custom") return;
    onchange({ ...answers, period: { ...choice, [end]: { ...choice[end], [part]: Number(value) } } });
  }
</script>

<div class="period">
  <RadioGroup legend={i18n.t("new.period.legend")} options={presets} value={choice.kind} onchange={chooseKind} />
  {#if choice.kind === "custom"}
    <div class="custom">
      <fieldset class="end">
        <legend class="field-label">{i18n.t("new.period.first")}</legend>
        <Select label={i18n.t("new.period.month")} options={months} value={String(choice.from.month)} onchange={(value: string) => setEnd("from", "month", value)} />
        <Select label={i18n.t("new.period.year")} options={years} value={String(choice.from.year)} onchange={(value: string) => setEnd("from", "year", value)} />
      </fieldset>
      <fieldset class="end">
        <legend class="field-label">{i18n.t("new.period.last")}</legend>
        <Select
          label={i18n.t("new.period.month")}
          options={months}
          value={String(choice.to.month)}
          error={periodText}
          bind:element={lastMonthElement}
          onchange={(value: string) => setEnd("to", "month", value)}
        />
        <Select label={i18n.t("new.period.year")} options={endYears} value={String(choice.to.year)} onchange={(value: string) => setEnd("to", "year", value)} />
      </fieldset>
    </div>
  {:else}
    <Select
      label={i18n.t("new.period.year")}
      options={years}
      value={String(choice.year)}
      hint={yearHint && today.month >= 10 ? i18n.t("new.period.yearHint") : undefined}
      error={periodText}
      bind:element={yearElement}
      onchange={chooseYear}
    />
  {/if}
</div>

<style>
  @layer components {
    .period {
      display: grid;
      gap: var(--space-3);
    }

    /* Grids, not flex columns: in a flex column WebKit's first layout leaves a gap of a legend's height below a
       fieldset. */
    .custom {
      display: grid;
      gap: var(--space-4);
    }

    /* Month and year in two fixed, equal columns in both rows: an error below one select doesn't push the other. */
    .end {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 12rem));
      align-items: start;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    .end :global(.field-input) {
      inline-size: 100%;
      min-inline-size: 0;
    }

    .end > legend {
      padding: 0;
      margin-block-end: var(--space-1);
    }
  }
</style>
