<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import IconButton from "../controls/IconButton.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";

  interface Props {
    /** Its close button: the note goes for the rest of the page session. */
    onclose: () => void;
  }

  let { onclose }: Props = $props();
</script>

<!--
  Where a download went (docs/dev/en/reference/file-operations.md, "Download note"). Not a live region: the hint
  line has already said "Downloaded as …".
-->
<div class="download-note" role="note">
  <p>{i18n.t("save.downloadNote")}</p>
  <IconButton icon="close" label={i18n.t("save.downloadNoteClose")} onclick={onclose} />
</div>

<style>
  @layer components {
    .download-note {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
      padding-block: var(--space-2);
      padding-inline: var(--space-4);
      border-block-end: 1px solid var(--r-border);
      background: var(--r-surface);
    }

    p {
      min-inline-size: 0;
    }

    /* The text wraps; the close button keeps its size. */
    .download-note > :global(button) {
      flex-shrink: 0;
    }
  }
</style>
