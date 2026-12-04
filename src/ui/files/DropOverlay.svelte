<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { i18n } from "../i18n/i18n.svelte.ts";

  // Says that a drop opens the file while a drag with files is over the page (docs/dev/en/reference/file-operations.md,
  // "Drop"). Hidden from screen readers: a drag with the mouse is what shows it, and the drop works without it.
  // It lets the pointer through, so the drag's events reach the page under it.

  let { visible }: { visible: boolean } = $props();
</script>

{#if visible}
  <div class="overlay" aria-hidden="true">
    <p>{i18n.t("open.drop")}</p>
  </div>
{/if}

<style>
  @layer components {
    .overlay {
      position: fixed;
      inset: 0;
      z-index: 20;
      display: grid;
      place-items: center;
      padding: var(--space-4);
      border: 3px dashed var(--r-border-strong);
      background: var(--r-backdrop);
      pointer-events: none;
    }

    p {
      margin: 0;
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-sheet);
      background: var(--r-surface-raised);
      color: var(--r-text);
      font-size: var(--font-size-3);
    }
  }
</style>
