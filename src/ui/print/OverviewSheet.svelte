<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The leave overview (docs/dev/en/reference/print.md, "The leave overview sheet"): A4 portrait, the heading, the
  // name, the period and the date, a table of the printed rows with gap lines, the sum, the allowance block, the
  // footnote and, with the switch, lines for signatures. It formats the worker's lines and counts nothing itself.
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { formatDays } from "../i18n/format.ts";
  import type { PlanMeta } from "../worker/protocol.ts";
  import { planPeriodText } from "../screens/period.ts";
  import { allowanceText, cellDate, notesText, standText, sumText } from "./overview-text.ts";
  import type { OverviewSheet } from "./sheet.ts";

  interface Props {
    options: OverviewSheet;
    meta: PlanMeta;
  }

  let { options, meta }: Props = $props();

  const COLUMNS = ["from", "to", "days", "kind", "note", "left"] as const;
  const SIGNATURES = ["name", "substitute", "signature", "manager"] as const;

  const days = (units: number): string => formatDays(units, i18n.locale);
</script>

<div class="sheet" data-sheet="overview">
  <header>
    {#if options.heading.trim() !== ""}<h1 dir="auto">{options.heading}</h1>{/if}
    {#if options.name !== ""}<p class="name" dir="auto">{options.name}</p>{/if}
    <p class="period">
      <span>{planPeriodText(meta.period, i18n.locale)}</span>
      <span>{standText(options.date, i18n)}</span>
    </p>
  </header>
  {#if options.overview}
    {@const overview = options.overview}
    <table>
      <thead>
        <tr>
          {#each COLUMNS as column (column)}
            <th class={column}>{i18n.t("sheet.overview.col", { column })}</th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each overview.lines as line, index (index)}
          {#if line.kind === "gap"}
            <tr class="gap">
              <td></td>
              <td></td>
              <td class="days">{days(line.units)}</td>
              <td></td>
              <td>{i18n.t("sheet.overview.gap")}</td>
              <td class="left">{days(line.left)}</td>
            </tr>
          {:else}
            <tr>
              <td>{cellDate(line.first, i18n)}</td>
              <td>{cellDate(line.last, i18n)}</td>
              <td class="days">{days(line.units)}</td>
              <td>{i18n.t("sheet.overview.kind", { kind: line.kind })}</td>
              <td>{notesText(line, i18n)}</td>
              <td class="left">{days(line.left)}</td>
            </tr>
          {/if}
        {/each}
      </tbody>
    </table>
    <div class="foot">
      <p class="sum">{sumText(overview, i18n)}</p>
      <p>{allowanceText(overview.totals, i18n)}</p>
      <p class="footnote">{i18n.t("sheet.overview.footnote")}</p>
    </div>
    {#if options.signatures}
      <div class="signatures">
        {#each SIGNATURES as line (line)}
          <div class="signature">
            <span class="line" dir="auto">{line === "name" ? options.name : ""}</span>
            <span class="label">{i18n.t("sheet.overview.sign", { line })}</span>
          </div>
        {/each}
      </div>
    {/if}
  {/if}
</div>

<style>
  @layer components {
    @media print {
      .sheet {
        font-size: 10pt;
        line-height: 1.3;
      }

      header {
        margin-block-end: 6mm;
      }

      h1 {
        margin: 0;
        font-size: 16pt;
        font-weight: 700;
        overflow-wrap: anywhere;
      }

      p {
        margin: 0;
      }

      .name {
        margin-block-start: 2mm;
        font-size: 12pt;
        overflow-wrap: anywhere;
      }

      .period {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 2mm 6mm;
        margin-block-start: 2mm;
      }

      table {
        inline-size: 100%;
        border-collapse: collapse;
      }

      /* The head repeats on every page, and a row never splits. */
      thead {
        display: table-header-group;
      }

      tr {
        break-inside: avoid;
      }

      th,
      td {
        padding: 1.2mm 1.5mm;
        border-block-end: 0.25mm solid var(--r-print-line);
        text-align: start;
        vertical-align: top;
      }

      th {
        border-block-end: 0.5mm solid var(--r-print-ink);
        font-weight: 700;
      }

      .days,
      .left {
        text-align: end;
        white-space: nowrap;
      }

      /* Rows not listed: grey and in italics, with their text, so it reads without colour. */
      .gap {
        color: var(--r-print-muted);
        font-style: italic;
      }

      .foot {
        margin-block-start: 4mm;
        break-inside: avoid;
      }

      .foot > p + p {
        margin-block-start: 1.5mm;
      }

      .sum {
        font-weight: 700;
      }

      .footnote {
        font-size: 8pt;
        color: var(--r-print-muted);
      }

      .signatures {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10mm 12mm;
        margin-block-start: 12mm;
        break-inside: avoid;
      }

      .signature {
        display: flex;
        flex-direction: column;
        gap: 1mm;
      }

      .line {
        min-block-size: 7mm;
        border-block-end: 0.35mm solid var(--r-print-ink);
        display: flex;
        align-items: end;
        overflow-wrap: anywhere;
      }

      .label {
        font-size: 8pt;
      }
    }
  }
</style>
