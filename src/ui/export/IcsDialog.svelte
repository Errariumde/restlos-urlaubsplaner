<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { announced } from "../calendar/status.ts";
  import Button from "../controls/Button.svelte";
  import Checkbox from "../controls/Checkbox.svelte";
  import "../controls/control.css";
  import Dialog from "../controls/Dialog.svelte";
  import { HeldKey, isPress } from "../controls/held-key.ts";
  import Icon from "../controls/Icon.svelte";
  import Select from "../controls/Select.svelte";
  import TextField from "../controls/TextField.svelte";
  import { pageDownload } from "../files/scopes.ts";
  import { download } from "../files/writing.ts";
  import HalfDayTimes from "../half-days/HalfDayTimes.svelte";
  import type { HalfField } from "../half-days/half-times.ts";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import { formatClock, formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { textLanguage } from "../i18n/locale.ts";
  import { deviceZone, zoneOptions } from "../i18n/zones.ts";
  import { settingValue } from "../settings/labels.ts";
  import { app } from "../state/app.svelte.ts";
  import { settings } from "../state/settings.svelte.ts";
  import { IcsDialogState, previewArgs } from "./ics-dialog.svelte.ts";
  import { ICS_TYPE } from "./ics-file.ts";

  // The dialog "Als Kalenderdatei exportieren" (docs/dev/en/reference/calendar-file.md, "The dialog"): the title of the
  // events, the choices, the half-day times and the zone, what the file will hold, and what to know before the import.
  // The live line and the alert are in the footer, above the actions.

  interface Props {
    open: boolean;
    /** Where the focus goes when the dialog closes. */
    opener: HTMLElement | undefined;
    onclose: () => void;
  }

  let { open, opener, onclose }: Props = $props();

  /** The help topic, at its title: the dialog has one page. */
  const help: HelpTarget = { topic: "calendar-file" };
  const uid = $props.id();

  const ics = new IcsDialogState({
    state: () => app.state,
    shows: () => app.shows,
    example: () => app.state?.meta.example ?? false,
    dead: () => app.engineError === "dead",
    zone: deviceZone,
    halves: () => app.halves,
    setHalves: (halves) => {
      app.halves = halves;
    },
    ask: (options, halves, zone) => app.icsEvents(options, halves, zone),
    download: (text, name) => download(pageDownload, text, name, ICS_TYPE),
    crypto,
    now: () => Date.now(),
    i18n: {
      t: (key, args) => i18n.t(key, args),
      get locale() {
        return i18n.locale;
      },
    },
  });

  let titleElement = $state<HTMLInputElement>();
  let halvesElement = $state<HTMLFieldSetElement>();
  let previewElement = $state<HTMLParagraphElement>();
  let liveElement = $state<HTMLDivElement>();

  const { timed, stretches, holidays } = $derived(ics.choices);
  const titleError = $derived(
    ics.titleError === undefined ? undefined : i18n.t("ics.eventTitleError", { reason: ics.titleError, max: formatNumber(ics.maxTitle, i18n.locale) }),
  );

  const clock = (minutes: number): string => formatClock(minutes, i18n.locale);

  /** Which half-day times apply while one of the fields is invalid. */
  const halvesKeptText = $derived(
    i18n.t("settings.halvesKept", {
      times: settingValue("halves", settings.values, textLanguage(i18n.locale), (key, args) => i18n.t(key, args), i18n.locale),
    }),
  );
  const halvesLine = $derived(
    Object.keys(ics.times.errors).length > 0
      ? halvesKeptText
      : i18n.t("sources.ics.fullDay", { from: clock(app.halves.morning.from), to: clock(app.halves.afternoon.to) }),
  );

  const previewText = $derived.by(() => {
    const preview = ics.preview;
    return preview === undefined ? "" : i18n.t("ics.preview", previewArgs(preview, i18n.locale));
  });

  const zones = $derived(zoneOptions(ics.zone));

  // Every opening starts afresh, before the DOM updates, so the dialog opens with an empty live line.
  $effect.pre(() => {
    if (open) untrack(() => ics.opened());
    else untrack(() => ics.closed());
  });

  // A change of the plan that was on its way, or of the half-day times in another tab.
  $effect(() => {
    void [app.state, app.halves];
    if (open) untrack(() => ics.refresh());
  });

  // The focus the state asks for, once the dialog has updated.
  $effect(() => {
    const target = ics.focus;
    if (target === undefined) return;
    void tick().then(() => {
      if (ics.focus !== target) return;
      ics.focus = undefined;
      const element = {
        title: titleElement,
        times: halvesElement?.querySelector<HTMLElement>("[aria-invalid='true']"),
        preview: previewElement,
      }[target];
      element?.focus();
    });
  });

  const liveShows = $derived(ics.live?.kind === "done" || ics.failed !== undefined);

  // The footer's messages take their room from the scrolling content: what has the focus there stays in view.
  $effect(() => {
    void [ics.liveCount, ics.failedCount];
    if (!liveShows) return;
    const active = document.activeElement;
    if (active !== null && liveElement?.closest("dialog")?.contains(active) === true) active.scrollIntoView({ block: "nearest" });
  });

  /** A key held from a press, which would press again or press what has the focus by then. */
  const held = new HeldKey();

  /** The second click of a double click belongs to the first export (`isPress`). */
  function press(event: MouseEvent): void {
    if (!isPress(event.detail, held)) return;
    void ics.export();
  }

  /** Enter in the title exports, as "Exportieren" does; not while an input method composes. */
  function titleKey(event: KeyboardEvent): void {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    held.hold();
    void ics.export();
  }

  /** "Standardzeiten" goes with its press, so the focus moves to the first field. */
  function defaultTimes(): void {
    halvesElement?.querySelector("input")?.focus();
    ics.defaultTimes();
  }
</script>

<svelte:window onkeydowncapture={(event: KeyboardEvent) => held.keydown(event)} onkeyupcapture={(event: KeyboardEvent) => held.keyup(event)} onblur={() => held.blur()} />

<Dialog {open} id="ics-export" title={i18n.t("ics.title")} describedby="{uid}-intro" onescape={onclose} {opener} titleFocus {help} scrollCue>
  <!-- Only while open: each opening has new time fields, whose typed but uncommitted digits a new value wouldn't replace. -->
  {#if open}
    <div class="page">
      <p id="{uid}-intro">{i18n.t("ics.intro")}</p>
      <TextField
        label={i18n.t("ics.eventTitle")}
        hint={i18n.t("ics.eventTitleHint")}
        value={ics.title}
        error={titleError}
        bind:element={titleElement}
        oninput={(text: string) => ics.inputTitle(text)}
        onkeydown={titleKey}
      />
      <fieldset>
        <legend class="field-label">{i18n.t("ics.fullDays")}</legend>
        <Checkbox label={i18n.t("ics.timed")} checked={timed} onchange={(checked: boolean) => ics.choose("timed", checked)} />
        <div>
          <!-- Unavailable with times, for the reason its hint gives: it keeps its Tab stop. -->
          <Checkbox
            label={i18n.t("ics.stretches")}
            checked={stretches && !timed}
            ariaDisabled={timed}
            describedby="{uid}-stretches"
            onchange={(checked: boolean) => ics.choose("stretches", checked)}
          />
          <p id="{uid}-stretches" class="field-hint">{i18n.t("ics.stretchesHint", { timed: timed ? "yes" : "no" })}</p>
        </div>
      </fieldset>
      <div>
        <Checkbox label={i18n.t("ics.holidays")} checked={holidays} describedby="{uid}-holidays" onchange={(checked: boolean) => ics.choose("holidays", checked)} />
        <p id="{uid}-holidays" class="field-hint">{i18n.t("ics.holidaysHint")}</p>
      </div>
      <HalfDayTimes
        fields={ics.times.fields}
        errors={ics.times.errors}
        line={halvesLine}
        hint={i18n.t("ics.halvesHint", { storage: settings.storage })}
        defaultsShown={ics.times.defaultsShown}
        bind:element={halvesElement}
        onset={(field: HalfField, value: string) => ics.setTime(field, value)}
        ondefaults={defaultTimes}
        onleave={() => ics.leaveTimes()}
      />
      {#if ics.zoneShown}
        <Select label={i18n.t("sources.ics.zone")} options={zones} value={ics.zone} hint={i18n.t("ics.zoneHint")} onchange={(value: string) => ics.setZone(value)} />
      {/if}
      <p bind:this={previewElement} id="{uid}-preview" class="preview" tabindex="-1" aria-busy={ics.busy ? "true" : undefined}>{previewText}</p>
      {#if ics.leftOut > 0}
        <p id="{uid}-left-out">{i18n.t("ics.leftOut", { count: ics.leftOut, number: formatNumber(ics.leftOut, i18n.locale) })}</p>
      {/if}
      <p class="field-hint">{i18n.t("ics.plannedNote")}</p>
      <p class="field-hint">{i18n.t("ics.note")}</p>
      {#if ics.unsaved !== undefined}
        <p class="notice"><Icon name="warning" /><span>{i18n.t("ics.unsaved", { kind: ics.unsaved })}</span></p>
      {/if}
      {#if ics.noHash}
        <p class="notice"><Icon name="warning" /><span>{i18n.t("ics.noHash")}</span></p>
      {/if}
    </div>
  {/if}
  {#snippet footer()}
    <!-- For the whole opening, so it is there before its first text. A closed dialog has no live region. -->
    {#if open}
      <div class="messages">
        <div bind:this={liveElement} class={["live", ics.live?.kind === "done" ? "filled" : "spoken"]} aria-live="polite" aria-atomic="true">
          {#if ics.live?.kind === "done"}
            <p>{announced(i18n.t("ics.done", { name: ics.live.name }), ics.liveCount)}</p>
            {#if ics.live.large}
              <p>{i18n.t("ics.large")}</p>
            {/if}
            {#if !ics.live.fixed}
              <p>{i18n.t("ics.noHash")}</p>
            {/if}
          {:else if ics.live !== undefined}
            <p>{announced(halvesKeptText, ics.liveCount)}</p>
          {/if}
        </div>
        {#if ics.failed !== undefined}
          {#key ics.failedCount}
            <p class="failed" role="alert"><Icon name="warning" /><span>{ics.failed === "dead" ? i18n.t("main.engineDead", { copy: app.recovery?.afterDeath ?? "none" }) : i18n.t("ics.failed")}</span></p>
          {/key}
        {/if}
      </div>
    {/if}
  {/snippet}
  {#snippet actions()}
    <Button onclick={onclose}>{i18n.t("dialog.close")}</Button>
    <Button variant="primary" describedby={ics.leftOut > 0 ? `${uid}-preview ${uid}-left-out` : `${uid}-preview`} onclick={press}>
      <span class="long">{i18n.t("ics.export")}</span>
    </Button>
  {/snippet}
</Dialog>

<style>
  @layer components {
    .page {
      display: grid;
      /* No wider than the content, so a long word in it can't make the dialog scroll sideways. */
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-4);
      /* Large text: the long German words break rather than leave the dialog. */
      overflow-wrap: anywhere;
    }

    /* On a narrow page a long label wraps inside its button. */
    .long {
      white-space: normal;
      overflow-wrap: anywhere;
    }

    /* A grid, not a flex column: WebKit's first layout leaves a gap of a legend's height below a fieldset. */
    fieldset {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    legend {
      padding: 0;
      margin-block-end: var(--space-1);
    }

    p {
      margin: 0;
    }

    /* Larger text on a narrow page: the zone's select is no wider than the content. */
    .page :global(select) {
      min-inline-size: min(12rem, 100%);
    }

    /* Room for its text before the first answer. */
    .preview {
      min-block-size: 1lh;
      font-weight: 600;
    }

    .notice {
      display: flex;
      align-items: start;
      gap: var(--space-2);
      padding: var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
    }

    /* With large text, the messages scroll rather than take the content's room and the actions'. */
    .messages {
      max-block-size: 25dvh;
      overflow: auto;
    }

    .live {
      overflow-wrap: anywhere;
    }

    .live.filled {
      margin-block-start: var(--space-3);
    }

    /* Empty, or for screen readers only: the fieldset shows the same sentence. Out of the flow, so it never moves the actions. */
    .live.spoken {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    .failed {
      display: flex;
      align-items: start;
      gap: var(--space-1);
      margin-block-start: var(--space-3);
      color: var(--r-overdraft);
      font-weight: 600;
      overflow-wrap: anywhere;
    }
  }
</style>
