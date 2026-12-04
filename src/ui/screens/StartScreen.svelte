<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts" module>
  /** Whether a start screen showed before in this page: the first one leaves the focus where the browser puts it. */
  let shownBefore = false;
</script>

<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { announced } from "../calendar/status.ts";
  import Button from "../controls/Button.svelte";
  import Checkbox from "../controls/Checkbox.svelte";
  import { HeldKey } from "../controls/held-key.ts";
  import { modals } from "../controls/modals.svelte.ts";
  import "../controls/control.css";
  import { fileCommands } from "../files/commands.svelte.ts";
  import { fileBrowser } from "../files/file-browser.ts";
  import { help } from "../help/help.svelte.ts";
  import { formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import DiscardDialog from "../recovery/DiscardDialog.svelte";
  import DownloadedCopies from "../recovery/DownloadedCopies.svelte";
  import type { CopyRow } from "../recovery/list.ts";
  import OffDialog from "../recovery/OffDialog.svelte";
  import RestoreList from "../recovery/RestoreList.svelte";
  import type { ListedCopy, ListFocus, ListMessage } from "../recovery/restore-list.svelte.ts";
  import { restoreList as list } from "../recovery/start-list.ts";
  import { settingsCommands } from "../settings/commands.svelte.ts";
  import { app } from "../state/app.svelte.ts";
  import { controlKeys } from "../state/key-labels.ts";
  import { isMac } from "../state/platform.ts";
  import { settings } from "../state/settings.svelte.ts";
  import LanguageSwitch from "./LanguageSwitch.svelte";

  // The start screen (docs/dev/en/reference/start-screen.md), with the recovery copies around its buttons.

  /** Between two messages of the status line; the template would drop it at a block's edge. */
  const SPACE = " ";

  const uid = $props.id();

  let main = $state<HTMLElement>();
  let heading = $state<HTMLHeadingElement>();
  let box = $state<HTMLInputElement>();
  let off = $state<{ readonly ask: () => Promise<void> }>();
  /** Where the focus goes when the question before a deletion closes. */
  let opener = $state.raw<HTMLElement>();

  const browser = fileBrowser(window);
  const mac = isMac();
  /** The keys "Hilfe" names (docs/dev/en/reference/keyboard-shortcuts.md, "Keys on the controls"). */
  const helpKeys = $derived(controlKeys("help", settings.values.shortcuts, (key) => i18n.t(key), mac));
  const hasCopies = $derived(list.section.length + list.downloads.length > 0);
  const canTurnOff = $derived(hasCopies && app.recovery?.switchState === "on");
  /** The status line shows something; the message of unsaved changes says what the section shows. */
  const statusShows = $derived(list.messages.some(({ kind }) => kind !== "unsaved"));
  /** A key held from a press. */
  const held = new HeldKey();

  function messageText(message: ListMessage): string {
    const number = (value: number): string => formatNumber(value, i18n.locale);
    switch (message.kind) {
      case "unsaved":
        return i18n.t("restore.status", { count: message.count, number: number(message.count) });
      case "discarded":
        return i18n.t("restore.discarded", { count: message.count, number: number(message.count), kept: message.kept, keptNumber: number(message.kept), failed: message.failed, failedNumber: number(message.failed) });
      case "exported":
        return i18n.t("restore.exported", { name: message.name });
      case "gone":
        return i18n.t("restore.gone");
      case "unavailable":
        return i18n.t("restore.unavailable");
      case "off":
        return i18n.t("restore.off.done");
      case "offNewer":
        return i18n.t("settings.recoveryNewer");
      case "offFailed":
        return i18n.t("settings.recoveryOff.failed");
    }
  }

  onMount(() => {
    void list.show();
    if (app.recovery !== undefined) app.recovery.onothers = () => list.othersChanged();
    return () => {
      if (app.recovery !== undefined) app.recovery.onothers = () => undefined;
      list.hide();
    };
  });

  // The storage's and the switch's changes; the first read knows what there is.
  $effect(() => {
    void [app.recovery?.available, app.recovery?.switchState];
    untrack(() => list.stateChanged());
  });

  // What waited for a restore or a dialog, once it is gone.
  $effect(() => {
    if (app.opening === undefined && modals.count === 0) untrack(() => list.restoreEnded());
  });

  // The focus the list asks for, once the page is in place and no dialog keeps it inert.
  $effect(() => {
    const focus = list.focus;
    if (focus === undefined || modals.count > 0) return;
    void tick().then(() => {
      if (list.focus !== focus) return;
      const isLost = document.activeElement === null || document.activeElement === document.body;
      if (!focus.lost || isLost) elementOf(focus.to)?.focus();
      list.focused();
    });
  });

  // The status line's text goes in after the first paint, and once the focus moved.
  $effect(() => {
    if (list.due.length === 0 || list.focus !== undefined || modals.count > 0) return;
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => list.tell())));
    return () => cancelAnimationFrame(frame);
  });

  function elementOf(to: ListFocus["to"]): HTMLElement | null | undefined {
    if (to === "heading") return heading;
    if (to === "downloads") return main?.querySelector<HTMLElement>("[data-downloads] button");
    const row = [...(main?.querySelectorAll<HTMLElement>("[data-copy]") ?? [])].find(({ dataset }) => dataset.copy === to.row);
    return row?.querySelector<HTMLElement>("button") ?? heading;
  }

  function restore(row: CopyRow, from: HTMLElement): void {
    if (!list.press()) return;
    list.restores(row);
    fileCommands.restore(row, from, (why) => void list.failed(row, why));
  }

  /** The second press of a double one isn't wanted: each would be a file. */
  function exportCopy(row: CopyRow, event: MouseEvent): void {
    if (event.detail <= 1 && list.press()) void list.export(row);
  }

  function discard(copy: ListedCopy, from: HTMLElement): void {
    if (!list.press()) return;
    opener = from;
    list.ask(copy);
  }

  function discardAll(from: HTMLElement): void {
    if (!list.press()) return;
    opener = from;
    list.askAll();
  }

  function turnOff(): void {
    if (list.press()) void off?.ask();
  }

  function onpointermove(event: PointerEvent): void {
    if (event.buttons === 0) list.pointer(false);
  }

  // A start screen that comes back after Close takes the focus on its heading: it would otherwise be lost with the
  // main screen. After the update, as on the main screen: a prompt that closes in the same update keeps the page
  // inert until then.
  $effect(() => {
    const target = heading;
    if (!target) return;
    if (shownBefore) void tick().then(() => target.focus());
    shownBefore = true;
  });
</script>

<!-- A press may move the focus inside the press, so a held key would press what has it then. -->
<svelte:window
  onkeydowncapture={(event: KeyboardEvent) => held.keydown(event)}
  onkeyupcapture={(event: KeyboardEvent) => held.keyup(event)}
  onblur={() => held.blur()}
  onclickcapture={(event: MouseEvent) => event.target instanceof Element && event.target.closest("button") && held.hold()}
  onpointerdowncapture={() => list.pointer(true)}
  onpointerupcapture={() => list.pointer(false)}
  onpointercancelcapture={() => list.pointer(false)}
  onpointermovecapture={onpointermove}
  onpageshow={(event: PageTransitionEvent) => event.persisted && void list.read()}
/>
<svelte:document onvisibilitychange={() => document.hidden || void list.read()} />

<main bind:this={main} class="start stack">
  <!-- The language is chosen before anything else is read: at the top, at the inline end, with the settings and the help after it. -->
  <div class="top">
    <LanguageSwitch labelled={true} />
    <Button onclick={(event: MouseEvent) => settingsCommands.show(event.currentTarget as HTMLElement)}>{i18n.t("settings.open")}</Button>
    <Button {...helpKeys} onclick={(event: MouseEvent) => help.show({}, event.currentTarget as HTMLElement)}>{i18n.t("help.name")}</Button>
  </div>
  <div class="content stack">
    <hgroup class="stack">
      <h1 bind:this={heading} tabindex="-1">{i18n.t("app.name")}</h1>
      <p>{i18n.t("app.subtitle")}</p>
    </hgroup>
    <!-- Always there and empty at first, as a live region. -->
    <p class={["copy-status", !statusShows && "spoken"]} role="status">{#each list.messages as message, i (message.kind)}{#if i > 0}{SPACE}{/if}<span class={{ spoken: message.kind === "unsaved" }}>{i === list.messages.length - 1 ? announced(messageText(message), list.messageCount) : messageText(message)}</span>{/each}</p>
    {#if list.section.length > 0}
      <RestoreList {list} onrestore={restore} onexport={exportCopy} ondiscard={discard} />
    {/if}
    <!-- One primary button per area: New, which someone without a file needs first. -->
    <div class="stack ways">
      <div class="cluster actions">
        <Button variant="primary" onclick={(event: MouseEvent) => fileCommands.newPlan(event.currentTarget as HTMLElement)}>{i18n.t("start.newPlan")}</Button>
        <Button onclick={(event: MouseEvent) => fileCommands.openButton(event.currentTarget as HTMLElement)}>{i18n.t("start.openFile")}</Button>
        <Button onclick={() => app.openExample()}>{i18n.t("start.viewExample")}</Button>
      </div>
      <!-- After the ways in the Tab order, never the first focus: it opens the tutorial (docs/dev/en/reference/start-screen.md). -->
      <Button variant="link" onclick={(event: MouseEvent) => help.show({ topic: "first-plan" }, event.currentTarget as HTMLElement)}>{i18n.t("start.firstSteps")}</Button>
      <p class="hint">{i18n.t("start.openHint")}</p>
    </div>
    {#if app.openFailed}
      <p role="alert">{i18n.t("start.exampleFailed")}</p>
    {/if}
    {#if hasCopies}
      <div class="below stack" data-copies>
        {#if list.downloads.length > 0}
          <DownloadedCopies {list} onrestore={restore} onexport={exportCopy} ondiscard={discard} ondiscardall={discardAll} />
        {/if}
        {#if canTurnOff}
          <Checkbox label={i18n.t("restore.off")} checked={false} describedby={browser === "chromium" ? `${uid}-chromium` : undefined} bind:element={box} onchange={turnOff} />
        {/if}
        {#if browser === "chromium"}
          <p id="{uid}-chromium" class="field-hint">{i18n.t("settings.recoveryChromium")}</p>
        {/if}
      </div>
    {/if}
  </div>
</main>
<!-- As long as the screen: their questions can outlive the copies. -->
<DiscardDialog {list} {opener} />
<OffDialog bind:this={off} {list} opener={box} />

<style>
  @layer components {
    .start {
      min-block-size: 100dvh;
      padding: var(--space-4);
    }

    .top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: var(--space-2) var(--space-3);
    }

    .content {
      --gap: var(--space-5);
      flex: 1;
      align-items: center;
      justify-content: center;
      text-align: center;
    }

    hgroup {
      --gap: var(--space-1);
    }

    .ways {
      --gap: var(--space-2);
      align-items: center;
    }

    .actions {
      --gap: var(--space-3);
      justify-content: center;
    }

    .copy-status {
      max-inline-size: 40rem;
      overflow-wrap: anywhere;
    }

    /* Empty, or for screen readers only: the section below says the same. */
    .spoken {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    .below {
      --gap: var(--space-2);
      align-items: start;
      overflow-wrap: anywhere;
      inline-size: 100%;
      max-inline-size: 40rem;
      text-align: start;
    }

    h1 {
      font-size: var(--font-size-4);
    }

    hgroup p,
    .hint {
      color: var(--r-text-muted);
    }
  }
</style>
