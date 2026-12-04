<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The month tiles (docs/dev/en/reference/print.md, "The month tiles"): A4 portrait, 15 months a page in 3 columns
  // of 5, each month a small calendar with its weeks as rows and, with calendar weeks, a column of week numbers.
  import type { PlanResult } from "../../engine/counting/plan.ts";
  import { ymdFromDay, type DayNumber } from "../../engine/days.ts";
  import { periodCellLanes, type CellLane } from "../calendar/cell-lanes.ts";
  import { periodMonths } from "../calendar/months.ts";
  import { formatDate } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import type { PlanMeta } from "../worker/protocol.ts";
  import { paperLegend } from "./marks.ts";
  import PaperDay from "./PaperDay.svelte";
  import SheetHead from "./SheetHead.svelte";
  import SheetLegend from "./SheetLegend.svelte";
  import type { WallSheet } from "./sheet.ts";
  import { tilePages, tileRows } from "./wall.ts";

  interface Props {
    options: WallSheet;
    meta: PlanMeta;
    result: PlanResult;
  }

  let { options, meta, result }: Props = $props();

  const NO_LANES: readonly CellLane[] = [];

  const pages = $derived(tilePages(meta.period, meta.weekStart));
  const legend = $derived(paperLegend(result, meta, options.sources));
  const calendars = $derived(new Map(legend.calendars.map((calendar) => [calendar.source.id, calendar])));
  const lanes = $derived(options.sources ? periodCellLanes(periodMonths(meta.period), result, meta.sources, meta.weekStart, "row") : new Map<DayNumber, CellLane[]>());
  /** The columns' weekday names, from the first week row: a week's `startDay` is the week start, also for a week that begins before the month. */
  const weekdays = $derived(Array.from({ length: 7 }, (_, i) => (pages[0]?.[0]?.weeks[0]?.startDay ?? 0) + i));
  const firstDay = $derived(result.days[0]?.day ?? 0);
</script>

<div class="sheet" data-sheet="tiles" class:weeks={options.weeks}>
  {#each pages as page (page[0]?.month.first)}
    <div class="page">
      <SheetHead heading={options.heading} totals={options.allowance ? result.totals : undefined} />
      <SheetLegend {legend} />
      {#each tileRows(page) as row (row[0]?.month.first)}
        <div class="tiles">
          {#each row as { month, weeks } (month.first)}
            <div class="tile">
              <div class="title">{formatDate(month.first, i18n.locale, "monthLongYear")}</div>
              {#if options.weeks}<span class="head">{i18n.t("calendar.weekShort")}</span>{/if}
              {#each weekdays as weekday (weekday)}
                <span class="head">{formatDate(weekday, i18n.locale, "weekday")}</span>
              {/each}
              {#each weeks as week (week.startDay)}
                {#if options.weeks}<span class="week">{week.isoWeek}</span>{/if}
                {#each week.cells as day, column (column)}
                  {@const dayResult = day === null ? undefined : result.days[day - firstDay]}
                  <span class="cell" class:pad={day === null}>
                    {#if day !== null && dayResult}
                      <PaperDay day={dayResult} {meta} label={String(ymdFromDay(day).day)} lanes={lanes.get(day) ?? NO_LANES} {calendars} orientation="row" />
                    {/if}
                  </span>
                {/each}
              {/each}
            </div>
          {/each}
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  @layer components {
    @media print {
      /*
       * The legend takes the lines it needs, and the tiles move down: a row of tiles that no longer fits begins the next page.
       * Block layout, which every engine breaks across pages.
       */
      .page > :global(* + *) {
        margin-block-start: 2mm;
      }

      .page:not(:last-child) {
        break-after: page;
      }

      .tiles {
        display: grid;
        grid-template-columns: repeat(3, 60mm);
        grid-template-rows: 46mm;
        column-gap: 5mm;
        break-inside: avoid;
      }

      .page > .tiles + .tiles {
        margin-block-start: 3mm;
      }

      .tile {
        display: grid;
        grid-template-columns: repeat(7, calc(60mm / 7));
        /* 4.8 + 4 + 6 × 6.2 = 46 mm, the tile's height. */
        grid-template-rows: 4.8mm 4mm;
        grid-auto-rows: 6.2mm;
        align-content: start;
        font-size: 7pt;
      }

      .weeks .tile {
        grid-template-columns: repeat(8, 7.5mm);
      }

      .title {
        grid-column: 1 / -1;
        font-size: 8pt;
        font-weight: 700;
        white-space: nowrap;
        overflow: hidden;
      }

      .head,
      .week {
        color: var(--r-print-muted);
        text-align: center;
        white-space: nowrap;
        overflow: hidden;
      }

      .week {
        align-self: center;
      }

      .cell {
        position: relative;
        border: 0.25mm solid var(--r-print-line);
        margin-block-end: -0.25mm;
        margin-inline-end: -0.25mm;
      }

      .pad {
        border-color: transparent;
      }
    }
  }
</style>
