<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The help's Contents page (docs/dev/en/reference/help.md, "The dialog"): "Weiterlesen" for the topic given,
  // then the topics of each quadrant that has any, in the order of the help data, and last the link to the About page.
  import { i18n } from "../i18n/i18n.svelte.ts";
  import type { HelpTopicId } from "./topics.ts";
  import type { HelpData, HelpTopic as Topic, Quadrant } from "./tree.ts";

  interface Props {
    data: HelpData;
    /**
     * The topic "Weiterlesen" links to, or none: the last topic read when this Contents page was shown, frozen in
     * the page (`continueWith` of its history entry), so that "Zurück" brings back the same links.
     */
    continueWith: HelpTopicId | undefined;
    /** A topic link was followed, as HelpTopic.svelte calls it: its target, and its index among the page's links. */
    onfollow: (target: { topic: HelpTopicId; anchor?: string | undefined }, linkIndex: number) => void;
    /** The link to the About page was followed, with its index among the page's links. */
    onabout: (linkIndex: number) => void;
  }

  let { data, continueWith, onfollow, onabout }: Props = $props();

  /** The quadrants in the order of the page, each with its heading. */
  const QUADRANTS: readonly { quadrant: Quadrant; heading: () => string }[] = [
    { quadrant: "tutorials", heading: () => i18n.t("help.quadrant.tutorials") },
    { quadrant: "howto", heading: () => i18n.t("help.quadrant.howto") },
    { quadrant: "reference", heading: () => i18n.t("help.quadrant.reference") },
    { quadrant: "explanation", heading: () => i18n.t("help.quadrant.explanation") },
  ];

  const topicOf = (id: string): Topic | undefined => (Object.hasOwn(data.topics, id) ? data.topics[id] : undefined);

  const continued = $derived(continueWith === undefined ? undefined : topicOf(continueWith));

  /** The quadrants with at least one topic, each with its topics in the order of the data and their links' indices. */
  const groups = $derived.by(() => {
    let index = continued ? 1 : 0;
    const ordered = data.order.map(topicOf).filter((topic) => topic !== undefined);
    return QUADRANTS.map(({ quadrant, heading }) => ({
      quadrant,
      heading,
      topics: ordered.filter((topic) => topic.quadrant === quadrant).map((topic) => ({ topic, index: index++ })),
    })).filter((group) => group.topics.length > 0);
  });

  /** The About link's index: after the topics' links. */
  const aboutIndex = $derived((continued ? 1 : 0) + groups.reduce((count, group) => count + group.topics.length, 0));

  function about(event: MouseEvent): void {
    event.preventDefault();
    onabout(aboutIndex);
  }

  function follow(event: MouseEvent, topic: Topic, index: number): void {
    event.preventDefault();
    onfollow({ topic: topic.id as HelpTopicId }, index);
  }
</script>

{#snippet link(topic: Topic, index: number, text: string)}
  <a href="#{topic.id}" data-help-link={index} onclick={(event) => follow(event, topic, index)} onauxclick={(event) => event.preventDefault()}>{text}</a>
{/snippet}

<div class="help-contents">
  <h2 tabindex="-1" data-help-title>{i18n.t("help.contents")}</h2>
  {#if continued}
    <p>{@render link(continued, 0, i18n.t("help.continue", { title: continued.title }))}</p>
  {/if}
  {#each groups as group (group.quadrant)}
    <h3>{group.heading()}</h3>
    <ul>
      {#each group.topics as { topic, index } (topic.id)}
        <li>{@render link(topic, index, topic.title)}</li>
      {/each}
    </ul>
  {/each}
  <h3>{i18n.t("about.title")}</h3>
  <ul>
    <li><a href="#about" data-help-link={aboutIndex} onclick={about} onauxclick={(event) => event.preventDefault()}>{i18n.t("about.link")}</a></li>
  </ul>
</div>

<style>
  @layer components {
    .help-contents {
      line-height: 1.5;

      & h2 {
        margin-block: 0 var(--space-3);
        font-size: var(--font-size-3);
      }

      & h3 {
        margin-block: var(--space-5) var(--space-2);
        font-size: var(--font-size-2);
      }

      & p,
      & ul {
        margin-block: 0 var(--space-3);
      }

      & ul {
        padding-inline-start: var(--space-5);
      }
    }
  }
</style>
