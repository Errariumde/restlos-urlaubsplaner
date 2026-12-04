<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // One help topic, rendered from its tree with two recursive snippets and no {@html}
  // (docs/dev/en/reference/help.md, "Rendering").
  import { i18n, type Locale } from "../i18n/i18n.svelte.ts";
  import { sideScroll } from "../controls/side-scroll.ts";
  import { shortcutEntry, type ShortcutAction, type ShortcutGroup } from "../state/shortcut-table.ts";
  import HelpKeys from "./HelpKeys.svelte";
  import HelpShortcuts from "./HelpShortcuts.svelte";
  import type { Block, HelpTopic, Inline } from "./tree.ts";
  import type { HelpTopicId } from "./topics.ts";

  type Target = { topic: HelpTopicId; anchor?: string | undefined };
  type Link = Extract<Inline, { kind: "link" }>;

  interface Props {
    topic: HelpTopic;
    locale: Locale;
    mac: boolean;
    /** A topic link was followed: its target, and its index among the links of the page in document order. */
    onfollow: (target: Target, linkIndex: number) => void;
  }

  let { topic, locale, mac, onfollow }: Props = $props();

  const t = (key: string): string => i18n.t(key, undefined, locale);

  /** The page's topic links in document order; a link's index among them names it for the way back. */
  const links = $derived.by(() => {
    const found: Link[] = [];
    const inlines = (nodes: Inline[]): void => {
      for (const node of nodes) {
        if (node.kind === "link") found.push(node);
        if ("children" in node) inlines(node.children);
      }
    };
    const blocks = (nodes: Block[]): void => {
      for (const node of nodes) {
        if (node.kind === "heading" || node.kind === "paragraph") inlines(node.children);
        else if (node.kind === "list") node.items.forEach(blocks);
        else if (node.kind === "table") [...node.head, ...node.rows.flat()].forEach(inlines);
      }
    };
    blocks(topic.body);
    return found;
  });

  function follow(event: MouseEvent, link: Link): void {
    event.preventDefault();
    onfollow({ topic: link.topic as HelpTopicId, anchor: link.anchor }, links.indexOf(link));
  }
</script>

{#snippet inlines(nodes: Inline[])}
  {#each nodes as node, index (index)}
    {#if node.kind === "text"}{node.text}{:else if node.kind === "strong"}<strong>{@render inlines(node.children)}</strong
      >{:else if node.kind === "em"}<em>{@render inlines(node.children)}</em
      >{:else if node.kind === "codeSpan"}<code>{node.text}</code
      >{:else if node.kind === "link"}<a
        href="#{node.topic}"
        data-help-link={links.indexOf(node)}
        onclick={(event) => follow(event, node)}
        onauxclick={(event) => event.preventDefault()}>{@render inlines(node.children)}</a
      >{:else if node.kind === "external"}<a href={node.href} target="_blank" rel="noopener noreferrer"
        >{@render inlines(node.children)}&#32;<span>{t("help.externalNote")}</span></a
      >{:else if node.kind === "ui"}{i18n.t("help.label", { label: node.text }, locale)}{:else if node.kind === "key"}<HelpKeys combo={shortcutEntry(node.action as ShortcutAction).keys[0]!} {locale} {mac} />{/if}
  {/each}
{/snippet}

{#snippet blocks(nodes: Block[], tight: boolean)}
  {#each nodes as node, index (index)}
    {#if node.kind === "heading"}
      {#if node.anchor === undefined}
        <svelte:element this={node.level === 2 ? "h3" : "h4"}>{@render inlines(node.children)}</svelte:element>
      {:else}
        <svelte:element this={node.level === 2 ? "h3" : "h4"} data-anchor={node.anchor} tabindex="-1">{@render inlines(node.children)}</svelte:element>
      {/if}
    {:else if node.kind === "paragraph"}
      {#if tight}{@render inlines(node.children)}{:else}<p>{@render inlines(node.children)}</p>{/if}
    {:else if node.kind === "list"}
      {#if node.ordered}
        <ol start={node.start === 1 ? undefined : node.start}>
          {#each node.items as item, itemIndex (itemIndex)}<li>{@render blocks(item, node.tight)}</li>{/each}
        </ol>
      {:else}
        <ul>
          {#each node.items as item, itemIndex (itemIndex)}<li>{@render blocks(item, node.tight)}</li>{/each}
        </ul>
      {/if}
    {:else if node.kind === "table"}
      <div class="scroll" role="group" aria-label={t("help.table")} use:sideScroll>
        <table>
          <thead>
            <tr>{#each node.head as cell, cellIndex (cellIndex)}<th scope="col">{@render inlines(cell)}</th>{/each}</tr>
          </thead>
          <tbody>
            {#each node.rows as row, rowIndex (rowIndex)}
              <tr>{#each row as cell, cellIndex (cellIndex)}<td>{@render inlines(cell)}</td>{/each}</tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else if node.kind === "code"}
      <div class="scroll" role="group" aria-label={t("help.code")} use:sideScroll><pre><code>{node.text}</code></pre></div>
    {:else if node.kind === "shortcuts"}
      <div class="scroll" role="group" aria-label={t("help.table")} use:sideScroll>
        <HelpShortcuts group={node.group as ShortcutGroup} {locale} {mac} />
      </div>
    {/if}
  {/each}
{/snippet}

<div class="help-topic">
  <h2 tabindex="-1" data-help-title>{topic.title}</h2>
  {@render blocks(topic.body, false)}
</div>

<style>
  @layer components {
    .help-topic {
      line-height: 1.5;

      & h2 {
        margin-block: 0 var(--space-3);
        font-size: var(--font-size-3);
      }

      & h3 {
        margin-block: var(--space-5) var(--space-2);
        font-size: var(--font-size-2);
      }

      & h4 {
        margin-block: var(--space-4) var(--space-2);
        font-size: var(--font-size-2);
        font-weight: 600;
      }

      & p,
      & ul,
      & ol {
        margin-block: 0 var(--space-3);
      }

      & ul,
      & ol {
        padding-inline-start: var(--space-5);
      }

      & :global(code) {
        font-family: ui-monospace, monospace;
        font-size: var(--font-size-1);
      }

      /* The browser sets <kbd> in a monospace font; the keys and their "+" keep the text's font. */
      & :global(kbd) {
        font-family: inherit;
      }

      & :global(kbd kbd) {
        padding-inline: var(--space-1);
        border: 1px solid var(--r-border-strong);
        border-radius: var(--radius-control);
        font-family: inherit;
        font-size: var(--font-size-1);
        white-space: nowrap;
      }
    }

    .scroll {
      max-inline-size: 100%;
      margin-block: 0 var(--space-3);
      overflow-x: auto;
      overscroll-behavior-inline: contain;

      & pre {
        margin: 0;
        padding: var(--space-2) var(--space-3);
        background: var(--r-surface-sunken);
        border-radius: var(--radius-control);
      }

      & :global(table) {
        border-collapse: collapse;
      }

      & :global(th),
      & :global(td) {
        padding: var(--space-1) var(--space-2);
        border: 1px solid var(--r-border);
        text-align: start;
        vertical-align: top;
      }
    }
  }
</style>
