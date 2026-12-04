<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { ymdFromDay } from "../../engine/days.ts";
  import type { Text } from "../../engine/file/types.ts";
  import Button from "../controls/Button.svelte";
  import Checkbox from "../controls/Checkbox.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import Icon from "../controls/Icon.svelte";
  import { reveal } from "../controls/reveal.ts";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import type { HelpAnchor } from "../help/topics.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import LanguageSwitch from "../screens/LanguageSwitch.svelte";
  import { app, type NewWay } from "../state/app.svelte.ts";
  import { today } from "../state/today.ts";
  import type { SetupData } from "../worker/protocol.ts";
  import { fileCommands } from "./commands.svelte.ts";
  import BundledPage from "./new/BundledPage.svelte";
  import { bundledRuleSets } from "./new/bundled.ts";
  import NextPage from "./new/NextPage.svelte";
  import PeriodStep from "./new/PeriodStep.svelte";
  import PlaceStep from "./new/PlaceStep.svelte";
  import WaysPage from "./new/WaysPage.svelte";
  import WorkingTimeStep from "./new/WorkingTimeStep.svelte";
  import { laterWeekChange, nextAnswers, personalSetupOf, planName, ruleSetAnswers, textIn, type NextAnswers } from "./new-bases.ts";
  import { NEW_STEPS, answersFor, periodOf, setupOf, type NewAnswers, type NewStep } from "./new-setup.ts";

  // The New dialog. It opens on the ways-in page (`app.newMode` undefined), whose heading takes the focus on opening,
  // and on a return the button of the way the user left. "Leerer Plan" leads to Empty's three steps, each a form whose
  // submit is Next, or Create on the last step; step 1's Back returns to the ways. Each step's heading takes the focus
  // on every step change. Empty's answers stay in this component while the dialog is open; Cancel and "Aus
  // Regelwerk…" hand them to `app.newAnswers`, which the next New starts from, once Empty was shown. The last step
  // ends with the box for calendar sources (`app.newSources`), whose Create opens Kalenderquellen on the new plan.
  //
  // "Plan damit anlegen" in the open dialog opens it on a rule set (`app.newMode.kind === "ruleSet"`): the line
  // "Regelwerk: {name}" above the steps describes the dialog, and the steps the rule set leaves open follow, built
  // from the same step components. Their answers start from the rule set and go with Cancel and Back: they belong to
  // a file that is closed then.
  //
  // "Plan für den nächsten Zeitraum" shows the next period's page (`app.newMode.kind === "next"`), whose heading
  // takes the focus. Its answers stay in this component while the dialog is open, through Back and the way again;
  // Cancel drops them, as they belong to the plan on screen.
  //
  // "Regelwerk von restlos" shows the list of the rule sets from restlos (`app.newMode.kind === "bundled"`), whose
  // heading takes the focus. Its "Weiter" opens the chosen one into a rule set's steps, whose first step's heading
  // then takes the focus; their Back returns to the list, with the focus on the chosen radio. The footer says when
  // the open takes a while and when it failed.

  interface Props {
    open: boolean;
    /** Where the focus goes when the dialog closes. */
    opener: HTMLElement | undefined;
  }

  let { open, opener }: Props = $props();

  const uid = $props.id();
  const formId = `${uid}-form`;
  const nextFormId = `${uid}-next`;
  const bundledFormId = `${uid}-bundled`;
  const sourceId = `${uid}-source`;
  const sourcesHintId = `${uid}-sources-hint`;
  /** How long the setup data may take before the dialog says that it loads, so a fast start doesn't flash the text. */
  const LOADING_DELAY_MS = 300;
  const PERIOD_ERRORS: readonly string[] = ["order", "tooLong", "years"];
  const ALLOWANCE_ERRORS: readonly string[] = ["allowanceFormat", "allowanceRange", "allowanceDecimals"];

  let step = $state<NewStep>("place");
  /** The error found by the last Next or Create, shown below its field until that field changes. */
  let error = $state.raw<{ step: NewStep; code: string } | undefined>(undefined);
  let heading = $state<HTMLHeadingElement>();
  let nextHeading = $state<HTMLHeadingElement>();
  let bundledHeading = $state<HTMLHeadingElement>();
  /** The list page's instance, typed by its export. */
  let bundledPage = $state<{ focus: () => void }>();
  /** The next period's answers, from the first time its page shows until the dialog closes. */
  let nextState = $state.raw<NextAnswers | undefined>(undefined);
  let stateSelect = $state<HTMLSelectElement>();
  let yearSelect = $state<HTMLSelectElement>();
  let lastMonthSelect = $state<HTMLSelectElement>();
  let allowanceField = $state<HTMLInputElement>();
  let failure = $state<HTMLParagraphElement>();
  /** The ways-in page's instance, typed by its exports: the linter can't read a component's type. */
  let ways = $state<{ target: () => HTMLElement | undefined; focus: () => void }>();
  /**
   * Empty's steps showed in this dialog, or answers were kept before: only then do Cancel and "Aus Regelwerk-Datei…"
   * keep the answers, so the presets of a dialog that never showed a step don't count as answers from last time.
   */
  let visited = $state(false);
  /** The setup data takes longer than `LOADING_DELAY_MS`. */
  let slow = $state(false);
  /** The open of a rule set from restlos takes longer than `LOADING_DELAY_MS`. */
  let bundledSlow = $state(false);
  /**
   * Create runs or has succeeded: then the dialog's close gives no focus back, since the main screen gives it to the
   * toolbar's heading. Cancel, a failed Create and every opening turn it off again, so a close by any other path
   * gives the focus back.
   */
  let landing = $state(false);

  const stage = $derived(app.newStage);
  const mode = $derived(app.newMode);
  /** What takes the focus on opening: on the ways-in page its heading or the way the user left, else the step's heading. */
  const initialFocus = $derived(
    mode === undefined ? ways?.target() : mode.kind === "next" ? nextHeading : mode.kind === "bundled" ? bundledHeading : heading,
  );
  /** The rule set mode, while the dialog shows a rule set's steps. */
  const ruleSet = $derived(mode?.kind === "ruleSet" ? mode : undefined);
  /** The steps of the mode: Empty's three, or those the rule set leaves open. Their number is fixed for the mode. */
  const steps = $derived<readonly NewStep[]>(ruleSet?.steps ?? NEW_STEPS);
  /** Empty's steps or a rule set's show, rather than the ways-in page. */
  const stepped = $derived(mode?.kind === "empty" || mode?.kind === "ruleSet");
  const index = $derived(steps.indexOf(step));
  const last = $derived(index === steps.length - 1);
  const questions = $derived<Record<NewStep, string>>({
    place: i18n.t("new.place.question"),
    workingTime: i18n.t("new.workingTime.question"),
    periodAndAllowance: i18n.t("new.periodAndAllowance.question"),
  });
  const position = $derived({ number: index + 1, total: steps.length });
  /** Today's month, read again for each New: each brings new setup data. */
  const todayMonth = $derived.by(() => {
    void app.newSetup;
    const { year, month } = ymdFromDay(today());
    return { year, month };
  });
  /** The section of the help topic `new-plan` for Empty's steps. */
  const STEP_ANCHORS: Record<NewStep, HelpAnchor<"new-plan">> = { place: "place", workingTime: "working-time", periodAndAllowance: "period" };
  /**
   * The help's section for the page that shows: the ways, Empty's step, any of a rule set's steps, the list of the
   * rule sets from restlos, or the next period.
   */
  const helpAnchor = $derived<HelpAnchor<"new-plan">>(
    mode === undefined
      ? "ways"
      : mode.kind === "next"
        ? "next-period"
        : mode.kind === "ruleSet"
          ? "rule-set"
          : mode.kind === "bundled"
            ? "bundled"
            : STEP_ANCHORS[step],
  );
  const help = $derived<HelpTarget>({ topic: "new-plan", anchor: helpAnchor });
  const periodError = $derived(error?.step === "periodAndAllowance" && PERIOD_ERRORS.includes(error.code) ? error.code : undefined);
  const allowanceError = $derived(error?.step === "periodAndAllowance" && ALLOWANCE_ERRORS.includes(error.code) ? error.code : undefined);

  /** The kept answers when their country is still in the data, else the presets of the first country. */
  function startingAnswers(setup: SetupData): NewAnswers | undefined {
    const kept = app.newAnswers;
    if (kept !== undefined && setup.countries.some((candidate) => candidate.id === kept.country)) return kept;
    const [first] = setup.countries;
    if (first === undefined) return undefined;
    return answersFor(first, todayMonth);
  }

  /**
   * The answers start once the setup data is in, and each change replaces them. New setup data, which only the next
   * New brings, starts them again.
   */
  let answers = $derived(app.newSetup === undefined ? undefined : startingAnswers(app.newSetup));
  const country = $derived(app.newSetup?.countries.find((candidate) => candidate.id === answers?.country));

  /** The rule set from restlos chosen in the list, while the list or its steps show. */
  const bundledEntry = $derived(app.newBundled === undefined ? undefined : bundledRuleSets().find((entry) => entry.key === app.newBundled));
  /** The chosen rule set from restlos's name in the UI language, for the list's failure. */
  const bundledName = $derived(bundledEntry === undefined ? "" : (textIn(bundledEntry.name, i18n.lang === "de" ? "de" : "en") ?? bundledEntry.key));
  /** The oldest checked day of the rule set from restlos whose steps show, for the summary's mark. */
  const bundledChecked = $derived(ruleSet?.bundled === undefined ? undefined : bundledRuleSets().find((entry) => entry.key === ruleSet.bundled)?.checked);
  /** The rule set's name in the UI language: its contract's name, else its file name. */
  const ruleSetName = $derived(ruleSet === undefined ? undefined : planName(ruleSet.meta.name, ruleSet.name, i18n.lang === "de" ? "de" : "en", ruleSet.name));
  const ruleCountry = $derived(ruleSet === undefined ? undefined : app.newSetup?.countries.find((candidate) => candidate.id === ruleSet.meta.country));
  /**
   * The rule set's presets, once its setup data is in. Their week, the rule set's on the first day of the default
   * period, is the preset that a changed week replaces.
   */
  const ruleStart = $derived(ruleSet === undefined || ruleCountry === undefined ? undefined : ruleSetAnswers(ruleSet.meta, ruleCountry, todayMonth));
  /** The rule set's answers: they start from its presets, and each change replaces them. */
  let ruleAnswers = $derived(ruleStart);
  /** The day a later week entry of the rule set starts within the default period. */
  const weekChange = $derived.by(() => {
    if (ruleSet === undefined || ruleStart === undefined) return undefined;
    const period = periodOf(ruleStart.period);
    return period.ok ? laterWeekChange(ruleSet.meta.week, period.range) : undefined;
  });
  /** The answers and the country of the steps that show. */
  const current = $derived(ruleSet === undefined ? answers : ruleAnswers);
  const currentCountry = $derived(ruleSet === undefined ? country : ruleCountry);

  // Every opening starts on the mode's first step, without an error, and gives the focus back when it closes. It runs
  // before the DOM updates, so the dialog opens with the first step's heading in place to take the focus.
  $effect.pre(() => {
    if (!open) return;
    untrack(() => {
      landing = false;
      visited = app.newAnswers !== undefined;
      nextState = undefined;
      reset();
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

  $effect(() => {
    if (!app.newBundledOpening) {
      bundledSlow = false;
      return;
    }
    const timer = setTimeout(() => (bundledSlow = true), LOADING_DELAY_MS);
    return () => clearTimeout(timer);
  });

  /**
   * The mode the dialog showed last. A rule set from restlos that opens from the list starts on its first step,
   * without an error, and that step's heading takes the focus. It runs before the DOM updates, so no other step shows
   * first.
   */
  let shownMode: typeof mode = undefined;
  $effect.pre(() => {
    const now = mode;
    untrack(() => {
      const before = shownMode;
      shownMode = now;
      if (now?.kind !== "ruleSet" || now.bundled === undefined || before?.kind !== "bundled") return;
      step = now.steps[0] ?? "place";
      error = undefined;
      void tick().then(() => heading?.focus());
    });
  });

  /** The labels of the 24 and 31 December rules, in both languages, as they go into the file. */
  function eveLabels(): { christmasEve: Text; newYearsEve: Text } {
    return {
      christmasEve: { de: i18n.t("new.eves.christmasEve", undefined, "de"), en: i18n.t("new.eves.christmasEve", undefined, "en") },
      newYearsEve: { de: i18n.t("new.eves.newYearsEve", undefined, "de"), en: i18n.t("new.eves.newYearsEve", undefined, "en") },
    };
  }

  /** The next New starts on the mode's first step, with the answers `app.newAnswers` keeps. */
  function reset(): void {
    step = app.newMode?.kind === "ruleSet" ? (app.newMode.steps[0] ?? "place") : "place";
    error = undefined;
  }

  /** Empty's answers to keep when the dialog closes without a plan. */
  function keptAnswers(): NewAnswers | undefined {
    return visited ? answers : undefined;
  }

  function cancel(): void {
    // A rule set's answers are not kept; Empty's kept answers stay as they are.
    const kept = ruleSet === undefined ? keptAnswers() : undefined;
    landing = false;
    nextState = undefined;
    reset();
    app.cancelNew(kept);
  }

  /**
   * A way of the ways-in page. "Aus Regelwerk-Datei…" closes the dialog and opens the picker inside the click; the
   * others stay in the dialog: "Regelwerk von restlos" shows its list, and the empty plan and the next period focus
   * their page's heading.
   */
  async function choose(way: NewWay): Promise<void> {
    if (way === "ruleSet") {
      const kept = keptAnswers();
      reset();
      fileCommands.fromRuleSet(kept);
      return;
    }
    app.chooseWay(way);
    if (app.newMode?.kind !== way) return;
    if (way === "empty") visited = true;
    const basis = app.nextBasis;
    if (way === "next" && nextState === undefined && basis !== undefined) nextState = nextAnswers(basis.range);
    await tick();
    (way === "next" ? nextHeading : way === "bundled" ? bundledHeading : heading)?.focus();
  }

  /**
   * Back from the first step to the ways-in page, with the focus on the way's button; from a rule set from restlos,
   * back to its list, with the focus on the chosen radio.
   */
  async function backToWays(): Promise<void> {
    error = undefined;
    app.backToWays();
    if (app.newMode?.kind === "bundled") {
      await tick();
      bundledPage?.focus();
      return;
    }
    if (app.newMode !== undefined) return;
    step = "place";
    await tick();
    ways?.focus();
  }

  /** Shows `next` and focuses its heading. */
  async function go(next: NewStep): Promise<void> {
    step = next;
    await tick();
    heading?.focus();
  }

  function back(): void {
    error = undefined;
    const previous = steps[index - 1];
    if (previous === undefined) void backToWays();
    else void go(previous);
  }

  /** Shows the error on its step, with the focus on its field. */
  async function show(at: NewStep, code: string): Promise<void> {
    error = { step: at, code };
    step = at;
    await tick();
    const field = fieldOf(code);
    if (field === undefined) heading?.focus();
    else reveal(field);
  }

  /** The field that holds the error `code`, for the focus. */
  function fieldOf(code: string): HTMLElement | undefined {
    if (code === "noState") return stateSelect;
    if (ALLOWANCE_ERRORS.includes(code)) return allowanceField;
    if (PERIOD_ERRORS.includes(code)) return current?.period.kind === "custom" ? lastMonthSelect : yearSelect;
    return undefined;
  }

  /**
   * The answers checked as the worker's setup of the mode, with the Create that sends it, or the first error;
   * undefined while the setup data is not in.
   */
  function checked(): { ok: true; create: () => Promise<boolean> } | { ok: false; step: NewStep; error: string } | undefined {
    if (ruleSet === undefined) {
      if (answers === undefined || country === undefined) return undefined;
      const result = setupOf(answers, country, eveLabels());
      return result.ok ? { ok: true, create: () => app.createPlan(result.setup) } : result;
    }
    if (ruleAnswers === undefined || ruleCountry === undefined || ruleStart === undefined) return undefined;
    const result = personalSetupOf(ruleAnswers, ruleSet.meta, ruleCountry, ruleStart.week);
    return result.ok ? { ok: true, create: () => app.createFromRuleSet(result.setup) } : result;
  }

  /**
   * Next checks the steps up to this one and moves on; Create on the last step checks every step and goes to the
   * first one with an error, so it never sends a setup the worker would refuse. Like the primary button, it waits
   * for a save that runs.
   */
  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (stage !== "ready" || app.saving) return;
    const result = checked();
    if (result === undefined) return;
    if (!result.ok && steps.indexOf(result.step) <= index) {
      await show(result.step, result.error);
      return;
    }
    error = undefined;
    const next = steps[index + 1];
    if (next !== undefined) {
      await go(next);
      return;
    }
    if (!result.ok) return;
    landing = true;
    if (await result.create()) {
      reset();
      return;
    }
    landing = false;
    await tick();
    // A worker that died with the rule set leaves the failed stage, whose alert sits below the heading.
    if (failure) failure.focus();
    else heading?.focus();
  }

  /**
   * Enter in a select, a checkbox or a radio, and on the step's heading, which has the focus after each step change,
   * submits the step as it does in a text field; browsers submit a form by Enter only from a text field. So a step
   * whose presets fit costs one key. An open select list takes the key itself.
   */
  function enter(event: KeyboardEvent & { currentTarget: HTMLFormElement }): void {
    if (event.key !== "Enter" || event.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.target;
    const choice =
      target === heading ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLInputElement && (target.type === "checkbox" || target.type === "radio"));
    if (!choice) return;
    event.preventDefault();
    event.currentTarget.requestSubmit();
  }

  /** An error clears once the answer it is about changes. */
  function change(next: NewAnswers): void {
    const code = error?.code;
    if (code === "noState" && next.state !== current?.state) error = undefined;
    if (code !== undefined && PERIOD_ERRORS.includes(code) && next.period !== current?.period) error = undefined;
    if (code !== undefined && ALLOWANCE_ERRORS.includes(code) && next.allowance !== current?.allowance) error = undefined;
    if (ruleSet === undefined) answers = next;
    else ruleAnswers = next;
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

<Dialog
  {open}
  title={i18n.t("new.title")}
  describedby={ruleSet === undefined ? undefined : sourceId}
  onescape={cancel}
  {opener}
  returnFocus={!landing}
  {initialFocus}
  {help}
  scrollCue
>
  {#if mode === undefined || (mode.kind === "empty" && step === "place")}
    <!-- The language is a device setting, not part of the plan: outside the page's and the step's fieldset. -->
    <div class="language">
      <LanguageSwitch labelled={true} />
    </div>
  {/if}
  {#if mode === undefined}
    <WaysPage bind:this={ways} onchoose={(way: NewWay) => void choose(way)} focusWay={app.newBack} />
  {:else if mode.kind === "bundled"}
    <BundledPage bind:this={bundledPage} formId={bundledFormId} bind:heading={bundledHeading} />
  {:else if mode.kind === "next" && nextState !== undefined}
    <NextPage
      formId={nextFormId}
      answers={nextState}
      onchange={(answers: NextAnswers) => (nextState = answers)}
      today={todayMonth}
      onlanding={(on: boolean) => (landing = on)}
      bind:heading={nextHeading}
    />
  {:else if stepped}
    {#if ruleSetName !== undefined}
      <!-- The dialog's description: read when it opens, and it stays above every step. -->
      <p id={sourceId} class="source">{i18n.t("new.ruleSet.source", { name: ruleSetName })}</p>
    {/if}
    {#key step}
      <!-- The key listener only catches Enter from the fields inside the form; the form itself takes no input. -->
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <form id={formId} class="step" novalidate onsubmit={submit} onkeydown={enter}>
        <fieldset>
          <legend>
            <!-- After a failed start no step follows: the heading keeps only the question. -->
            <h3
              bind:this={heading}
              tabindex="-1"
              aria-label={stage === "failed" ? undefined : i18n.t("new.heading", { ...position, question: questions[step] })}
            >
              {#if stage !== "failed"}
                <span class="line">{i18n.t("new.stepLine", position)}</span>
              {/if}
              <span>{questions[step]}</span>
            </h3>
          </legend>
          {#if last && stage === "ready" && app.newFailed !== undefined}
            <p bind:this={failure} class="alert create-failed" role="alert" tabindex="-1">
              <Icon name="warning" /><span>{i18n.t("new.failed", { reason: app.newFailed })}</span>
            </p>
          {/if}
          {#if stage === "loading"}
            <p role="status">{slow ? i18n.t("new.loading") : ""}</p>
          {:else if stage === "failed"}
            <p class="alert" role="alert">{i18n.t("new.setupFailed")}</p>
          {:else if current !== undefined && app.newSetup !== undefined && step === "place"}
            <PlaceStep
              countries={app.newSetup.countries}
              answers={current}
              onchange={change}
              stateError={error?.code === "noState" ? i18n.t("new.place.noState") : undefined}
              bind:stateElement={stateSelect}
              ruleSet={ruleSet?.meta}
            />
          {:else if current !== undefined && currentCountry !== undefined && step === "workingTime"}
            <WorkingTimeStep
              country={currentCountry}
              answers={current}
              onchange={change}
              ruleSet={ruleSet?.meta}
              preset={ruleStart?.week}
              {weekChange}
            />
          {:else if current !== undefined && currentCountry !== undefined && step === "periodAndAllowance"}
            <PeriodStep
              country={currentCountry}
              answers={current}
              onchange={change}
              ruleSet={ruleSet?.meta}
              {ruleSetName}
              {bundledChecked}
              preset={ruleStart?.week}
              today={todayMonth}
              {periodError}
              {allowanceError}
              bind:yearElement={yearSelect}
              bind:lastMonthElement={lastMonthSelect}
              bind:allowanceElement={allowanceField}
            />
          {/if}
        </fieldset>
        {#if last && (stage === "ready" || stage === "creating")}
          <!-- After the step's fieldset, so it is no part of the summary, and inside the form, so Enter in it creates. -->
          <div class="sources">
            <Checkbox
              label={i18n.t("new.sources.after")}
              checked={app.newSources}
              describedby={sourcesHintId}
              onchange={(checked: boolean) => (app.newSources = checked)}
            />
            <p id={sourcesHintId} class="field-hint">{i18n.t("new.sources.afterHint")}</p>
          </div>
        {/if}
      </form>
    {/key}
  {/if}
  {#snippet footer()}
    {#if mode?.kind === "bundled"}
      <!-- Beside the buttons: on a phone "Weiter" sits far below the list. The status region is there for the whole
           list page, so it is in place before its text. -->
      <div class="messages">
        <p class="loading" role="status">{app.newBundledOpening && bundledSlow ? i18n.t("new.loading") : ""}</p>
        {#if app.newBundledFailed !== undefined}
          <p class="alert open-failed" role="alert">
            <Icon name="warning" /><span>{app.newBundledFailed === "dead" ? i18n.t("new.setupFailed") : i18n.t("new.bundled.openFailed", { name: bundledName })}</span>
          </p>
        {/if}
      </div>
    {/if}
  {/snippet}
  {#snippet actions()}
    <Button onclick={cancel}>{i18n.t("dialog.cancel")}</Button>
    {#if mode?.kind === "bundled"}
      <!-- While a rule set opens, "Weiter" keeps the focus but does nothing; a new choice or Back drops the open. -->
      <Button onclick={() => void backToWays()}>{i18n.t("new.back")}</Button>
      <Button variant="primary" type="submit" form={bundledFormId} ariaDisabled={app.newBundledOpening}>{i18n.t("new.next")}</Button>
    {:else if mode?.kind === "next"}
      <!-- While Create runs only Cancel acts; with a held file the primary creates the plan without the leave. The
           primary also waits for a save that runs, since Create would do nothing. -->
      <Button onclick={() => void backToWays()} disabled={app.nextCreating}>{i18n.t("new.back")}</Button>
      <Button variant="primary" type="submit" form={nextFormId} disabled={app.nextCreating || app.saving}>
        {#if app.nextCreating}
          {i18n.t("new.creating")}
        {:else if app.heldNext !== undefined}
          {i18n.t("new.nextPeriod.createWithout")}
        {:else}
          {i18n.t("new.create")}
        {/if}
      </Button>
    {:else if stepped && stage === "failed"}
      <!-- After a failed start, or a rule set's worker that died, no step follows: Back to the ways-in page is all
           there is besides Cancel. -->
      <Button onclick={() => void backToWays()}>{i18n.t("new.back")}</Button>
    {:else if stepped}
      <!-- While the setup data loads the row already has its final shape, so Cancel doesn't move when the step shows.
           Step 1's Back goes to the ways-in page, which needs no setup data. The primary also waits for a save that
           runs, as Enter in a step does. -->
      <Button onclick={back} disabled={index > 0 ? stage !== "ready" : stage === "creating"}>{i18n.t("new.back")}</Button>
      <Button variant="primary" type="submit" form={formId} disabled={stage !== "ready" || app.saving}>
        {#if stage === "creating"}
          {i18n.t("new.creating")}
        {:else if last}
          {i18n.t("new.create")}
        {:else}
          {i18n.t("new.next")}
        {/if}
      </Button>
    {/if}
  {/snippet}
</Dialog>

<style>
  @layer components {
    .language {
      display: flex;
      justify-content: end;
    }

    /* Room above the heading for its focus ring, which the scrolling content box would otherwise cut. */
    .step {
      padding-block-start: var(--space-1);
    }

    /* Grids, not flex columns, here and in the steps: in a flex column WebKit's first layout leaves a gap of a
       legend's height below a fieldset. */
    fieldset {
      display: grid;
      gap: var(--space-4);
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    /* A legend is no flex item of its fieldset: its space below is a margin. */
    legend {
      padding: 0;
      margin-block-end: var(--space-4);
    }

    h3 {
      display: flex;
      flex-direction: column;
      margin: 0;
      font-size: var(--font-size-3);
    }

    /* The step line is a small caption above the question. */
    .line {
      color: var(--r-text-muted);
      font-size: var(--font-size-1);
      font-weight: 400;
    }

    p {
      margin: 0;
    }

    /* The box for calendar sources follows the step's fieldset at the fieldset's own spacing. */
    .sources {
      margin-block-start: var(--space-4);
    }

    /* The source line sits above the step, apart from it. */
    .source {
      margin-block-end: var(--space-3);
    }

    .alert {
      color: var(--r-overdraft);
      font-weight: 600;
    }

    /* With large text, the messages scroll rather than take the content's room and the actions'. */
    .messages {
      max-block-size: 25dvh;
      overflow: auto;
    }

    /* The footer has no space of its own: a message brings its room above it, an empty status none. */
    .loading:not(:empty),
    .open-failed {
      margin-block-start: var(--space-3);
    }

    /* The warning icon of the field errors, before the text. */
    .create-failed,
    .open-failed {
      display: flex;
      align-items: start;
      gap: var(--space-1);
    }
  }
</style>
