<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The engine's failure (`app.engineError`) in a line with the role `alert` (docs/dev/en/reference/accessibility.md,
  // "Live regions"): on the main screen in the sticky region, and in each bottom sheet, which makes the page inert.
  // Each failure inserts the line again, so a second failure with the same text is announced too.
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { app } from "../state/app.svelte.ts";

  interface Props {
    /** On a band of its own, as on the main screen; in a sheet it is a line of text. */
    band?: boolean;
    /** The line's height in px while it shows. */
    size?: number;
  }

  let { band = false, size = $bindable(0) }: Props = $props();
</script>

{#if app.engineError}
  {#key app.engineErrorCount}
    <p class={["engine-error", { band }]} role="alert" bind:offsetHeight={size}>
      {app.engineError === "dead" ? i18n.t("main.engineDead", { copy: app.recovery?.afterDeath ?? "none" }) : i18n.t("main.engineFailed")}
    </p>
  {/key}
{/if}

<style>
  @layer components {
    .engine-error {
      color: var(--r-overdraft);
      font-weight: 600;
    }

    .engine-error:not(.band) {
      margin-block-start: var(--space-3);
    }

    .band {
      padding: var(--space-2) var(--space-4);
      border-block-end: 1px solid var(--r-border);
      background: var(--r-surface);
    }
  }
</style>
