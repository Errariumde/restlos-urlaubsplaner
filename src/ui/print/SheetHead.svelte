<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The head of a wall sheet's page (docs/dev/en/reference/print.md, "The wall sheets"): the heading, when there is
  // one, and with the allowance switch the allowance line at the inline end. A long heading wraps.
  import type { PlanTotals } from "../../engine/counting/plan.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { wallAllowanceText } from "./overview-text.ts";

  interface Props {
    heading: string;
    /** The plan's totals, when the allowance line is printed. */
    totals?: PlanTotals | undefined;
  }

  let { heading, totals }: Props = $props();
</script>

<div class="head">
  {#if heading.trim() !== ""}<h1 dir="auto">{heading}</h1>{/if}
  {#if totals}
    <p>{wallAllowanceText(totals, i18n)}</p>
  {/if}
</div>

<style>
  @layer components {
    @media print {
      /* 9 mm high, or as high as a heading of more lines needs: the legend and the months move down. */
      .head {
        display: flex;
        align-items: baseline;
        gap: 4mm;
        min-block-size: 9mm;
      }

      h1 {
        flex: 1 1 auto;
        min-inline-size: 0;
        margin: 0;
        font-size: 14pt;
        font-weight: 700;
        line-height: 1.2;
        overflow-wrap: anywhere;
      }

      /* At the inline end, also without a heading. */
      p {
        margin: 0;
        margin-inline-start: auto;
        font-size: 9pt;
        white-space: nowrap;
      }
    }
  }
</style>
