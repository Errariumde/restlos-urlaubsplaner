<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Button from "../controls/Button.svelte";
  import Icon from "../controls/Icon.svelte";
  import { formatDate, formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import type { ListedCopy } from "./restore-list.svelte.ts";
  import { whenText } from "./when.ts";

  // A recovery copy on the start screen (docs/dev/en/reference/start-screen.md, "Recovery copies"). One button restores
  // or saves as a file, so a copy whose restore was refused keeps the focus on it.

  interface Props {
    copy: ListedCopy;
    onrestore: (opener: HTMLElement) => void;
    onexport: (event: MouseEvent) => void;
    ondiscard: (opener: HTMLElement) => void;
  }

  let { copy, onrestore, onexport, ondiscard }: Props = $props();

  const row = $derived(copy.row);
  const name = $derived(row.name === "" ? i18n.t("restore.noName") : row.name);
  const when = $derived(whenText(row.time, (key, args) => i18n.t(key, args), i18n.locale));
  const own = $derived(formatNumber(row.revision ?? 0, i18n.locale));
  const canRestore = $derived(copy.kind === "unsaved" || copy.kind === "downloaded");
  const base = $derived(copy.kind === "downloaded" ? "downloaded" : row.neverSaved ? "new" : row.baseDownloaded ? "changedDownload" : "changed");
</script>

<li data-copy={row.copyId}>
  <h3 dir="auto">{name}</h3>
  <p>{i18n.t("restore.row.time", { kind: copy.kind, when })}</p>
  {#if canRestore}
    <p>{i18n.t("restore.row.base", { kind: base, own })}</p>
    {#if copy.note !== undefined}
      <p class="note">
        {#if copy.kind === "unsaved"}<Icon name="warning" />{/if}
        <span>
          {i18n.t("restore.row.record", {
            kind: copy.kind === "unsaved" ? "changed" : "downloaded",
            date: formatDate(copy.note.date, i18n.locale, "longNoWeekday"),
            how: copy.note.how,
            newest: formatNumber(copy.note.newest, i18n.locale),
          })}
        </span>
      </p>
    {/if}
  {:else}
    <p>{i18n.t("restore.row.unreadable", { reason: copy.kind })}</p>
  {/if}
  <div class="cluster">
    {#if canRestore || row.exportable}
      <Button
        label={canRestore ? i18n.t("restore.restoreLabel", { name, when }) : i18n.t("restore.exportLabel", { name, when })}
        onclick={(event: MouseEvent) => (canRestore ? onrestore(event.currentTarget as HTMLElement) : onexport(event))}
      ><span class="long">{canRestore ? i18n.t("restore.restore") : i18n.t("restore.export")}</span></Button>
    {/if}
    <Button label={i18n.t("restore.discardLabel", { name, when })} onclick={(event: MouseEvent) => ondiscard(event.currentTarget as HTMLElement)}><span class="long">{i18n.t("restore.discard")}</span></Button>
  </div>
</li>

<style>
  @layer components {
    li {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-1);
      overflow-wrap: anywhere;
    }

    h3 {
      font-size: var(--font-size-2);
    }

    .note {
      display: flex;
      align-items: start;
      gap: var(--space-1);
    }

    /* With large text a long label wraps inside its button. */
    .long {
      white-space: normal;
      overflow-wrap: anywhere;
    }

    .cluster {
      --gap: var(--space-2);
      margin-block-start: var(--space-1);
    }
  }
</style>
