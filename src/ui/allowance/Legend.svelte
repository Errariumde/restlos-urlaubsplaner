<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The legend's entries (docs/dev/en/reference/allowance-display.md, "Legend"): each mark drawn as the cells draw
  // it, with the same fills, then each calendar with its line. The heading is the allowance panel's, so all its
  // headings look alike. It ends with the button that opens the Kalenderquellen dialog, named by whether the plan has
  // sources.
  import { textFor } from "../../engine/file/text.ts";
  import Button from "../controls/Button.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { markText, type Legend } from "./legend.ts";

  interface Props {
    legend: Legend;
    /** The id of the heading that names the list. */
    labelledby: string;
    /** How many calendar sources the plan has; without any, the button reads "Kalenderquelle hinzufügen…". */
    sourceCount?: number;
    /** Opens the Kalenderquellen dialog with the button as the opener; without it, the button doesn't show. */
    onsources?: ((opener: HTMLElement) => void) | undefined;
  }

  let { legend, labelledby, sourceCount = 0, onsources }: Props = $props();
</script>

{#if legend.marks.length > 0 || legend.calendars.length > 0}
  <ul class="legend" aria-labelledby={labelledby}>
    {#each legend.marks as mark (mark)}
      <li>
        <span class="swatch {mark}" aria-hidden="true"><span class="inner"></span></span>
        {markText(mark, (key) => i18n.t(key))}
      </li>
    {/each}
    {#each legend.calendars as calendar (calendar.source.id)}
      <!-- The accent sits on the item, so forced colours can set the line's own. -->
      <li style:--lane-color="var(--r-accent-{calendar.accent})">
        <span class="line {calendar.style}" aria-hidden="true"></span>
        {textFor(calendar.source.name, i18n.lang)}
      </li>
    {/each}
  </ul>
{/if}
{#if onsources}
  <div>
    <Button onclick={(event: MouseEvent) => onsources(event.currentTarget as HTMLElement)}>
      {sourceCount > 0 ? i18n.t("legend.editSources") : i18n.t("legend.addSource")}
    </Button>
  </div>
{/if}

<style>
  @layer components {
    .legend {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
      gap: var(--space-2) var(--space-3);
      padding: 0;
      list-style: none;
      font-size: var(--font-size-1);
      overflow-wrap: anywhere;
    }

    li {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }

    /* A small cell: the same frame, backgrounds and fills as DayCell.svelte. */
    .swatch {
      position: relative;
      flex: none;
      inline-size: 1.25rem;
      block-size: 1.25rem;
      border-radius: 3px;
      background: var(--r-workday);
      box-shadow: inset 0 0 0 1px var(--r-border);
      --diagonal: 135deg;
    }

    .swatch:dir(rtl) {
      --diagonal: 225deg;
    }

    .inner {
      position: absolute;
      inset: 3px;
      border-radius: 2px;
    }

    .leave .inner {
      background: var(--r-leave-full);
    }

    .mandatory .inner {
      background: var(--r-fill-mandatory);
    }

    .otherPlan .inner {
      inset: 1px;
      border: 2px dashed var(--r-other-plan);
      border-radius: 3px;
    }

    .weekend {
      background: var(--r-fill-weekend);
    }

    .holiday {
      background: var(--r-fill-holiday);
    }

    /* The work block in the morning, the free afternoon with its hatch. */
    .halfRequired {
      background:
        linear-gradient(var(--diagonal), var(--r-workday) 50%, transparent 50%),
        var(--r-fill-half-required);
    }

    .free {
      background: var(--r-fill-free);
    }

    /* The box behind a day number with a problem, without the digits. */
    .problem .inner {
      inset: 3px 5px 5px;
      background: var(--r-overdraft);
      box-shadow: 0 0 0 1px var(--r-surface);
    }

    /* A note or required work changed by hand: the cell's corner triangle with 6 px legs, in the text colour. */
    .byHand .inner {
      inset-block: 0 auto;
      inset-inline: 0 auto;
      inline-size: 6px;
      block-size: 6px;
      border-radius: 0;
      border-start-start-radius: 3px;
      background: var(--r-text);
      clip-path: polygon(0 0, 100% 0, 0 100%);
    }

    .byHand:dir(rtl) .inner {
      clip-path: polygon(0 0, 100% 0, 100% 100%);
    }

    /* A calendar's lane: its accent in its line style. */
    .line {
      flex: none;
      inline-size: 1.25rem;
      block-size: 3px;
      background: var(--lane-color);
    }

    .line.dashed {
      background: repeating-linear-gradient(in srgb 90deg, var(--lane-color) 0 7px, transparent 7px 10px);
    }

    .line.dotted {
      background: repeating-linear-gradient(in srgb 90deg, var(--lane-color) 0 3px, transparent 3px 6px);
    }

    /*
     * Forced colours as in the cells: leave in Highlight, mandatory leave striped, the problem box and the lanes in
     * the text colour, the day types' patterns in GrayText on Canvas on a layer behind the inner mark.
     */
    @media (forced-colors: active) {
      .inner,
      .line {
        forced-color-adjust: none;
      }

      .swatch {
        --hatch: repeating-linear-gradient(in srgb 135deg, transparent 0 4px, GrayText 4px 5px);
        --dots: radial-gradient(circle, GrayText 0 1px, transparent 1.5px) 0 0 / 6px 6px;
      }

      .weekend::before,
      .holiday::before,
      .halfRequired::before,
      .free::before {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
        forced-color-adjust: none;
        pointer-events: none;
      }

      .weekend::before {
        background: var(--hatch), Canvas;
      }

      .holiday::before {
        background: var(--dots), Canvas;
      }

      /* The work block in the morning, as the cell draws it. */
      .halfRequired::before {
        background:
          linear-gradient(var(--diagonal), transparent 0%, Canvas 0% 50%, transparent 50%),
          var(--hatch),
          Canvas;
      }

      .free::before {
        background: repeating-linear-gradient(in srgb 45deg, transparent 0 4px, GrayText 4px 5px), var(--hatch), Canvas;
      }

      .leave .inner {
        background: Highlight;
      }

      .mandatory .inner {
        background: repeating-linear-gradient(in srgb 45deg, Highlight 0 4px, Canvas 4px 7px);
      }

      .otherPlan .inner {
        border-color: CanvasText;
      }

      .problem .inner {
        background: CanvasText;
        box-shadow: 0 0 0 1px Canvas;
      }

      .byHand .inner {
        background: CanvasText;
      }

      /* Every line in the text colour, in its own line style. */
      .line {
        --lane-color: CanvasText;
      }
    }
  }
</style>
