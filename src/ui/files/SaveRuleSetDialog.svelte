<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WEEKDAYS, dayFromYmd } from "../../engine/days.ts";
  import { UNITS_PER_DAY, type Units } from "../../engine/weight.ts";
  import Button from "../controls/Button.svelte";
  import Checkbox from "../controls/Checkbox.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import Icon from "../controls/Icon.svelte";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import { formatDate, formatDays, formatList, formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { app } from "../state/app.svelte.ts";
  import { textFor } from "../../engine/file/text.ts";
  import type { CountryMeta } from "../worker/protocol.ts";
  import {
    placeRuleKeys,
    saveRuleSetChoice,
    saveRuleSetLists,
    saveRuleSetStart,
    weekRuns,
    type NamedPart,
    type SaveRuleSetAnswers,
  } from "./save-rule-set.ts";

  // The dialog "Als Regelwerk speichern" (docs/dev/en/reference/rule-sets.md, "The dialog"): what goes into the new
  // rule set, the plan's sources and templates as checkboxes, the place's box when the plan has a state, and what
  // stays in the plan. "Speichern…" saves the rule set with the choice, inside its click. The worker of the plan sends
  // the setup data when the dialog opens, for the names of the local rules.

  interface Props {
    open: boolean;
    /** Where the focus goes when the dialog closes. */
    opener: HTMLElement | undefined;
    onclose: () => void;
  }

  let { open, opener, onclose }: Props = $props();

  const help: HelpTarget = { topic: "rule-sets", anchor: "save-as-rule-set" };
  const uid = $props.id();
  const hintId = `${uid}-hint`;
  const partsHintId = `${uid}-parts`;
  const keepPlaceHintId = `${uid}-keep-place`;
  /** How long the setup data may take before the dialog says that it loads, so a fast start doesn't flash the text. */
  const LOADING_DELAY_MS = 300;
  /** 1 January 2024 was a Monday: the days from it name the weekdays in the UI language. */
  const MONDAY = dayFromYmd(2024, 1, 1);
  const HALF: Units = UNITS_PER_DAY / 2;

  let stage = $state<"loading" | "failed" | "ready">("loading");
  /** The setup data takes longer than `LOADING_DELAY_MS`. */
  let slow = $state(false);
  let country = $state.raw<CountryMeta | undefined>(undefined);
  let answers = $state.raw<SaveRuleSetAnswers | undefined>(undefined);
  /** The save waits for the picker or the worker. */
  let saving = $state(false);
  /** The last save failed: the engine's error, or the worker died. */
  let failure = $state<"failed" | "dead" | undefined>(undefined);
  let failureElement = $state<HTMLParagraphElement>();
  /** Raised by every opening, so the setup data or a save of an earlier one changes nothing. */
  let run = 0;

  const lang = $derived<"de" | "en">(i18n.lang === "de" ? "de" : "en");
  const meta = $derived(app.state?.meta);
  const lists = $derived(meta === undefined ? undefined : saveRuleSetLists(meta, lang));

  // Every opening starts afresh, with everything checked, once the setup data is in. It runs before the DOM
  // updates, so the dialog opens with its title in place.
  $effect.pre(() => {
    if (!open) return;
    untrack(() => {
      run += 1;
      const mine = run;
      stage = "loading";
      country = undefined;
      answers = undefined;
      saving = false;
      failure = undefined;
      void app.planSetup().then((data) => {
        if (mine !== run || !open) return;
        const plan = app.state?.meta;
        const found = data?.countries.find((candidate) => candidate.id === plan?.terms.country);
        if (plan === undefined || found === undefined) {
          stage = "failed";
          return;
        }
        country = found;
        answers = saveRuleSetStart(saveRuleSetLists(plan, lang));
        stage = "ready";
      });
    });
  });

  $effect(() => {
    if (stage !== "loading") {
      slow = false;
      return;
    }
    const timer = setTimeout(() => (slow = true), LOADING_DELAY_MS);
    return () => clearTimeout(timer);
  });

  const nameText = $derived.by(() => {
    const name = meta?.name === undefined ? undefined : textFor(meta.name, lang);
    return i18n.t("saveRuleSet.name", { named: name === undefined ? "no" : "yes", name: name ?? "" });
  });

  /** The place as it goes in: the state and the local rules that are on, only the country while the box is off. */
  const placeText = $derived.by(() => {
    if (meta === undefined || country === undefined) return "";
    const keep = answers?.keepPlace !== false;
    const countryName = i18n.t(meta.countryNameKey);
    const place =
      keep && meta.regionNameKey !== undefined
        ? i18n.t("new.summary.placeValue", { state: i18n.t(meta.regionNameKey), country: countryName })
        : countryName;
    const rules = keep ? placeRuleKeys(meta, country).map((key) => i18n.t(key)) : [];
    return i18n.t("saveRuleSet.place", { hasRules: rules.length > 0 ? "yes" : "no", place, rules: formatList(rules, i18n.locale) });
  });

  /** A weekday's required work as the Plan settings dialog names it. */
  function amount(units: Units): string {
    if (units === 0) return i18n.t("new.workingTime.free");
    if (units === HALF) return i18n.t("new.workingTime.half");
    if (units === UNITS_PER_DAY) return i18n.t("new.workingTime.full");
    return formatDays(units, i18n.locale);
  }

  const weekdayName = (weekday: (typeof WEEKDAYS)[number]): string => formatDate(MONDAY + WEEKDAYS.indexOf(weekday), i18n.locale, "weekday");

  const weekText = $derived.by(() => {
    if (meta === undefined) return "";
    const runs = weekRuns(meta).map((range) =>
      i18n.t("saveRuleSet.weekRun", {
        single: range.first === range.last ? "yes" : "no",
        first: weekdayName(range.first),
        last: weekdayName(range.last),
        amount: amount(range.units),
      }),
    );
    return i18n.t("saveRuleSet.week", { week: formatList(runs, i18n.locale) });
  });

  const rulesText = $derived(
    lists === undefined ? "" : i18n.t("saveRuleSet.rules", { count: lists.rules, number: formatNumber(lists.rules, i18n.locale) }),
  );

  function setParts(kind: "sources" | "templates", ids: readonly string[]): void {
    if (answers !== undefined) answers = { ...answers, [kind]: ids };
  }

  function setPart(kind: "sources" | "templates", id: string, checked: boolean): void {
    if (answers === undefined) return;
    const ids = answers[kind].filter((other) => other !== id);
    setParts(kind, checked ? [...ids, id] : ids);
  }

  function cancel(): void {
    onclose();
  }

  /**
   * "Speichern…", inside its click: the save picker opens before the first `await`. A save closes the dialog, and the
   * focus goes back to the menu's button. A cancel of the picker keeps the dialog as it is; a failure shows in it,
   * with the focus. Like the primary button, it waits for a save that runs.
   */
  function save(): void {
    if (stage !== "ready" || saving || app.saving || lists === undefined || answers === undefined) return;
    const mine = run;
    const failures = app.engineErrorCount;
    failure = undefined;
    saving = true;
    void app.saveRuleSet(saveRuleSetChoice(lists, answers)).then(async (saved) => {
      if (mine !== run || !open) return;
      saving = false;
      if (saved) {
        onclose();
        return;
      }
      if (app.engineError === "dead" || app.engineErrorCount !== failures) {
        failure = app.engineError === "dead" ? "dead" : "failed";
        await tick();
        failureElement?.focus();
      }
    });
  }
</script>

{#snippet group(headingId: string, heading: string, kind: "sources" | "templates", parts: readonly NamedPart[])}
  <div class="group" role="group" aria-labelledby={headingId} aria-describedby={parts.length > 0 ? partsHintId : undefined}>
    <h3 id={headingId}>{heading}</h3>
    {#if parts.length === 0}
      <p>{i18n.t("saveRuleSet.empty")}</p>
    {:else if answers !== undefined}
      {@const checked = answers[kind]}
      <div class="buttons">
        <Button describedby={headingId} onclick={() => setParts(kind, parts.map((part) => part.id))}>{i18n.t("saveRuleSet.all")}</Button>
        <Button describedby={headingId} onclick={() => setParts(kind, [])}>{i18n.t("saveRuleSet.none")}</Button>
      </div>
      <ul>
        {#each parts as part (part.id)}
          <li>
            <Checkbox label={part.name} checked={checked.includes(part.id)} onchange={(on: boolean) => setPart(kind, part.id, on)} />
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{/snippet}

<Dialog {open} title={i18n.t("saveRuleSet.title")} onescape={cancel} {opener} titleFocus {help} describedby={hintId} scrollCue>
  <p id={hintId} class="hint">{i18n.t("saveRuleSet.newHint")}</p>
  {#if stage === "loading"}
    <p role="status">{slow ? i18n.t("new.loading") : ""}</p>
  {:else if stage === "failed"}
    <p class="alert" role="alert">{i18n.t("saveRuleSet.setupFailed")}</p>
  {:else if lists !== undefined && answers !== undefined}
    {#if failure !== undefined}
      <p bind:this={failureElement} class="alert failure" role="alert" tabindex="-1">
        <Icon name="warning" /><span
          >{failure === "dead" ? i18n.t("main.engineDead", { copy: app.recovery?.afterDeath ?? "none" }) : i18n.t("main.engineFailed")}</span
        >
      </p>
    {/if}
    <section aria-labelledby="{uid}-in">
      <h3 id="{uid}-in">{i18n.t("saveRuleSet.goesIn")}</h3>
      <ul class="facts">
        <li>{nameText}</li>
        <li>{placeText}</li>
        <li>{weekText}</li>
        <li>{rulesText}</li>
      </ul>
    </section>
    {#if lists.sources.length > 0 || lists.templates.length > 0}
      <p id={partsHintId} class="hint parts-hint">{i18n.t("saveRuleSet.partsHint")}</p>
    {/if}
    {@render group(`${uid}-sources`, i18n.t("saveRuleSet.sources"), "sources", lists.sources)}
    {@render group(`${uid}-templates`, i18n.t("saveRuleSet.templates"), "templates", lists.templates)}
    {#if lists.placeChoice}
      <div class="keep-place">
        <Checkbox
          label={i18n.t("saveRuleSet.keepPlace")}
          checked={answers.keepPlace}
          describedby={keepPlaceHintId}
          onchange={(on: boolean) => {
            if (answers !== undefined) answers = { ...answers, keepPlace: on };
          }}
        />
        <p id={keepPlaceHintId} class="field-hint">{i18n.t("saveRuleSet.keepPlaceHint")}</p>
      </div>
    {/if}
    <section aria-labelledby="{uid}-stays">
      <h3 id="{uid}-stays">{i18n.t("saveRuleSet.stays")}</h3>
      <ul class="facts">
        <li>{i18n.t("saveRuleSet.staysPlan")}</li>
        {#each lists.personal as part (part.id)}
          <li>{part.name}</li>
        {/each}
      </ul>
    </section>
  {/if}
  {#snippet actions()}
    <Button onclick={cancel}>{i18n.t("dialog.cancel")}</Button>
    {#if stage !== "failed"}
      <!-- While the setup data loads the row already has its final shape, so Cancel doesn't move when the lists show. -->
      <Button variant="primary" onclick={save} disabled={stage !== "ready"} ariaDisabled={saving || app.saving}>
        {i18n.t("saveRuleSet.save")}
      </Button>
    {/if}
  {/snippet}
</Dialog>

<style>
  @layer components {
    p {
      margin: 0;
    }

    h3 {
      margin: 0;
      font-size: var(--font-size-3);
    }

    section,
    .group,
    .keep-place {
      display: grid;
      gap: var(--space-2);
      margin-block-start: var(--space-4);
    }

    .hint {
      color: var(--r-text-muted);
    }

    /* The groups' hint stands above them, with the space of a section before it. */
    .parts-hint {
      margin-block-start: var(--space-4);
    }

    .parts-hint + .group {
      margin-block-start: var(--space-2);
    }

    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .facts li {
      overflow-wrap: anywhere;
    }

    .group li {
      padding-block: var(--space-1);
      border-block-end: 1px solid var(--r-border);
      overflow-wrap: anywhere;
    }

    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    .alert {
      color: var(--r-overdraft);
      font-weight: 600;
    }

    /* The warning icon before the text, as in the field errors. */
    .failure {
      display: flex;
      align-items: start;
      gap: var(--space-1);
      margin-block-start: var(--space-4);
    }
  }
</style>
