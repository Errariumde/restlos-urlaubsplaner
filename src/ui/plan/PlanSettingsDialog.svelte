<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { ymdFromDay } from "../../engine/days.ts";
  import type { EditFailure } from "../../engine/file/edit.ts";
  import { LIMITS } from "../../engine/file/limits.ts";
  import Button from "../controls/Button.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import Icon from "../controls/Icon.svelte";
  import { reveal } from "../controls/reveal.ts";
  import TextField from "../controls/TextField.svelte";
  import PeriodFields from "../files/new/PeriodFields.svelte";
  import PlaceStep from "../files/new/PlaceStep.svelte";
  import WorkingTimeStep from "../files/new/WorkingTimeStep.svelte";
  import type { NewAnswers } from "../files/new-setup.ts";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import { formatDate, formatList, formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { app } from "../state/app.svelte.ts";
  import { today } from "../state/today.ts";
  import type { SettingsCheck, SetupData } from "../worker/protocol.ts";
  import {
    failureField,
    namesDiffer,
    settingsAnswers,
    settingsCheckEdit,
    settingsEdit,
    settingsWeekChange,
    type SettingsAnswers,
    type SettingsField,
  } from "./settings.ts";

  // The Plan settings dialog (docs/dev/en/reference/plan-settings.md): one form with New's fields in four fieldsets,
  // the name, the place of work, the working time, and the period with the allowance, preset from the plan on screen.
  // "Übernehmen" applies what changed as one edit. The worker of the plan sends the setup data when the dialog opens,
  // and says what a changed period, unit, week or place would do to the plan's leave, which the warnings show in the
  // dialog's footer, in view above the actions while the form scrolls.

  interface Props {
    open: boolean;
    /** Where the focus goes when the dialog closes. */
    opener: HTMLElement | undefined;
    onclose: () => void;
  }

  let { open, opener, onclose }: Props = $props();

  /** The help topic, at its title: the dialog has one page. */
  const help: HelpTarget = { topic: "plan-settings" };
  const uid = $props.id();
  const formId = `${uid}-form`;
  const warningsId = `${uid}-warnings`;
  /** How long the setup data may take before the dialog says that it loads, so a fast start doesn't flash the text. */
  const LOADING_DELAY_MS = 300;
  /** The most dates the unit's warning names; one more is named rather than counted. */
  const NAMED_DATES = 3;
  const PERIOD_CODES: readonly string[] = ["order", "tooLong", "years"];

  let stage = $state<"loading" | "failed" | "ready">("loading");
  /** The setup data takes longer than `LOADING_DELAY_MS`. */
  let slow = $state(false);
  let setup = $state.raw<SetupData | undefined>(undefined);
  let answers = $state.raw<SettingsAnswers | undefined>(undefined);
  /** The error of the last "Übernehmen", shown below its field until that field changes: a code of the page's checks or a refusal's reason. */
  let error = $state.raw<{ field: SettingsField; code: string } | undefined>(undefined);
  /** What the changed period, unit, week or place would do to the leave, for the warnings; kept until the next answer. */
  let check = $state.raw<SettingsCheck | undefined>(undefined);
  /** "Übernehmen" waits for the worker. */
  let applying = $state(false);
  /** Raised by every opening, so the setup data of an earlier one changes nothing. */
  let run = 0;
  /** Raised by every check request, so only the newest answer shows. */
  let checkRun = 0;

  let nameField = $state<HTMLInputElement>();
  let stateSelect = $state<HTMLSelectElement>();
  let unitRadio = $state<HTMLInputElement>();
  let yearSelect = $state<HTMLSelectElement>();
  let lastMonthSelect = $state<HTMLSelectElement>();
  let allowanceField = $state<HTMLInputElement>();
  let formAlert = $state<HTMLParagraphElement>();

  const lang = $derived<"de" | "en">(i18n.lang === "de" ? "de" : "en");
  const meta = $derived(app.state?.meta);
  const country = $derived(setup?.countries.find((candidate) => candidate.id === meta?.terms.country));
  /** The week the dialog offers, the plan's on the period's first day: a changed day replaces the plan's entries. */
  const preset = $derived(meta === undefined || country === undefined ? undefined : settingsAnswers(meta, country, lang));
  const weekChange = $derived(meta === undefined ? undefined : settingsWeekChange(meta));
  const todayMonth = $derived.by(() => {
    void setup;
    const { year, month } = ymdFromDay(today());
    return { year, month };
  });

  /** The answers checked as an edit; undefined while the dialog has none. */
  const result = $derived(answers === undefined || meta === undefined || country === undefined ? undefined : settingsEdit(answers, meta, country, lang));
  /**
   * The part of the answers that the warnings are about, built from those answers alone, so another field's error
   * doesn't clear it: as a key that changes only with them.
   */
  const checked = $derived.by(() => {
    if (answers === undefined || meta === undefined || country === undefined) return undefined;
    const edit = settingsCheckEdit(answers, meta, country, lang);
    return edit === undefined ? undefined : { key: JSON.stringify(edit), edit };
  });
  const checkKey = $derived(checked?.key);

  // Every opening starts afresh: the setup data comes again from the plan's worker, and the answers start from the
  // plan on screen once it is in. It runs before the DOM updates, so the dialog opens with its title in place.
  $effect.pre(() => {
    if (!open) return;
    untrack(() => {
      run += 1;
      const mine = run;
      stage = "loading";
      setup = undefined;
      answers = undefined;
      error = undefined;
      check = undefined;
      applying = false;
      void app.planSetup().then((data) => {
        if (mine !== run || !open) return;
        const plan = app.state?.meta;
        const found = data?.countries.find((candidate) => candidate.id === plan?.terms.country);
        if (data === undefined || plan === undefined || found === undefined) {
          stage = "failed";
          return;
        }
        setup = data;
        answers = settingsAnswers(plan, found, lang);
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

  // The warnings follow the period, the unit, the week and the place: each change asks the worker again, and the
  // last answer shows until the next one comes; without a change there is nothing to warn of. Selects and radios
  // change once per choice, so this runs at the end of the input.
  $effect(() => {
    const key = checkKey;
    checkRun += 1;
    const mine = checkRun;
    const edit = untrack(() => checked?.edit);
    if (key === undefined || edit === undefined) {
      check = undefined;
      return;
    }
    void app.settingsCheck(edit).then((answer) => {
      if (mine !== checkRun) return;
      check = typeof answer === "object" ? answer : undefined;
    });
  });

  /** The unit's warning names up to `NAMED_DATES` dates, and one more rather than "one more", then how many more. */
  const offUnitDates = $derived.by(() => {
    if (check === undefined || check.offUnitCount === 0) return undefined;
    const shown = check.offUnitCount === NAMED_DATES + 1 ? check.offUnit : check.offUnit.slice(0, NAMED_DATES);
    const dates = shown.map((day) => formatDate(day, i18n.locale, "short"));
    const more = check.offUnitCount - shown.length;
    if (more > 0) dates.push(i18n.t("plan.settings.moreDates", { count: more, number: formatNumber(more, i18n.locale) }));
    return formatList(dates, i18n.locale);
  });
  const outsideText = $derived(
    check === undefined || check.outside === 0
      ? undefined
      : i18n.t("plan.settings.outside", { count: check.outside, number: formatNumber(check.outside, i18n.locale) }),
  );
  const freeDaysText = $derived(
    check === undefined || check.freeDays === 0
      ? undefined
      : i18n.t("plan.settings.freeDays", { count: check.freeDays, number: formatNumber(check.freeDays, i18n.locale) }),
  );
  const offUnitText = $derived(
    check === undefined || offUnitDates === undefined
      ? undefined
      : i18n.t("plan.settings.offUnit", { count: check.offUnitCount, number: formatNumber(check.offUnitCount, i18n.locale), dates: offUnitDates }),
  );

  /** The warnings' lines: the period's, the unit's, then those of the week and the place. */
  const warningLines = $derived([outsideText, offUnitText, freeDaysText].filter((line) => line !== undefined));

  /** The error's text for `field`, or undefined when the error is another field's. */
  function errorText(field: SettingsField): string | undefined {
    if (error?.field !== field) return undefined;
    const { code } = error;
    if (field === "place" && code === "noState") return i18n.t("new.place.noState");
    if (field === "period" && PERIOD_CODES.includes(code)) return undefined;
    if (field === "allowance") return i18n.t("new.allowance.error", { code: code === "allowance" ? "allowanceRange" : code });
    return i18n.t("plan.settings.refused", { reason: field === "form" || field === "period" ? code : field, max: formatNumber(LIMITS.shortText, i18n.locale) });
  }

  const periodError = $derived(error?.field === "period" && PERIOD_CODES.includes(error.code) ? error.code : undefined);

  /** The field that shows an error of `field`, for the focus. */
  function fieldOf(field: SettingsField): HTMLElement | undefined {
    switch (field) {
      case "name":
        return nameField;
      case "place":
        return stateSelect;
      case "unit":
        return unitRadio;
      case "period":
        return answers?.period.kind === "custom" ? lastMonthSelect : yearSelect;
      case "allowance":
        return allowanceField;
      default:
        return formAlert;
    }
  }

  /** Shows the error below its field, with the focus on that field and the field with its error in view. */
  async function show(field: SettingsField, code: string): Promise<void> {
    error = { field, code };
    await tick();
    const target = fieldOf(field);
    if (target !== undefined) reveal(target);
  }

  /** An error clears once the answer it is about changes. */
  function change(next: SettingsAnswers): void {
    const before = answers;
    const field = error?.field;
    if (before !== undefined && field !== undefined) {
      const changed: Record<SettingsField, boolean> = {
        name: next.name !== before.name,
        place: next.state !== before.state || next.options !== before.options,
        unit: next.minUnit !== before.minUnit,
        period: next.period !== before.period,
        allowance: next.allowance !== before.allowance,
        form: false,
      };
      if (changed[field]) error = undefined;
    }
    answers = next;
  }

  /** A change from one of New's fields, which know only New's answers: the name stays. */
  function changeNew(next: NewAnswers): void {
    if (answers !== undefined) change({ ...next, name: answers.name });
  }

  /** A keystroke in the name or the allowance. */
  function changeText(field: "name" | "allowance", value: string): void {
    if (answers !== undefined) change({ ...answers, [field]: value });
  }

  function cancel(): void {
    if (applying) return;
    onclose();
  }

  /**
   * "Übernehmen" checks the answers and applies what changed as one edit, then closes the dialog. With nothing
   * changed it closes without an edit. An error shows below its field, with the focus on it; a refusal of the worker
   * too. Like the primary button, it waits for a save that runs.
   */
  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (stage !== "ready" || applying || app.saving || result === undefined) return;
    if (!result.ok) {
      await show(result.field, result.error);
      return;
    }
    const { edit } = result;
    if (Object.keys(edit).length === 1) {
      onclose();
      return;
    }
    error = undefined;
    applying = true;
    const outcome = await app.edit(edit, { de: "", en: "" });
    applying = false;
    if (outcome === true) {
      onclose();
      return;
    }
    const reason: EditFailure | "other" = outcome === false ? "other" : outcome;
    const field = reason === "other" ? "form" : failureField(reason);
    await show(field, reason);
  }

  /**
   * On a phone the on-screen keyboard shrinks the visual viewport when a field takes the focus: the field is then
   * scrolled into view again, so the keyboard doesn't cover it.
   */
  $effect(() => {
    const viewport = window.visualViewport;
    if (!open || viewport === null) return;
    const keep = (): void => {
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused.closest("form")?.id === formId) focused.scrollIntoView({ block: "nearest" });
    };
    viewport.addEventListener("resize", keep);
    return () => viewport.removeEventListener("resize", keep);
  });
</script>

<Dialog {open} title={i18n.t("plan.settings.title")} onescape={cancel} {opener} titleFocus {help} scrollCue>
  {#if stage === "loading"}
    <p role="status">{slow ? i18n.t("new.loading") : ""}</p>
  {:else if stage === "failed"}
    <p class="alert" role="alert">{i18n.t("plan.settings.setupFailed")}</p>
  {:else if answers !== undefined && setup !== undefined && country !== undefined}
    {#if error?.field === "form"}
      <p bind:this={formAlert} class="alert form-alert" role="alert" tabindex="-1">
        <Icon name="warning" /><span>{errorText("form")}</span>
      </p>
    {/if}
    <form id={formId} class="form" novalidate onsubmit={submit}>
      <fieldset>
        <legend><h3>{i18n.t("plan.settings.name")}</h3></legend>
        <TextField
          label={i18n.t("plan.settings.nameLabel")}
          value={answers.name}
          hint={i18n.t("plan.settings.nameHint", { languages: meta !== undefined && namesDiffer(meta) ? "yes" : "no" })}
          error={errorText("name")}
          bind:element={nameField}
          oninput={(value: string) => changeText("name", value)}
        />
      </fieldset>
      <fieldset>
        <legend><h3>{i18n.t("plan.settings.place")}</h3></legend>
        <PlaceStep
          countries={setup.countries}
          {answers}
          onchange={changeNew}
          stateError={errorText("place")}
          bind:stateElement={stateSelect}
          countryFixed
        />
      </fieldset>
      <fieldset>
        <legend><h3>{i18n.t("plan.settings.workingTime")}</h3></legend>
        <WorkingTimeStep
          {country}
          {answers}
          onchange={changeNew}
          preset={preset?.week}
          {weekChange}
          planWeekChange
          eves={false}
          planUnit={meta?.minUnit}
          unitError={errorText("unit")}
          bind:unitElement={unitRadio}
        />
      </fieldset>
      <fieldset>
        <legend><h3>{i18n.t("plan.settings.periodAndAllowance")}</h3></legend>
        <PeriodFields
          {answers}
          onchange={change}
          today={todayMonth}
          {periodError}
          periodMessage={periodError === undefined ? errorText("period") : undefined}
          yearHint={false}
          bind:yearElement={yearSelect}
          bind:lastMonthElement={lastMonthSelect}
        />
        <TextField
          label={i18n.t("new.allowance.label")}
          value={answers.allowance}
          inputmode="decimal"
          width="short"
          hint={i18n.t("new.allowance.hint")}
          error={errorText("allowance")}
          bind:element={allowanceField}
          oninput={(value: string) => changeText("allowance", value)}
        />
      </fieldset>
    </form>
  {/if}
  {#snippet footer()}
    {#if stage === "ready"}
      <!-- What "Übernehmen" would do to the leave, in view above it: it describes the button, and a change is announced. -->
      <div id={warningsId} class={["warnings", warningLines.length > 0 && "filled"]} role="status">
        {#if warningLines.length > 0}
          <Icon name="warning" />
          <div class="lines">
            {#each warningLines as line (line)}
              <p>{line}</p>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  {/snippet}
  {#snippet actions()}
    <Button onclick={cancel} disabled={applying}>{i18n.t("dialog.cancel")}</Button>
    {#if stage !== "failed"}
      <!-- While the setup data loads the row already has its final shape, so Cancel doesn't move when the form shows. -->
      <Button
        variant="primary"
        type="submit"
        form={formId}
        describedby={stage === "ready" ? warningsId : undefined}
        disabled={stage !== "ready" || applying || app.saving}
      >
        {i18n.t("plan.settings.apply")}
      </Button>
    {/if}
  {/snippet}
</Dialog>

<style>
  @layer components {
    /* Room above the first legend for the focus rings, which the scrolling content box would otherwise cut. */
    .form {
      display: grid;
      gap: var(--space-5);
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
      margin-block-end: var(--space-3);
    }

    h3 {
      margin: 0;
      font-size: var(--font-size-3);
    }

    p {
      margin: 0;
    }

    .alert {
      color: var(--r-overdraft);
      font-weight: 600;
    }

    /* The warning icon before the text, as in the field errors. */
    .form-alert {
      display: flex;
      align-items: start;
      gap: var(--space-1);
      margin-block-end: var(--space-4);
    }

    /* The note style of New's next-year page, with its warning icon: red stays for the errors that block. While
       empty, the region takes no space. */
    .warnings.filled {
      display: flex;
      align-items: start;
      gap: var(--space-2);
      margin-block-start: var(--space-3);
      padding: var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
    }

    .lines {
      display: grid;
      gap: var(--space-2);
    }
  }
</style>
