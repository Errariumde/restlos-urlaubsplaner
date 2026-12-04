<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Icon from "../controls/Icon.svelte";
  import IconButton from "../controls/IconButton.svelte";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import MoreButton from "../help/MoreButton.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";

  interface Props {
    /** "" without a note: the live region then stays, empty, and takes no space. */
    text: string;
    /** The note's "Mehr dazu": where it leads, and what the note is about. */
    more: { readonly target: HelpTarget; readonly subject: string } | undefined;
    onclose: () => void;
  }

  let { text, more, onclose }: Props = $props();
</script>

<!--
  What the revision record says about the plan (docs/dev/en/reference/file-operations.md, "Revision notes"), or that
  another tab shows it too ("Other-tab note"). The note is the live region's content, so it is there once. The region
  is in place before its first text, and is a div as the hint line's. "Mehr dazu" is outside it, so it isn't part of
  what is announced.
-->
<div class={["revision-note", { shown: text !== "" }]} data-testid="revision-note">
  <div class="region" aria-live="polite" aria-atomic="true">
    {#if text !== ""}<div class="note" role="note"><Icon name="warning" /><p>{text}</p></div>{/if}
  </div>
  {#if text !== ""}
    <div class="buttons">
      {#if more !== undefined}
        <MoreButton target={more.target} subject={more.subject} />
      {/if}
      <IconButton icon="close" label={i18n.t("note.close")} onclick={onclose} />
    </div>
  {/if}
</div>

<style>
  @layer components {
    /* The download note's look; nothing of it without a note. */
    .shown {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: end;
      gap: var(--space-2) var(--space-3);
      padding-block: var(--space-2);
      padding-inline: var(--space-4);
      border-block-end: 1px solid var(--r-border);
      background: var(--r-surface);
    }

    /* The text has the whole width, and the close button goes below it, when both don't fit side by side. */
    .region {
      flex: 1 1 15rem;
      min-inline-size: 0;
    }

    .note {
      display: flex;
      flex-wrap: wrap;
      align-items: start;
      gap: 0 var(--space-2);
    }

    /* The text goes below the icon before its lines get too short for its words. */
    p {
      flex: 1 1 10rem;
      margin: 0;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }

    /* The text wraps; the icon and the buttons keep their size, and the buttons stay together. */
    .note > :global(svg) {
      flex-shrink: 0;
    }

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
