<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import type { Severity } from "../../engine/file/severity.ts";
  import Button from "../controls/Button.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import { formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { app } from "../state/app.svelte.ts";
  import type { OpenList } from "../worker/protocol.ts";
  import { fileCommands } from "./commands.svelte.ts";
  import { entrySentence, refusalSentence, subjectText } from "./entries.ts";

  // The open dialog (docs/dev/en/reference/file-operations.md): reading, checking, then the list or the refusal, and
  // within a New run the page that says a plan file is no rule set.

  /** The groups of the list, in the order the worker sorts its entries. */
  const SEVERITIES: readonly Severity[] = ["error", "warning", "info"];

  const stage = $derived(app.opening);
  const words = $derived({ t: (key: string, args?: Record<string, string | number>) => i18n.t(key, args), locale: i18n.locale });
  /** A plan with an Error: the choice is Cancel or "Open without these parts". */
  const withErrors = $derived(stage?.step === "list" && stage.kind === "plan" && stage.list.counts.error > 0);
  /** A rule set's list: the choice is Cancel or a plan from it. */
  const ruleSet = $derived(stage?.step === "list" && stage.kind === "ruleSet");
  /** A rule set with an Error: Cancel takes the focus, as for a plan with an Error. */
  const ruleSetErrors = $derived(stage?.step === "list" && stage.kind === "ruleSet" && stage.list.counts.error > 0);

  /** The first button of the list or the refusal. */
  let first = $state<HTMLButtonElement>();

  // The dialog focuses its first button when it opens. The list and the refusal replace the buttons of reading
  // and checking, so their first button takes the focus again.
  $effect(() => {
    first?.focus();
  });

  /**
   * Escape: Cancel while the file opens and where Cancel is a choice, Zurück on a plan file within a New run, else
   * OK. Cancel and Zurück go back to the ways-in page within a New run.
   */
  function escape(): void {
    if (stage === undefined) return;
    if (stage.step === "reading" || stage.step === "checking" || withErrors || ruleSet) app.cancelOpen();
    else app.acceptOpen();
  }
</script>

{#snippet listing(list: OpenList)}
  {#each SEVERITIES as severity (severity)}
    {@const entries = list.entries.filter((entry) => entry.severity === severity)}
    {#if entries.length > 0}
      <section class="group">
        <h3>{i18n.t("open.group", { severity, count: formatNumber(list.counts[severity], i18n.locale) })}</h3>
        <ul>
          {#each entries as entry, index (index)}
            {@const subject = "subject" in entry ? subjectText(entry.subject, words) : undefined}
            <li>
              <p>{entrySentence(entry, words)}</p>
              {#if subject !== undefined}
                <p>{subject}</p>
              {/if}
              {#if entry.path !== ""}
                <p class="path">{i18n.t("open.path")} <code>{entry.path}</code></p>
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  {/each}
  {#if list.total > list.entries.length}
    {@const more = list.total - list.entries.length}
    <p>{i18n.t("open.more", { count: more, number: formatNumber(more, i18n.locale) })}</p>
  {/if}
{/snippet}

<Dialog
  open={stage !== undefined}
  title={i18n.t("open.title", { hasName: stage?.name ? "yes" : "no", name: stage?.name ?? "" })}
  onescape={escape}
>
  {#if stage?.step === "reading"}
    <progress aria-label={i18n.t("open.progress")}></progress>
    <p>{i18n.t("open.reading")}</p>
  {:else if stage?.step === "checking"}
    <progress aria-label={i18n.t("open.progress")} value={stage.done} max={Math.max(stage.total, 1)}></progress>
    <p>{i18n.t("open.checking", { current: formatNumber(Math.min(stage.done + 1, stage.total), i18n.locale), total: formatNumber(stage.total, i18n.locale) })}</p>
  {:else if stage?.step === "list"}
    {@render listing(stage.list)}
    {#if withErrors}
      <p>{i18n.t("open.withoutNote")}</p>
    {/if}
    {#if ruleSet}
      <p>{i18n.t("open.ruleSet", { errors: ruleSetErrors ? "yes" : "no" })}</p>
    {/if}
  {:else if stage?.step === "notRuleSet"}
    <!-- The text names the open button of the screen behind the dialog. -->
    <p>{i18n.t("open.notRuleSet", { screen: app.screen })}</p>
  {:else if stage?.step === "refused"}
    <p>{refusalSentence(stage.refusal, words.t)}</p>
    {#if "list" in stage.refusal && stage.refusal.list !== undefined}
      {@render listing(stage.refusal.list)}
    {/if}
  {/if}
  {#snippet actions()}
    {#if stage?.step === "reading" || stage?.step === "checking"}
      {#if stage.step === "checking"}
        <Button onclick={() => app.skipCheck()}>{i18n.t("open.skip")}</Button>
      {/if}
      <!-- The same button in both steps, so the focus stays on it when checking starts. -->
      <Button onclick={() => app.cancelOpen()}>{i18n.t("open.cancel")}</Button>
    {:else if withErrors}
      <Button bind:element={first} onclick={() => app.cancelOpen()}>{i18n.t("open.cancel")}</Button>
      <Button variant="primary" onclick={() => app.acceptOpen()}>{i18n.t("open.openWithout")}</Button>
    {:else if ruleSetErrors}
      <Button bind:element={first} onclick={() => app.cancelOpen()}>{i18n.t("open.cancel")}</Button>
      <Button variant="primary" onclick={() => app.acceptOpen()}>{i18n.t("open.createWithout")}</Button>
    {:else if ruleSet}
      <Button onclick={() => app.cancelOpen()}>{i18n.t("open.cancel")}</Button>
      <Button bind:element={first} variant="primary" onclick={() => app.acceptOpen()}>{i18n.t("open.createPlan")}</Button>
    {:else if stage?.step === "notRuleSet"}
      <!-- Zurück returns to the ways-in page; "Andere Datei wählen…" opens the picker inside its click. -->
      <Button onclick={() => app.acceptOpen()}>{i18n.t("open.back")}</Button>
      <Button bind:element={first} variant="primary" onclick={() => fileCommands.pickAgain()}>{i18n.t("open.pickAgain")}</Button>
    {:else if stage !== undefined}
      <Button bind:element={first} variant="primary" onclick={() => app.acceptOpen()}>{i18n.t("open.ok")}</Button>
    {/if}
  {/snippet}
</Dialog>

<style>
  @layer components {
    progress {
      inline-size: 100%;
    }

    p {
      margin: 0;
    }

    .group {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    h3 {
      margin: 0;
      font-size: var(--font-size-2);
    }

    ul {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
      margin: 0;
      padding-inline-start: var(--space-4);
    }

    li {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    .path {
      color: var(--r-text-muted);
      font-size: var(--font-size-1);
    }

    /* A path has no spaces; it wraps anywhere rather than widening the dialog. */
    code {
      overflow-wrap: anywhere;
    }
  }
</style>
