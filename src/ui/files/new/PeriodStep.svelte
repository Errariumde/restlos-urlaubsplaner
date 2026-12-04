<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import type { YearMonth } from "../../../engine/counting/types.ts";
  import { dayFromYmd, WEEKDAYS, type DayNumber, type Weekday } from "../../../engine/days.ts";
  import { UNITS_PER_DAY, type Units } from "../../../engine/weight.ts";
  import TextField from "../../controls/TextField.svelte";
  import { formatDate, formatDays, formatDecimal, formatList } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import type { CountryMeta, RuleSetMeta } from "../../worker/protocol.ts";
  import { unitKind } from "../new-bases.ts";
  import { parseAllowance, periodOf, type NewAnswers } from "../new-setup.ts";
  import PeriodFields from "./PeriodFields.svelte";

  // The third step of New, "Period and allowance": the period controls (`PeriodFields`), the allowance, and at the end
  // a summary of every answer. For a rule set, the summary starts with its name, marks the rows it fixes and says
  // when the week replaces the rule set's, each mark on a line below its value; a rule set from restlos marks its name
  // with its checked date and the warning. On a phone each row stacks.

  interface Props {
    country: CountryMeta;
    answers: NewAnswers;
    onchange: (answers: NewAnswers) => void;
    /** Today's month: it sets the years offered and whether the year's hint shows. */
    today: YearMonth;
    /** The code of the period's error (`order`, `tooLong` or `years`), shown below the last month or the year. */
    periodError?: string | undefined;
    /** The code of the allowance's error (`allowanceFormat`, `allowanceRange` or `allowanceDecimals`). */
    allowanceError?: string | undefined;
    /** The year select of a preset, for the focus on an error. */
    yearElement?: HTMLSelectElement | undefined;
    /** The custom period's last month select, for the focus on an error. */
    lastMonthElement?: HTMLSelectElement | undefined;
    /** The allowance field, for the focus on an error. */
    allowanceElement?: HTMLInputElement | undefined;
    /** The rule set New starts from. */
    ruleSet?: RuleSetMeta | undefined;
    /** The rule set's name in the UI language. */
    ruleSetName?: string | undefined;
    /** The oldest checked day of a rule set from restlos: its "Regelwerk" row then says where it comes from. */
    bundledChecked?: DayNumber | undefined;
    /** The rule set's week that the working time step offered: a week that differs from it replaces the rule set's. */
    preset?: Readonly<Record<Weekday, Units>> | undefined;
  }

  let {
    country,
    answers,
    onchange,
    today,
    periodError,
    allowanceError,
    yearElement = $bindable(),
    lastMonthElement = $bindable(),
    allowanceElement = $bindable(),
    ruleSet,
    ruleSetName,
    bundledChecked,
    preset,
  }: Props = $props();

  const uid = $props.id();

  const choice = $derived(answers.period);

  // The summary.
  const stateName = $derived.by(() => {
    const region = country.regions.find((candidate) => candidate.id === answers.state);
    return region === undefined ? undefined : i18n.t(region.nameKey);
  });
  const rulesOfState = $derived(answers.state === undefined ? [] : country.localRules.filter((rule) => rule.regions.includes(answers.state ?? "")));
  const chosenRules = $derived(rulesOfState.filter((rule) => answers.options[rule.id] === true).map((rule) => i18n.t(rule.nameKey)));
  const weekDays = $derived(WEEKDAYS.reduce((sum, weekday) => sum + answers.week[weekday], 0) / UNITS_PER_DAY);
  const range = $derived.by(() => {
    const result = periodOf(choice);
    if (!result.ok) return undefined;
    const month = (at: YearMonth): string => formatDate(dayFromYmd(at.year, at.month, 1), i18n.locale, "monthLongYear");
    return i18n.t("new.summary.range", { from: month(result.range.from), to: month(result.range.to) });
  });
  /** The rule set fixes the place of work and its local holidays when it has a state. */
  const placeFixed = $derived(ruleSet?.state !== undefined);
  const ownWeek = $derived(preset !== undefined && WEEKDAYS.some((weekday) => answers.week[weekday] !== preset[weekday]));
  const placeValue = $derived(
    stateName === undefined ? i18n.t(country.nameKey) : i18n.t("new.summary.placeValue", { state: stateName, country: i18n.t(country.nameKey) }),
  );
  const localRulesValue = $derived(chosenRules.length > 0 ? formatList(chosenRules, i18n.locale) : i18n.t("new.summary.noLocalRules"));
  const weekValue = $derived(i18n.t("new.summary.weekValue", { days: formatDecimal(weekDays, i18n.locale), count: weekDays }));
  /** The marks of the rows a rule set fixes or replaces, each on a line of its own below the value. */
  const fromRuleSet = $derived(i18n.t("new.summary.fromRuleSet"));
  /** A rule set from restlos: the warning and its checked date again, just before Create. */
  const bundledMark = $derived(
    bundledChecked === undefined ? undefined : i18n.t("new.summary.bundledMark", { date: formatDate(bundledChecked, i18n.locale, "longNoWeekday") }),
  );
  const minUnitValue = $derived.by(() => {
    if (ruleSet === undefined) return answers.minUnit === UNITS_PER_DAY ? i18n.t("new.workingTime.wholeDays") : i18n.t("new.workingTime.halfDays");
    const unit = unitKind(ruleSet.minUnit);
    return i18n.t("new.summary.minUnitFixed", { unit, fraction: formatDays(ruleSet.minUnit, i18n.locale) });
  });
  const allowanceDays = $derived.by(() => {
    const result = parseAllowance(answers.allowance);
    return result.ok ? result.units / UNITS_PER_DAY : undefined;
  });
</script>

<PeriodFields {answers} {onchange} {today} {periodError} bind:yearElement bind:lastMonthElement />
<TextField
  label={i18n.t("new.allowance.label")}
  value={answers.allowance}
  inputmode="decimal"
  width="short"
  hint={i18n.t("new.allowance.hint")}
  error={allowanceError === undefined ? undefined : i18n.t("new.allowance.error", { code: allowanceError })}
  bind:element={allowanceElement}
  oninput={(value: string) => onchange({ ...answers, allowance: value })}
/>
<!-- Without white space between the lines: a drag or a copy of the value takes its text as it shows. -->
{#snippet value(text: string, mark: string | undefined)}
  <dd><span>{text}</span>{#if mark !== undefined}<span class="mark">{mark}</span>{/if}</dd>
{/snippet}
<section class="summary" aria-labelledby="{uid}-summary">
  <h4 id="{uid}-summary">{i18n.t("new.summary.title")}</h4>
  <dl>
    {#if ruleSetName !== undefined}
      <div>
        <dt>{i18n.t("new.summary.ruleSet")}</dt>
        {@render value(ruleSetName, bundledMark)}
      </div>
    {/if}
    <div>
      <dt>{i18n.t("new.summary.place")}</dt>
      {@render value(placeValue, placeFixed ? fromRuleSet : undefined)}
    </div>
    {#if rulesOfState.length > 0}
      <div>
        <dt>{i18n.t("new.summary.localRules")}</dt>
        {@render value(localRulesValue, placeFixed ? fromRuleSet : undefined)}
      </div>
    {/if}
    <div>
      <dt>{i18n.t("new.workingTime.week")}</dt>
      {@render value(weekValue, ownWeek ? i18n.t("new.summary.ownWeek") : undefined)}
    </div>
    <!-- A rule set brings its own rules for 24 and 31 December, and no box asks for them. -->
    {#if ruleSet === undefined}
      <div>
        <dt>{i18n.t("new.summary.eves")}</dt>
        <dd>{i18n.t("new.summary.evesValue", { on: answers.eves ? "yes" : "no" })}</dd>
      </div>
    {/if}
    <div>
      <dt>{i18n.t("new.workingTime.minUnit")}</dt>
      {@render value(minUnitValue, ruleSet === undefined ? undefined : fromRuleSet)}
    </div>
    {#if range !== undefined}
      <div>
        <dt>{i18n.t("new.period.legend")}</dt>
        <dd>{range}</dd>
      </div>
    {/if}
    {#if allowanceDays !== undefined}
      <div>
        <dt>{i18n.t("new.summary.allowance")}</dt>
        <dd>{i18n.t("new.summary.allowanceValue", { days: formatDecimal(allowanceDays, i18n.locale), count: allowanceDays })}</dd>
      </div>
    {/if}
  </dl>
</section>

<style>
  @layer components {
    .summary {
      padding-block-start: var(--space-3);
      border-block-start: 1px solid var(--r-border);
    }

    h4 {
      margin: 0;
      margin-block-end: var(--space-2);
      font-size: var(--font-size-2);
    }

    /* Two columns: the labels, and the values lined up beside them. */
    dl {
      display: grid;
      grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
      gap: var(--space-1) var(--space-3);
      margin: 0;
    }

    dl > div {
      display: contents;
    }

    dt {
      color: var(--r-text-muted);
    }

    dd {
      display: flex;
      flex-direction: column;
      margin: 0;
    }

    /* A rule set's mark: a line of its own below the value. */
    .mark {
      color: var(--r-text-muted);
      font-size: var(--font-size-1);
    }

    /* On a phone each row stacks: the label on its own line, the value below it. */
    @media (width < 32.5rem) {
      dl {
        grid-template-columns: minmax(0, 1fr);
        row-gap: 0;
      }

      dl > div:not(:last-child) > dd {
        margin-block-end: var(--space-2);
      }
    }
  }
</style>
