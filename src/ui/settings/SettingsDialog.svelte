<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import { announced } from "../calendar/status.ts";
  import Button from "../controls/Button.svelte";
  import Checkbox from "../controls/Checkbox.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import Icon from "../controls/Icon.svelte";
  import RadioGroup from "../controls/RadioGroup.svelte";
  import Segmented from "../controls/Segmented.svelte";
  import "../controls/control.css";
  import HalfDayTimes from "../half-days/HalfDayTimes.svelte";
  import { fileBrowser } from "../files/file-browser.ts";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import type { HelpAnchor } from "../help/topics.ts";
  import MoreButton from "../help/MoreButton.svelte";
  import { PICKER_ACCEPT } from "../files/picker.ts";
  import type { HalfField } from "../half-days/half-times.ts";
  import { formatClock, formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { textLanguage } from "../i18n/locale.ts";
  import LanguageSwitch from "../screens/LanguageSwitch.svelte";
  import { app } from "../state/app.svelte.ts";
  import { SCHEMES, settings, type Settings } from "../state/settings.svelte.ts";
  import type { LiveMessage, SettingsAlert, SettingsFocus } from "./dialog.svelte.ts";
  import { changedFields, SETTINGS_FILE_NAME } from "./file.ts";
  import ImportPage from "./ImportPage.svelte";
  import { settingValue } from "./labels.ts";
  import { copiesState, hasNoStorage, settingsDialogState } from "./page.svelte.ts";
  import RecoveryOffPage from "./RecoveryOffPage.svelte";

  // The settings dialog (docs/dev/en/reference/settings.md): the settings this device remembers. Every change applies
  // and is stored at once; only turning the recovery copies off asks first, on a page of its own, when there are any.
  // The last part exports the settings to a file and imports one, whose changes the import page shows first. The
  // live line and the alert are in the footer, above the actions.

  interface Props {
    open: boolean;
    /** Where the focus goes when the dialog closes. */
    opener: HTMLElement | undefined;
    onclose: () => void;
  }

  let { open, opener, onclose }: Props = $props();

  const uid = $props.id();
  const listId = `${uid}-changes`;
  const noticeId = `${uid}-ignored`;
  const warningId = `${uid}-copies`;
  const offHeadingId = `${uid}-off`;
  const offTextId = `${uid}-off-text`;

  const browser = fileBrowser(window);
  const copies = $derived(copiesState());

  const page = settingsDialogState(() => refusalElement !== undefined && refusalElement === document.activeElement);

  let halvesElement = $state<HTMLFieldSetElement>();
  let fileInput = $state<HTMLInputElement>();
  let importButton = $state<HTMLButtonElement>();
  let applyButton = $state<HTMLButtonElement>();
  let recoveryBox = $state<HTMLInputElement>();
  let cancelButton = $state<HTMLButtonElement>();
  let confirmButton = $state<HTMLButtonElement>();
  let importHeading = $state<HTMLHeadingElement>();
  let refusalElement = $state<HTMLParagraphElement>();
  let liveElement = $state<HTMLDivElement>();

  const noStorage = $derived(hasNoStorage());
  const noStorageText = $derived(i18n.t("settings.noStorage", { reason: settings.unavailable ?? "missing", copies: copies === "none" ? "none" : "kept" }));

  /** What describes the recovery copies' box. */
  const recoveryDescribedby = $derived.by(() => {
    const ids = copies !== "none" ? [copies === "newer" ? `${uid}-recovery-newer` : `${uid}-recovery`] : noStorage ? [`${uid}-storage`] : [];
    if (app.recovery?.failed === true) ids.push(`${uid}-recovery-failed`);
    return ids.length > 0 ? ids.join(" ") : undefined;
  });

  /** The help's section for the page that shows; the controls open the topic at its title. */
  const IMPORT_HELP: HelpAnchor<"settings"> = "import";
  const RECOVERY_HELP: HelpAnchor<"settings"> = "recovery";
  /** The colour scheme's "Mehr dazu": the section on the schemes in the help topic on the colours. */
  const SCHEME_HELP: HelpTarget = { topic: "colors", anchor: "schemes" };
  const help = $derived<HelpTarget>(
    page.page === "import" ? { topic: "settings", anchor: IMPORT_HELP } : page.page === "recoveryOff" ? { topic: "settings", anchor: RECOVERY_HELP } : { topic: "settings" },
  );

  /** That the copies shown will be deleted. */
  const offText = $derived(i18n.t("settings.recoveryOff.text", { count: page.shown.size, number: formatNumber(page.shown.size, i18n.locale) }));
  const importWarns = $derived(page.imported !== undefined && page.shown.size > 0);

  const clock = (minutes: number): string => formatClock(minutes, i18n.locale);

  /** The half-day times that apply. */
  const timesText = $derived(settingValue("halves", settings.values, textLanguage(i18n.locale), (key, args) => i18n.t(key, args), i18n.locale));
  /** The half-day line with an invalid time, and the live line's text: which times apply. */
  const halvesKeptText = $derived(i18n.t("settings.halvesKept", { times: timesText }));
  const halvesLine = $derived.by(() => {
    if (Object.keys(page.times.errors).length > 0) return halvesKeptText;
    const { morning, afternoon } = settings.values.halves;
    return i18n.t("sources.ics.fullDay", { from: clock(morning.from), to: clock(afternoon.to) });
  });

  function messageText(message: LiveMessage): string {
    switch (message.kind) {
      case "halvesKept":
        return halvesKeptText;
      case "noStorage":
        return noStorageText;
      case "exported":
        return i18n.t("settings.exported", { halves: message.kept ? "kept" : "all", file: SETTINGS_FILE_NAME, times: timesText });
      case "imported":
        return i18n.t("settings.imported", { copies: message.deleted ? "deleted" : "none" });
      case "recoveryOff":
        return i18n.t("settings.recoveryOff.done");
      case "recoveryNewer":
        return i18n.t("settings.recoveryNewer");
      case "moreCopies":
        return i18n.t("settings.recoveryOff.more", { count: message.count });
    }
  }

  function alertText(why: SettingsAlert): string {
    switch (why) {
      case "recoveryOff":
        return i18n.t("settings.recoveryOff.failed");
      case "recoveryOn":
        return i18n.t("settings.recoveryOn.failed");
      case "import":
        return i18n.t("settings.import.failed");
      default:
        return i18n.t("settings.refused", { reason: why, screen: app.screen });
    }
  }

  const liveText = $derived(page.live === undefined ? "" : announced(messageText(page.live), page.liveCount));
  /** The live line shows its message; the fieldset shows the one about the half-day times. */
  const liveShows = $derived(page.live !== undefined && page.live.kind !== "halvesKept");

  /** What describes "Übernehmen": the list of changes, what isn't taken over and the warning, as far as they are there. */
  const importDescribedby = $derived.by(() => {
    if (page.imported === undefined) return undefined;
    const { content } = page.imported;
    const ids: string[] = [];
    if (changedFields({ ...content, values: page.importValues }, settings.values, textLanguage(i18n.locale)).length > 0) ids.push(listId);
    if (content.unknown.length > 0 || content.invalid.length > 0) ids.push(noticeId);
    if (importWarns) ids.push(warningId);
    return ids.length > 0 ? ids.join(" ") : undefined;
  });

  const MODES = ["light", "dark", "auto"] as const satisfies readonly Settings["mode"][];
  const VIEWS = ["tiles", "columns"] as const satisfies readonly Settings["view"][];

  // No icons, unlike the toolbar's switches: with them the mode's German labels don't fit a phone's width.
  const modeOptions = $derived([
    { value: "light", label: i18n.t("toolbar.mode.light") },
    { value: "dark", label: i18n.t("toolbar.mode.dark") },
    { value: "auto", label: i18n.t("toolbar.mode.auto") },
  ]);
  // Each scheme has its name and, always shown, a line on whom it serves.
  const schemeOptions = $derived([
    { value: "standard", label: i18n.t("settings.scheme.standard"), description: i18n.t("settings.scheme.standard.description") },
    { value: "contrast", label: i18n.t("settings.scheme.contrast"), description: i18n.t("settings.scheme.contrast.description") },
    { value: "cvd", label: i18n.t("settings.scheme.cvd"), description: i18n.t("settings.scheme.cvd.description") },
  ] as const satisfies readonly { value: Settings["scheme"]; label: string; description: string }[]);
  /** The system's contrast theme replaces the scheme's colours while it is on. */
  const forcedColours = new MediaQuery("(forced-colors: active)", false);
  const viewOptions = $derived([
    { value: "tiles", label: i18n.t("toolbar.view.tiles") },
    { value: "columns", label: i18n.t("toolbar.view.columns") },
  ]);

  // Every opening starts afresh, before the DOM updates, so the dialog opens with an empty live line.
  $effect.pre(() => {
    if (open) untrack(() => page.opened());
    else untrack(() => page.closed());
  });

  // The focus the state asks for, once the page is in place. It is cleared after the focus moved, so what the move
  // leaves still sees it.
  $effect(() => {
    const target = page.focus;
    if (target === undefined) return;
    void tick().then(() => {
      if (page.focus !== target) return;
      const elements: Record<SettingsFocus, HTMLElement | null | undefined> = {
        heading: importHeading,
        apply: applyButton,
        import: importButton,
        recovery: recoveryBox,
        cancel: cancelButton,
        confirm: confirmButton,
        title: liveElement?.closest("dialog")?.querySelector<HTMLElement>("h2"),
        refusal: refusalElement,
      };
      const element = elements[target];
      element?.focus();
      page.focus = undefined;
      // Firefox focuses nothing new on a page in the background; the next frame comes once the page shows again.
      const lost = (): boolean => document.activeElement === document.body;
      if (lost()) requestAnimationFrame(() => lost() && element?.focus());
    });
  });

  // A message that shows takes its room from the scrolling content, whose scroll position stays. So what has the focus
  // there is scrolled back into view. What has it outside the content is in view already.
  $effect(() => {
    void page.liveCount;
    if (!liveShows) return;
    const active = document.activeElement;
    if (active !== null && liveElement?.closest("dialog")?.contains(active) === true) active.scrollIntoView({ block: "nearest" });
  });

  // A refusal takes the focus; what one needs to try again stays in view.
  $effect(() => {
    void page.refusalCount;
    if (page.refusal !== undefined) (page.refusal === "recoveryOff" || page.refusal === "recoveryOn" ? recoveryBox : importButton)?.scrollIntoView({ block: "nearest" });
  });

  // After the change of the setting whose write lost the storage, which empties the live line.
  $effect(() => {
    void [copies, noStorage];
    if (open) untrack(() => page.storageChanged());
  });

  // Half-day times another tab set show in the fields.
  $effect(() => {
    void settings.values.halves;
    if (open) untrack(() => page.halvesChanged());
  });

  const recoveryOn = $derived(settings.values.recovery);

  $effect(() => {
    if (open && !recoveryOn) untrack(() => page.recoveryWentOff());
  });

  function setMode(value: string): void {
    const mode = MODES.find((candidate) => candidate === value);
    if (mode) page.change("mode", mode);
  }

  function setScheme(value: string): void {
    const scheme = SCHEMES.find((candidate) => candidate === value);
    if (scheme) page.change("scheme", scheme);
  }

  function setView(value: string): void {
    const view = VIEWS.find((candidate) => candidate === value);
    if (view) page.change("view", view);
  }

  function pressImport(): void {
    page.pressImport();
    fileInput?.click();
  }

  /** The input is emptied, so the same file can be picked again. */
  function picked({ currentTarget: input }: Event & { currentTarget: HTMLInputElement }): void {
    const file = input.files?.[0];
    input.value = "";
    if (file !== undefined) void page.pick(file);
  }

  /** Escape closes the dialog; on the other pages it is "Zurück" or "Abbrechen", unless the browser closed the dialog. */
  function escape(): void {
    if (page.page === "settings" || liveElement?.closest("dialog")?.open === false) onclose();
    else page.back();
  }

  /** "Standardzeiten" goes with its press, so the focus moves to the first field. */
  function defaultTimes(): void {
    halvesElement?.querySelector("input")?.focus();
    page.defaultTimes();
  }
</script>

<!-- Also a key that went down before its button had the focus; without the window, its release doesn't come. -->
<svelte:window onkeydown={(event: KeyboardEvent) => page.keyDown(event.repeat)} onkeyup={() => page.keyUp()} onblur={() => page.keyUp()} />

<Dialog
  {open}
  id="settings"
  title={i18n.t("settings.title")}
  describedby={page.page !== "settings" ? undefined : noStorage ? `${uid}-intro ${uid}-storage` : `${uid}-intro`}
  onescape={escape}
  {opener}
  titleFocus
  scrollCue
  page={page.page}
  {help}
>
  <!-- Only while open: each opening has new time fields, whose typed but uncommitted digits a new value wouldn't replace. -->
  {#if open && page.imported !== undefined}
    <ImportPage imported={page.imported} values={page.importValues} {listId} {noticeId} warning={importWarns ? offText : undefined} {warningId} bind:heading={importHeading} />
  {:else if open && page.page === "recoveryOff"}
    <RecoveryOffPage text={offText} headingId={offHeadingId} textId={offTextId} />
  {:else if open}
    <div class="page">
      <p id="{uid}-intro">{i18n.t("settings.intro")}</p>
      {#if noStorage}
        <p id="{uid}-storage" class="notice"><Icon name="warning" /><span>{noStorageText}</span></p>
      {/if}
      <fieldset>
        <legend><h3>{i18n.t("settings.display")}</h3></legend>
        <div class="language">
          <LanguageSwitch labelled={true} onchange={(language: "de" | "en") => page.change("language", language)} />
        </div>
        <div class="field">
          <span id="{uid}-mode" class="field-label">{i18n.t("toolbar.mode")}</span>
          <Segmented labelledby="{uid}-mode" options={modeOptions} value={settings.values.mode} onchange={setMode} />
        </div>
        <!-- "Mehr dazu" after the group opens the help topic on the colours at its section on the schemes. -->
        <div class="scheme">
          <RadioGroup
            legend={i18n.t("settings.scheme")}
            options={schemeOptions}
            value={settings.values.scheme}
            hint={i18n.t("settings.schemeHint")}
            note={forcedColours.current ? i18n.t("settings.schemeForced") : undefined}
            onchange={setScheme}
          />
          <div><MoreButton target={SCHEME_HELP} subject={i18n.t("settings.scheme")} /></div>
        </div>
        <div class="field">
          <span id="{uid}-view" class="field-label">{i18n.t("toolbar.view")}</span>
          <Segmented labelledby="{uid}-view" options={viewOptions} value={settings.values.view} onchange={setView} />
        </div>
        <Checkbox label={i18n.t("toolbar.weeks")} checked={settings.values.weeks} onchange={(checked: boolean) => page.change("weeks", checked)} />
        <div>
          <Checkbox
            label={i18n.t("toolbar.align")}
            checked={settings.values.align}
            describedby="{uid}-align"
            onchange={(checked: boolean) => page.change("align", checked)}
          />
          <p id="{uid}-align" class="field-hint">{i18n.t("settings.alignHint")}</p>
        </div>
      </fieldset>
      <fieldset>
        <legend><h3>{i18n.t("settings.keyboard")}</h3></legend>
        <div>
          <Checkbox
            label={i18n.t("settings.shortcuts")}
            checked={settings.values.shortcuts}
            describedby="{uid}-shortcuts"
            onchange={(checked: boolean) => page.change("shortcuts", checked)}
          />
          <p id="{uid}-shortcuts" class="field-hint">{i18n.t("settings.shortcutsHint")}</p>
        </div>
      </fieldset>
      <HalfDayTimes
        heading
        fields={page.times.fields}
        errors={page.times.errors}
        line={halvesLine}
        hint={i18n.t("settings.halvesHint")}
        defaultsShown={page.times.defaultsShown}
        bind:element={halvesElement}
        onset={(field: HalfField, value: string) => page.setTime(field, value)}
        ondefaults={defaultTimes}
        onleave={() => page.leaveTimes()}
      />
      <fieldset>
        <legend><h3>{i18n.t("settings.recovery")}</h3></legend>
        <div>
          <!-- Without copies to keep, it stays a Tab stop, which says why, and keeps a focus it has. -->
          <Checkbox
            label={i18n.t("settings.recoveryCopies")}
            checked={copies === "possible" && settings.values.recovery}
            ariaDisabled={copies !== "possible"}
            describedby={recoveryDescribedby}
            bind:element={recoveryBox}
            onchange={(checked: boolean) => void page.setRecovery(checked)}
          />
          {#if copies === "newer"}
            <p id="{uid}-recovery-newer" class="field-hint">{i18n.t("settings.recoveryNewer")}</p>
          {/if}
          {#if copies === "possible"}
            <p id="{uid}-recovery" class="field-hint">{i18n.t("settings.recoveryHint")}</p>
          {/if}
          {#if browser === "chromium"}
            <p class="field-hint">{i18n.t("settings.recoveryChromium")}</p>
          {:else if browser === "firefox"}
            <p class="field-hint">{i18n.t("settings.recoveryFirefox")}</p>
          {/if}
        </div>
        {#if app.recovery?.failed === true}
          <p id="{uid}-recovery-failed" class="notice"><Icon name="warning" /><span>{i18n.t("settings.recoveryFailed")}</span></p>
        {/if}
        {#if settings.storage === "ready"}
          <p class="field-hint">{i18n.t("settings.revisions")}</p>
        {/if}
      </fieldset>
      <fieldset aria-describedby="{uid}-backup">
        <legend><h3>{i18n.t("settings.backup")}</h3></legend>
        <p id="{uid}-backup" class="field-hint">{i18n.t("settings.backupHint", { storage: settings.storage })}</p>
        <div class="buttons">
          <Button onclick={() => page.export()}>{i18n.t("settings.export")}</Button>
          <!-- Only for a moment, so it keeps the focus. -->
          <Button ariaDisabled={page.picking} bind:element={importButton} onclick={pressImport}>{i18n.t("settings.import")}</Button>
        </div>
        <input bind:this={fileInput} type="file" accept={PICKER_ACCEPT} hidden onchange={picked} />
      </fieldset>
    </div>
  {/if}
  {#snippet footer()}
    <!-- For the whole opening, so it is there before its first text. A closed dialog has no live region. -->
    {#if open}
      <div class="messages">
        <div bind:this={liveElement} class={["live", liveShows ? "filled" : "spoken"]} aria-live="polite" aria-atomic="true">{liveText}</div>
        {#if page.refusal !== undefined}
          {#key page.refusalCount}
            <p bind:this={refusalElement} class="refusal" role="alert" tabindex="-1">
              <Icon name="warning" /><span>{alertText(page.refusal)}</span>
            </p>
          {/key}
        {/if}
      </div>
    {/if}
  {/snippet}
  {#snippet actions()}
    {#if page.imported !== undefined}
      <Button ariaDisabled={page.busy} onclick={() => page.back()}>{i18n.t("dialog.back")}</Button>
      {#if page.imported.canApply}
        <Button variant="primary" ariaDisabled={page.busy} describedby={importDescribedby} bind:element={applyButton} onclick={() => void page.apply()}>
          <span class="long">{importWarns ? i18n.t("settings.import.applyDelete") : i18n.t("settings.import.apply")}</span>
        </Button>
      {/if}
    {:else if page.page === "recoveryOff"}
      <Button ariaDisabled={page.busy} describedby="{offHeadingId} {offTextId}" bind:element={cancelButton} onclick={() => page.back()}>{i18n.t("dialog.cancel")}</Button>
      <Button ariaDisabled={page.busy} describedby="{offHeadingId} {offTextId}" bind:element={confirmButton} onclick={() => void page.confirm()}>
        <span class="long">{i18n.t("settings.recoveryOff.confirm")}</span>
      </Button>
    {:else}
      <Button onclick={onclose}>{i18n.t("dialog.close")}</Button>
    {/if}
  {/snippet}
</Dialog>

<style>
  @layer components {
    .page {
      display: grid;
      /* No wider than the content, so a long word in it can't make the dialog scroll sideways. */
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-5);
      /* Large text: the long German words break rather than leave the dialog. */
      overflow-wrap: anywhere;
    }

    /* On a narrow page a long label wraps inside its button. */
    .long {
      white-space: normal;
      overflow-wrap: anywhere;
    }

    /* A grid, not a flex column, as in the Plan settings: WebKit's first layout leaves a gap below such a fieldset. */
    fieldset {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-3);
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

    /* The note style of the Plan settings warnings. */
    .notice {
      display: flex;
      align-items: start;
      gap: var(--space-2);
      padding: var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
    }

    /* The scheme's "Mehr dazu" stays close to its group. */
    .scheme {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
    }

    /* The language switch looks as the fields below it, its label above it. */
    .language > :global(.labelled) {
      flex-direction: column;
      align-items: start;
      gap: var(--space-1);
    }

    .language :global(.label) {
      font-weight: 600;
    }

    /* Larger text: the segments wrap, and the dialog doesn't scroll sideways. */
    .page :global(.segmented) {
      flex-wrap: wrap;
    }

    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    /* With large text, the messages scroll rather than take the content's room and the actions'. */
    .messages {
      max-block-size: 25dvh;
      overflow: auto;
    }

    .refusal {
      display: flex;
      align-items: start;
      gap: var(--space-1);
      margin-block-start: var(--space-3);
      color: var(--r-overdraft);
      font-weight: 600;
      overflow-wrap: anywhere;
    }

    /* The ring lies inside: the scrolling box would cut one outside. */
    .refusal:focus-visible {
      outline-offset: -2px;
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
  }
</style>
