<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import type { RowKey } from "../../../engine/file/rule-set-diff.ts";
  import Button from "../../controls/Button.svelte";
  import Checkbox from "../../controls/Checkbox.svelte";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { rowText, type RowWords } from "./row-text.ts";
  import type { RowGroup } from "./update-rules.svelte.ts";

  // One group of the dialog "Regeln aktualisieren" (docs/dev/en/reference/rule-sets.md, "The dialog of the update"):
  // its level-3 heading, "Alle" and "Keine" where the group has them, and one checkbox per row, described by the
  // lines that say what differs and by its hint.

  interface Props {
    group: RowGroup;
    words: RowWords;
    isChosen: (key: RowKey) => boolean;
    ontoggle: (key: RowKey, on: boolean) => void;
    /** "Alle" (true) and "Keine" (false). */
    onall: (on: boolean) => void;
  }

  let { group, words, isChosen, ontoggle, onall }: Props = $props();

  const uid = $props.id();
  const headingId = `${uid}-heading`;
</script>

<div class="group" role="group" aria-labelledby={headingId}>
  <h3 id={headingId}>{i18n.t("updateRules.group", { group: group.group })}</h3>
  {#if group.bulk}
    <div class="buttons">
      <Button describedby={headingId} onclick={() => onall(true)}>{i18n.t("updateRules.all")}</Button>
      <Button describedby={headingId} onclick={() => onall(false)}>{i18n.t("updateRules.none")}</Button>
    </div>
  {/if}
  <ul>
    {#each group.rows as row, index (row.key)}
      {@const text = rowText(row, words)}
      {@const linesId = text.lines.length > 0 ? `${uid}-${String(index)}-lines` : undefined}
      {@const hintId = text.hint === undefined ? undefined : `${uid}-${String(index)}-hint`}
      <li>
        <Checkbox
          label={text.label}
          checked={isChosen(row.key)}
          describedby={[linesId, hintId].filter((id) => id !== undefined).join(" ") || undefined}
          onchange={(on: boolean) => ontoggle(row.key, on)}
        />
        {#if linesId !== undefined}
          <div id={linesId} class="lines">
            {#each text.lines as line, lineIndex (lineIndex)}
              <p>{line}</p>
            {/each}
          </div>
        {/if}
        {#if hintId !== undefined}
          <p id={hintId} class="field-hint">{text.hint}</p>
        {/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  @layer components {
    .group {
      display: grid;
      gap: var(--space-2);
      margin-block-start: var(--space-4);
    }

    h3 {
      margin: 0;
      font-size: var(--font-size-3);
    }

    p {
      margin: 0;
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
      padding-block: var(--space-1) var(--space-2);
      border-block-end: 1px solid var(--r-border);
      overflow-wrap: anywhere;
    }

    /* The lines and the hint stand under the label's text, past the box. */
    .lines,
    .field-hint {
      padding-inline-start: calc(1.125rem + var(--space-2));
    }

    .lines {
      color: var(--r-text-muted);
    }
  }
</style>
