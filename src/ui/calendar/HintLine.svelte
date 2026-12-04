<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // What the gesture going on would do (docs/dev/en/reference/calendar-interaction.md, "Mouse"): the working days
  // it changes, its cost, the resulting stretch and the remaining allowance, on a band. Without a gesture it says,
  // quietly, what the last change did or why a key did nothing (`app.status`, status.ts); without either it shows
  // `idle`. The result of a calendar source edit shows beside the live region: the dialog announced it already. A
  // new plan's main hint line shows a resting text until the plan's first leave change (`resting`); what shows when
  // is `lineContent`'s (hint-line.ts).
  import type { Snippet } from "svelte";
  import { modals } from "../controls/modals.svelte.ts";
  import { pluralCount, formatDate, formatDays } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { app } from "../state/app.svelte.ts";
  import { announcesResting, lineContent } from "./hint-line.ts";
  import { announced, statusText, type Status } from "./status.ts";

  interface Props {
    /** What the line says while there is no hint (the selection bar's instruction). */
    idle?: string;
    /** A control at the inline end of the line, on its band (the selection bar's exit button). */
    end?: Snippet;
    /**
     * Keeps a one-line slot in the layout and lets a longer text grow over what follows, so the content below
     * doesn't move when the text wraps during a drag.
     */
    overlay?: boolean;
    /** The line's height in px, which can be more than the slot's with `overlay`. */
    lineSize?: number;
    /** The slot's height in px with `overlay`. */
    slotSize?: number;
    /**
     * The variant of the resting text this line shows for a new plan until its first leave change
     * (docs/dev/en/reference/calendar-interaction.md, "First steps"); `undefined` for a line without it.
     */
    resting?: "pointer" | "touch" | "keyboard" | undefined;
  }

  let { idle = "", end, overlay = false, lineSize = $bindable(0), slotSize = $bindable(0), resting }: Props = $props();

  /** What the line shows. */
  const content = $derived(
    lineContent({
      preview: app.hint !== undefined,
      status: app.status,
      isNew: app.isNew,
      leaveChanged: app.leaveChanged,
      // What was restored is said first.
      resting: resting !== undefined && app.state !== undefined && app.restoredDue === undefined,
    }),
  );

  /** The resting text while the line shows it; "" otherwise. */
  const restingText = $derived(content === "resting" && resting !== undefined ? i18n.t("hint.firstUse", { input: resting }) : "");

  /**
   * The resting text this line has put into its live region. It goes in once per new plan, a frame after the line is
   * in place and the last modal dialog has closed, so screen readers announce it: behind a modal dialog the live
   * region is inert. A later variant or language shows beside the live region, unannounced.
   */
  let announcedText = $state("");

  // A new plan starts unannounced, also when the plan before it held the same text: the live region empties, and
  // the frame below fills it again, so the text is announced for this plan too.
  $effect(() => {
    if (!app.restingAnnounced) announcedText = "";
  });

  $effect(() => {
    const text = restingText;
    if (text === "" || app.restingAnnounced || !announcesResting(content, modals.count)) return;
    const frame = requestAnimationFrame(() => {
      app.restingAnnounced = true;
      announcedText = text;
    });
    return () => cancelAnimationFrame(frame);
  });

  // Once the live region has held anything else (a preview, a result, another variant or language), the resting
  // text stays out of it: back in, it would be announced a second time.
  $effect(() => {
    if (announcedText !== "" && restingText !== announcedText) announcedText = "";
  });

  /** A date without a line break inside: Intl separates day and month with a normal space. */
  const unbroken = (date: string): string => date.replaceAll(" ", "\u00a0");

  /** The status in words, in the UI language. */
  const statusWords = (status: Status): string => statusText(status, app.state, { t: (key, args) => i18n.t(key, args), locale: i18n.locale });

  /** A status shown beside the live region, unannounced; "" for every other. */
  const quiet = $derived(content === "quiet" && app.status !== undefined ? statusWords(app.status) : "");

  const text = $derived.by(() => {
    const hint = app.hint;
    if (hint === undefined) {
      if (content === "status" && app.status !== undefined) return announced(statusWords(app.status), app.statusCount);
      return restingText !== "" && restingText === announcedText ? restingText : "";
    }
    const { stretch } = hint;
    const locale = i18n.locale;
    // The stretch's end is exclusive: offset 0 means it ends with the day before.
    const last = stretch === undefined ? 0 : stretch.end.offset === 0 ? stretch.end.day - 1 : stretch.end.day;
    return i18n.t("hint.range", {
      days: hint.days,
      cost: formatDays(hint.cost, locale),
      costCount: pluralCount(hint.cost),
      remaining: formatDays(hint.remaining, locale),
      remainingCount: pluralCount(hint.remaining),
      hasStretch: stretch === undefined ? "no" : "yes",
      from: stretch === undefined ? "" : unbroken(formatDate(stretch.start.day, locale, "dayMonth")),
      to: stretch === undefined ? "" : unbroken(formatDate(last, locale, "dayMonth")),
      daysOff: stretch === undefined ? "" : formatDays(stretch.daysOff, locale),
      daysOffCount: stretch === undefined ? 0 : pluralCount(stretch.daysOff),
    });
  });
</script>

{#if overlay}
  <div class="slot" bind:offsetHeight={slotSize}>
    {@render line()}
  </div>
{:else}
  {@render line()}
{/if}

{#snippet line()}
  <!--
    Only real hints, and the resting text once, are announced: the idle text and a source edit's result sit next to
    the live region, not in it.
  -->
  <div class="hint" class:active={app.hint !== undefined} class:with-end={end !== undefined} data-testid="hint-line" bind:offsetHeight={lineSize}>
    {#if end}
      <div class="text">{@render words()}</div>
      {@render end()}
    {:else}
      {@render words()}
    {/if}
  </div>
{/snippet}

{#snippet words()}
  <!--
    A div, which Firefox reports as a section: Orca lets a live region's text change past its filter for changes
    that come many at once only from a section, and a change updates many texts at the same time. Empty, it takes
    no room beside the idle or the resting text.
  -->
  <div aria-live="polite" aria-atomic="true">{text}</div>
  {#if quiet !== ""}<span>{quiet}</span>{:else if text === "" && restingText !== ""}<span>{restingText}</span>{:else if text === "" && idle !== ""}<span>{idle}</span>{/if}
{/snippet}

<style>
  @layer components {
    /* One line of text with its padding and border fits in 2rem. */
    .slot {
      position: relative;
      block-size: 2rem;
    }

    .slot > .hint {
      position: absolute;
      inset-inline: 0;
      inset-block-start: 0;
    }

    .hint {
      min-block-size: 2rem;
      padding: var(--space-1) var(--space-4);
      border-block-end: 1px solid var(--r-border);
      background: var(--r-surface);
      color: var(--r-text-muted);
      font-size: var(--font-size-1);
    }

    .with-end {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding-inline-end: var(--space-2);
    }

    .text {
      flex: 1;
      min-inline-size: 0;
    }

    .active {
      background: var(--r-info-band);
      color: var(--r-text);
      font-weight: 600;
    }
  }
</style>
