<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { flushSync, tick, untrack } from "svelte";
  import { textFor } from "../../engine/file/text.ts";
  import { announced, statusText } from "../calendar/status.ts";
  import Button from "../controls/Button.svelte";
  import Checkbox from "../controls/Checkbox.svelte";
  import "../controls/control.css";
  import Dialog from "../controls/Dialog.svelte";
  import Icon from "../controls/Icon.svelte";
  import RadioGroup from "../controls/RadioGroup.svelte";
  import Select from "../controls/Select.svelte";
  import TextField from "../controls/TextField.svelte";
  import { pageDownload } from "../files/scopes.ts";
  import { download } from "../files/writing.ts";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import { formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { textLanguage } from "../i18n/locale.ts";
  import { app } from "../state/app.svelte.ts";
  import { today } from "../state/today.ts";
  import { rowLabel } from "./overview-text.ts";
  import { PrintDialogState } from "./print-dialog.svelte.ts";
  import { print } from "./print.svelte.ts";
  import type { PrintSheet, SheetKind } from "./sheet.ts";
  import { TemplatesPageState } from "./templates-page.svelte.ts";
  import TemplatesPage from "./TemplatesPage.svelte";
  import type { TypstInput } from "./typst/data.ts";
  import { ownFileName, sheetName, starterFile, typstFile, typstFileName, type OwnTemplate, type TypstOutput } from "./typst/download.ts";
  import { templateChoices } from "./typst/choices.ts";
  import { readmeName as readmeNameOf } from "./typst/readme.ts";

  // The dialog "Drucken" (docs/dev/en/reference/print.md, "The print dialog"): the choice of one sheet, the chosen
  // sheet's controls after it, the print hint, and the closed Typst part ("The Typst part"), with the "Vorlage" select
  // of the plan's own templates and its warning, and whose "Vorlagen…" shows the Vorlagen page ("The Vorlagen page")
  // in place of the choices. It owns its sheet in the print root while it is
  // open. The live line of the rows and the alert are in the footer, above the actions.

  interface Props {
    open: boolean;
    /** Where the focus goes when the dialog closes. */
    opener: HTMLElement | undefined;
    onclose: () => void;
  }

  let { open, opener, onclose }: Props = $props();

  const uid = $props.id();

  const dialog = new PrintDialogState({
    state: () => app.state,
    shows: () => app.shows,
    period: () => app.state?.meta.period,
    dead: () => app.engineError === "dead",
    view: () => app.view,
    weeks: () => app.weeks,
    align: () => app.align,
    today,
    ask: (ticked) => app.printOverview(ticked),
    // WebKit fires no beforeprint: the sheet is in the page before the browser's print starts.
    print: (sheet) => {
      print.mount(sheet);
      flushSync();
      window.print();
    },
    download: (sheet, output, own) => downloadTypst(sheet, output, own),
    templates: () => app.state?.meta.templates ?? [],
    storedTemplate: (id) => app.template(id),
    i18n: {
      t: (key, args) => i18n.t(key, args),
      get locale() {
        return i18n.locale;
      },
    },
  });
  /** The help for the page that shows: the choices open the topic `print` at its title, the Vorlagen page the how-to. */
  const help = $derived<HelpTarget>(dialog.page === "templates" ? { topic: "typst-templates" } : { topic: "print" });

  /** The plan on screen and the UI language, which the Typst files are written from. */
  function typstInput(): TypstInput {
    const state = app.state;
    if (state === undefined) throw new Error("The Typst download needs the plan on screen");
    return { result: state.result, meta: state.meta, period: state.meta.period, language: textLanguage(i18n.locale), t: (key, args) => i18n.t(key, args), locale: i18n.locale };
  }

  /** Inside the press: the data, the writer, the name and the type of one file, then its download; gives its name. */
  function downloadTypst(sheet: PrintSheet, output: TypstOutput, own?: OwnTemplate): string {
    const file = typstFile(sheet, output, typstInput(), own);
    download(pageDownload, file.part, file.name, file.type);
    return file.name;
  }

  const templates = new TemplatesPageState({
    templates: () => app.state?.meta.templates ?? [],
    edit: (edit, name) => app.templateEdit(edit, name),
    storedTemplate: (id) => app.template(id),
    press: (sheet, detail) => dialog.pressFor(sheet, detail),
    once: (detail) => dialog.once(detail),
    waiting: (sheet) => dialog.waitingFor(sheet),
    dead: () => dialog.stopped(),
    exportFile: (sheet, meta, stored) => downloadTypst(sheet, "zip", { meta, stored }),
    starter: () => {
      const file = starterFile(textLanguage(i18n.locale), (key, args) => i18n.t(key, args), i18n.locale);
      download(pageDownload, file.part, file.name, file.type);
      return file.name;
    },
    undo: async (redo) => {
      if (redo ? app.state?.canRedo !== true : app.state?.canUndo !== true) return undefined;
      await (redo ? app.redo() : app.undo());
      const status = app.status;
      if (status?.kind !== (redo ? "redo" : "undo")) return undefined;
      return statusText(status, app.state, { t: (key, args) => i18n.t(key, args), locale: i18n.locale });
    },
    lang: () => i18n.lang,
    t: (key, args) => i18n.t(key, args),
    locale: () => i18n.locale,
  });

  let rowsElement = $state<HTMLFieldSetElement>();
  let templatesButton = $state<HTMLButtonElement>();

  const SHEETS: readonly SheetKind[] = ["overview", "band", "tiles"];
  const sheetOptions = $derived(SHEETS.map((sheet) => ({ value: sheet, label: i18n.t("print.sheetName", { sheet }), hint: i18n.t("print.sheetHint", { sheet }) })));

  const countText = $derived(
    i18n.t("print.overview.rowCount", {
      chosen: formatNumber(dialog.count.chosen, i18n.locale),
      count: dialog.count.total,
      total: formatNumber(dialog.count.total, i18n.locale),
    }),
  );

  // Every opening starts afresh, before the DOM updates; a close takes the dialog's sheet away.
  $effect.pre(() => {
    if (open)
      untrack(() => {
        dialog.opened();
        templates.reset();
      });
    else
      untrack(() => {
        dialog.closed();
        if (print.owner === "dialog") print.unmount();
      });
  });

  // The dialog's sheet follows its choices while it is open, so Ctrl+P prints it too.
  $effect(() => {
    if (!open) return;
    const sheet = dialog.options;
    untrack(() => print.mount(sheet));
  });

  // A change of the plan that was on its way.
  $effect(() => {
    void app.state;
    if (open) untrack(() => dialog.refresh());
  });

  // The focus the state asks for, once the dialog has updated. The alert stands at the rows' start, below their
  // legend: both come into view with the fieldset's start, also when the rows are taller than the dialog.
  $effect(() => {
    const target = dialog.focus;
    if (target === undefined) return;
    void tick().then(() => {
      if (dialog.focus !== target) return;
      dialog.focus = undefined;
      if (target === "templates") {
        templatesButton?.focus();
        return;
      }
      rowsElement?.focus({ preventScroll: true });
      rowsElement?.querySelector("legend")?.scrollIntoView({ block: "nearest" });
      document.getElementById(`${uid}-no-rows`)?.scrollIntoView({ block: "nearest" });
    });
  });

  function choose(value: string): void {
    const sheet = SHEETS.find((one) => one === value);
    if (sheet !== undefined) dialog.choose(sheet);
  }

  /** The "Vorlage" select's options, undefined without own templates; the chosen own template's name and sheet. */
  const templateOptions = $derived(templateChoices(app.state?.meta.templates ?? [], dialog.sheet, (key, args) => i18n.t(key, args), i18n.lang));
  const own = $derived(dialog.own);
  const ownName = $derived(own === undefined ? "" : textFor(own.name, i18n.lang));
  const templateDescribedby = $derived(own === undefined ? undefined : `${uid}-template-sheet ${uid}-foreign`);

  const OUTPUTS: readonly TypstOutput[] = ["one", "zip"];
  const outputOptions = $derived([
    { value: "one", label: i18n.t("typ.one"), description: i18n.t("typ.oneHint", { images: own !== undefined && own.imageKeys.length > 0 ? "yes" : "no" }) },
    { value: "zip", label: i18n.t("typ.zip"), description: i18n.t("typ.zipHint") },
  ]);

  function chooseOutput(value: string): void {
    const output = OUTPUTS.find((one) => one === value);
    if (output !== undefined) dialog.chooseOutput(output);
  }

  /** The name the single file gets, for its command line. */
  const oneName = $derived.by(() => {
    const period = app.state?.meta.period;
    if (period === undefined) return "";
    return own === undefined ? typstFileName(dialog.sheet, period, "one", (key, args) => i18n.t(key, args)) : ownFileName(own, period, "one", textLanguage(i18n.locale));
  });
  /**
   * The details open as they were for the plan on screen, once as they appear. From then on only the person opens and
   * closes them: the browser fires `toggle` later, so the page never writes `open` back, which could close them again.
   */
  function keptOpen(element: HTMLDetailsElement): void {
    element.open = untrack(() => dialog.typstOpen);
  }

  const readmeName = $derived(readmeNameOf(i18n.locale));

  /** Why the last press with an own template downloaded nothing: the engine's sentence for a writer that threw. */
  const refusedOwnText = $derived.by(() => {
    const refused = dialog.refusedOwn;
    if (refused === undefined) return undefined;
    return refused.reason === "failed" ? i18n.t("main.engineFailed") : i18n.t("typ.refused", { reason: refused.reason, name: textFor(refused.meta.name, i18n.lang), doc: "plan" });
  });

  /** "Vorlagen…": the Vorlagen page shows, with the focus on its heading. */
  function openTemplates(): void {
    templates.show();
    dialog.openTemplates();
  }

  /** Closes the dialog; once the Vorlagen page's actions are done, the hint line shows its last result. */
  function close(): void {
    const finished = templates.finish();
    onclose();
    void finished.then((last) => {
      if (last !== undefined) app.templateResult(last);
    });
  }

  /** Escape on the Vorlagen page is a confirmation's "Abbrechen", else its "Zurück"; otherwise it closes the dialog. */
  function escape(): void {
    if (dialog.page !== "templates") close();
    else if (templates.confirmation !== undefined) templates.cancel();
    else dialog.closeTemplates();
  }
</script>

<!-- The key held from a press of "Drucken…" or "Herunterladen", which would press again or press what has the focus by then. -->
<svelte:window
  onkeydowncapture={(event: KeyboardEvent) => dialog.held.keydown(event)}
  onkeyupcapture={(event: KeyboardEvent) => dialog.held.keyup(event)}
  onblur={() => dialog.held.blur()}
/>

<!-- A close the browser forces, as after an Escape without a user activation since the last one, is an Escape too:
     on the Vorlagen page it shows the choices again, and the dialog stays open. -->
<Dialog {open} id="print-dialog" title={i18n.t("print.title")} onescape={escape} {opener} titleFocus {help} scrollCue stays>
  {#if open && dialog.page === "templates"}
    <TemplatesPage page={templates} />
  {:else if open}
    <div class="page">
      <RadioGroup legend={i18n.t("print.sheet")} options={sheetOptions} value={dialog.sheet} hint={i18n.t("print.sheetControls")} onchange={choose} />
      {#if dialog.sheet === "overview"}
        <TextField
          label={i18n.t("print.overview.heading")}
          hint={i18n.t("print.overview.headingHint", { years: dialog.years })}
          value={dialog.heading}
          oninput={(text: string) => dialog.inputHeading(text)}
        />
        <TextField label={i18n.t("print.name")} value={dialog.name} oninput={(text: string) => dialog.inputName(text)} />
        <fieldset
          bind:this={rowsElement}
          class="rows"
          tabindex="-1"
          aria-describedby={dialog.rows === undefined ? undefined : dialog.noRows ? `${uid}-count ${uid}-no-rows` : `${uid}-count`}
          aria-busy={dialog.busy ? "true" : undefined}
        >
          <legend class="field-label">{i18n.t("print.overview.rows")}</legend>
          {#if dialog.noRows}
            {#key dialog.noRowsCount}
              <p id="{uid}-no-rows" class="field-error" role="alert"><Icon name="warning" /><span>{i18n.t("print.noRows")}</span></p>
            {/key}
          {/if}
          <!-- Before the first answer, and after a failure without one, no rows: only the busy state or the alert. -->
          {#if dialog.rows !== undefined && dialog.rows.length === 0}
            <p id="{uid}-count">{i18n.t("print.overview.empty")}</p>
          {:else if dialog.rows !== undefined}
            <div class="all">
              <Button onclick={() => dialog.all()}>{i18n.t("print.overview.all")}</Button>
              <Button onclick={() => dialog.none()}>{i18n.t("print.overview.none")}</Button>
            </div>
            {#each dialog.rows as row (row.id)}
              <Checkbox label={rowLabel(row, i18n)} checked={dialog.ticked(row.id)} onchange={(checked: boolean) => dialog.tick(row.id, checked)} />
            {/each}
            <p id="{uid}-count" class="field-hint">{countText}</p>
          {/if}
        </fieldset>
        <div>
          <Checkbox label={i18n.t("print.overview.signatures")} checked={dialog.signatures} describedby="{uid}-signatures" onchange={(checked: boolean) => dialog.setSignatures(checked)} />
          <p id="{uid}-signatures" class="field-hint">{i18n.t("print.overview.signaturesHint")}</p>
        </div>
      {:else}
        <TextField label={i18n.t("print.heading")} value={dialog.heading} oninput={(text: string) => dialog.inputHeading(text)} />
        <div class="switches">
          <Checkbox label={i18n.t("toolbar.weeks")} checked={dialog.weeks} onchange={(checked: boolean) => dialog.setWall("weeks", checked)} />
          {#if dialog.sheet === "band"}
            <Checkbox label={i18n.t("toolbar.align")} checked={dialog.align} onchange={(checked: boolean) => dialog.setWall("align", checked)} />
          {/if}
          <Checkbox label={i18n.t("print.sources")} checked={dialog.sources} onchange={(checked: boolean) => dialog.setWall("sources", checked)} />
          <Checkbox label={i18n.t("print.allowance")} checked={dialog.allowance} onchange={(checked: boolean) => dialog.setWall("allowance", checked)} />
        </div>
      {/if}
      <p id="{uid}-hint" class="field-hint">{i18n.t("print.hint")}</p>
      <!-- Closed at first; its parts say what is downloaded, and Typst outside the app makes the PDF. -->
      <details class="typst" {@attach keptOpen} ontoggle={(event) => dialog.setTypstOpen(event.currentTarget.open)}>
        <summary>{i18n.t("typ.heading")}</summary>
        <div class="typst-body">
          <p>{i18n.t("typ.intro")}</p>
          {#if templateOptions !== undefined}
            <div class="template">
              <Select label={i18n.t("typ.template")} options={templateOptions} value={dialog.template} describedby={templateDescribedby} onchange={(value: string) => dialog.chooseTemplate(value)} />
              {#if own !== undefined}
                <p id="{uid}-template-sheet" class="field-hint">{i18n.t("typ.templateSheet", { sheet: sheetName(dialog.sheet, (key, args) => i18n.t(key, args)) })}</p>
                <p id="{uid}-foreign" class="notice">{i18n.t("typ.foreign", { name: ownName })}</p>
              {/if}
            </div>
          {/if}
          <div>
            <Button bind:element={templatesButton} onclick={openTemplates}><span class="long">{i18n.t("typ.templates")}</span></Button>
          </div>
          <RadioGroup legend={i18n.t("typ.what")} options={outputOptions} value={dialog.output} onchange={chooseOutput} />
          <section aria-labelledby="{uid}-next">
            <h3 id="{uid}-next" class="field-label">{i18n.t("typ.next")}</h3>
            <ol>
              {#if dialog.output === "one"}
                <li>{i18n.t("typ.oneStep1")}</li>
                <li>{i18n.t("typ.oneStep2")}</li>
                <li>{i18n.t("typ.oneStep3", { file: oneName })}</li>
                <li>{i18n.t("typ.oneStep4")}</li>
              {:else}
                <li>{i18n.t("typ.zipStep1")}</li>
                <li>{i18n.t("typ.zipStep2")}</li>
                <li>{i18n.t("typ.zipStep3", { readme: readmeName })}</li>
              {/if}
            </ol>
            {#if dialog.output === "one"}
              <p>{i18n.t("typ.privacy")}</p>
            {/if}
          </section>
          <p id="{uid}-typ-data" class="field-hint">{i18n.t("typ.data", { sheet: dialog.sheet === "overview" ? "overview" : "wall", allowance: dialog.allowance ? "yes" : "no", sources: dialog.sources ? "yes" : "no" })}</p>
          <div>
            <!-- Unavailable for a moment as "Drucken…" is, and while an own template's text is on its way. -->
            <Button ariaDisabled={dialog.downloadWaiting} describedby="{uid}-typ-data" onclick={(event: MouseEvent) => dialog.press("download", event.detail)}>
              <span class="syllables">{i18n.t("typ.download")}</span>
            </Button>
          </div>
          {#if refusedOwnText !== undefined}
            {#key dialog.refusedOwnCount}
              <p class="field-error" role="alert"><Icon name="warning" /><span>{refusedOwnText}</span></p>
            {/key}
          {/if}
          <!-- For the whole opening of the details, so it is there before its first text. -->
          <div class="done" aria-live="polite" aria-atomic="true">
            {#if dialog.done !== undefined}
              <p>{announced(i18n.t("typ.done", { name: dialog.done }), dialog.liveCount)}</p>
            {/if}
          </div>
        </div>
      </details>
    </div>
  {/if}
  {#snippet footer()}
    <!-- For the whole opening, so it is there before its first text. A closed dialog has no live region. -->
    {#if open}
      <div class="messages">
        <div class="live" aria-live="polite" aria-atomic="true">
          {#if dialog.live}
            <p>{announced(countText, dialog.liveCount)}</p>
          {/if}
        </div>
        {#if dialog.failed !== undefined}
          {#key dialog.failedCount}
            <p class="failed" role="alert"><Icon name="warning" /><span>{dialog.failed === "dead" ? i18n.t("main.engineDead", { copy: app.recovery?.afterDeath ?? "none" }) : i18n.t("print.failed")}</span></p>
          {/key}
        {/if}
      </div>
    {/if}
  {/snippet}
  {#snippet actions()}
    {#if dialog.page === "templates"}
      <Button onclick={() => dialog.closeTemplates()}>{i18n.t("dialog.back")}</Button>
    {:else}
      <Button onclick={close}>{i18n.t("dialog.close")}</Button>
      <!-- Unavailable for a moment while the overview's answer for the newest ticks is on its way and a row is ticked, so a print is always inside its press. -->
      <Button variant="primary" ariaDisabled={dialog.waiting} describedby="{uid}-hint" onclick={(event: MouseEvent) => dialog.press("print", event.detail)}>
        <span class="long">{i18n.t("print.submit")}</span>
      </Button>
    {/if}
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

    /*
     * A label with soft hyphens at its syllables breaks only there, with a hyphen; inside a syllable only when even
     * one doesn't fit. "anywhere" would let Chromium and WebKit break between any two letters first.
     */
    .syllables {
      white-space: normal;
      overflow-wrap: break-word;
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

    /* Room for the group's focus outline when the legend scrolls into view. */
    legend {
      padding: 0;
      margin-block-end: var(--space-1);
      scroll-margin-block-start: 4px;
    }

    /* The focus an alert gives the rows shows on the whole group. */
    .rows:focus-visible {
      outline: 2px solid var(--r-focus);
      outline-offset: 2px;
    }

    /* The alert for no row ticked, at the rows' start where the focus shows it. */
    .rows > .field-error {
      margin-block-end: var(--space-2);
    }

    .all {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-block-end: var(--space-1);
    }

    /* A row's label is a sentence: it wraps beside its box. */
    .rows :global(.checkbox) {
      align-items: start;
    }

    .switches {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
    }

    p {
      margin: 0;
    }

    /* With large text, the messages scroll rather than take the content's room and the actions'. */
    .messages {
      max-block-size: 25dvh;
      overflow: auto;
    }

    /* For screen readers only: the rows' count shows the same sentence. Out of the flow, so it never moves the actions. */
    .live {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    .typst {
      border-block-start: 1px solid var(--r-border);
      padding-block-start: var(--space-3);
    }

    summary {
      font-weight: 600;
      cursor: pointer;
      min-block-size: 2.25rem;
      display: list-item;
      padding-block: var(--space-1);
    }

    summary:focus-visible {
      outline: 2px solid var(--r-focus);
      outline-offset: 2px;
    }

    .template {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
    }

    /*
     * The select is never wider than its column, also with large text on a narrow page: the browser cuts the chosen
     * option instead. The column's width is definite, so the percentage holds.
     */
    .template :global(select) {
      min-inline-size: min(12rem, 100%);
    }

    /*
     * WebKit gives a narrowed select an overflow as wide as its longest option, which would let the content scroll
     * sideways: its field clips sideways, with room for the select's focus ring.
     */
    .template > :global(.field) {
      overflow-x: clip;
      padding-inline: var(--space-1);
      margin-inline: calc(-1 * var(--space-1));
    }

    .notice {
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
    }

    .typst-body {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-3);
      margin-block-start: var(--space-2);
    }

    h3 {
      margin: 0;
      margin-block-end: var(--space-1);
    }

    ol {
      margin: 0;
      margin-block-end: var(--space-2);
      padding-inline-start: 1.5rem;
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
