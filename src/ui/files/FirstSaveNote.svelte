<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Button from "../controls/Button.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { app } from "../state/app.svelte.ts";

  interface Props {
    /**
     * Its "Speichern…" button: runs Save inside the click, which for a plan never saved is Save as. It gets the
     * button, as the opener of what the save shows.
     */
    onsave: (opener: HTMLElement) => void;
  }

  let { onsave }: Props = $props();
</script>

<!--
  A new plan that was never saved (docs/dev/en/reference/file-operations.md, "First-save note"). No close button: it
  states a fact that holds until the first save. Not a live region: the status line says the same, and the hint line
  says the save.
-->
<div class="first-save-note" role="note">
  <p>{i18n.t("save.firstSaveNote", { copy: app.recovery?.keepsCopies === true ? "yes" : "no" })}</p>
  <Button icon="save" onclick={(event: MouseEvent) => onsave(event.currentTarget as HTMLElement)}>{i18n.t("save.firstSave")}</Button>
</div>

<style>
  @layer components {
    .first-save-note {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2) var(--space-3);
      padding-block: var(--space-2);
      padding-inline: var(--space-4);
      border-block-end: 1px solid var(--r-border);
      background: var(--r-surface);
    }

    p {
      flex: 1 1 15rem;
      min-inline-size: 0;
    }

    /* The text wraps; the button keeps its size. */
    .first-save-note > :global(button) {
      flex-shrink: 0;
    }
  }
</style>
