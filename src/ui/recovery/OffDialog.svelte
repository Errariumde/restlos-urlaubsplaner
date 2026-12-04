<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { announced } from "../calendar/status.ts";
  import Button from "../controls/Button.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import Icon from "../controls/Icon.svelte";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import type { HelpAnchor } from "../help/topics.ts";
  import { formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { copiesState, settingsDialogState } from "../settings/page.svelte.ts";
  import { settings } from "../state/settings.svelte.ts";
  import type { RestoreList } from "./restore-list.svelte.ts";

  // The question before the start screen's checkbox turns the recovery copies off: the settings dialog's confirmation
  // page (docs/dev/en/reference/settings.md, "Confirmation page") with its state, in a dialog of its own.

  interface Props {
    list: RestoreList;
    /** The checkbox. */
    opener: HTMLElement | undefined;
  }

  let { list, opener }: Props = $props();

  const uid = $props.id();

  const help: HelpTarget = { topic: "recovery", anchor: "off" satisfies HelpAnchor<"recovery"> };

  let confirmButton = $state<HTMLButtonElement>();
  let refusal = $state<HTMLParagraphElement>();

  const page = settingsDialogState(() => refusal !== undefined && refusal === document.activeElement);
  const open = $derived(page.page === "recoveryOff");
  const text = $derived(i18n.t("settings.recoveryOff.text", { count: page.shown.size, number: formatNumber(page.shown.size, i18n.locale) }));
  const more = $derived(page.live?.kind === "moreCopies" ? i18n.t("settings.recoveryOff.more", { count: page.live.count }) : "");

  page.opened();

  let gone = false;
  /** The turning off was tried, and it didn't end, or failed: nothing of it is stored. */
  let tried = false;

  /** The press of the checkbox: asks, or turns the copies off when there are none any more. */
  export async function ask(): Promise<void> {
    list.offBegins();
    tried = false;
    page.opened();
    await page.setRecovery(false);
    if (!gone && page.page === "settings") ended();
  }

  /** The question is gone, or wasn't asked: what came of it. */
  function ended(): void {
    if (!settings.values.recovery) void list.offEnded("off");
    else if (copiesState() === "newer") void list.offEnded("newer");
    else if (page.refusal !== undefined) void list.offEnded("failed");
    else if (copiesState() === "none") void list.offEnded(tried ? "failed" : "unavailable");
    else void list.offEnded();
  }

  /** "Löschen und ausschalten"; a dialog the browser closed meanwhile isn't a question any more. */
  async function confirm(): Promise<void> {
    tried = true;
    await page.confirm();
    // More copies were found: it answered.
    if (page.live?.kind === "moreCopies") tried = false;
    if (!gone && confirmButton?.closest("dialog")?.open === false) page.back();
  }

  let wasOpen = false;
  $effect(() => {
    if (wasOpen && !open) untrack(ended);
    wasOpen = open;
  });

  $effect(() => {
    void [copiesState(), settings.values.recovery];
    untrack(() => {
      if (!open) return;
      page.storageChanged();
      if (!settings.values.recovery) page.recoveryWentOff();
    });
  });

  // The focus the state asks for; the dialog itself focuses "Abbrechen", and its opener when it closes.
  $effect(() => {
    const target = page.focus;
    if (target === undefined) return;
    void tick().then(() => {
      if (page.focus !== target) return;
      if (target === "refusal") refusal?.focus();
      else if (target === "confirm") confirmButton?.focus();
      page.focus = undefined;
    });
  });

  $effect(() => () => {
    gone = true;
    page.closed();
  });
</script>

<svelte:window onkeydown={(event: KeyboardEvent) => page.keyDown(event.repeat)} onkeyup={() => page.keyUp()} onblur={() => page.keyUp()} />

<Dialog
  {open}
  title={i18n.t("settings.recoveryOff")}
  describedby="{uid}-text"
  onescape={() => page.back()}
  {opener}
  returnFocus={list.focus === undefined}
  {help}
>
  <p id="{uid}-text">{text}</p>
  {#snippet footer()}
    {#if open}
      <div class="messages">
        <div class={["live", more !== "" && "filled"]} aria-live="polite" aria-atomic="true">{more === "" ? "" : announced(more, page.liveCount)}</div>
        {#if page.refusal !== undefined}
          {#key page.refusalCount}
            <p bind:this={refusal} class="refusal" role="alert" tabindex="-1">
              <Icon name="warning" /><span>{i18n.t("settings.recoveryOff.failed")}</span>
            </p>
          {/key}
        {/if}
      </div>
    {/if}
  {/snippet}
  {#snippet actions()}
    <Button ariaDisabled={page.busy} describedby="{uid}-text" onclick={() => page.back()}>{i18n.t("dialog.cancel")}</Button>
    <Button ariaDisabled={page.busy} describedby="{uid}-text" bind:element={confirmButton} onclick={() => void confirm()}>
      <span class="long">{i18n.t("settings.recoveryOff.confirm")}</span>
    </Button>
  {/snippet}
</Dialog>

<style>
  @layer components {
    p {
      margin: 0;
      overflow-wrap: anywhere;
    }

    .long {
      white-space: normal;
      overflow-wrap: anywhere;
    }

    .messages {
      max-block-size: 25dvh;
      overflow: auto;
      overflow-wrap: anywhere;
    }

    .live:empty {
      position: absolute;
    }

    .live.filled {
      margin-block-start: var(--space-3);
    }

    .refusal {
      display: flex;
      align-items: start;
      gap: var(--space-1);
      margin-block-start: var(--space-3);
      color: var(--r-overdraft);
      font-weight: 600;
    }

    /* The ring lies inside: the scrolling box would cut one outside. */
    .refusal:focus-visible {
      outline-offset: -2px;
    }
  }
</style>
