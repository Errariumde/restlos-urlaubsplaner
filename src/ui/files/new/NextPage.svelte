<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick } from "svelte";
  import type { YearMonth } from "../../../engine/counting/types.ts";
  import Checkbox from "../../controls/Checkbox.svelte";
  import Icon from "../../controls/Icon.svelte";
  import { reveal } from "../../controls/reveal.ts";
  import TextField from "../../controls/TextField.svelte";
  import { formatDays, pluralCount } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { planPeriodText } from "../../screens/period.ts";
  import { app } from "../../state/app.svelte.ts";
  import { nextAnswers, nextChoice, nextSetupOf, periodsOverlap, type NextAnswers } from "../new-bases.ts";
  import { periodOf, type PeriodChoice } from "../new-setup.ts";
  import PeriodFields from "./PeriodFields.svelte";

  // New → "Plan für den nächsten Zeitraum": one page, a form whose submit is Create. It builds next period's plan
  // from the plan on screen (`app.nextBasis`): the period a year later, the allowance with a hint on the plan's
  // numbers, and a box for the plan's own leave as a source, which follows the overlap of the two periods until the
  // user sets it, and is unchecked and disabled while they share no month. When the worker leaves that leave out,
  // the file is held (`app.heldNext`): a warning says why and the primary opens the file without it, until any
  // answer changes. After the fieldset, the box for calendar sources (`app.newSources`) asks the main screen to open
  // Kalenderquellen after Create, "Ohne diesen Urlaub anlegen" included. The answers live in the dialog, which keeps
  // them while it is open.

  interface Props {
    /** The id of the page's form, which the dialog's primary button submits. */
    formId: string;
    answers: NextAnswers;
    onchange: (answers: NextAnswers) => void;
    /** Today's month: it sets the years offered. */
    today: YearMonth;
    /** Create runs or has succeeded (true), or it ended without a plan (false): the dialog's close gives no focus back then. */
    onlanding: (landing: boolean) => void;
    /** The page's heading, which takes the focus when the page shows. */
    heading?: HTMLHeadingElement | undefined;
  }

  let { formId, answers, onchange, today, onlanding, heading = $bindable() }: Props = $props();

  const uid = $props.id();
  const PERIOD_ERRORS: readonly string[] = ["order", "tooLong", "years"];
  const ALLOWANCE_ERRORS: readonly string[] = ["allowanceFormat", "allowanceRange", "allowanceDecimals"];

  /** The error code found by the last Create, shown below its field until that field changes. */
  let error = $state<string | undefined>(undefined);
  let yearSelect = $state<HTMLSelectElement>();
  let lastMonthSelect = $state<HTMLSelectElement>();
  let allowanceField = $state<HTMLInputElement>();
  let failure = $state<HTMLParagraphElement>();
  let warning = $state<HTMLParagraphElement>();

  const basis = $derived(app.nextBasis);

  const sameMonth = (a: YearMonth, b: YearMonth): boolean => a.year === b.year && a.month === b.month;
  const samePeriod = (a: PeriodChoice, b: PeriodChoice): boolean => {
    if (a.kind === "custom") return b.kind === "custom" && sameMonth(a.from, b.from) && sameMonth(a.to, b.to);
    return b.kind !== "custom" && b.kind === a.kind && b.year === a.year;
  };

  /** The plan's period can't move a year later, and the controls still hold the plan's own period. */
  const shiftFailed = $derived(
    basis !== undefined && nextChoice(basis.range) === undefined && samePeriod(answers.period, nextAnswers(basis.range).period),
  );
  const periodError = $derived(error !== undefined && PERIOD_ERRORS.includes(error) ? error : shiftFailed ? "years" : undefined);
  const allowanceError = $derived(error !== undefined && ALLOWANCE_ERRORS.includes(error) ? error : undefined);

  /** The chosen period shares a month with the plan's. */
  function overlaps(period: PeriodChoice): boolean {
    const chosen = periodOf(period);
    return basis !== undefined && chosen.ok && periodsOverlap(basis.range, chosen.range);
  }

  /**
   * The chosen period shares a month with the plan's. Without one, the box is unchecked and disabled, since a source
   * without days in the new period would only count against the limit of calendar sources.
   */
  const overlap = $derived(overlaps(answers.period));

  const allowanceHint = $derived.by(() => {
    if (basis === undefined) return undefined;
    const locale = i18n.locale;
    const shared = { period: planPeriodText(basis.range), allowance: formatDays(basis.allowance, locale), allowanceCount: pluralCount(basis.allowance) };
    if (basis.remaining < 0) {
      const over = -basis.remaining;
      return i18n.t("new.nextPeriod.allowanceOverdrawn", { ...shared, over: formatDays(over, locale), overCount: pluralCount(over) });
    }
    return i18n.t("new.nextPeriod.allowanceHint", { ...shared, remaining: formatDays(basis.remaining, locale) });
  });

  const failureText = $derived.by(() => {
    const reason = app.nextFailed;
    if (reason === undefined) return undefined;
    return reason === "sourceDays" ? i18n.t("new.nextPeriod.sourceDays") : i18n.t("new.failed", { reason });
  });

  /**
   * A change of the answers. A new period sets the box by the overlap until the user has set it; any change drops
   * a held file; an error goes once the answer it is about changes.
   */
  function change(next: NextAnswers): void {
    const periodChanged = next.period !== answers.period;
    const updated = periodChanged && !next.includeTouched ? { ...next, include: overlaps(next.period) } : next;
    if (error !== undefined && PERIOD_ERRORS.includes(error) && periodChanged) error = undefined;
    if (error !== undefined && ALLOWANCE_ERRORS.includes(error) && next.allowance !== answers.allowance) error = undefined;
    // The held file was built from the answers as they were: any change drops it.
    if (app.heldNext !== undefined) app.dropHeld();
    onchange(updated);
  }

  /** The field that holds the error `code`, for the focus. */
  function fieldOf(code: string): HTMLElement | undefined {
    if (ALLOWANCE_ERRORS.includes(code)) return allowanceField;
    return answers.period.kind === "custom" ? lastMonthSelect : yearSelect;
  }

  async function showError(code: string): Promise<void> {
    if (!shiftFailed || code !== "years") error = code;
    await tick();
    const field = fieldOf(code);
    if (field !== undefined) reveal(field);
  }

  /**
   * Create: with a held file, it opens that file; else it checks the answers and sends them. A held file gives the
   * warning the focus, a failure its alert.
   */
  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (basis === undefined || app.nextCreating || app.saving) return;
    let outcome: Awaited<ReturnType<typeof app.createNext>>;
    if (app.heldNext !== undefined) {
      onlanding(true);
      outcome = (await app.createHeld()) ? "created" : false;
    } else {
      if (shiftFailed) {
        await showError("years");
        return;
      }
      const result = nextSetupOf({ ...answers, include: overlap && answers.include }, basis.previousName);
      if (!result.ok) {
        await showError(result.error);
        return;
      }
      error = undefined;
      onlanding(true);
      outcome = await app.createNext(result.setup, result.include);
    }
    if (outcome === "created") return;
    onlanding(false);
    await tick();
    if (outcome === false) failure?.focus();
    else warning?.focus();
  }

  /**
   * Enter in a select, the box or a radio, and on the heading, submits the page as it does in a text field, as on
   * Empty's steps. An open select list takes the key itself.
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
</script>

<!-- The key listener only catches Enter from the fields inside the form; the form itself takes no input. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<form id={formId} class="next" novalidate onsubmit={submit} onkeydown={enter}>
  <fieldset>
    <legend>
      <h3 bind:this={heading} tabindex="-1">{i18n.t("new.nextPeriod.question")}</h3>
    </legend>
    {#if failureText !== undefined}
      <p bind:this={failure} class="alert" role="alert" tabindex="-1">
        <Icon name="warning" /><span>{failureText}</span>
      </p>
    {/if}
    <PeriodFields
      {answers}
      onchange={change}
      {today}
      {periodError}
      yearHint={false}
      bind:yearElement={yearSelect}
      bind:lastMonthElement={lastMonthSelect}
    />
    <TextField
      label={i18n.t("new.allowance.label")}
      value={answers.allowance}
      inputmode="decimal"
      width="short"
      hint={allowanceHint}
      error={allowanceError === undefined ? undefined : i18n.t("new.allowance.error", { code: allowanceError })}
      bind:element={allowanceField}
      oninput={(value: string) => change({ ...answers, allowance: value })}
    />
    <div class="include">
      <Checkbox
        label={i18n.t("new.nextPeriod.include")}
        checked={overlap && answers.include}
        disabled={!overlap}
        describedby="{uid}-include"
        onchange={(checked: boolean) => change({ ...answers, include: checked, includeTouched: true })}
      />
      <p id="{uid}-include" class="field-hint">{i18n.t("new.nextPeriod.includeHint", { overlap: overlap ? "yes" : "no" })}</p>
    </div>
    {#if app.heldNext !== undefined && basis !== undefined}
      <!-- At the end of the fields, above the box for calendar sources and the actions: its primary is now "Ohne diesen
           Urlaub anlegen". The note style, not an error's red: the plan can still be created. -->
      <p bind:this={warning} class="warning" role="alert" tabindex="-1">
        <Icon name="warning" /><span>{i18n.t("new.nextPeriod.left", { left: app.heldNext.left, name: basis.name })}</span>
      </p>
    {/if}
  </fieldset>
  <!-- After the fieldset, inside the form: the last control before the actions, and Enter in it creates. -->
  <div class="sources">
    <Checkbox
      label={i18n.t("new.sources.after")}
      checked={app.newSources}
      describedby="{uid}-sources"
      onchange={(checked: boolean) => (app.newSources = checked)}
    />
    <p id="{uid}-sources" class="field-hint">{i18n.t("new.nextPeriod.sourcesHint")}</p>
  </div>
</form>

<style>
  @layer components {
    /* Room above the heading for its focus ring, which the scrolling content box would otherwise cut. */
    .next {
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

    /* The box for calendar sources follows the fieldset at the fieldset's own spacing. */
    .sources {
      margin-block-start: var(--space-4);
    }

    p {
      margin: 0;
    }

    /* The warning icon of the field errors, before the text. */
    .alert,
    .warning {
      display: flex;
      align-items: start;
      gap: var(--space-1);
    }

    .alert {
      color: var(--r-overdraft);
      font-weight: 600;
    }

    /* The note style of the ways-in page: red stays for the errors that block. */
    .warning {
      gap: var(--space-2);
      padding: var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
      color: var(--r-text);
    }
  }
</style>
