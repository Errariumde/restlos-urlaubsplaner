<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { LIMITS } from "../../../engine/file/limits.ts";
  import { UNITS_PER_DAY } from "../../../engine/weight.ts";
  import Button from "../../controls/Button.svelte";
  import Dialog from "../../controls/Dialog.svelte";
  import Icon from "../../controls/Icon.svelte";
  import { formatNumber } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { planPeriodText } from "../../screens/period.ts";
  import { app, type NewWay } from "../../state/app.svelte.ts";
  import { createdCount, createdText } from "./created.ts";
  import { IcsPageState } from "./ics-page.svelte.ts";
  import IcsPage from "./IcsPage.svelte";
  import { OtherPlanPageState } from "./other-page.svelte.ts";
  import OtherPlanPage from "./OtherPlanPage.svelte";
  import { sourceResultText } from "./results.ts";
  import SourceRow from "./SourceRow.svelte";
  import { SourcesPage } from "./sources.svelte.ts";

  // The Kalenderquellen dialog (docs/dev/en/reference/calendar-sources.md): the plan's calendar sources, one row
  // each, edited row by row, each action one edit of the plan on screen, and the add buttons with the pages they
  // open. Its live line states each action's result; when the dialog closes, the hint line shows the last one.

  interface Props {
    open: boolean;
    /** Where the focus goes when the dialog closes. */
    opener: HTMLElement | undefined;
    onclose: () => void;
    /**
     * The way of the Create this opening follows, which asked for it: the focus goes to "Aus iCal-Datei…", and the
     * "Plan angelegt" paragraph shows; `undefined` for any other opening.
     */
    created?: NewWay | undefined;
  }

  let { open, opener, onclose, created }: Props = $props();

  /** A button of the add area, which comes with the page it opens; `key` names it as a focus target. */
  interface Adder {
    readonly key: string;
    readonly label: string;
    readonly onclick: (event: MouseEvent) => void;
    /** The id of a text that describes the button, also beside the 50-source line. */
    readonly describedby?: string | undefined;
  }

  const uid = $props.id();
  const fullId = `${uid}-full`;
  const emptyId = `${uid}-empty`;
  const createdId = `${uid}-created`;
  const otherHintId = `${uid}-other-hint`;
  const replaceId = `${uid}-replace`;
  const noticesId = `${uid}-notices`;

  const page = new SourcesPage({
    sources: () => app.state?.meta.sources ?? [],
    lang: () => i18n.lang,
    edit: (edit, names) => app.edit(edit, names),
    resultText: (result) => (app.state === undefined ? "" : sourceResultText(result, app.state, { t: (key, args) => i18n.t(key, args), locale: i18n.locale })),
  });

  const ics = new IcsPageState(
    {
      sources: () => app.state?.meta.sources ?? [],
      minUnit: () => app.state?.meta.minUnit ?? UNITS_PER_DAY,
      problems: () => app.state?.result.problems ?? [],
      period: () => app.state?.meta.period,
      zone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
      halves: () => app.halves,
      setHalves: (halves) => {
        app.halves = halves;
      },
      read: (options) => app.icsRead(options),
      add: (choices, setup, names) => app.icsAdd(choices, setup, names),
      t: (key, args) => i18n.t(key, args),
      locale: () => i18n.locale,
    },
    page,
  );

  const other = new OtherPlanPageState(
    {
      sources: () => app.state?.meta.sources ?? [],
      read: (text) => app.otherPlanRead(text),
      add: (setup, names) => app.otherPlanAdd(setup, names),
      replace: (source, names) => app.otherPlanReplace(source, names),
      periodText: (period) => planPeriodText(period, i18n.locale),
      t: (key, args) => i18n.t(key, args),
      locale: () => i18n.locale,
    },
    page,
  );

  let refusalElement = $state<HTMLDivElement>();
  let addArea = $state<HTMLDivElement>();
  let liveElement = $state<HTMLParagraphElement>();
  let icsInput = $state<HTMLInputElement>();
  let otherInput = $state<HTMLInputElement>();
  /** The add buttons by key, for the focus. */
  const adderElements: Record<string, HTMLButtonElement | undefined> = $state({});

  const sources = $derived(page.sources);

  /** The add area's buttons, each with the page it opens; "Weitere Quelle aus „{file}“…" after an iCal add. */
  const adders: readonly Adder[] = $derived([
    { key: "ics", label: i18n.t("sources.ics.add"), onclick: () => icsInput?.click(), describedby: sources.length === 0 ? emptyId : undefined },
    ...(ics.againFile === undefined ? [] : [{ key: "again", label: i18n.t("sources.ics.again", { file: ics.againFile }), onclick: () => ics.again() }]),
    { key: "other", label: i18n.t("sources.other.add"), onclick: () => otherInput?.click(), describedby: otherHintId },
  ]);

  /** What describes the other plan's primary action: the line of "Ersetzen" and the notices. */
  const otherDescribedby = $derived(
    [other.replacing ? replaceId : undefined, other.notices.length > 0 ? noticesId : undefined].filter((id) => id !== undefined).join(" ") || undefined,
  );

  /** An opening right after a Create puts the focus on "Aus iCal-Datei…" while it is enabled; else on the title. */
  const initialFocus = $derived(created !== undefined && !page.full ? adderElements["ics"] : undefined);
  // At 50 sources the title takes the focus, so the paragraph after a Create describes the dialog: no add button that
  // names it can take the focus.
  const createdDescribes = $derived(page.created !== undefined && page.full);

  // Every opening starts afresh, before the DOM updates, so the dialog opens with an empty live line, and with the
  // "Plan angelegt" paragraph right after a Create.
  $effect.pre(() => {
    if (!open) return;
    untrack(() => {
      page.reset(created === undefined ? undefined : createdCount(created, sources.length));
      ics.reset();
      other.reset();
    });
  });

  // The focus the page asks for outside the rows: the refusal, an add button, or the first add button, else the
  // dialog's title.
  $effect(() => {
    const target = page.focus;
    if (target === undefined || (typeof target === "object" && !("adder" in target))) return;
    void tick().then(() => {
      if (page.focus !== target) return;
      page.focus = undefined;
      const first = addArea?.querySelector<HTMLElement>("button:not(:disabled)") ?? undefined;
      const adder = typeof target === "object" ? adderElements[target.adder] : undefined;
      const element = target === "refusal" ? refusalElement : adder?.disabled === false ? adder : first;
      (element ?? liveElement?.closest("dialog")?.querySelector<HTMLElement>("h2"))?.focus();
    });
  });

  /**
   * What describes an add button: on "Aus iCal-Datei…", first the "Plan angelegt" paragraph while it shows; then the
   * 50-source line at the limit, and the button's own text.
   */
  function describedby(adder: Adder): string | undefined {
    const ids = [adder.key === "ics" && page.created !== undefined ? createdId : undefined, page.full ? fullId : undefined, adder.describedby];
    return ids.filter((id) => id !== undefined).join(" ") || undefined;
  }

  /** The picked file for `pick`; the input is emptied, so the same file can be picked again. */
  function picked(pick: (file: File) => Promise<void>): (event: Event & { currentTarget: HTMLInputElement }) => void {
    return (event) => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      input.value = "";
      if (file !== undefined) void pick(file);
    };
  }

  /** Closes the dialog; once its actions are done, the hint line shows this opening's last result. */
  function close(): void {
    const finished = page.finish();
    onclose();
    void finished.then((last) => {
      if (last !== undefined) app.sourceResult(last);
    });
  }

  /** Escape on the import page and in the remove confirmation is their "Abbrechen"; otherwise it closes the dialog. */
  function escape(): void {
    if (page.page === "ics") ics.cancel();
    else if (page.page === "other") other.cancel();
    else if (page.confirming) page.cancelRemove();
    else close();
  }
</script>

<Dialog {open} title={i18n.t("sources.title")} describedby={createdDescribes ? createdId : undefined} onescape={escape} {opener} {initialFocus} titleFocus scrollCue>
  <p bind:this={liveElement} role="status">{page.live}</p>
  {#if page.created !== undefined}
    <p id={createdId}>{createdText(page.created, i18n)}</p>
  {/if}
  {#if page.refusal !== undefined}
    <div bind:this={refusalElement} class="refusal" role="alert" tabindex="-1">
      <p><Icon name="warning" /><span>{page.refusal}</span></p>
      {#if page.refusalDetails.length > 0}
        <ul>
          {#each page.refusalDetails as line (line)}
            <li>{line}</li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
  {#if page.page === "ics"}
    <IcsPage {ics} place={sources.length} />
  {:else if page.page === "other"}
    <OtherPlanPage {other} place={sources.length} {replaceId} {noticesId} />
  {:else}
    <!-- Only while open: the closed dialog keeps its content, and the page's own file input is the only one then. -->
    {#if open}
      <input bind:this={icsInput} type="file" accept=".ics,text/calendar" hidden onchange={picked((file) => ics.pick(file))} />
      <input bind:this={otherInput} type="file" accept=".json,application/json" hidden onchange={picked((file) => other.pick(file))} />
    {/if}
    <!-- While a picked file is read, the whole add area is unavailable, so what the page then shows is that read. Only
         for a moment, so its buttons use aria-disabled and keep the focus; at 50 sources they are disabled. -->
    <div bind:this={addArea} class="add" aria-busy={page.picking ? "true" : undefined}>
      {#each adders as adder (adder.key)}
        <Button
          disabled={page.full}
          ariaDisabled={page.picking && !page.full}
          describedby={describedby(adder)}
          bind:element={adderElements[adder.key]}
          onclick={adder.onclick}
        >
          {adder.label}
        </Button>
      {/each}
      <p id={otherHintId} class="field-hint">{i18n.t("sources.other.hint")}</p>
      {#if page.full}
        <p id={fullId} class="field-hint">{i18n.t("sources.full", { max: formatNumber(LIMITS.sources, i18n.locale) })}</p>
      {/if}
    </div>
    {#if sources.length === 0}
      <p id={emptyId}>{i18n.t("sources.empty")}</p>
    {:else}
      <fieldset class="list">
        <legend class="field-label">{i18n.t("sources.list")}</legend>
        <ul>
          {#each sources as source, index (source.id)}
            <SourceRow {source} {index} count={sources.length} {page} />
          {/each}
        </ul>
      </fieldset>
    {/if}
  {/if}
  {#snippet actions()}
    {#if page.page === "ics"}
      <Button onclick={() => ics.cancel()}>{i18n.t("dialog.cancel")}</Button>
      <Button variant="primary" disabled={ics.reading} onclick={() => void ics.add()}>{i18n.t("sources.ics.submit")}</Button>
    {:else if page.page === "other"}
      <Button onclick={() => other.cancel()}>{i18n.t("dialog.cancel")}</Button>
      <Button variant="primary" describedby={otherDescribedby} onclick={() => void other.submit()}>{other.submitText}</Button>
    {:else}
      <Button onclick={close}>{i18n.t("dialog.close")}</Button>
    {/if}
  {/snippet}
</Dialog>

<style>
  @layer components {
    p {
      margin: 0;
    }

    .refusal {
      display: grid;
      gap: var(--space-1);
      color: var(--r-overdraft);
      font-weight: 600;
    }

    .refusal > p {
      display: flex;
      align-items: start;
      gap: var(--space-1);
    }

    .refusal > ul {
      margin: 0;
      padding-inline-start: var(--space-5);
      color: var(--r-text);
      font-weight: 400;
    }

    .add {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    /* The lines of the add area go under its buttons. */
    .add > p {
      flex-basis: 100%;
    }

    .list {
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    .list ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
  }
</style>
