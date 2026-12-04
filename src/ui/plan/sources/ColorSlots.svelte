<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { lineStyle } from "../../calendar/cell-lanes.ts";
  import RadioGroup from "../../controls/RadioGroup.svelte";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { SLOTS } from "./sources.svelte.ts";

  // The colour of a new source on the Kalenderquellen dialog's import pages (docs/dev/en/reference/calendar-sources.md):
  // a radio per palette slot, each swatch with the lane line in the line style of the place the source takes.

  interface Props {
    /** The chosen radio, `accent-N`. */
    value: string;
    /** The place the new source takes, for its line style. */
    place: number;
    onchange: (value: string) => void;
  }

  let { value, place, onchange }: Props = $props();

  const options = $derived(Array.from({ length: SLOTS }, (_, index) => ({ value: `accent-${String(index + 1)}`, label: i18n.t("sources.slot", { n: index + 1 }) })));
  const style = $derived(lineStyle(place));
</script>

{#snippet swatch(slot: string)}
  <span class="swatch"><span class="line {style}" style:--lane-color="var(--r-{slot})"></span></span>
{/snippet}

<RadioGroup legend={i18n.t("sources.color")} layout="wrap" {options} {value} {onchange} {swatch} />

<style>
  @layer components {
    /* A colour radio's swatch: a small cell with the new source's lane across it, as the list's rows draw it. */
    .swatch {
      display: flex;
      align-items: center;
      justify-content: center;
      inline-size: 1.5rem;
      block-size: 1.5rem;
      border-radius: 3px;
      background: var(--r-surface);
      box-shadow: inset 0 0 0 1px var(--r-border);
    }

    .line {
      flex: none;
      inline-size: 1.125rem;
      block-size: 3px;
      background: var(--lane-color);
    }

    .line.dashed {
      background: repeating-linear-gradient(in srgb 90deg, var(--lane-color) 0 7px, transparent 7px 10px);
    }

    .line.dotted {
      background: repeating-linear-gradient(in srgb 90deg, var(--lane-color) 0 3px, transparent 3px 6px);
    }

    @media (forced-colors: active) {
      .line {
        forced-color-adjust: none;
        background: CanvasText;
      }
    }
  }
</style>
