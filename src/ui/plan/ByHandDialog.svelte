<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The dialog "Notizen und von Hand geänderte Tage" (docs/dev/en/reference/notes-and-changes.md): the plan's
  // notes, changes by hand and exceptions of time-off needs, one row each under its month, those outside the plan
  // period at the end. A row's date jumps to the day: the dialog closes without giving the focus back, and the day's
  // detail opens. A row's "Entfernen" is one edit; the dialog's live line says what went, and the hint line shows it
  // unannounced (`announces`).
  import { tick, untrack } from "svelte";
  import type { DayNumber } from "../../engine/days.ts";
  import { announced, statusText } from "../calendar/status.ts";
  import Button from "../controls/Button.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { app } from "../state/app.svelte.ts";
  import { ByHandListState } from "./by-hand-list.svelte.ts";

  interface Props {
    open: boolean;
    /** Where the focus goes when the dialog closes, unless a jump moved it to the day. */
    opener: HTMLElement | undefined;
    onclose: () => void;
    /** Shows the day in the calendar with its detail open, after the dialog closed. */
    onjump: (day: DayNumber) => void;
  }

  let { open, opener, onclose, onjump }: Props = $props();

  const uid = $props.id();

  const list = new ByHandListState({
    load: () => app.byHandList(),
    edit: (edit, withYear) => app.edit(edit, { de: "", en: "" }, { listed: true, withYear }),
    said: () => (app.status === undefined ? "" : statusText(app.status, app.state, { t: (key, args) => i18n.t(key, args), locale: i18n.locale })),
    t: (key, args) => i18n.t(key, args),
    locale: () => i18n.locale,
  });

  /** A row's date closed the dialog: the day takes the focus, not the opener. */
  let jumping = $state(false);
  let liveElement = $state<HTMLParagraphElement>();
  /** The rows' "Entfernen" by row key, for the focus after a removal. */
  const removeButtons: Record<string, HTMLButtonElement | undefined> = $state({});

  const groups = $derived(list.groups);

  // Every opening starts afresh and asks the worker for the rows.
  $effect.pre(() => {
    if (!open) return;
    untrack(() => {
      jumping = false;
      void list.open();
    });
  });

  // After a removal: the row in the removed one's place, else the last row, else the dialog's title.
  $effect(() => {
    const target = list.focus;
    if (target === undefined) return;
    void tick().then(() => {
      if (list.focus !== target) return;
      list.focus = undefined;
      const button = target === "heading" ? undefined : removeButtons[target.key];
      (button ?? liveElement?.closest("dialog")?.querySelector<HTMLElement>("h2"))?.focus();
    });
  });

  function jump(day: DayNumber): void {
    jumping = true;
    onclose();
    onjump(day);
  }
</script>

<Dialog {open} title={i18n.t("byHand.title")} onescape={onclose} {opener} returnFocus={!jumping} titleFocus scrollCue help={{ topic: "notes-and-changes" }}>
  <p bind:this={liveElement} role="status">{list.live === "" ? "" : announced(list.live, list.count)}</p>
  {#if list.empty}
    <p>{list.emptyText}</p>
  {/if}
  {#each groups as group (group.key)}
    <section class="group">
      <h3 id="{uid}-{group.key}">{group.heading}</h3>
      <ul aria-labelledby="{uid}-{group.key}">
        {#each group.rows as row (row.key)}
          <li>
            <div class="what">
              {#if row.jump}
                <button type="button" class="jump" onclick={() => jump(row.row.day)}>{row.date}</button>
              {:else}
                <span class="date">{row.date}</span>
              {/if}
              <span class="text">{row.text}</span>
            </div>
            <Button label={row.removeLabel} bind:element={removeButtons[row.key]} onclick={() => void list.remove(row.key)}>{i18n.t("byHand.remove")}</Button>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
  {#if list.more !== ""}
    <p class="more">{list.more}</p>
  {/if}
  {#snippet actions()}
    <Button onclick={onclose}>{i18n.t("dialog.close")}</Button>
  {/snippet}
</Dialog>

<style>
  @layer components {
    p {
      margin: 0;
    }

    /* Kept in the accessibility tree while empty, so its first text is announced too. */
    p[role="status"]:not(:empty) {
      margin-block-end: var(--space-3);
    }

    .group + .group,
    p + .group {
      margin-block-start: var(--space-4);
    }

    h3 {
      margin: 0 0 var(--space-2);
      font-size: var(--font-size-2);
    }

    ul {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    /* The date and the content, then "Entfernen"; on a narrow screen "Entfernen" wraps below them. */
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2) var(--space-3);
      padding-block: var(--space-2);
      border-block-start: 1px solid var(--r-border);
    }

    .what {
      display: flex;
      flex: 1 1 14rem;
      flex-direction: column;
      gap: var(--space-1);
      min-inline-size: 0;
      /* A long word, a source's name or a note, wraps instead of running past the dialog. */
      overflow-wrap: anywhere;
    }

    .date {
      font-weight: 600;
    }

    .jump {
      align-self: flex-start;
      margin: 0;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-weight: 600;
      text-align: start;
      text-decoration: underline;
      text-underline-offset: 0.15em;
      cursor: pointer;
    }

    .jump:hover {
      text-decoration-thickness: 2px;
    }

    .jump:focus-visible {
      border-radius: 2px;
      outline: 2px solid var(--r-focus);
      outline-offset: 2px;
    }

    /* Touch: a 40 px tap target (docs/dev/en/reference/screen-sizes.md, "Tap targets"). */
    @media (pointer: coarse) {
      .jump {
        min-block-size: 2.5rem;
      }
    }

    .more {
      margin-block-start: var(--space-3);
      color: var(--r-text-muted);
    }
  }
</style>
