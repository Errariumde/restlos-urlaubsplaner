<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { flushSync, mount, onDestroy, unmount, untrack } from "svelte";
  import { textFor } from "../engine/file/text.ts";
  import { tellsCopyFailed } from "./calendar/hint-line.ts";
  import { DoublePress, type PressEvent } from "./controls/double-press.ts";
  import { modals } from "./controls/modals.svelte.ts";
  import { fileCommands } from "./files/commands.svelte.ts";
  import { buttonsOf } from "./files/opening.ts";
  import { exportCommands } from "./export/commands.svelte.ts";
  import IcsDialog from "./export/IcsDialog.svelte";
  import FileLayer from "./files/FileLayer.svelte";
  import HelpDialog from "./help/HelpDialog.svelte";
  import NewDialog from "./files/NewDialog.svelte";
  import SaveRuleSetDialog from "./files/SaveRuleSetDialog.svelte";
  import { i18n } from "./i18n/i18n.svelte.ts";
  import PlanSettingsDialog from "./plan/PlanSettingsDialog.svelte";
  import { print } from "./print/print.svelte.ts";
  import PrintDialog from "./print/PrintDialog.svelte";
  import TemplatesDialog from "./print/TemplatesDialog.svelte";
  import PrintRoot from "./print/PrintRoot.svelte";
  import { viewSheet, yearsOf } from "./print/sheet.ts";
  import { planCommands } from "./plan/commands.svelte.ts";
  import UpdateRulesDialog from "./plan/rules/UpdateRulesDialog.svelte";
  import SourcesDialog from "./plan/sources/SourcesDialog.svelte";
  import MainScreen from "./screens/MainScreen.svelte";
  import StartScreen from "./screens/StartScreen.svelte";
  import { settingsCommands } from "./settings/commands.svelte.ts";
  import SettingsDialog from "./settings/SettingsDialog.svelte";
  import { app } from "./state/app.svelte.ts";
  import { pointerGesture } from "./state/pointer-gesture.svelte.ts";
  import { settings } from "./state/settings.svelte.ts";
  import type { PlanMeta } from "./worker/protocol.ts";

  // The mode is color-scheme on <html> (docs/dev/en/reference/colors.md, "Mode"); with "light dark" the
  // light-dark() tokens follow prefers-color-scheme, also when it changes.
  const COLOR_SCHEME = { light: "light", dark: "dark", auto: "light dark" } as const;

  // The second press of a double one, before any other listener of the page sees it.
  const presses = new DoublePress(() => ({ shows: app.shows, dialogs: modals.shows, dialog: buttonsOf(app.opening) }));
  const onpress = (event: PressEvent): void => presses.event(event);
  for (const type of DoublePress.EVENTS) window.addEventListener(type, onpress, true);
  onDestroy(() => {
    for (const type of DoublePress.EVENTS) window.removeEventListener(type, onpress, true);
  });

  // Before the content, so the first one shows in the stored language, mode and colour scheme.
  $effect.pre(() => {
    document.documentElement.lang = i18n.lang;
    document.documentElement.dir = i18n.dir;
  });

  // The colour scheme is data-scheme on <html> (docs/dev/en/reference/colors.md, "Colour schemes"); "standard" is the
  // block :root without it.
  $effect.pre(() => {
    const root = document.documentElement;
    root.style.colorScheme = COLOR_SCHEME[app.mode];
    if (app.scheme === "standard") delete root.dataset["scheme"];
    else root.dataset["scheme"] = app.scheme;
  });

  /**
   * The window title (docs/dev/en/reference/file-operations.md, "Unsaved state"): "restlos" on the start screen, on
   * the main screen the file's name, the example's contract name, or "Neuer Plan" for a plan never saved, with "• "
   * in front while there are unsaved changes. A rule set on screen always came from a file, and its title says it is a
   * rule set.
   */
  const windowTitle = $derived.by(() => {
    const state = app.state;
    if (app.screen !== "main" || state === undefined) return i18n.t("app.name");
    if (state.meta.kind === "ruleSet") {
      return i18n.t("app.titleRuleSet", { changed: state.changed ? "yes" : "no", name: app.file?.name ?? i18n.t("ruleSet.untitled") });
    }
    const contract = state.meta.name === undefined ? undefined : textFor(state.meta.name, i18n.lang);
    const name = app.file?.name ?? (state.meta.example ? contract : i18n.t("plan.newName"));
    return i18n.t("app.title", { changed: state.changed ? "yes" : "no", named: name === undefined ? "no" : "yes", name: name ?? "" });
  });

  $effect(() => {
    const heading = print.mounted?.heading.trim();
    // While a sheet is mounted, its heading comes first: the browser prints the title in the header and names a PDF after it.
    document.title = heading === undefined || heading === "" ? windowTitle : i18n.t("print.windowTitle", { heading, title: windowTitle });
  });

  // The print root is a direct child of body, outside the app's own element, so print media can show it alone
  // (docs/dev/en/reference/print.md, "The print root").
  $effect(() => {
    const root = mount(PrintRoot, { target: document.body });
    return () => void unmount(root);
  });

  /**
   * Ctrl+P and the browser's print menu (docs/dev/en/reference/print.md, "Mount rules"): without the print dialog's
   * sheet, the sheet of the view, rendered before the browser lays out the page.
   */
  function onbeforeprint(): void {
    const state = app.state;
    const sheet = app.screen === "main" && state !== undefined ? viewSheet(app.view, { weeks: app.weeks, align: app.align }, viewHeading(state.meta)) : undefined;
    print.beforePrint(sheet);
    flushSync();
  }

  /**
   * The heading of the view's sheet (docs/dev/en/reference/print.md, "The sheet of the view"): for a plan its years,
   * for a rule set its name and the preview year.
   */
  function viewHeading(meta: PlanMeta): string {
    if (meta.kind !== "ruleSet") return i18n.t("print.wall.headingDefault", { years: yearsOf(meta.period) });
    const name = (meta.name === undefined ? undefined : textFor(meta.name, i18n.lang)) ?? app.file?.name;
    return i18n.t("print.wall.headingRuleSet", { named: name === undefined ? "no" : "yes", name: name ?? "", year: String(meta.previewYear ?? meta.period.from.year) });
  }

  /** Keys that only change another input, such as Shift for Shift-click, don't count as keyboard input. */
  const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock"]);

  /**
   * The kind of the last input, for the hint line's resting text (docs/dev/en/reference/calendar-interaction.md, "First
   * steps"). Any input after a print also removes the sheet of the view, where no `afterprint` came.
   */
  function onkeydown(event: KeyboardEvent): void {
    print.printed();
    settings.noteInput();
    presses.key();
    if (!MODIFIERS.has(event.key)) app.lastInput = "keyboard";
  }

  function onpointerdown(event: PointerEvent): void {
    print.printed();
    settings.noteInput();
    app.lastInput = event.pointerType === "touch" || event.pointerType === "pen" ? "touch" : "mouse";
  }

  // The browser asks before the tab closes or reloads, only while there are unsaved changes: a listener that calls
  // preventDefault always makes it ask.
  $effect(() => {
    if (!app.state?.changed) return;
    const ask = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  });

  // The text of the recovery copy waits for a gesture and a change; a selection that rests doesn't hold it.
  $effect(() => {
    const busy = app.applying || pointerGesture.active;
    // A write it lets go reads the plan's name.
    untrack(() => app.recovery?.hold(busy));
  });

  // The hint line says that a recovery copy failed; a frame later, so a dialog that closed has given the focus back.
  $effect(() => {
    const tells = tellsCopyFailed({
      due: app.recovery?.failureDue ?? false,
      preview: app.hint !== undefined,
      selection: app.selection !== undefined,
      pointer: pointerGesture.active,
      applying: app.applying,
      openModals: modals.count,
    });
    if (!tells) return;
    const frame = requestAnimationFrame(() => {
      app.recovery?.failureTold();
      app.reportCopyFailed();
    });
    return () => cancelAnimationFrame(frame);
  });

  // The hint line says that a copy was restored; a frame later, so that its live region and the heading are there first.
  $effect(() => {
    if (app.restoredDue === undefined || modals.count > 0) return;
    const frame = requestAnimationFrame(() => app.tellRestored());
    return () => cancelAnimationFrame(frame);
  });

  /** Back from the browser's cache, the page may have lost its locks. */
  function onpageshow(event: PageTransitionEvent): void {
    if (event.persisted) app.backFromCache();
    app.recovery?.shown(event.persisted);
  }

  /** A hidden page may never come back: the recovery copy doesn't wait. */
  function onhidden(): void {
    if (document.hidden) app.recovery?.hidden();
  }
</script>

<!-- A click of assistive technology and a drop come without a key or a pointer. -->
<svelte:window
  onkeydowncapture={onkeydown}
  onpointerdowncapture={onpointerdown}
  onclickcapture={() => settings.noteInput()}
  ondropcapture={() => settings.noteInput()}
  onpagehide={() => app.recovery?.hidden()}
  {onpageshow}
  {onbeforeprint}
  onafterprint={() => print.printed()}
/>
<svelte:document onvisibilitychange={onhidden} />

{#if app.screen === "start"}
  <StartScreen />
{:else}
  <MainScreen />
{/if}
<FileLayer />
<NewDialog open={app.newStage !== undefined} opener={fileCommands.opener} />
<SaveRuleSetDialog open={fileCommands.saveRuleSetOpen} opener={fileCommands.opener} onclose={() => fileCommands.closeSaveRuleSet()} />
<PlanSettingsDialog open={planCommands.settingsOpen} opener={planCommands.opener} onclose={() => planCommands.closeSettings()} />
<SourcesDialog
  open={planCommands.sourcesOpen}
  opener={planCommands.opener}
  created={planCommands.sourcesCreated}
  onclose={() => planCommands.closeSources()}
/>
<UpdateRulesDialog open={planCommands.updateRulesOpen} opener={planCommands.opener} onclose={() => planCommands.closeUpdateRules()} />
<IcsDialog open={exportCommands.icsOpen} opener={exportCommands.opener} onclose={() => exportCommands.closeIcs()} />
<PrintDialog open={exportCommands.printOpen} opener={exportCommands.opener} onclose={() => exportCommands.closePrint()} />
<TemplatesDialog open={exportCommands.templatesOpen} opener={exportCommands.opener} onclose={() => exportCommands.closeTemplates()} />
<SettingsDialog open={settingsCommands.open} opener={settingsCommands.opener} onclose={() => settingsCommands.close()} />
<HelpDialog />
