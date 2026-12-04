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

  // The unchanged recovery copies of downloads, behind a button below the start screen's buttons
  // (docs/dev/en/reference/start-screen.md, "Recovery copies").

  interface Props {
    list: RestoreList;
    onrestore: (row: Row, opener: HTMLElement) => void;
    onexport: (row: Row, event: MouseEvent) => void;
    ondiscard: (copy: ListedCopy, opener: HTMLElement) => void;
    ondiscardall: (opener: HTMLElement) => void;
  }

  let { list, onrestore, onexport, ondiscard, ondiscardall }: Props = $props();

  const uid = $props.id();
</script>

<h2 id="{uid}-title" data-downloads>
  <Button expanded={list.open} controls="{uid}-panel" onclick={() => list.toggle()}>
    <span class={["mark", { open: list.open }]} aria-hidden="true"></span>
    <span class="long">{i18n.t("restore.downloads", { number: formatNumber(list.downloads.length, i18n.locale) })}</span>
  </Button>
</h2>
<div id="{uid}-panel" class="stack" role="group" aria-labelledby="{uid}-title" hidden={!list.open}>
  {#if list.open}
    <p>{i18n.t("restore.downloadsText")}</p>
    <ul class="stack" role="list">
      {#each list.downloads as copy (copy.row.copyId)}
        <CopyRow
          {copy}
          onrestore={(opener: HTMLElement) => onrestore(copy.row, opener)}
          onexport={(event: MouseEvent) => onexport(copy.row, event)}
          ondiscard={(opener: HTMLElement) => ondiscard(copy, opener)}
        />
      {/each}
    </ul>
    {#if list.downloads.length > 1}
      <div>
        <Button onclick={(event: MouseEvent) => ondiscardall(event.currentTarget as HTMLElement)}><span class="long">{i18n.t("restore.discardAll")}</span></Button>
      </div>
    {/if}
  {/if}
</div>

<style>
  @layer components {
    h2 {
      font-size: inherit;
      font-weight: 400;
    }

    /* A triangle to the inline end while closed, and down while open. */
    .mark {
      flex: none;
      inline-size: 10px;
      block-size: 10px;
      background: currentColor;
      clip-path: polygon(0 0, 100% 50%, 0 100%);
    }

    .mark:dir(rtl) {
      scale: -1 1;
    }

    .mark.open {
      clip-path: polygon(0 0, 100% 0, 50% 100%);
    }

    /* A forced background would have the button's colour; Chromium's currentColor isn't the forced one here. */
    @media (forced-colors: active) {
      .mark {
        background: ButtonText;
        forced-color-adjust: none;
      }
    }

    /* A long label wraps inside its button. */
    .long {
      white-space: normal;
      overflow-wrap: anywhere;
    }

    .stack {
      --gap: var(--space-4);
    }

    .stack[hidden] {
      display: none;
    }

    ul {
      padding: 0;
      list-style: none;
    }
  }
</style>
