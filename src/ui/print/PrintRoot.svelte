<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The print root (docs/dev/en/reference/print.md, "Printing"): a direct child of body, hidden on screen, that holds
  // the mounted sheet. While one is mounted, print media shows only this root, in the light scheme on white paper.
  import { app } from "../state/app.svelte.ts";
  import MonthTilesSheet from "./MonthTilesSheet.svelte";
  import OverviewSheet from "./OverviewSheet.svelte";
  import { print } from "./print.svelte.ts";
  import YearBandSheet from "./YearBandSheet.svelte";
</script>

<section class="print-root" aria-hidden="true">
  {#if print.mounted && app.state}
    {#if print.mounted.sheet === "overview"}
      <OverviewSheet options={print.mounted} meta={app.state.meta} />
    {:else if print.mounted.sheet === "band"}
      <YearBandSheet options={print.mounted} meta={app.state.meta} result={app.state.result} />
    {:else}
      <MonthTilesSheet options={print.mounted} meta={app.state.meta} result={app.state.result} />
    {/if}
  {/if}
</section>

<style>
  @layer components {
    .print-root {
      display: none;
    }

    @media print {
      /* Only while a sheet is mounted: the rest of the page, and the top layer's dialogs and popovers, never reach paper. */
      :global(html.printing body > :not(.print-root)),
      :global(html.printing dialog),
      :global(html.printing [popover]) {
        display: none !important;
      }

      /* White paper in the light scheme, whatever the mode and forced colours, also with the browser's background graphics on. */
      :global(html.printing),
      :global(html.printing body) {
        color-scheme: light !important;
        forced-color-adjust: none;
        background: var(--r-print-paper);
      }

      :global(html.printing) .print-root {
        display: block;
        color-scheme: light;
        forced-color-adjust: none;
        print-color-adjust: exact;
        background: var(--r-print-paper);
        color: var(--r-print-ink);
      }
    }
  }
</style>
