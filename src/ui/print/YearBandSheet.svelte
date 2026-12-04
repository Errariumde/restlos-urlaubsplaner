<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The year band (docs/dev/en/reference/print.md, "The year band"): A4 landscape, 13 months a page as columns, a
  // row per day of the month or, aligned by weekday, per weekday position.
  import type { PlanResult } from "../../engine/counting/plan.ts";
  import { ymdFromDay, type DayNumber } from "../../engine/days.ts";
  import { periodCellLanes, type CellLane } from "../calendar/cell-lanes.ts";
  import { holidayName } from "../calendar/label.ts";
  import { columnWeekMarker, periodMonths } from "../calendar/months.ts";
  import { formatDate } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import type { PlanMeta } from "../worker/protocol.ts";
  import { paperLegend } from "./marks.ts";
  import PaperDay from "./PaperDay.svelte";
  import SheetHead from "./SheetHead.svelte";
  import SheetLegend from "./SheetLegend.svelte";
  import type { WallSheet } from "./sheet.ts";
  import { bandMonthHead, bandPages } from "./wall.ts";

  interface Props {
    options: WallSheet;
    meta: PlanMeta;
    result: PlanResult;
  }

  let { options, meta, result }: Props = $props();

  const NO_LANES: readonly CellLane[] = [];

  const pages = $derived(bandPages(meta.period, options.align, meta.weekStart));
  const legend = $derived(paperLegend(result, meta, options.sources));
  const calendars = $derived(new Map(legend.calendars.map((calendar) => [calendar.source.id, calendar])));
  const lanes = $derived(options.sources ? periodCellLanes(periodMonths(meta.period), result, meta.sources, meta.weekStart, "column") : new Map<DayNumber, CellLane[]>());
  const monthHead = $derived(bandMonthHead(meta.period));
  const firstDay = $derived(result.days[0]?.day ?? 0);
</script>

<div class={["sheet", { aligned: options.align }]} data-sheet="band">
  {#each pages as page (page.months[0]?.first)}
    <div class="page">
      <SheetHead heading={options.heading} totals={options.allowance ? result.totals : undefined} />
      <SheetLegend {legend} />
      <table style:--months={page.months.length}>
        <colgroup>
          <col class="rowhead" />
          {#each page.months as month (month.first)}<col class="month" />{/each}
        </colgroup>
        <thead>
          <tr>
            <th></th>
            {#each page.months as month (month.first)}
              <th>{formatDate(month.first, i18n.locale, monthHead)}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each page.rows as row, index (index)}
            <tr>
              <th>{options.align ? formatDate(page.firstRowDay + index, i18n.locale, "weekday") : index + 1}</th>
              {#each row as day, column (column)}
                {@const dayResult = day === null ? undefined : result.days[day - firstDay]}
                <td>
                  {#if day !== null && dayResult}
                    <PaperDay
                      day={dayResult}
                      {meta}
                      label={options.align ? String(ymdFromDay(day).day) : formatDate(day, i18n.locale, "weekday")}
                      name={holidayName(dayResult, meta, i18n)}
                      week={options.weeks ? columnWeekMarker(day, meta.weekStart, result.period.from)?.isoWeek : undefined}
                      lanes={lanes.get(day) ?? NO_LANES}
                      {calendars}
                      orientation="column"
                    />
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/each}
</div>

<style>
  @layer components {
    @media print {
      /*
       * The legend takes the lines it needs, and the months move down: rows that no longer fit go on to the next page, under the repeated month heads.
       * Block layout, which every engine breaks across pages.
       */
      .page > :global(* + *) {
        margin-block-start: 2mm;
      }

      .page:not(:last-child) {
        break-after: page;
      }

      table {
        inline-size: calc(9mm + var(--months) * 20.6mm);
        table-layout: fixed;
        border-collapse: collapse;
        font-size: 7pt;
      }

      .rowhead {
        inline-size: 9mm;
      }

      .month {
        inline-size: 20.6mm;
      }

      thead th {
        block-size: 6mm;
        padding: 0 0.8mm;
        font-size: 8pt;
        font-weight: 700;
        text-align: start;
        white-space: nowrap;
        overflow: hidden;
      }

      tbody th {
        padding-inline-end: 1mm;
        font-weight: 400;
        text-align: end;
        color: var(--r-print-muted);
      }

      tbody tr {
        block-size: 4.9mm;
      }

      .aligned tbody tr {
        block-size: 4mm;
      }

      td {
        position: relative;
        padding: 0;
        border: 0.25mm solid var(--r-print-line);
      }
    }
  }
</style>
