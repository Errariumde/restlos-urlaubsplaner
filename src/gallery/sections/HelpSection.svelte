<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../ui/controls/Button.svelte";
  import Dialog from "../../ui/controls/Dialog.svelte";
  import HelpBar from "../../ui/help/HelpBar.svelte";
  import HelpTopic from "../../ui/help/HelpTopic.svelte";
  import { i18n } from "../../ui/i18n/i18n.svelte.ts";
  import { isMac } from "../../ui/state/platform.ts";
  import { helpSample } from "./help-sample.ts";

  // The help dialog as the app shows it after a topic link: named "Hilfe" as a label, the sample topic with every
  // node kind, and the bar with "Zurück" and "Inhalt". Open from the start, so tests and screenshots see it.
  const topic = $derived(helpSample((key) => i18n.t(key)));
  const mac = isMac();

  let opener = $state<HTMLButtonElement>();
  let open = $state(true);
  let scroller = $state<HTMLDivElement>();

  // The topic's title takes the focus on opening, as in the app, after the dialog's own first focus.
  $effect(() => {
    if (!open || !scroller) return;
    const box = scroller;
    void tick().then(() => box.querySelector<HTMLElement>("[data-help-title]")?.focus({ preventScroll: true }));
  });
</script>

<div>
  <Button bind:element={opener} onclick={() => (open = true)}>{i18n.t("gallery.help.open")}</Button>
</div>

<Dialog {open} {opener} title={i18n.t("help.name")} nameAs="label" scrollCue onescape={() => (open = false)} bind:scroller>
  <!-- The gallery has no other topic: links, "Zurück" and "Inhalt" do nothing here. -->
  <HelpTopic {topic} locale={i18n.locale} {mac} onfollow={() => undefined} />
  {#snippet actions()}
    <HelpBar canBack atContents={false} onback={() => undefined} oncontents={() => undefined} onclose={() => (open = false)} />
  {/snippet}
</Dialog>
