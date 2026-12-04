<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts" module>
  /** Whether a start screen showed before in this page: the first one leaves the focus where the browser puts it. */
  let shownBefore = false;
</script>

<script lang="ts">
  import { tick } from "svelte";
  import Button from "../controls/Button.svelte";
  import { fileCommands } from "../files/commands.svelte.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { app } from "../state/app.svelte.ts";

  let heading = $state<HTMLHeadingElement>();

  // A start screen that comes back after Close takes the focus on its heading: it would otherwise be lost with the
  // main screen. After the update, as on the main screen: a prompt that closes in the same update keeps the page
  // inert until then.
  $effect(() => {
    const target = heading;
    if (!target) return;
    if (shownBefore) void tick().then(() => target.focus());
    shownBefore = true;
  });
</script>

<main class="start stack">
  <hgroup class="stack">
    <h1 bind:this={heading} tabindex="-1">{i18n.t("app.name")}</h1>
    <p>{i18n.t("app.subtitle")}</p>
  </hgroup>
  <!-- One primary button per area: the example, which someone without a file needs first. -->
  <div class="cluster actions">
    <Button onclick={(event: MouseEvent) => fileCommands.openButton(event.currentTarget as HTMLElement)}>{i18n.t("start.openFile")}</Button>
    <Button variant="primary" onclick={() => app.openExample()}>{i18n.t("start.viewExample")}</Button>
  </div>
  {#if app.openFailed}
    <p role="alert">{i18n.t("start.exampleFailed")}</p>
  {/if}
</main>

<style>
  @layer components {
    .start {
      --gap: var(--space-5);
      align-items: center;
      justify-content: center;
      min-block-size: 100dvh;
      padding: var(--space-4);
      text-align: center;
    }

    hgroup {
      --gap: var(--space-1);
    }

    .actions {
      --gap: var(--space-3);
      justify-content: center;
    }

    h1 {
      font-size: var(--font-size-4);
    }

    hgroup p {
      color: var(--r-text-muted);
    }
  }
</style>
