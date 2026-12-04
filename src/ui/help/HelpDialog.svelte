<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The help dialog (docs/dev/en/reference/help.md, "The dialog"): named "Hilfe" as a label, one page at a time,
  // the Contents page, a topic or the About page, and the bar with "Zurück", "Inhalt" and "Schließen". Each page is
  // mounted afresh, so the focus after a step lands on the new page's elements.
  import { tick } from "svelte";
  import AboutPage from "../about/AboutPage.svelte";
  import { aboutData } from "../about/data.ts";
  import Dialog from "../controls/Dialog.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { textLanguage } from "../i18n/locale.ts";
  import { isMac } from "../state/platform.ts";
  import { settings } from "../state/settings.svelte.ts";
  import { takesText } from "../state/text-input.ts";
  import { helpData } from "./data.ts";
  import { helpKeyAction } from "./help-key.ts";
  import { help } from "./help.svelte.ts";
  import HelpBar from "./HelpBar.svelte";
  import HelpContents from "./HelpContents.svelte";
  import HelpTopic from "./HelpTopic.svelte";
  import type { HelpEntry, HelpHistory } from "./history.ts";
  import { topLayer } from "./layers.svelte.ts";
  import type { HelpTopicId } from "./topics.ts";
  import { landingOf, viewOf } from "./view.ts";

  const mac = isMac();

  let scroller = $state<HTMLDivElement>();
  let contentsButton = $state<HTMLButtonElement>();
  let closeButton = $state<HTMLButtonElement>();

  // The language stays while the help is open: the language switch is inert behind it.
  const data = $derived(help.open ? helpData(textLanguage(i18n.locale)) : undefined);
  const about = $derived(help.open ? aboutData() : undefined);
  const view = $derived(viewOf(data, help.history.page, about));

  /** The step "Zurück" made last, with the place to go back to; any other history lands on its page's heading. */
  let backed: { history: HelpHistory; entry: HelpEntry } | undefined;

  /** Where the content was scrolled to, for the way back. */
  const scrollTop = (): number => scroller?.scrollTop ?? 0;

  function follow(target: { topic: HelpTopicId; anchor?: string | undefined }, linkIndex: number): void {
    help.go(help.history.follow({ kind: "topic", topic: target.topic, anchor: target.anchor }, { scrollTop: scrollTop(), linkIndex }));
  }

  function followAbout(linkIndex: number): void {
    help.go(help.history.follow({ kind: "about" }, { scrollTop: scrollTop(), linkIndex }));
  }

  function contents(): void {
    help.go(help.history.follow(help.contentsPage(), { scrollTop: scrollTop(), linkIndex: undefined }));
  }

  function back(): void {
    const step = help.history.back();
    if (!step) return;
    backed = step;
    help.go(step.history);
  }

  /**
   * The focus once the history's page shows (`landingOf`). After "Zurück": the scroll position it had and the link
   * that was followed from it, or "Inhalt" when it left the page. Else the heading at the page's anchor, or its
   * title, scrolled into view. On the missing view: "Schließen", also when a page change leads there.
   */
  function land(history: HelpHistory): void {
    if (!scroller || history !== help.history || !help.open) return;
    const landing = landingOf(view, history, backed);
    if (landing.kind === "close") {
      closeButton?.focus();
      return;
    }
    const title = scroller.querySelector<HTMLElement>("[data-help-title]");
    if (landing.kind === "back") {
      scroller.scrollTop = landing.scrollTop;
      const target = landing.linkIndex === undefined ? contentsButton : scroller.querySelector<HTMLElement>(`[data-help-link="${String(landing.linkIndex)}"]`);
      (target ?? title)?.focus({ preventScroll: true });
      return;
    }
    const anchor = landing.anchor !== undefined ? scroller.querySelector<HTMLElement>(`[data-anchor="${CSS.escape(landing.anchor)}"]`) : null;
    // The title is at the top, under the dialog's name, where the new page already is.
    if (anchor) anchor.scrollIntoView({ block: "start" });
    (anchor ?? title)?.focus({ preventScroll: true });
  }

  /**
   * The key `?` opens the Contents page, or the topic of the top layer (docs/dev/en/reference/help.md, "The key `?`").
   * The opener is the top layer's, a popover's anchor; without one, the focus goes back to the element that had it.
   */
  function onkeydown(event: KeyboardEvent): void {
    const top = topLayer();
    const action = helpKeyAction(event, { single: settings.values.shortcuts, takesText: takesText(event.target), top });
    if (action === undefined) return;
    event.preventDefault();
    if (action === "contents") help.show({}, undefined);
    else help.show(action, top?.opener instanceof HTMLElement ? top.opener : undefined);
  }

  // After the dialog's own effects, which open it and scroll a new page to its top.
  $effect(() => {
    if (!help.open) return;
    const history = help.history;
    void tick().then(() => land(history));
  });
</script>

<svelte:window {onkeydown} />

<Dialog
  open={help.open}
  title={i18n.t("help.name")}
  nameAs="label"
  onescape={() => help.close()}
  opener={help.opener}
  page={help.history}
  scrollCue
  bind:scroller
>
  {#if help.open}
    {#key help.history.page}
      {#if view.kind === "topic"}
        <HelpTopic topic={view.topic} locale={i18n.locale} {mac} onfollow={follow} />
      {:else if view.kind === "contents"}
        <HelpContents data={view.data} continueWith={help.history.page.kind === "contents" ? help.history.page.continueWith : undefined} onfollow={follow} onabout={followAbout} />
      {:else if view.kind === "about"}
        <AboutPage data={view.data} locale={i18n.locale} />
      {:else}
        <p>{i18n.t("help.missing")}</p>
      {/if}
    {/key}
  {/if}
  {#snippet actions()}
    <HelpBar
      canBack={view.kind !== "missing" && help.history.canBack}
      atContents={view.kind === "contents" || view.kind === "missing"}
      onback={back}
      oncontents={contents}
      onclose={() => help.close()}
      bind:contentsButton
      bind:closeButton
    />
  {/snippet}
</Dialog>
