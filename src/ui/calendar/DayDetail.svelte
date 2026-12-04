<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The detail of a day (docs/dev/en/reference/day-detail.md, "Detail view"): the date and the "?"; the required work as a line
  // and a bar of work and free time; the leave as a line with the "Full day" checkbox and a bar of switches
  // (LeaveBar.svelte), its cost and the work left; the calendars as bars; the reasons; the problems. A popover next
  // to the cell; a bottom sheet on a narrow calendar or a touch screen; inline in the gallery. A rule set on screen
  // has no leave: its detail shows the required work, the calendars and the reasons, without the leave, its cost and
  // problems. A plan's day shows its note under the heading and ends with the buttons that open the dialogs for the
  // note and the required work (NoteDialog.svelte, RequiredDialog.svelte): over the sheet, which stays open behind
  // them, or beside the popover, which hides while one is open and shows again after it.
  import { tick } from "svelte";
  import type { DayResult, Problem } from "../../engine/counting/plan.ts";
  import type { Part } from "../../engine/counting/types.ts";
  import type { DayNumber } from "../../engine/days.ts";
  import type { EditFailure, PlanEdit } from "../../engine/file/edit.ts";
  import { textFor } from "../../engine/file/text.ts";
  import type { Units } from "../../engine/weight.ts";
  import Button from "../controls/Button.svelte";
  import IconButton from "../controls/IconButton.svelte";
  import Popover from "../controls/Popover.svelte";
  import Sheet from "../controls/Sheet.svelte";
  import { help } from "../help/help.svelte.ts";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import { formatDate, formatList } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { app, type ExceptRefusal } from "../state/app.svelte.ts";
  import type { DayByHand, Hint, LeaveChange, PlanMeta } from "../worker/protocol.ts";
  import { DayByHandState } from "./by-hand.svelte.ts";
  import { lineStyle, sourceAccent } from "./cell-lanes.ts";
  import { amountText, dayDetail, percent, reasonText } from "./detail.ts";
  import LeaveBar from "./LeaveBar.svelte";
  import NoteDialog from "./NoteDialog.svelte";
  import { noteDrafts } from "./note-drafts.svelte.ts";
  import { dismissNeedEdit, dismissNeedLabel, problemSentence, type NeedProblem } from "./problems.ts";
  import RequiredDialog from "./RequiredDialog.svelte";
  import SheetStatus from "./SheetStatus.svelte";

  interface Props {
    day: DayResult;
    meta: PlanMeta;
    /** The result's problems; the detail keeps those of its day. */
    problems: readonly Problem[];
    presentation: "popover" | "sheet" | "inline";
    /** The day's cell: the popover opens next to it, and the focus goes back to it on close. */
    anchor?: HTMLElement | undefined;
    onclose?: () => void;
    /** Makes a change: the app's plan by default; the gallery passes its own. */
    onapply?: (change: LeaveChange) => Promise<void> | void;
    /** Asks what a change would do, for the preview of a drag along the leave bar: the app's worker by default; the gallery passes its own. */
    onpreview?: (change: LeaveChange) => Promise<Hint | undefined> | Hint | undefined;
    /** Loads the day's note and change by hand: the app's worker by default; the gallery passes its own. */
    onbyhand?: (day: DayNumber) => Promise<DayByHand | undefined>;
    /** Makes a note or a required work edit: true when made, the reason when refused. The app's plan by default. */
    onedit?: (edit: Extract<PlanEdit, { kind: "note" | "override" }>) => Promise<boolean | EditFailure>;
    /** Dismisses a time-off need on the day, held as a `needException` so a full entry's refusal names its source: the app's plan by default; the gallery passes its own. */
    onexcept?: (edit: Extract<PlanEdit, { kind: "needException" }>) => Promise<boolean | EditFailure | ExceptRefusal>;
    /** Says the edit's result again once its dialog has closed, as the page behind the dialog was inert: the app's status by default. */
    onannounce?: () => void;
    /** The plan state on screen, which loads the day's note and change again when it changes: the app's state by default; the gallery passes its own. */
    stateKey?: unknown;
  }

  let {
    day,
    meta,
    problems,
    presentation,
    anchor,
    onclose = () => {},
    onapply = (change) => app.apply([change]),
    onpreview = (change) => app.previewDay(change),
    onbyhand = (day) => app.dayByHand(day),
    onedit = (edit) => app.edit(edit, { de: "", en: "" }),
    onexcept = (edit) => app.edit(edit, { de: "", en: "" }),
    onannounce = () => {
      if (app.status !== undefined) app.report(app.status);
    },
    stateKey,
  }: Props = $props();

  const words = $derived({ t: (key: string, args?: Record<string, string | number>) => i18n.t(key, args), locale: i18n.locale });
  const detail = $derived(dayDetail(day, meta, problems, i18n.locale));
  const ruleSet = $derived(meta.kind === "ruleSet");
  const date = $derived(formatDate(day.day, i18n.locale, "long"));
  const label = $derived(i18n.t("detail.label", { date }));
  const id = $derived(`day-detail-${String(day.day)}`);

  const calendars = $derived(
    detail.calendars.map(({ source, index, entries, spans }) => {
      const name = textFor(source.name, i18n.lang);
      // The calendar, and the names of its entries on this day after it: "School holidays: Autumn break".
      const text = entries.length === 0 ? name : i18n.t("detail.sourceEntries", { source: name, entries: formatList(entries, i18n.locale) });
      return { id: source.id, text, accent: sourceAccent(source, index), style: lineStyle(index), spans };
    }),
  );

  /** The help topic of the "?" and of the key `?`, at its title. */
  const helpTarget: HelpTarget = { topic: "day-detail" };
  let helpButton = $state<HTMLButtonElement>();

  /**
   * The "?". The help's opening closes the popover and takes the "?" with it, so the focus goes back to the day's
   * cell; the sheet stays open below the help, and the focus goes back to the "?", as inline.
   */
  function showHelp(): void {
    help.show(helpTarget, presentation === "popover" ? anchor : helpButton);
  }

  /**
   * The day's note, change and computed value, loaded again for each new plan state. Keyed on the state, not on the
   * day's result: a session in the page, as in the gallery, keeps the same result object after a note edit.
   */
  const byHand = new DayByHandState<"note" | "required">((day) => onbyhand(day));
  /** Notes and changes by hand belong to a plan's days in its period. */
  const editable = $derived(!ruleSet && day.inPeriod);
  $effect(() => {
    byHand.show(editable ? day.day : undefined, stateKey ?? app.state);
  });
  const note = $derived(byHand.value?.note);

  /**
   * The open dialog; each is on the page only while it is open, so its controls never take the detail's first focus.
   * A press before the day's note and change are there marks its button unavailable until they come, then opens the
   * dialog; another day, or a load without them, forgets the press (`DayByHandState`).
   */
  const dialog = $derived(byHand.open);
  /** The button that opened the dialog, which takes the focus back. */
  let opener: HTMLButtonElement | undefined;
  let noteButton = $state<HTMLButtonElement>();
  let requiredButton = $state<HTMLButtonElement>();
  /** The dialog is on the page. */
  const dialogShown = $derived(dialog !== undefined);
  /** The open dialog saved: its result is said again after the close. */
  let saved = false;

  function openDialog(kind: "note" | "required"): void {
    opener = kind === "note" ? noteButton : requiredButton;
    saved = false;
    // A draft belongs to the document on screen; another document's drafts go.
    noteDrafts.forDocument(app.shows);
    byHand.want(kind);
  }

  /**
   * The dialog closed: it leaves the page, which makes the page behind it usable again, then the opener takes the
   * focus back, and a saved result is said again, now that the hint line or the sheet's line is no longer inert.
   */
  async function closeDialog(): Promise<void> {
    byHand.forget();
    await tick();
    opener?.focus();
    if (saved) onannounce();
    saved = false;
  }

  async function edit(change: Extract<PlanEdit, { kind: "note" | "override" }>): Promise<boolean | EditFailure> {
    const outcome = await onedit(change);
    if (outcome === true) saved = true;
    return outcome;
  }

  const saveNote = (text: string | null) => edit({ kind: "note", day: day.day, text });
  const saveRequired = (required: Units | null, part: Part | undefined) =>
    edit(part === undefined ? { kind: "override", day: day.day, required } : { kind: "override", day: day.day, required, part });

  /**
   * "An diesem Tag nicht nötig" on the day's time-off need. When the need went with its problem, the focus goes to the
   * detail itself, as its button went too; the hint line, or the sheet's own line, says the result. A refusal keeps
   * the button, and the focus on it, while the line says why.
   */
  async function dismissNeed(problem: NeedProblem): Promise<void> {
    if ((await onexcept(dismissNeedEdit(problem))) !== true) return;
    await tick();
    content?.focus();
  }

  let content = $state<HTMLElement>();
  /** During a drag along the leave bar: the cost and the work left the change would give, which the lines show. */
  let preview = $state<Hint["day"]>();
</script>

<!-- A value line: the label and the amount, or at zero a dash that screen readers hear as `none`. -->
{#snippet amount(name: string, units: Units, none: string, spoken = "")}
  {#if units > 0}
    <span class="name">{name}</span>
    <b>{amountText(units, words)}</b> {#if spoken}<span class="spoken">{spoken}</span>{/if}
  {:else}
    <span class="name" aria-hidden="true">{name}</span>
    <b aria-hidden="true">{i18n.t("detail.zero")}</b><span class="spoken">{none}</span>
  {/if}
{/snippet}

{#snippet body()}
  {@const { required, leave, noLeave } = detail}
  <div class="detail stack" class:fixed={presentation === "popover"} bind:this={content} tabindex="-1">
    <div class="heading">
      <h2>{date}</h2>
      <!-- Marked, so that neither the popover's first focus nor the leave bar's fallback goes to it. -->
      <span data-help-button>
        <IconButton icon="help" label={i18n.t("help.about", { title: label })} bind:element={helpButton} onclick={showHelp} />
      </span>
    </div>
    {#if editable && note !== undefined}
      <!-- Four lines at most on screen; screen readers get all of it. -->
      <p class="note"><span class="spoken">{i18n.t("detail.note.label")}</span> <bdi>{note}</bdi></p>
    {/if}
    <div class="part">
      <p>
        {@render amount(i18n.t("detail.required.label"), required.value, i18n.t("detail.required.none"), required.where ? i18n.t("detail.required.where", { where: required.where }) : "")}
        {#if required.byHand}<span class="by-hand">{i18n.t("detail.required.byHand")}</span>{/if}
      </p>
      <div class="bar off-{required.off}" aria-hidden="true">
        {#each required.blocks as block (block.from)}
          <span class="block" class:work={block.work} style:flex-basis={percent(block.to - block.from)}>{block.work ? i18n.t("detail.work") : i18n.t("detail.off")}</span>
        {/each}
      </div>
    </div>
    {#if ruleSet}
      <!-- No leave, cost or work left: a rule set has no leave. -->
    {:else if leave}
      <LeaveBar {day} {leave} minUnit={meta.minUnit} off={required.off} {content} {onapply} {onpreview} bind:preview />
      <div class="part">
        <p class="line">{@render amount(i18n.t("detail.cost.label"), preview?.cost ?? leave.cost, i18n.t("detail.cost.none"))}</p>
        <p class="line">{@render amount(i18n.t("detail.remaining.label"), preview?.remaining ?? leave.remaining, i18n.t("detail.remaining.none"))}</p>
      </div>
    {:else}
      <p class="muted">{noLeave === "outsidePeriod" ? i18n.t("detail.outsidePeriod") : i18n.t("detail.notNeeded")}</p>
    {/if}
    {#if calendars.length > 0}
      <ul class="part calendars" aria-label={i18n.t("detail.sources")}>
        {#each calendars as calendar (calendar.id)}
          <li>
            {calendar.text}
            <span class="track" aria-hidden="true">
              {#each calendar.spans as span (span.from)}
                <span
                  class="stretch mark {calendar.style}"
                  style:--accent="var(--r-accent-{calendar.accent})"
                  style:inset-inline-start={percent(span.from)}
                  style:inline-size={percent(span.to - span.from)}
                ></span>
              {/each}
            </span>
          </li>
        {/each}
      </ul>
    {/if}
    <ul class="part reasons" aria-label={i18n.t("detail.reasons")}>
      {#each detail.reasons as reason, index (index)}
        <li>{reasonText(reason, words)}</li>
      {/each}
    </ul>
    {#if !ruleSet && detail.problems.length > 0}
      <ul class="part problems" aria-label={i18n.t("detail.problems")}>
        {#each detail.problems as problem, index (index)}
          <li>
            {problemSentence(problem, meta, words)}
            {#if editable && problem.code === "uncoveredNeed"}
              <!-- Marked, so that neither the popover's first focus nor the leave bar's fallback goes to it. -->
              <span class="dismiss" data-not-first>
                <Button label={dismissNeedLabel(problem, words)} onclick={() => void dismissNeed(problem)}>{i18n.t("needException.dismiss")}</Button>
              </span>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
    {#if editable}
      <!-- At the end, and marked, so that neither the popover's first focus nor the leave bar's fallback goes to them. Each button stays one element when its text changes, so the focus can go back to it. -->
      <div class="actions" data-not-first>
        <Button bind:element={noteButton} ariaDisabled={byHand.waiting !== undefined} onclick={() => openDialog("note")}>{note === undefined ? i18n.t("detail.note.add") : i18n.t("detail.note.edit")}</Button>
        <Button bind:element={requiredButton} ariaDisabled={byHand.waiting !== undefined} onclick={() => openDialog("required")}>{i18n.t("detail.override")}</Button>
      </div>
    {/if}
  </div>
{/snippet}

<!--
  The dialogs: in the sheet, over it; beside the popover, which hides while one is open and shows again when it closes,
  since a modal dialog that opens over one inside a popover, such as the help from its "?", hides the popover.
-->
{#snippet dialogs()}
  {#if dialog !== undefined && byHand.value}
    {#if dialog === "note"}
      <NoteDialog day={day.day} {note} drafts={noteDrafts} onsave={saveNote} onclose={() => void closeDialog()} />
    {:else}
      <RequiredDialog day={day.day} byHand={byHand.value} minUnit={meta.minUnit} onsave={saveRequired} onclose={() => void closeDialog()} />
    {/if}
  {/if}
{/snippet}

{#if presentation === "popover"}
  <!-- Hidden for a dialog, it stays the detail: its close then isn't the detail's. -->
  <Popover
    {id}
    {anchor}
    open={!dialogShown}
    onclose={() => {
      if (!dialogShown) onclose();
    }}
    {label}
    help={helpTarget}
  >
    {@render body()}
  </Popover>
  {@render dialogs()}
{:else if presentation === "sheet"}
  <Sheet {id} {anchor} open={true} {onclose} {label} help={helpTarget}>
    {@render body()}
    {@render dialogs()}
    <SheetStatus />
  </Sheet>
{:else}
  <section class="inline" aria-label={label}>
    {@render body()}
    {@render dialogs()}
  </section>
{/if}

<style>
  @layer components {
    .detail {
      --gap: var(--space-3);
    }

    /*
     * The popover takes the width of its content, so the detail sets one: the same as in the gallery, so the
     * popover doesn't change its size when a value in it does. A narrow window narrows it.
     * A popover's detail taller than the window (a long note, a short window) scrolls inside the window: the window's
     * height less the popover's margins, paddings and borders. The 4px around it keep the focus rings (2px with a 2px
     * offset) of the controls at its edges inside the scrolling box, which clips them.
     */
    .detail.fixed {
      inline-size: calc(20rem + 8px);
      max-inline-size: calc(100% + 8px);
      max-block-size: calc(100dvh - 2 * (var(--space-1) + var(--space-3) + 1px) + 8px);
      margin: -4px;
      padding: 4px;
      overflow-y: auto;
    }

    .detail:focus {
      outline: none;
    }

    /* The heading, and the "?" at the row's end, as in a dialog's title row. */
    .heading {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }

    h2 {
      flex: 1 1 auto;
      min-inline-size: 0;
      margin: 0;
      font-size: var(--font-size-2);
      font-weight: 700;
    }

    .part {
      display: grid;
      gap: var(--space-1);
    }

    /* Calendars, reasons and problems each start below a thin rule. */
    ul.part {
      margin: 0;
      padding: 0;
      padding-block-start: var(--space-2);
      border-block-start: 1px solid var(--r-border);
      list-style: none;
    }

    /* A line with its value at the end. */
    .line {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-2);
      align-items: center;
      justify-content: space-between;
    }

    /* The note: its line breaks kept, at most four lines. */
    .note {
      display: -webkit-box;
      overflow: hidden;
      overflow-wrap: anywhere;
      white-space: pre-line;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 4;
      line-clamp: 4;
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      padding-block-start: var(--space-2);
      border-block-start: 1px solid var(--r-border);
    }

    .name,
    .by-hand,
    .muted,
    .reasons {
      color: var(--r-text-muted);
    }

    b {
      font-weight: 700;
      white-space: nowrap;
    }

    /* Read by screen readers, not shown. */
    .spoken {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    /*
     * The Soll bar: blocks of the day side by side, each as long as its share of the day (its flex-basis), over the
     * full width, so that they line up with the segments of the leave bar below (LeaveBar.svelte).
     */
    .bar {
      display: flex;
      min-block-size: 1.75rem;
      overflow: hidden;
      border: 1px solid var(--r-border-strong);
      border-radius: var(--radius-control);
      font-size: var(--font-size-1);
      font-weight: 700;
    }

    .block {
      position: relative;
      display: grid;
      min-inline-size: 0;
      place-items: center;
      padding-inline: var(--space-1);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      /* The label stands on the fills and patterns, with the scheme's halo (none in Standard). */
      text-shadow: var(--text-halo);
    }

    .bar > :not(:first-child) {
      border-inline-start: 1px solid var(--r-border-strong);
    }

    /* The required work in the month view's colours and patterns. */
    .block.work {
      background: var(--r-workday);
    }

    /* The free time in its pattern; the leave bar's blocks of time without work look the same. */
    .off-weekend .block:not(.work) {
      background: var(--r-fill-weekend);
    }

    .off-holiday .block:not(.work) {
      background: var(--r-fill-holiday);
    }

    .off-halfRequired .block:not(.work) {
      background: var(--r-fill-half-required);
    }

    .off-free .block:not(.work) {
      background: var(--r-fill-free);
    }

    .stretch {
      position: absolute;
      inset-block: 0;
    }

    /* A calendar: its name, then where it lies in the day in its accent and line style. */
    .calendars li {
      display: grid;
      gap: 2px;
      font-size: var(--font-size-1);
    }

    .track {
      position: relative;
      block-size: 10px;
      overflow: hidden;
      border: 1px solid var(--r-border);
      border-radius: 3px;
    }

    .mark {
      /* The inline style sets the source's accent; forced colours replace it below. */
      --mark: var(--accent);
      background: var(--mark);
    }

    .mark.dashed {
      background: repeating-linear-gradient(in srgb 90deg, var(--mark) 0 7px, transparent 7px 10px);
    }

    .mark.dotted {
      background: repeating-linear-gradient(in srgb 90deg, var(--mark) 0 3px, transparent 3px 6px);
    }

    .reasons {
      font-size: var(--font-size-1);
    }

    .problems {
      color: var(--r-overdraft);
      font-size: var(--font-size-1);
      font-weight: 600;
    }

    /* A problem's action, on its own line below the sentence. */
    .dismiss {
      display: block;
      margin-block: var(--space-1);
    }

    .inline {
      inline-size: 20rem;
      max-inline-size: 100%;
      padding: var(--space-3);
      border: 1px solid var(--r-border-strong);
      border-radius: var(--radius-control);
      background: var(--r-surface-raised);
    }

    /* Forced colours: the calendars' marks in the text colour. */
    @media (forced-colors: active) {
      .mark {
        --mark: CanvasText;
        forced-color-adjust: none;
      }
    }
  }
</style>
