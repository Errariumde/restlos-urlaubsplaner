<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import IconButton from "../controls/IconButton.svelte";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import MoreButton from "../help/MoreButton.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";

  interface Props {
    /** Its close button: the note goes for the rest of the page session. */
    onclose: () => void;
  }

  let { onclose }: Props = $props();

  const help: HelpTarget = { topic: "firefox-saving" };
</script>

<!--
  Where a download went (docs/dev/en/reference/file-operations.md, "Download note"). Not a live region: the hint
  line has already said "Downloaded as …".
-->
<div class="download-note" role="note">
  <p>{i18n.t("save.downloadNote")}</p>
  <div class="buttons">
    <MoreButton target={help} subject={i18n.t("save.downloadNoteSubject")} />
    <IconButton icon="close" label={i18n.t("note.close")} onclick={onclose} />
  </div>
</div>

<style>
  @layer components {
    .download-note {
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

    /* The text wraps; the buttons keep their size and stay together, at the inline end. */
    .buttons {
      display: flex;
      flex-wrap: wrap;
      flex-shrink: 0;
      align-items: center;
      justify-content: end;
      gap: var(--space-2);
      max-inline-size: 100%;
    }
  }
</style>
