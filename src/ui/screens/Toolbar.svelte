<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { flushSync } from "svelte";
  import { ymdFromDay } from "../../engine/days.ts";
  import { textFor } from "../../engine/file/text.ts";
  import Button from "../controls/Button.svelte";
  import Checkbox from "../controls/Checkbox.svelte";
  import IconButton from "../controls/IconButton.svelte";
  import Popover from "../controls/Popover.svelte";
  import Segmented from "../controls/Segmented.svelte";
  import Select from "../controls/Select.svelte";
  import Sheet from "../controls/Sheet.svelte";
  import { exportCommands } from "../export/commands.svelte.ts";
  import { fileCommands } from "../files/commands.svelte.ts";
  import { planName } from "../files/new-bases.ts";
  import { yearChoices, yearsWith } from "../files/new-setup.ts";
  import { help } from "../help/help.svelte.ts";
  import { formatTime } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { planCommands } from "../plan/commands.svelte.ts";
  import { settingsCommands } from "../settings/commands.svelte.ts";
  import { app } from "../state/app.svelte.ts";
  import { controlKeys } from "../state/key-labels.ts";
  import { isMac } from "../state/platform.ts";
  import { settings } from "../state/settings.svelte.ts";
  import type { ShortcutAction } from "../state/shortcut-table.ts";
  import { today } from "../state/today.ts";
  import LanguageSwitch from "./LanguageSwitch.svelte";
  import { planPeriodText } from "./period.ts";

  interface Props {
    /** The main screen is narrower than 32.5rem: mode, language and the checkboxes move into the More menu. */
    compact: boolean;
    /** Show the Select toggle of the touch selection mode (a touch screen or an app narrower than 800 px). */
    selectable?: boolean;
    /** Switches the view (the main screen keeps the focused day). Unset: the view switch sets `app.view`. */
    onview?: ((view: "tiles" | "columns") => void) | undefined;
    /** Open the More, File and Plan menus as a sheet (true) or a popover (false). Unset: a sheet with a coarse pointer. */
    sheet?: boolean;
    /** The title element, for the screen to focus after it replaces the start screen. */
    heading?: HTMLHeadingElement | undefined;
    /** The wide bar's Save button and the compact bar's More button: the focus goes there when the download note closes. */
    saveButton?: HTMLButtonElement | undefined;
    moreButton?: HTMLButtonElement | undefined;
  }

  let { compact, selectable = false, onview, sheet, heading = $bindable(), saveButton = $bindable(), moreButton = $bindable() }: Props = $props();

  const meta = $derived(app.state?.meta);
  /**
   * A rule set is on screen (docs/dev/en/reference/rule-sets.md, "The rule set on screen"): the revision and the
   * preview year stand in the place of the period, and the menus hold no plan commands.
   */
  const ruleSet = $derived(meta?.kind === "ruleSet");
  /**
   * The contract name, or "Urlaubsplan" for a plan without one. A rule set without one is named by its file, without
   * the revision and the extension, else "Regelwerk".
   */
  const title = $derived.by(() => {
    if (meta?.kind === "ruleSet") return planName(meta.name, app.file?.name, i18n.lang === "de" ? "de" : "en", i18n.t("ruleSet.untitled"));
    return meta?.name !== undefined ? textFor(meta.name, i18n.lang) : i18n.t("plan.untitled");
  });

  const period = $derived(meta === undefined ? "" : planPeriodText(meta.period));

  /** The years of the select "Vorschaujahr": those of New's year select, with the year shown. */
  const previewYears = $derived.by(() => {
    const shown = meta?.previewYear;
    if (shown === undefined) return [];
    const { year, month } = ymdFromDay(today());
    return yearsWith(yearChoices({ year, month }), shown).map((value) => ({ value: String(value), label: String(value) }));
  });

  /** Shows the rule set in another year; a refusal keeps the year shown, and the hint line says why. */
  function showYear(value: string): void {
    void app.previewYear(Number(value));
  }

  /**
   * The status line beside the title (docs/dev/en/reference/file-operations.md, "Unsaved state"): the file's name,
   * then whether it has unsaved changes or when it was saved in this page session. A plan never saved says only that
   * it isn't saved yet: the name Save as suggests would suggest a file that doesn't exist. The example has its note
   * instead, until it is saved as its own file.
   */
  const fileStatus = $derived.by(() => {
    const file = app.file;
    if (!meta || meta.example) return undefined;
    if (file === undefined) return i18n.t("plan.fileStatus", { state: "new", name: "", time: "" });
    const { saved } = file;
    const state = app.state?.changed ? "changed" : saved === undefined ? "none" : saved.downloaded ? "downloaded" : "saved";
    return i18n.t("plan.fileStatus", { state, name: file.name, time: saved === undefined ? "" : formatTime(saved.at, i18n.locale) });
  });

  let moreOpen = $state(false);
  let moreAsSheet = $state(false);

  let fileButton = $state<HTMLButtonElement>();
  let fileOpen = $state(false);
  let fileAsSheet = $state(false);

  /** The menu "Plan", or for a rule set the menu "Regelwerk", in the same place. */
  let planButton = $state<HTMLButtonElement>();
  let planOpen = $state(false);
  let planAsSheet = $state(false);

  // The More menu only exists in the compact bar, the File and Plan menus only in the wide one.
  const menuOpen = $derived(compact && moreOpen);
  const fileMenuOpen = $derived(!compact && fileOpen);
  const planMenuOpen = $derived(!compact && planOpen);
  const planLabel = $derived(ruleSet ? i18n.t("toolbar.ruleSetLabel") : i18n.t("toolbar.planLabel"));

  // A change of the bar closes its menu for good: changing back must not bring it back.
  $effect(() => {
    if (!compact) moreOpen = false;
  });
  $effect(() => {
    if (compact) {
      fileOpen = false;
      planOpen = false;
    }
  });

  /** A menu is a sheet with a coarse pointer and a popover with a fine one, unless `sheet` says which. */
  function asSheet(): boolean {
    return sheet ?? matchMedia("(pointer: coarse)").matches;
  }

  function openMore(): void {
    moreAsSheet = asSheet();
    moreOpen = !menuOpen;
  }

  function openFile(): void {
    fileAsSheet = asSheet();
    fileOpen = !fileMenuOpen;
  }

  function openPlan(): void {
    planAsSheet = asSheet();
    planOpen = !planMenuOpen;
  }

  /**
   * A command in a menu: the menu closes first, before a picker opens inside the same click, and the menu's button
   * (More, File or Plan) takes the focus and is the opener, because the command's own button goes away with the menu.
   */
  function fromMenu(command: (opener: HTMLElement) => void, wide: HTMLButtonElement | undefined = fileButton): void {
    const opener = compact ? moreButton : wide;
    moreOpen = false;
    fileOpen = false;
    planOpen = false;
    flushSync();
    if (!opener) return;
    opener.focus();
    command(opener);
  }

  const newFromMenu = (): void => fromMenu((opener) => fileCommands.newPlan(opener));
  const openFromMenu = (): void => fromMenu((opener) => fileCommands.openButton(opener));
  const saveAsFromMenu = (): void => fromMenu((opener) => fileCommands.saveAs(opener));
  const saveRuleSetFromMenu = (): void => fromMenu((opener) => fileCommands.openSaveRuleSet(opener));
  const exportIcsFromMenu = (): void => fromMenu((opener) => exportCommands.openIcs(opener));
  const printFromMenu = (): void => fromMenu((opener) => exportCommands.openPrint(opener));
  const closeFromMenu = (): void => fromMenu((opener) => fileCommands.close(opener));
  const planSettingsFromMenu = (): void => fromMenu((opener) => planCommands.openSettings(opener), planButton);
  // The rule set's settings open the Plan settings dialog.
  const ruleSetSettingsFromMenu = planSettingsFromMenu;
  const sourcesFromMenu = (): void => fromMenu((opener) => planCommands.openSources(opener), planButton);
  const templatesFromMenu = (): void => fromMenu((opener) => exportCommands.openTemplates(opener), planButton);
  const byHandFromMenu = (): void => fromMenu((opener) => planCommands.openByHand(opener), planButton);
  const updateRulesFromMenu = (): void => fromMenu((opener) => planCommands.pickRuleSet(opener), planButton);
  const settingsFromMenu = (): void => fromMenu((opener) => settingsCommands.show(opener));
  const helpFromMenu = (): void => fromMenu((opener) => help.show({}, opener));

  const mac = isMac();

  /** The keys a control names (docs/dev/en/reference/keyboard-shortcuts.md, "Keys on the controls"). */
  const keys = (action: ShortcutAction): ReturnType<typeof controlKeys> =>
    controlKeys(action, settings.values.shortcuts, (key) => i18n.t(key), mac);

  /** Save; in the example, Save as own file (docs/dev/en/reference/file-operations.md, "Save"). */
  const saveLabel = $derived(meta?.example ? i18n.t("toolbar.saveExample") : i18n.t("toolbar.save"));

  function save(event: MouseEvent): void {
    fileCommands.save(event.currentTarget as HTMLElement);
  }

  const MODES = ["light", "dark", "auto"] as const;

  const viewOptions = $derived([
    { value: "tiles", label: i18n.t("toolbar.view.tiles"), icon: "tiles" as const },
    { value: "columns", label: i18n.t("toolbar.view.columns"), icon: "columns" as const },
  ]);
  const modeOptions = $derived([
    { value: "light", label: i18n.t("toolbar.mode.light"), icon: "sun" as const },
    { value: "dark", label: i18n.t("toolbar.mode.dark"), icon: "moon" as const },
    { value: "auto", label: i18n.t("toolbar.mode.auto"), icon: "sun-moon" as const },
  ]);

  function setMode(value: string): void {
    const mode = MODES.find((candidate) => candidate === value);
    if (mode) app.mode = mode;
  }

  function setView(value: string): void {
    if (value !== "tiles" && value !== "columns") return;
    if (onview) onview(value);
    else app.view = value;
  }
</script>

{#snippet weeksAndAlign()}
  <Checkbox label={i18n.t("toolbar.weeks")} {...keys("weeks")} checked={app.weeks} onchange={(checked: boolean) => (app.weeks = checked)} />
  {#if app.view === "columns"}
    <Checkbox label={i18n.t("toolbar.align")} {...keys("align")} checked={app.align} onchange={(checked: boolean) => (app.align = checked)} />
  {/if}
{/snippet}

<!-- The device's settings, apart from what stands above them; in the More menu, the help before them. -->
{#snippet settingsEntry(withHelp: boolean)}
  <div class="apart">
    {#if withHelp}
      <Button onclick={helpFromMenu}>{i18n.t("help.name")}</Button>
    {/if}
    <Button onclick={settingsFromMenu}>{i18n.t("settings.open")}</Button>
  </div>
{/snippet}

<!-- The compact bar's More menu for a rule set: no print, calendar file or plan commands. -->
{#snippet ruleSetMenuContent()}
  <div class="menu">
    <Button onclick={newFromMenu}>{i18n.t("toolbar.newPlan")}</Button>
    <Button icon="open" onclick={openFromMenu}>{i18n.t("toolbar.open")}</Button>
    <Button onclick={saveAsFromMenu}>{i18n.t("toolbar.saveAs")}</Button>
    <Button onclick={closeFromMenu}>{i18n.t("toolbar.close")}</Button>
    <!-- The rule set's commands, apart from the file commands above them. -->
    <div class="apart">
      {@render ruleSetCommands()}
    </div>
    {@render weeksAndAlign()}
    {@render modeAndLanguage()}
    {@render settingsEntry(true)}
  </div>
{/snippet}

<!-- The commands of the menu "Regelwerk", also in the More menu. -->
{#snippet ruleSetCommands()}
  <Button onclick={ruleSetSettingsFromMenu}>{i18n.t("toolbar.ruleSetSettings")}</Button>
  <Button onclick={sourcesFromMenu}>{i18n.t("toolbar.planSources")}</Button>
  <Button onclick={templatesFromMenu}>{i18n.t("typ.templates")}</Button>
{/snippet}

{#snippet ruleSetFileContent()}
  <div class="menu">
    <Button onclick={newFromMenu}>{i18n.t("toolbar.newPlan")}</Button>
    <Button onclick={saveAsFromMenu}>{i18n.t("toolbar.saveAs")}</Button>
    <Button onclick={closeFromMenu}>{i18n.t("toolbar.close")}</Button>
    {@render settingsEntry(false)}
  </div>
{/snippet}

{#snippet ruleSetContent()}
  <div class="menu">
    {@render ruleSetCommands()}
  </div>
{/snippet}

{#snippet menuContent()}
  <div class="menu">
    <Button onclick={newFromMenu}>{i18n.t("toolbar.newPlan")}</Button>
    <Button icon="open" onclick={openFromMenu}>{i18n.t("toolbar.open")}</Button>
    <Button onclick={saveAsFromMenu}>{i18n.t("toolbar.saveAs")}</Button>
    <Button onclick={saveRuleSetFromMenu}>{i18n.t("toolbar.saveRuleSet")}</Button>
    <Button onclick={exportIcsFromMenu}>{i18n.t("toolbar.exportIcs")}</Button>
    <Button onclick={printFromMenu}>{i18n.t("toolbar.print")}</Button>
    <Button onclick={closeFromMenu}>{i18n.t("toolbar.close")}</Button>
    <!-- The plan's commands, apart from the file commands above them. -->
    <div class="apart">
      <Button onclick={planSettingsFromMenu}>{i18n.t("toolbar.planSettings")}</Button>
      <Button onclick={sourcesFromMenu}>{i18n.t("toolbar.planSources")}</Button>
      <Button onclick={byHandFromMenu}>{i18n.t("toolbar.byHand")}</Button>
      <Button onclick={updateRulesFromMenu}>{i18n.t("toolbar.updateRules")}</Button>
    </div>
    {@render weeksAndAlign()}
    {@render modeAndLanguage()}
    {@render settingsEntry(true)}
  </div>
{/snippet}

{#snippet fileContent()}
  <div class="menu">
    <Button onclick={newFromMenu}>{i18n.t("toolbar.newPlan")}</Button>
    <Button onclick={saveAsFromMenu}>{i18n.t("toolbar.saveAs")}</Button>
    <Button onclick={saveRuleSetFromMenu}>{i18n.t("toolbar.saveRuleSet")}</Button>
    <Button onclick={exportIcsFromMenu}>{i18n.t("toolbar.exportIcs")}</Button>
    <Button onclick={printFromMenu}>{i18n.t("toolbar.print")}</Button>
    <Button onclick={closeFromMenu}>{i18n.t("toolbar.close")}</Button>
    {@render settingsEntry(false)}
  </div>
{/snippet}

{#snippet planContent()}
  <div class="menu">
    <Button onclick={planSettingsFromMenu}>{i18n.t("toolbar.planSettings")}</Button>
    <Button onclick={sourcesFromMenu}>{i18n.t("toolbar.planSources")}</Button>
    <Button onclick={byHandFromMenu}>{i18n.t("toolbar.byHand")}</Button>
    <Button onclick={updateRulesFromMenu}>{i18n.t("toolbar.updateRules")}</Button>
  </div>
{/snippet}

{#snippet editing()}
  <!-- Also while the mode is on, so it can always be left. -->
  {#if (selectable && !ruleSet) || app.selectMode}
    <IconButton icon="select" label={i18n.t("toolbar.select")} pressed={app.selectMode} onclick={() => (app.selectMode = !app.selectMode)} />
  {/if}
  <IconButton icon="undo" label={i18n.t("toolbar.undo")} keyshortcuts={keys("undo").keyshortcuts} disabled={!app.state?.canUndo} onclick={() => app.undo()} />
  <IconButton icon="redo" label={i18n.t("toolbar.redo")} keyshortcuts={keys("redo").keyshortcuts} disabled={!app.state?.canRedo} onclick={() => app.redo()} />
{/snippet}

{#snippet modeAndLanguage()}
  <Segmented label={i18n.t("toolbar.mode")} options={modeOptions} value={app.mode} onchange={setMode} />
  <LanguageSwitch />
{/snippet}

<header class="bar" class:compact>
  <div class="title">
    <h1 bind:this={heading} tabindex="-1">{title}</h1>
    {#if meta?.kind === "ruleSet"}
      <p class="period">{i18n.t("toolbar.revision", { revision: String(app.state?.revision ?? 1) })}</p>
      <div class="preview-year">
        <Select
          label={i18n.t("toolbar.previewYear")}
          options={previewYears}
          value={meta.previewYear === undefined ? undefined : String(meta.previewYear)}
          hint={i18n.t("toolbar.previewYearHint")}
          onchange={showYear}
        />
      </div>
    {:else if meta}
      <p class="period">{period}</p>
    {/if}
    {#if fileStatus !== undefined}
      <p class="status" data-testid="file-status">{fileStatus}</p>
    {/if}
    {#if meta?.example}
      <p class="note">{i18n.t("plan.exampleNote")}</p>
    {/if}
  </div>
  <div class="tools" role="toolbar" aria-label={i18n.t("toolbar.label")}>
    {#if compact}
      <IconButton icon="save" label={saveLabel} keyshortcuts={keys("save").keyshortcuts} onclick={save} />
      <Segmented label={i18n.t("toolbar.view")} keyshortcuts={keys("view").keyshortcuts} options={viewOptions} value={app.view} iconOnly={true} onchange={setView} />
      {@render editing()}
      <IconButton bind:element={moreButton} icon="more" label={i18n.t("toolbar.more")} pressed={menuOpen} onclick={openMore} />
    {:else}
      <!-- The wide bar wraps between these groups (see the styles). -->
      <div class="group">
        <Button icon="open" onclick={(event: MouseEvent) => fileCommands.openButton(event.currentTarget as HTMLElement)}>{i18n.t("toolbar.open")}</Button>
        <Button bind:element={saveButton} icon="save" {...keys("save")} onclick={save}>{saveLabel}</Button>
        <Button bind:element={fileButton} pressed={fileMenuOpen} onclick={openFile}>{i18n.t("toolbar.file")}</Button>
        <Button bind:element={planButton} pressed={planMenuOpen} onclick={openPlan}>{ruleSet ? i18n.t("toolbar.ruleSet") : i18n.t("toolbar.plan")}</Button>
      </div>
      <div class="group">
        <Segmented label={i18n.t("toolbar.view")} keyshortcuts={keys("view").keyshortcuts} options={viewOptions} value={app.view} onchange={setView} />
        {@render weeksAndAlign()}
      </div>
      <div class="group">
        {@render editing()}
      </div>
      <div class="group">
        {@render modeAndLanguage()}
      </div>
      <div class="group">
        <Button icon="help" {...keys("help")} onclick={(event: MouseEvent) => help.show({}, event.currentTarget as HTMLElement)}>{i18n.t("help.name")}</Button>
      </div>
    {/if}
  </div>
</header>

{#if compact}
  {#if moreAsSheet}
    <Sheet id="toolbar-more" anchor={moreButton} open={menuOpen} onclose={() => (moreOpen = false)} label={i18n.t("toolbar.moreLabel")}>
      {@render (ruleSet ? ruleSetMenuContent : menuContent)()}
    </Sheet>
  {:else}
    <Popover id="toolbar-more" anchor={moreButton} open={menuOpen} onclose={() => (moreOpen = false)} label={i18n.t("toolbar.moreLabel")}>
      {@render (ruleSet ? ruleSetMenuContent : menuContent)()}
    </Popover>
  {/if}
{:else if fileAsSheet}
  <Sheet id="toolbar-file" anchor={fileButton} open={fileMenuOpen} onclose={() => (fileOpen = false)} label={i18n.t("toolbar.fileLabel")}>
    {@render (ruleSet ? ruleSetFileContent : fileContent)()}
  </Sheet>
{:else}
  <Popover id="toolbar-file" anchor={fileButton} open={fileMenuOpen} onclose={() => (fileOpen = false)} label={i18n.t("toolbar.fileLabel")}>
    {@render (ruleSet ? ruleSetFileContent : fileContent)()}
  </Popover>
{/if}
{#if !compact}
  {#if planAsSheet}
    <Sheet id="toolbar-plan" anchor={planButton} open={planMenuOpen} onclose={() => (planOpen = false)} label={planLabel}>
      {@render (ruleSet ? ruleSetContent : planContent)()}
    </Sheet>
  {:else}
    <Popover id="toolbar-plan" anchor={planButton} open={planMenuOpen} onclose={() => (planOpen = false)} label={planLabel}>
      {@render (ruleSet ? ruleSetContent : planContent)()}
    </Popover>
  {/if}
{/if}

<style>
  @layer components {
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2) var(--space-4);
      padding-block: var(--space-2);
      padding-inline: var(--space-4);
      border-block-end: 1px solid var(--r-border);
      background: var(--r-surface-raised);
    }

    .title {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--space-1) var(--space-3);
      min-inline-size: 0;
    }

    h1 {
      font-size: var(--font-size-3);
      overflow-wrap: anywhere;
    }

    /* A file's name has no spaces to break at. */
    .status {
      overflow-wrap: anywhere;
    }

    .period,
    .status,
    .note {
      color: var(--r-text-muted);
    }

    /* The select "Vorschaujahr" with its hint below, as wide as its longest line. */
    .preview-year {
      align-self: center;
    }

    .bar.compact .tools {
      flex: 1 1 100%;
      justify-content: space-between;
    }

    /*
     * The bar wraps between its groups. A group is one flex item as wide as its controls, so it moves to the next
     * row whole; only a group wider than the whole bar wraps inside, instead of running out of it.
     */
    .tools,
    .group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2) var(--space-3);
    }

    .menu {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--space-3);
    }

    /* A group of its own: twice the menu's gap before it, the menu's gap inside. */
    .apart {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--space-3);
      margin-block-start: var(--space-3);
    }
  }
</style>
