<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { dayFromYmd } from "../../../engine/days.ts";
  import Select from "../../controls/Select.svelte";
  import { formatDate } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { zoneOptions } from "../../i18n/zones.ts";
  import type { Snippet } from "svelte";
  import type { MonthsWindow } from "../../export/months.ts";

  // The iCal import page's read window (docs/dev/en/reference/calendar-sources.md, "Months and zone"): "Termine aus
  // diesen Monaten" with the first and the last month, the count of the events outside them and the hint, and the
  // zone select. Each select's `change` reads the file again. The export page (calendar-sources.md, "Export") has the
  // same months with its own hint, its half-day times between them and the zone, and the zone with its own hint.

  interface Props {
    ics: MonthsWindow;
    /** The months' hint; the iCal import's of a plan by default. */
    hint?: string | undefined;
    /** The zone's hint; the iCal import's by default. */
    zoneHint?: string | undefined;
    /** What stands between the months and the zone. */
    children?: Snippet | undefined;
    /** The first month's select, for the focus on a refused re-read. */
    firstMonthElement?: HTMLSelectElement | undefined;
    /** The last month's select, for the focus on months in the wrong order. */
    lastMonthElement?: HTMLSelectElement | undefined;
    /**
     * The id of a text on the page that describes the first month too, such as the line of a read without groups,
     * which is the first month's error while `ics.noneError`.
     */
    describedby?: string | undefined;
  }

  let { ics, firstMonthElement = $bindable(), lastMonthElement = $bindable(), describedby, hint, zoneHint, children }: Props = $props();

  const uid = $props.id();

  const months = $derived(
    Array.from({ length: 12 }, (_, index) => ({ value: String(index + 1), label: formatDate(dayFromYmd(2000, index + 1, 1), i18n.locale, "month") })),
  );
  const years = $derived(ics.years.map((year) => ({ value: String(year), label: String(year) })));
  const zones = $derived(zoneOptions(ics.zone));
  const outside = $derived(ics.outsideLine);
  const describedBy = $derived([outside === undefined ? undefined : `${uid}-outside`, `${uid}-hint`].filter(Boolean).join(" "));
</script>

{#if ics.monthsShown}
  <fieldset class="months" aria-describedby={describedBy}>
    <legend class="field-label">{i18n.t("sources.ics.months")}</legend>
    <fieldset class="end">
      <legend class="field-label">{i18n.t("new.period.first")}</legend>
      <Select
        label={i18n.t("new.period.month")}
        options={months}
        value={String(ics.from.month)}
        error={ics.monthsError === "tooMany" ? ics.monthsMessage : undefined}
        {describedby}
        invalid={ics.noneError}
        bind:element={firstMonthElement}
        onchange={(value: string) => ics.setMonth("from", "month", Number(value))}
      />
      <Select label={i18n.t("new.period.year")} options={years} value={String(ics.from.year)} onchange={(value: string) => ics.setMonth("from", "year", Number(value))} />
    </fieldset>
    <fieldset class="end">
      <legend class="field-label">{i18n.t("new.period.last")}</legend>
      <Select
        label={i18n.t("new.period.month")}
        options={months}
        value={String(ics.to.month)}
        error={ics.monthsError === "order" ? ics.monthsMessage : undefined}
        bind:element={lastMonthElement}
        onchange={(value: string) => ics.setMonth("to", "month", Number(value))}
      />
      <Select label={i18n.t("new.period.year")} options={years} value={String(ics.to.year)} onchange={(value: string) => ics.setMonth("to", "year", Number(value))} />
    </fieldset>
    {#if outside !== undefined}
      <p id="{uid}-outside">{outside}</p>
    {/if}
    <p id="{uid}-hint" class="field-hint">{hint ?? i18n.t("sources.ics.monthsHint", { doc: "plan" })}</p>
  </fieldset>
{/if}
{@render children?.()}
{#if ics.zoneShown}
  <Select
    label={i18n.t("sources.ics.zone")}
    options={zones}
    value={ics.zone}
    hint={zoneHint ?? i18n.t("sources.ics.zoneHint")}
    onchange={(value: string) => ics.setZone(value)}
  />
{/if}

<style>
  @layer components {
    /* Grids, not flex columns: in a flex column WebKit's first layout leaves a gap of a legend's height below a
       fieldset. */
    .months {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    /* Month and year in two fixed, equal columns in both rows, as in New's period: an error below one select
       doesn't push the other. */
    .end {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 12rem));
      align-items: start;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    .end :global(.field-input) {
      inline-size: 100%;
      min-inline-size: 0;
    }

    legend {
      padding: 0;
      margin-block-end: var(--space-1);
    }

    p {
      margin: 0;
    }
  }
</style>
