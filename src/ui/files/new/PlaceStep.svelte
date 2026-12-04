<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Checkbox from "../../controls/Checkbox.svelte";
  import Select from "../../controls/Select.svelte";
  import { formatNumber } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import type { CountryMeta, RuleSetMeta } from "../../worker/protocol.ts";
  import { stateOptions, type NewAnswers } from "../new-setup.ts";

  // The first step of New, "Where do you work?": the country, the state, and below it that state's local rules. For a
  // rule set without a state, the rule set fixes the country, which shows as text; so does the Plan settings dialog.
  // For the rule set on screen, the state has a first choice "Kein Bundesland", which leaves the country alone.

  interface Props {
    countries: readonly CountryMeta[];
    answers: NewAnswers;
    onchange: (answers: NewAnswers) => void;
    /** The error below the state, such as no state chosen. */
    stateError?: string | undefined;
    /** The state's `<select>`, for the focus on an error. */
    stateElement?: HTMLSelectElement | undefined;
    /** The rule set New starts from: its country is fixed. */
    ruleSet?: RuleSetMeta | undefined;
    /** The country shows as text, without a select, as for a rule set: the Plan settings dialog keeps the plan's country. */
    countryFixed?: boolean;
    /** The state's first choice is "Kein Bundesland", with its hint: the rule set on screen may have no state. */
    noState?: boolean;
  }

  let { countries, answers, onchange, stateError, stateElement = $bindable(), ruleSet, countryFixed = false, noState = false }: Props = $props();

  const uid = $props.id();

  const country = $derived(countries.find((candidate) => candidate.id === answers.country));
  const countryOptions = $derived(countries.map((candidate) => ({ value: candidate.id, label: i18n.t(candidate.nameKey) })));
  // Sorted in the UI language: a language change sorts them again, and the chosen value stays.
  const sorted = $derived(country === undefined ? [] : stateOptions(country, (key) => i18n.t(key), i18n.lang));
  const states = $derived(noState ? [{ value: "", label: i18n.t("new.place.noStateChoice") }, ...sorted] : sorted);
  const chosenState = $derived(country?.regions.find((region) => region.id === answers.state));
  const rules = $derived(chosenState === undefined ? [] : (country?.localRules.filter((rule) => rule.regions.includes(chosenState.id)) ?? []));

  /** Another country starts from its own work week, without a state or local rules. */
  function chooseCountry(id: string): void {
    const chosen = countries.find((candidate) => candidate.id === id);
    if (chosen === undefined || chosen.id === answers.country) return;
    onchange({ ...answers, country: chosen.id, state: undefined, week: { ...chosen.workWeek }, options: {} });
  }

  /** A state, or with `noState` the empty value of "Kein Bundesland": no state and no local rules. */
  function chooseState(state: string): void {
    onchange(noState && state === "" ? { ...answers, state: undefined, options: {} } : { ...answers, state });
  }

  function toggle(id: string, checked: boolean): void {
    onchange({ ...answers, options: { ...answers.options, [id]: checked } });
  }
</script>

<div class="selects">
  {#if ruleSet === undefined && !countryFixed}
    <Select label={i18n.t("new.place.country")} options={countryOptions} value={answers.country} onchange={chooseCountry} />
  {:else if country !== undefined}
    <p class="fixed">{i18n.t("new.place.countryFixed", { country: i18n.t(country.nameKey) })}</p>
  {/if}
  <Select
    label={i18n.t("new.place.state")}
    options={states}
    value={chosenState?.id ?? (noState ? "" : undefined)}
    placeholder={i18n.t("new.place.statePlaceholder")}
    hint={noState ? i18n.t("new.place.noStateHint") : undefined}
    error={stateError}
    bind:element={stateElement}
    onchange={chooseState}
  />
</div>
{#if chosenState !== undefined && rules.length > 0}
  <!-- Shown with the state, not announced: the line names the group of boxes below it. -->
  <fieldset class="rules">
    <legend>
      {i18n.t("new.place.localRules", {
        count: rules.length,
        number: formatNumber(rules.length, i18n.locale),
        state: i18n.t(chosenState.nameKey),
      })}
    </legend>
    {#each rules as rule (rule.id)}
      <div class="rule">
        <!-- The label is the rule's name only; the explanation describes the box, and the links follow outside the label. -->
        <Checkbox
          label={i18n.t(rule.nameKey)}
          checked={answers.options[rule.id] === true}
          describedby="{uid}-{rule.id}"
          onchange={(checked: boolean) => toggle(rule.id, checked)}
        />
        <p id="{uid}-{rule.id}" class="field-hint">{i18n.t(rule.explanationKey)}</p>
        {#if rule.sources.length > 0}
          <ul class="sources">
            {#each rule.sources as source (source.url)}
              <li><a href={source.url} target="_blank" rel="noreferrer">{i18n.t("new.place.source", { title: source.title })}</a></li>
            {/each}
          </ul>
        {/if}
      </div>
    {/each}
  </fieldset>
{/if}

<style>
  @layer components {
    .selects {
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
    }

    .fixed {
      margin: 0;
    }

    /* Country and state share one width, which fits the longest state name in both languages. */
    .selects :global(.field-input) {
      inline-size: 20rem;
      max-inline-size: 100%;
    }

    .rules {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    legend {
      padding: 0;
      margin-block-end: var(--space-2);
    }

    .rule {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    /* The explanation and the links line up with the label, after the box and its gap. */
    .rule > p,
    .sources {
      margin: 0;
      padding-inline-start: calc(1.125rem + var(--space-2));
    }

    /* A marker before each link and a gap between them: a link's title often takes two lines. */
    .sources {
      list-style: disc;
      font-size: var(--font-size-1);
    }

    .sources > li + li {
      margin-block-start: var(--space-1);
    }
  }
</style>
