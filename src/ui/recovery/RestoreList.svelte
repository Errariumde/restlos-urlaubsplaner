<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Button from "../controls/Button.svelte";
  import { formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import CopyRow from "./CopyRow.svelte";
  import type { CopyRow as Row } from "./list.ts";
  import type { ListedCopy, RestoreList } from "./restore-list.svelte.ts";

  // The recovery copies above the start screen's buttons: those with unsaved changes and those that can't be read
  // (docs/dev/en/reference/start-screen.md, "Recovery copies").

  interface Props {
    list: RestoreList;
    onrestore: (row: Row, opener: HTMLElement) => void;
    onexport: (row: Row, event: MouseEvent) => void;
    ondiscard: (copy: ListedCopy, opener: HTMLElement) => void;
  }

  let { list, onrestore, onexport, ondiscard }: Props = $props();

  const uid = $props.id();
  const count = $derived(list.section.length);
</script>

<section class="stack" aria-labelledby="{uid}-title" data-copies>
  <h2 id="{uid}-title">{i18n.t("restore.title")}</h2>
  <p>{i18n.t("restore.intro", { count: list.unsaved })}</p>
  <ul class="stack" role="list">
    {#each list.shown as copy (copy.row.copyId)}
      <CopyRow
        {copy}
        onrestore={(opener: HTMLElement) => onrestore(copy.row, opener)}
        onexport={(event: MouseEvent) => onexport(copy.row, event)}
        ondiscard={(opener: HTMLElement) => ondiscard(copy, opener)}
      />
    {/each}
  </ul>
  {#if list.shown.length < count}
    <div>
      <Button onclick={() => list.showAll()}><span class="long">{i18n.t("restore.showAll", { number: formatNumber(count, i18n.locale) })}</span></Button>
    </div>
  {/if}
</section>

<style>
  @layer components {
    section {
      --gap: var(--space-3);
      inline-size: 100%;
      max-inline-size: 40rem;
      text-align: start;
    }

    h2 {
      font-size: var(--font-size-3);
      overflow-wrap: anywhere;
    }

    /* With large text a long label wraps inside its button. */
    .long {
      white-space: normal;
      overflow-wrap: anywhere;
    }

    ul {
      --gap: var(--space-4);
      padding: 0;
      list-style: none;
    }
  }
</style>
