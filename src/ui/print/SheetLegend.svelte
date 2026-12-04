<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The legend below the head of a wall sheet's page (docs/dev/en/reference/print.md, "Marks without colour"): each
  // letter with its frame and name, then each printed calendar source with its line and its number.
  import { textFor } from "../../engine/file/text.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { legendEntry, type PaperLegend } from "./marks.ts";

  interface Props {
    legend: PaperLegend;
  }

  let { legend }: Props = $props();
</script>

<ul class="legend">
  {#each legend.marks as mark (mark)}
    {@const entry = legendEntry(mark, (key) => i18n.t(key))}
    <li><span class="letter frame-{mark}">{entry.letter}</span> {entry.name}</li>
  {/each}
  {#each legend.calendars as calendar (calendar.source.id)}
    <li>
      <span class="line {calendar.style}" style:--lane-color="var(--r-accent-{calendar.accent})"></span>
      {i18n.t("sheet.legend.source", { number: calendar.number, name: textFor(calendar.source.name, i18n.lang) })}
    </li>
  {/each}
</ul>

<style>
  @layer components {
    @media print {
      .legend {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 1mm 4mm;
        margin: 0;
        padding: 0;
        list-style: none;
        font-size: 7pt;
      }

      li {
        display: flex;
        align-items: center;
        gap: 1mm;
      }

      .letter {
        display: inline-block;
        min-inline-size: 3.5mm;
        padding: 0.3mm 0.6mm;
        text-align: center;
        font-weight: 700;
      }

      .frame-leave {
        border: 0.5mm solid var(--r-print-ink);
      }

      .frame-mandatory {
        border: 1mm double var(--r-print-ink);
      }

      .frame-off {
        color: var(--r-print-muted);
        font-weight: 300;
      }

      .line {
        inline-size: 6mm;
        border-block-end: 0.35mm solid var(--lane-color);
      }

      .line.dashed {
        border-block-end-style: dashed;
      }

      .line.dotted {
        border-block-end-style: dotted;
      }
    }
  }
</style>
