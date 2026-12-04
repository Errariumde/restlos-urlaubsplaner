<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Button from "../../controls/Button.svelte";
  import Checkbox from "../../controls/Checkbox.svelte";
  import Select from "../../controls/Select.svelte";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import type { IcsChoiceExtent } from "../../../engine/file/ics-source.ts";
  import type { IcsGroupView } from "../../worker/protocol.ts";
  import type { IcsListKind, IcsPageState } from "./ics-page.svelte.ts";

  // One list of the iCal import page's groups (docs/dev/en/reference/calendar-sources.md, "iCal import"): "Alle" and
  // "Keine", then a checkbox per group with its lines and, while it is checked and the meaning has one, its extent.

  interface Props {
    ics: IcsPageState;
    kind: IcsListKind;
    groups: readonly IcsGroupView[];
    /** The list has a heading: the read has both kinds of groups. */
    heading: boolean;
    /** The id of the error under the groups, which describes each checkbox while it shows. */
    errorId: string | undefined;
  }

  let { ics, kind, groups, heading, errorId }: Props = $props();

  const uid = $props.id();
  const headingId = `${uid}-heading`;

  /** The group's extents as the page offers them, "Wie exportiert" first for a group of a source's file. */
  function optionsOf(group: IcsGroupView): readonly { value: string; label: string }[] {
    return ics.extentsOf(group).map((extent) => ({
      value: extent,
      label: extent === "exported" ? ics.exportedLabel(group) : i18n.t("sources.ics.extentOption", { extent }),
    }));
  }
</script>

<!-- A group only with its heading: one list has none, and a group without a name says nothing. -->
<div class="list" role={heading ? "group" : undefined} aria-labelledby={heading ? headingId : undefined}>
  {#if heading}
    <h4 id={headingId}>{i18n.t("sources.ics.list", { kind })}</h4>
  {/if}
  <div class="buttons">
    <Button describedby={heading ? headingId : undefined} onclick={() => ics.all(kind)}>{i18n.t("sources.ics.all")}</Button>
    <Button describedby={heading ? headingId : undefined} onclick={() => ics.none(kind)}>{i18n.t("sources.ics.none")}</Button>
  </div>
  <ul>
    {#each groups as group, index (group.name)}
      {@const lines = ics.lines(group)}
      {@const linesId = `${uid}-${String(index)}`}
      <li>
        <Checkbox
          label={group.name === "" ? i18n.t("sources.ics.untitled") : group.name}
          labelId="{linesId}-name"
          checked={ics.checked(group.name)}
          describedby={[...lines.map((_, line) => `${linesId}-${String(line)}`), errorId].filter(Boolean).join(" ")}
          onchange={(checked: boolean) => ics.setChecked(group.name, checked)}
        />
        <div class="lines">
          {#each lines as line, at (at)}
            <p id="{linesId}-{String(at)}">{line}</p>
          {/each}
        </div>
        {#if ics.hasExtent && ics.checked(group.name)}
          <div class="extent">
            <!-- Named after its group too, "Herbstferien Umfang", so each group's select has a name of its own. -->
            <Select
              label={i18n.t("sources.ics.extent")}
              labelledby="{linesId}-name"
              options={optionsOf(group)}
              value={ics.extentOf(group)}
              onchange={(value: string) => ics.setExtent(group.name, value as IcsChoiceExtent)}
            />
          </div>
        {/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  @layer components {
    .list {
      display: grid;
      gap: var(--space-2);
    }

    h4 {
      margin: 0;
      font-size: var(--font-size-2);
    }

    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: grid;
      gap: var(--space-1);
      padding-block: var(--space-2);
      border-block-end: 1px solid var(--r-border);
      overflow-wrap: anywhere;
    }

    /* The lines and the extent sit under the checkbox's label. */
    .lines,
    .extent {
      padding-inline-start: 1.625rem;
    }

    p {
      margin: 0;
      color: var(--r-text-muted);
      font-size: var(--font-size-1);
    }
  }
</style>
