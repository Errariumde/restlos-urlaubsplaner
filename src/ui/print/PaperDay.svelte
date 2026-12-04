<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // One day on a wall sheet (docs/dev/en/reference/print.md, "Marks without colour"): its label, its letters, a frame
  // for leave, the shares as SVG fills, and the lines of its calendar sources with the number of the run's source
  // on the run's first day. It fills the cell its sheet puts it in.
  import type { DayResult } from "../../engine/counting/plan.ts";
  import type { CellLane } from "../calendar/cell-lanes.ts";
  import { UNITS_PER_DAY } from "../../engine/weight.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import type { PlanMeta } from "../worker/protocol.ts";
  import { markParts, paperDay, type PaperCalendar } from "./marks.ts";

  interface Props {
    day: DayResult;
    meta: PlanMeta;
    /** The weekday or the day of the month. */
    label: string;
    /** The holiday's name, where the sheet has room for it. */
    name?: string;
    /** The calendar week that starts on the day, where the sheet shows it in the cell. */
    week?: number | undefined;
    lanes: readonly CellLane[];
    /** The shown calendar sources by id. */
    calendars: ReadonlyMap<string, PaperCalendar>;
    /** "column": the source lines run down the cell's inline end; "row": along its block end. */
    orientation: "row" | "column";
  }

  let { day, meta, label, name = "", week, lanes, calendars, orientation }: Props = $props();

  const look = $derived(paperDay(day, meta));
  const marks = $derived(look.marks.map((mark) => markParts(mark, (key, args) => i18n.t(key, args), i18n.locale)));
  /** In a month tile a share with a slash takes the second line, and its letter goes up beside the day of the month. */
  const lifted = $derived(orientation === "row" && marks.some((mark) => mark.slashed));
  /** The numbers of the sources whose run starts on the day. */
  const starts = $derived(
    lanes.flatMap((lane) => {
      const calendar = calendars.get(lane.sourceId);
      return calendar && !lane.joinStart ? [calendar.number] : [];
    }),
  );
</script>

<span class={["paper-day", `frame-${look.frame}`, orientation, { off: look.off, lifted }]}>
  {#if look.shares.length > 0}
    <svg class="shares" viewBox="0 0 {UNITS_PER_DAY} 1" preserveAspectRatio="none">
      {#each look.shares as share (share.kind)}
        {#each share.spans as span (span.from)}
          <rect class={share.kind} x={span.from} y="0" width={span.to - span.from} height="1" />
        {/each}
      {/each}
    </svg>
  {/if}
  <span class="label">{label}</span>
  {#if marks.length > 0}
    <span class="marks">
      {#each marks as mark, index (index)}
        <span class={["mark", { slashed: mark.slashed }]}>
          {#if mark.share !== undefined}<span class="share">{mark.share}</span>{/if}<span class="letter">{mark.letter}</span>
        </span>
      {/each}
    </span>
  {/if}
  {#if name !== ""}<span class="name">{name}</span>{/if}
  {#if week !== undefined}<span class="week">{i18n.t("sheet.week", { week })}</span>{/if}
  {#if starts.length > 0}<span class="numbers">{starts.join(" ")}</span>{/if}
  {#each lanes as lane (lane.sourceId)}
    {@const calendar = calendars.get(lane.sourceId)}
    {#if calendar && lane.lane !== "more"}
      <span class="lane lane-{lane.lane} {calendar.style}" style:--lane-color="var(--r-accent-{calendar.accent})"></span>
    {/if}
  {/each}
</span>

<style>
  @layer components {
    @media print {
      .paper-day {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        gap: 0.6mm;
        padding-inline: 0.8mm;
        overflow: hidden;
        isolation: isolate;
        font-size: 7pt;
        line-height: 1.15;
        white-space: nowrap;
      }

      .paper-day.row {
        flex-wrap: wrap;
        align-content: start;
        align-items: start;
        column-gap: 0.4mm;
        row-gap: 0;
        padding-block-start: 0.3mm;
      }

      /* Weekends and free days: a dot and thinner grey text. */
      .off {
        color: var(--r-print-muted);
        font-weight: 300;
      }

      /* A share's amount right before its letter; the letters never shrink. */
      .marks {
        display: flex;
        flex-shrink: 0;
        gap: 0.6mm;
        font-weight: 700;
      }

      .mark {
        display: flex;
      }

      .off .marks {
        font-weight: 300;
      }

      .name {
        flex: 1 1 0;
        min-inline-size: 0;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .week,
      .numbers {
        margin-inline-start: auto;
        color: var(--r-print-muted);
      }

      .name + .week,
      .name + .numbers,
      .week + .numbers {
        margin-inline-start: 0;
      }

      .row .label {
        flex-basis: 100%;
      }

      /*
       * A share with a slash, such as 1/32, is wider than the tile's cell with its letter: the letters go up beside the
       * day of the month, and the shares and the other marks take the second line, a slashed share at 6 pt.
       */
      .lifted > *,
      .lifted .mark {
        order: 3;
      }

      .lifted > .label {
        flex-basis: auto;
        order: 0;
      }

      .lifted .marks,
      .lifted .mark.slashed {
        display: contents;
      }

      .lifted .slashed .letter {
        order: 1;
      }

      .lifted::before {
        content: "";
        flex-basis: 100%;
        order: 2;
      }

      .lifted .slashed .share {
        order: 3;
        font-size: 6pt;
        line-height: calc(7pt * 1.15);
      }

      /* A frame of one line for own leave, of a double line for mandatory leave. */
      .frame-leave::after,
      .frame-mandatory::after {
        content: "";
        position: absolute;
        inset: 0;
        border: 0.5mm solid var(--r-print-ink);
      }

      .frame-mandatory::after {
        border: 1mm double var(--r-print-ink);
      }

      /* The shares where they lie in the day, under the text: foreground, so they print without backgrounds. */
      .shares {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        block-size: 100%;
        z-index: -1;
      }

      /* Day positions run with the reading direction. */
      .shares:dir(rtl) {
        scale: -1 1;
      }

      .shares .own {
        fill: var(--r-leave-half);
        fill-opacity: 0.45;
      }

      .shares .mandatory {
        fill: var(--r-mandatory);
        fill-opacity: 0.35;
      }

      .lane {
        position: absolute;
        border: 0 solid var(--lane-color);
      }

      .lane.dashed {
        border-style: dashed;
      }

      .lane.dotted {
        border-style: dotted;
      }

      .column .lane {
        inset-block: 0;
        border-inline-end-width: 0.35mm;
      }

      .column .lane-0 {
        inset-inline-end: 0.15mm;
      }

      .column .lane-1 {
        inset-inline-end: 0.75mm;
      }

      .column .lane-2 {
        inset-inline-end: 1.35mm;
      }

      .row .lane {
        inset-inline: 0;
        border-block-end-width: 0.35mm;
      }

      .row .lane-0 {
        inset-block-end: 0.15mm;
      }

      .row .lane-1 {
        inset-block-end: 0.75mm;
      }

      .row .lane-2 {
        inset-block-end: 1.35mm;
      }
    }
  }
</style>
