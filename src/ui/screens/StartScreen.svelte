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
  import LanguageSwitch from "./LanguageSwitch.svelte";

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
  <!-- The language is chosen before anything else is read: at the top, at the inline end. -->
  <div class="language">
    <LanguageSwitch labelled={true} />
  </div>
  <div class="content stack">
    <hgroup class="stack">
      <h1 bind:this={heading} tabindex="-1">{i18n.t("app.name")}</h1>
      <p>{i18n.t("app.subtitle")}</p>
    </hgroup>
    <!-- One primary button per area: New, which someone without a file needs first. -->
    <div class="stack ways">
      <div class="cluster actions">
        <Button variant="primary" onclick={(event: MouseEvent) => fileCommands.newPlan(event.currentTarget as HTMLElement)}>{i18n.t("start.newPlan")}</Button>
        <Button onclick={(event: MouseEvent) => fileCommands.openButton(event.currentTarget as HTMLElement)}>{i18n.t("start.openFile")}</Button>
        <Button onclick={() => app.openExample()}>{i18n.t("start.viewExample")}</Button>
      </div>
      <p class="hint">{i18n.t("start.openHint")}</p>
    </div>
    {#if app.openFailed}
      <p role="alert">{i18n.t("start.exampleFailed")}</p>
    {/if}
  </div>
</main>

<style>
  @layer components {
    .start {
      min-block-size: 100dvh;
      padding: var(--space-4);
    }

    .language {
      align-self: flex-end;
    }

    .content {
      --gap: var(--space-5);
      flex: 1;
      align-items: center;
      justify-content: center;
      text-align: center;
    }

    hgroup {
      --gap: var(--space-1);
    }

    .ways {
      --gap: var(--space-2);
      align-items: center;
    }

    .actions {
      --gap: var(--space-3);
      justify-content: center;
    }

    h1 {
      font-size: var(--font-size-4);
    }

    hgroup p,
    .hint {
      color: var(--r-text-muted);
    }
  }
</style>
