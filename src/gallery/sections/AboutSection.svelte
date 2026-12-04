<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick } from "svelte";
  import AboutPage from "../../ui/about/AboutPage.svelte";
  import Button from "../../ui/controls/Button.svelte";
  import Dialog from "../../ui/controls/Dialog.svelte";
  import HelpBar from "../../ui/help/HelpBar.svelte";
  import { i18n } from "../../ui/i18n/i18n.svelte.ts";
  import { aboutSample } from "./about-sample.ts";

  // The help dialog on its About page, as the app shows it after the contents' About link: named "Hilfe" as a label,
  // the page with the sample data, and the bar with "Zurück" and "Inhalt". Open from the start, so tests and
  // screenshots see it.
  const data = aboutSample();

  let opener = $state<HTMLButtonElement>();
  let open = $state(true);
  let scroller = $state<HTMLDivElement>();

  // The page's title takes the focus on opening, as in the app, after the dialog's own first focus.
  $effect(() => {
    if (!open || !scroller) return;
    const box = scroller;
    void tick().then(() => box.querySelector<HTMLElement>("[data-help-title]")?.focus({ preventScroll: true }));
  });
</script>

<div>
  <Button bind:element={opener} onclick={() => (open = true)}>{i18n.t("gallery.about.open")}</Button>
</div>

<Dialog {open} {opener} title={i18n.t("help.name")} nameAs="label" scrollCue onescape={() => (open = false)} bind:scroller>
  <AboutPage {data} locale={i18n.locale} />
  {#snippet actions()}
    <!-- The gallery has no other page: "Zurück" and "Inhalt" do nothing here. -->
    <HelpBar canBack atContents={false} onback={() => undefined} oncontents={() => undefined} onclose={() => (open = false)} />
  {/snippet}
</Dialog>
