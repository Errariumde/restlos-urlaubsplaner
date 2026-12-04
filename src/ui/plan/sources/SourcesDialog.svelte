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
  import { HeldKey, isPress } from "../../controls/held-key.ts";
  import Icon from "../../controls/Icon.svelte";
  import { ICS_TYPE } from "../../export/ics-file.ts";
  import { pageDownload } from "../../files/scopes.ts";
  import { download } from "../../files/writing.ts";
  import type { HelpTarget } from "../../help/layers.svelte.ts";
  import MoreButton from "../../help/MoreButton.svelte";
  import type { HelpAnchor } from "../../help/topics.ts";
  import { formatNumber } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { deviceZone } from "../../i18n/zones.ts";
  import { planPeriodText } from "../../screens/period.ts";
  import { app, type NewWay } from "../../state/app.svelte.ts";
  import { createdCount, createdText } from "./created.ts";
  import { ExportPageState } from "./export-page.svelte.ts";
  import ExportPage from "./ExportPage.svelte";
  import { IcsPageState } from "./ics-page.svelte.ts";
  import IcsPage from "./IcsPage.svelte";
  import { OtherPlanPageState } from "./other-page.svelte.ts";
  import OtherPlanPage from "./OtherPlanPage.svelte";
  import { sourceResultText } from "./results.ts";
  import SourceRow from "./SourceRow.svelte";
  import { SourcesPage, type SourcesPageName } from "./sources.svelte.ts";

  // The Kalenderquellen dialog (docs/dev/en/reference/calendar-sources.md): the plan's calendar sources, one row
  // each, edited row by row, each action one edit of the plan on screen, and the add buttons with the pages they
  // open, and a row's export page. Its live line states each action's result; when the dialog closes, the hint line
  // shows the last one. For the rule set on screen there is no "Urlaub aus anderem Plan…": a rule set holds no
  // one's own leave; the iCal import's meanings and texts say so too (`IcsPageState`).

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
  const refusalId = `${uid}-refusal`;
  const previewId = `${uid}-preview`;
  const leftOutId = `${uid}-left-out`;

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
      ruleSet: () => app.state?.meta.kind === "ruleSet",
    },
    page,
  );

  const other = new OtherPlanPageState(
    {
      sources: () => app.state?.meta.sources ?? [],
      read: (text, unnamed) => app.otherPlanRead(text, unnamed),
      toIcs: (file) => void ics.pick(file),
      add: (setup, names) => app.otherPlanAdd(setup, names),
      replace: (source, names) => app.otherPlanReplace(source, names),
      periodText: (period) => planPeriodText(period, i18n.locale),
      t: (key, args) => i18n.t(key, args),
      locale: () => i18n.locale,
    },
    page,
  );

  const exp = new ExportPageState(
    {
      sources: () => app.state?.meta.sources ?? [],
      state: () => app.state,
      period: () => app.state?.meta.period,
      example: () => app.state?.meta.example ?? false,
      dead: () => app.engineError === "dead",
      deadText: () => i18n.t("main.engineDead", { copy: app.recovery?.afterDeath ?? "none" }),
      zone: deviceZone,
      halves: () => app.halves,
      setHalves: (halves) => {
        app.halves = halves;
      },
      ask: (sourceId, months, halves, zone) => app.sourceIcsEvents(sourceId, months, halves, zone),
      download: (text, name) => download(pageDownload, text, name, ICS_TYPE),
      crypto,
      now: () => Date.now(),
      lang: () => i18n.lang,
      i18n: {
        t: (key, args) => i18n.t(key, args),
        get locale() {
          return i18n.locale;
        },
      },
    },
    page,
  );

  /** A key held from a press of "Exportieren", which would press again or press what has the focus by then. */
  const held = new HeldKey();

  /** "Exportieren": the second click of a double click belongs to the first export (`isPress`). */
  function exportPress(event: MouseEvent): void {
    if (!isPress(event.detail, held)) return;
    void exp.export();
  }

  let refusalElement = $state<HTMLDivElement>();
  let addArea = $state<HTMLDivElement>();
  let liveElement = $state<HTMLParagraphElement>();
  let icsInput = $state<HTMLInputElement>();
  let otherInput = $state<HTMLInputElement>();
  /** The add buttons by key, for the focus. */
  const adderElements: Record<string, HTMLButtonElement | undefined> = $state({});

  const sources = $derived(page.sources);
  /** The rule set on screen: no way to add another plan's leave. */
  const ruleSet = $derived(app.state?.meta.kind === "ruleSet");

  /** The help's section for the page that shows; the list opens the topic at its title. */
  const HELP_ANCHORS: Record<Exclude<SourcesPageName, "list">, HelpAnchor<"calendar-sources">> = { ics: "ics", other: "other", export: "export" };
  const help = $derived<HelpTarget>(page.page === "list" ? { topic: "calendar-sources" } : { topic: "calendar-sources", anchor: HELP_ANCHORS[page.page] });
  /** The list's refusals in the help, for the refusal's "Mehr dazu". */
  const refusalsHelp: HelpTarget = { topic: "calendar-sources", anchor: "refusals" };

  /** The add area's buttons, each with the page it opens; "Weitere Quelle aus „{file}“…" after an iCal add. */
  const adders: readonly Adder[] = $derived([
    { key: "ics", label: i18n.t("sources.ics.add"), onclick: () => icsInput?.click(), describedby: sources.length === 0 ? emptyId : undefined },
    ...(ics.againFile === undefined ? [] : [{ key: "again", label: i18n.t("sources.ics.again", { file: ics.againFile }), onclick: () => ics.again() }]),
    ...(ruleSet ? [] : [{ key: "other", label: i18n.t("sources.other.add"), onclick: () => otherInput?.click(), describedby: otherHintId }]),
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
    // A press of the export page that still waits downloads nothing once the dialog closed.
    if (!open) {
      untrack(() => exp.reset());
      return;
    }
    untrack(() => {
      page.reset(created === undefined ? undefined : createdCount(created, sources.length));
      ics.reset();
      other.reset();
      exp.reset();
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

  /**
   * Escape on the import pages and in the remove confirmation is their "Abbrechen", on the export page its "Zurück";
   * otherwise it closes the dialog. When the browser closed the dialog itself, the page's "Abbrechen" or "Zurück" drops
   * what it waits for, and the dialog closes as from the list.
   */
  function escape(): void {
    const forced = liveElement?.closest("dialog")?.open === false;
    if (page.page === "ics") ics.cancel();
    else if (page.page === "other") other.cancel();
    else if (page.page === "export") exp.back();
    else if (page.confirming) page.cancelRemove();
    else {
      close();
      return;
    }
    if (!forced) return;
    // The focus the page asked for belongs to the closed dialog: the Dialog gives it back to the opener.
    page.focus = undefined;
    close();
  }
</script>

<svelte:window onkeydowncapture={(event: KeyboardEvent) => held.keydown(event)} onkeyupcapture={(event: KeyboardEvent) => held.keyup(event)} onblur={() => held.blur()} />

<Dialog {open} title={i18n.t("sources.title")} describedby={createdDescribes ? createdId : undefined} onescape={escape} {opener} {initialFocus} titleFocus {help} scrollCue>
  <p bind:this={liveElement} role="status">{page.live}</p>
  {#if page.created !== undefined}
    <p id={createdId}>{createdText(page.created, i18n)}</p>
  {/if}
  {#if page.refusal !== undefined}
    <div class="refusal">
      <div bind:this={refusalElement} class="alert" role="alert" tabindex="-1">
        <p><Icon name="warning" /><span id={refusalId}>{page.refusal}</span></p>
        {#if page.refusalDetails.length > 0}
          <ul>
            {#each page.refusalDetails as line (line)}
              <li>{line}</li>
            {/each}
          </ul>
        {/if}
      </div>
      <!-- Outside the alert, so the alert says only its sentence, which describes the action. On the list, "Mehr dazu"
           comes first, before the action. -->
      {#if page.page === "list" || page.refusalAction !== undefined}
        {@const action = page.refusalAction}
        <div class="action">
          {#if page.page === "list"}
            <MoreButton target={refusalsHelp} subject={i18n.t("sources.refusalSubject")} />
          {/if}
          {#if action !== undefined}
            <Button ariaDisabled={page.picking} describedby={refusalId} onclick={() => action.run()}>{action.label}</Button>
          {/if}
        </div>
      {/if}
    </div>
  {/if}
  {#if page.page === "ics"}
    <IcsPage {ics} place={sources.length} />
  {:else if page.page === "other"}
    <OtherPlanPage {other} place={sources.length} {replaceId} {noticesId} />
  {:else if page.page === "export"}
    <ExportPage {exp} {previewId} {leftOutId} />
  {:else}
    <!-- Only while open: the closed dialog keeps its content, and the page's own file input is the only one then. -->
    {#if open}
      <input bind:this={icsInput} type="file" accept=".ics,text/calendar" hidden onchange={picked((file) => ics.pick(file))} />
      {#if !ruleSet}
        <input
          bind:this={otherInput}
          type="file"
          accept=".urlaub.json,.json,application/json,.ics,text/calendar"
          hidden
          onchange={picked((file) => other.pick(file))}
        />
      {/if}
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
      {#if !ruleSet}
        <p id={otherHintId} class="field-hint">{i18n.t("sources.other.hint")}</p>
      {/if}
      {#if page.full}
        <p id={fullId} class="field-hint">{i18n.t("sources.full", { max: formatNumber(LIMITS.sources, i18n.locale), doc: ruleSet ? "ruleSet" : "plan" })}</p>
      {/if}
    </div>
    {#if sources.length === 0}
      <p id={emptyId}>{i18n.t("sources.empty", { doc: ruleSet ? "ruleSet" : "plan" })}</p>
    {:else}
      <fieldset class="list">
        <legend class="field-label">{i18n.t("sources.list")}</legend>
        <ul>
          {#each sources as source, index (source.id)}
            <SourceRow {source} {index} count={sources.length} {page} {ruleSet} onexport={(id: string) => exp.open(id)} />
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
    {:else if page.page === "export"}
      <Button onclick={() => exp.back()}>{i18n.t("dialog.back")}</Button>
      <Button variant="primary" describedby={exp.leftOut > 0 ? `${previewId} ${leftOutId}` : previewId} onclick={exportPress}>{i18n.t("ics.export")}</Button>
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
      gap: var(--space-2);
    }

    .alert {
      display: grid;
      gap: var(--space-1);
      color: var(--r-overdraft);
      font-weight: 600;
    }

    .alert > p {
      display: flex;
      align-items: start;
      gap: var(--space-1);
    }

    /* Under the refusal's sentence, apart from the add area's buttons. */
    .action {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      padding-inline-start: var(--space-5);
      padding-block-end: var(--space-2);
    }

    .alert > ul {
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
