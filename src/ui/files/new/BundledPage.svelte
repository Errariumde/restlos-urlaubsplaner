<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick } from "svelte";
  import type { DayNumber } from "../../../engine/days.ts";
  import RadioGroup from "../../controls/RadioGroup.svelte";
  import { formatDate } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { app } from "../../state/app.svelte.ts";
  import { textIn } from "../new-bases.ts";
  import { bundledRuleSets, sortedBundled } from "./bundled.ts";

  // New → "Regelwerk von restlos": one page, a form whose submit is "Weiter". The warning describes the page's
  // fieldset; the radio group lists the rule sets from restlos by name in the UI language's order, without a preset,
  // each with its checked date and its state. Below the group, only with a choice, a plain section shows the chosen
  // rule set's place, description and basis: no live region and no part of the radios' description, so the arrow keys
  // through the group read only names and dates. "Weiter" without a choice shows the group's error; with one it asks
  // `app.chooseBundled`, whose waiting and failure the dialog's footer shows. The choice is `app.newBundled`.

  interface Props {
    /** The id of the page's form, which the dialog's primary button submits. */
    formId: string;
    /** The page's heading, which takes the focus when the page shows from the ways-in page. */
    heading?: HTMLHeadingElement | undefined;
    /** The radio group's radio that Tab reaches, for the focus on an error and on a return from a rule set. */
    group?: HTMLInputElement | undefined;
  }

  let { formId, heading = $bindable(), group = $bindable() }: Props = $props();

  const uid = $props.id();

  /** "Weiter" found no choice; the error goes with the next choice. */
  let error = $state(false);

  /** The details' heading, which a choice made with a pointer scrolls into view. */
  let detailsHeading = $state<HTMLHeadingElement | undefined>(undefined);

  /** A pointer went down within the radio group and no key since: the next choice was made with the pointer. */
  let pointerChoice = false;

  const lang = $derived(i18n.lang === "de" ? "de" : "en");
  const list = $derived(sortedBundled(bundledRuleSets(), lang));
  const chosen = $derived(list.find((entry) => entry.key === app.newBundled));

  /** The state's name from Empty's setup data, else its code until the data is in. */
  function stateName(code: string): string {
    for (const country of app.newSetup?.countries ?? []) {
      const region = country.regions.find((candidate) => candidate.id === code);
      if (region !== undefined) return i18n.t(region.nameKey);
    }
    return code;
  }

  const date = (day: DayNumber): string => formatDate(day, i18n.locale, "longNoWeekday");

  const options = $derived(
    list.map((entry) => ({
      value: entry.key,
      label: textIn(entry.name, lang) ?? entry.key,
      description:
        entry.state === undefined
          ? i18n.t("new.bundled.checked", { date: date(entry.checked) })
          : i18n.t("new.bundled.checkedState", { date: date(entry.checked), state: stateName(entry.state) }),
    })),
  );

  /**
   * A choice: the error goes. One made with a pointer scrolls the details' heading into view, nearest, once it is
   * rendered, so that the details' start shows above the footer; one made with the arrow keys doesn't scroll, so the
   * group stays where the keyboard works.
   */
  function select(key: string): void {
    error = false;
    const byPointer = pointerChoice;
    pointerChoice = false;
    app.selectBundled(key);
    if (byPointer) void tick().then(() => detailsHeading?.scrollIntoView({ block: "nearest" }));
  }

  /** Notes whether a pointer went down within the radio group; `RadioGroup`'s change doesn't say what caused it. */
  function pointerdown(event: PointerEvent): void {
    const target = event.target;
    pointerChoice = target instanceof Node && group?.closest("fieldset")?.contains(target) === true;
  }

  /** The focus on a return from a rule set's first step: the chosen radio, else the heading. */
  export function focus(): void {
    if (app.newBundled !== undefined && group !== undefined) group.focus();
    else heading?.focus();
  }

  /** "Weiter": without a choice, the group's error and the focus on the group; with one, the rule set opens. */
  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const key = app.newBundled;
    if (key === undefined) {
      error = true;
      await tick();
      if (group === undefined) return;
      // Not `reveal()`: the group is taller than a phone's scroll box, so the error below the options is what has to
      // come into view. The focus goes to the radio the error describes without scrolling, since WebKit scrolls to a
      // focused element a frame later and would move the error out of view again.
      group.focus({ preventScroll: true });
      const fieldset = group.closest("fieldset");
      fieldset?.scrollIntoView({ block: "nearest" });
      fieldset?.querySelector(".field-error")?.scrollIntoView({ block: "nearest" });
      return;
    }
    app.chooseBundled(key);
  }

  /** Enter on a radio and on the heading submits the page as it does in a text field, as on Empty's steps. */
  function enter(event: KeyboardEvent & { currentTarget: HTMLFormElement }): void {
    pointerChoice = false;
    if (event.key !== "Enter" || event.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.target;
    if (target !== heading && !(target instanceof HTMLInputElement && target.type === "radio")) return;
    event.preventDefault();
    event.currentTarget.requestSubmit();
  }
</script>

<!-- The key and pointer listeners only watch the fields inside the form; the form itself takes no input. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<form id={formId} class="bundled" novalidate onsubmit={submit} onkeydown={enter} onpointerdown={pointerdown}>
  <fieldset aria-describedby="{uid}-warning">
    <legend>
      <h3 bind:this={heading} tabindex="-1">{i18n.t("new.bundled.question")}</h3>
    </legend>
    <p id="{uid}-warning" class="field-hint">{i18n.t("new.bundled.warning")}</p>
    <RadioGroup
      legend={i18n.t("new.bundled.legend")}
      {options}
      value={app.newBundled ?? ""}
      onchange={select}
      hint={i18n.t("new.bundled.groupHint")}
      error={error ? i18n.t("new.bundled.required") : undefined}
      bind:element={group}
    />
    {#if chosen !== undefined}
      <section class="details" aria-labelledby="{uid}-name">
        <h4 id="{uid}-name" bind:this={detailsHeading}>{textIn(chosen.name, lang) ?? chosen.key}</h4>
        <p>
          {chosen.state === undefined ? i18n.t("new.bundled.placeAsked") : i18n.t("new.bundled.placeFixed", { state: stateName(chosen.state) })}
        </p>
        <p>{textIn(chosen.description, lang)}</p>
        <h5>{i18n.t("new.bundled.basis")}</h5>
        <ul class="references">
          {#each chosen.references as reference, index (index)}
            <li>
              <a href={reference.url} target="_blank" rel="noreferrer">{i18n.t("new.place.source", { title: textIn(reference.title, lang) ?? "" })}</a>
              <span>{textIn(reference.version, lang)}</span>
              <span class="field-hint">{i18n.t("new.bundled.checked", { date: date(reference.checked) })}</span>
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  </fieldset>
</form>

<style>
  @layer components {
    /* Room above the heading for its focus ring, which the scrolling content box would otherwise cut. */
    .bundled {
      padding-block-start: var(--space-1);
    }

    /* Grids, not flex columns: in a flex column WebKit's first layout leaves a gap of a legend's height below a
       fieldset. */
    fieldset {
      display: grid;
      gap: var(--space-4);
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    /* A legend is no grid item of its fieldset: its space below is a margin. */
    legend {
      padding: 0;
      margin-block-end: var(--space-4);
    }

    h3 {
      margin: 0;
      font-size: var(--font-size-3);
    }

    p {
      margin: 0;
    }

    /* Set apart from the list as the summary of a step is. */
    .details {
      display: grid;
      gap: var(--space-2);
      padding-block-start: var(--space-3);
      border-block-start: 1px solid var(--r-border);
    }

    h4 {
      margin: 0;
      font-size: var(--font-size-2);
    }

    h5 {
      margin: 0;
      margin-block-start: var(--space-1);
      font-size: var(--font-size-1);
    }

    /* A marker before each reference and a gap between them: a title often takes two lines. */
    .references {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding-inline-start: var(--space-4);
      list-style: disc;
    }

    .references > li {
      overflow-wrap: anywhere;
    }

    /* The link, the version and the checked date, each on a line of its own. */
    .references span {
      display: block;
    }
  }
</style>
