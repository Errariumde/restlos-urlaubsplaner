<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import type { Severity } from "../../engine/file/severity.ts";
  import Button from "../controls/Button.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import { HeldKey } from "../controls/held-key.ts";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import MoreButton from "../help/MoreButton.svelte";
  import type { HelpAnchor } from "../help/topics.ts";
  import { formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { whenText } from "../recovery/when.ts";
  import { app } from "../state/app.svelte.ts";
  import type { OpenList } from "../worker/protocol.ts";
  import { fileCommands } from "./commands.svelte.ts";
  import { entrySentence, refusalSentence, subjectText } from "./entries.ts";
  import { baseName } from "./names.ts";
  import { restorable, ruleSetOffer } from "./opening.ts";

  // The open dialog (docs/dev/en/reference/file-operations.md): reading, checking, then the list or the refusal, and
  // within a New run the page that says a plan file is no rule set. A recovery copy opens in the same steps.
  // A page of its own offers a copy of the file's plan.

  /** The groups of the list, in the order the worker sorts its entries. */
  const SEVERITIES: readonly Severity[] = ["error", "warning", "info"];

  const uid = $props.id();

  const stage = $derived(app.opening);
  const words = $derived({ t: (key: string, args?: Record<string, string | number>) => i18n.t(key, args), locale: i18n.locale });
  /** A plan with an Error: the choice is Cancel or "Open without these parts". */
  const withErrors = $derived(stage?.step === "list" && stage.kind === "plan" && stage.list.counts.error > 0);
  /**
   * A rule set's list: the choice is Cancel, editing it and, primary, a plan from it; within a New run Cancel or a plan.
   * With an Error, both leave its parts out, and Cancel takes the focus, as for a plan with an Error.
   */
  const offered = $derived(ruleSetOffer(stage, app.newRun !== undefined));
  const ruleSet = $derived(offered !== undefined);
  const ruleSetErrors = $derived(offered?.errors === true);

  const title = $derived.by(() => {
    if (stage?.copy === undefined) return i18n.t("open.title", { hasName: stage?.name ? "yes" : "no", name: stage?.name ?? "" });
    return i18n.t("restore.open.title", { name: stage.name === "" ? i18n.t("restore.noName") : stage.name });
  });

  /** The help at the step that shows: the page for a copy, a refusal, or the open. */
  const helpAnchor = $derived<HelpAnchor<"files">>(stage?.step === "copy" ? "recovery-copy" : stage?.step === "refused" ? "refusals" : "open");
  const help = $derived<HelpTarget>({ topic: "files", anchor: helpAnchor });
  const REFUSALS_HELP: HelpTarget = { topic: "files", anchor: "refusals" satisfies HelpAnchor<"files"> };
  /** The refusals whose way on the help says: a newer version of restlos, and the settings' import. */
  const moreAbout = $derived(stage?.step === "refused" && (stage.refusal.code === "newerSchema" || stage.refusal.code === "settingsFile"));

  /** The page that offers a copy. */
  const offer = $derived(stage?.step === "copy" ? stage : undefined);
  const canRestore = $derived(offer !== undefined && restorable(offer));
  const isDownload = $derived(offer?.row.kind === "downloaded");
  /** The copy is the main choice: it holds changes. */
  const restoreFirst = $derived(canRestore && !isDownload);
  const offerArgs = $derived({
    kind: isDownload ? "downloaded" : "changed",
    base: formatNumber(offer?.base ?? 0, i18n.locale),
    own: formatNumber(offer?.own ?? 0, i18n.locale),
    when: whenText(offer?.row.time, words.t, i18n.locale),
  });
  const offerIds = $derived(offer?.state === "unavailable" ? `${uid}-problem ${uid}-offer` : `${uid}-offer`);

  let fileButton = $state<HTMLButtonElement>();
  let restoreButton = $state<HTMLButtonElement>();

  $effect(() => {
    if (offer !== undefined) (offer.state === "offered" && restoreFirst ? restoreButton : fileButton)?.focus();
  });

  /** Cancel while a copy is read and checked that the page offered: the page's buttons went. */
  let cancelButton = $state<HTMLButtonElement>();
  const overPage = $derived(stage?.copy === "page");

  $effect(() => {
    if (overPage) cancelButton?.focus();
  });

  /** A key held from a press that changed the page. */
  const held = new HeldKey();

  function accept(): void {
    held.hold();
    app.acceptOpen();
  }

  /** A button of the page that offers a copy; the second click of a double click belongs to the page before. */
  function choose(event: MouseEvent, run: () => void): void {
    if (event.detail > 1) return;
    held.hold();
    run();
  }

  /** The first button of the list or the refusal. */
  let first = $state<HTMLButtonElement>();

  // The dialog focuses its first button when it opens. The list and the refusal replace the buttons of reading
  // and checking, so their first button takes the focus again.
  $effect(() => {
    first?.focus();
  });

  /**
   * Escape: Cancel while the file opens, on the page that offers a copy and where Cancel is a choice, Zurück on a plan
   * file within a New run, else OK. Cancel and Zurück go back to the ways-in page within a New run.
   */
  function escape(): void {
    if (stage === undefined) return;
    if (stage.step === "reading" || stage.step === "checking" || stage.step === "copy" || withErrors || ruleSet) app.cancelOpen();
    else app.acceptOpen();
  }
</script>

<!-- A press may lead to the next page, whose button has the focus then. -->
<svelte:window onkeydowncapture={(event: KeyboardEvent) => held.keydown(event)} onkeyupcapture={(event: KeyboardEvent) => held.keyup(event)} onblur={() => held.blur()} />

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
  {title}
  onescape={escape}
  stays
  {help}
  page={stage?.step}
  pageCounts={false}
>
  {#if stage?.step === "reading"}
    <progress aria-label={i18n.t("open.progress")}></progress>
    <p>{stage.copy === undefined ? i18n.t("open.reading") : i18n.t("restore.open.reading")}</p>
  {:else if stage?.step === "checking"}
    <progress aria-label={i18n.t("open.progress")} value={stage.done} max={Math.max(stage.total, 1)}></progress>
    <p>{i18n.t("open.checking", { current: formatNumber(Math.min(stage.done + 1, stage.total), i18n.locale), total: formatNumber(stage.total, i18n.locale) })}</p>
  {:else if stage?.step === "list"}
    {@render listing(stage.list)}
    {#if withErrors}
      <p>{stage.copy === undefined ? i18n.t("open.withoutNote") : i18n.t("restore.open.withoutNote")}</p>
    {/if}
    {#if ruleSet}
      <p>{i18n.t("open.ruleSet", { errors: ruleSetErrors ? "yes" : "no", edit: offered?.edit === true ? "yes" : "no" })}</p>
    {/if}
  {:else if offer !== undefined}
    {#if offer.state === "gone"}
      <p id="{uid}-offer">{i18n.t("restore.gone")}</p>
    {:else}
      {#if offer.state === "unavailable"}
        <p id="{uid}-problem">{i18n.t("restore.unavailable")}</p>
      {/if}
      <p id="{uid}-offer">{i18n.t("restore.page.text", offerArgs)}</p>
      {#if isDownload && offer.base === offer.own}
        <p>{i18n.t("restore.page.same")}</p>
      {/if}
      {#if offer.row.name !== "" && offer.row.name !== baseName(offer.name)}
        <p>{i18n.t("restore.page.name", { name: offer.row.name })}</p>
      {/if}
      <p>{i18n.t("restore.page.kept", { more: offer.more })}</p>
    {/if}
  {:else if stage?.step === "notRuleSet"}
    <!-- The text names the open button of the screen behind the dialog. -->
    <p>{i18n.t("open.notRuleSet", { screen: app.screen })}</p>
  {:else if stage?.step === "refused"}
    {#if stage.copy !== undefined}
      <p>{i18n.t("restore.open.refused", { place: stage.copy })}</p>
    {/if}
    <p>{refusalSentence(stage.refusal, words.t)}</p>
    {#if moreAbout}
      <!-- On a row of its own after the sentence; the help opens over this dialog. -->
      <div class="more"><MoreButton target={REFUSALS_HELP} subject={i18n.t("open.refusalSubject")} /></div>
    {/if}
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
      <Button bind:element={cancelButton} onclick={() => app.cancelOpen()}>{i18n.t("open.cancel")}</Button>
    {:else if withErrors}
      <Button bind:element={first} onclick={() => app.cancelOpen()}>{i18n.t("open.cancel")}</Button>
      <Button variant="primary" onclick={accept}>{stage?.copy === undefined ? i18n.t("open.openWithout") : i18n.t("restore.open.without")}</Button>
    {:else if ruleSetErrors}
      <Button bind:element={first} onclick={() => app.cancelOpen()}>{i18n.t("open.cancel")}</Button>
      {#if offered?.edit === true}
        <Button ariaDisabled={app.editingRuleSet} onclick={() => app.editRuleSet()}>{i18n.t("open.editWithout")}</Button>
      {/if}
      <Button variant="primary" ariaDisabled={app.editingRuleSet} onclick={() => app.acceptOpen()}>{i18n.t("open.createWithout")}</Button>
    {:else if ruleSet}
      <Button onclick={() => app.cancelOpen()}>{i18n.t("open.cancel")}</Button>
      {#if offered?.edit === true}
        <Button ariaDisabled={app.editingRuleSet} onclick={() => app.editRuleSet()}>{i18n.t("open.editRuleSet")}</Button>
      {/if}
      <Button bind:element={first} variant="primary" ariaDisabled={app.editingRuleSet} onclick={() => app.acceptOpen()}>{i18n.t("open.createPlan")}</Button>
    {:else if offer !== undefined}
      <Button describedby={offerIds} onclick={(event: MouseEvent) => choose(event, () => app.cancelOpen())}>{i18n.t("open.cancel")}</Button>
      <Button bind:element={fileButton} variant={restoreFirst ? "default" : "primary"} describedby={offerIds} onclick={(event: MouseEvent) => choose(event, () => app.acceptOpen())}><span class="long">{i18n.t("restore.page.file")}</span></Button>
      {#if canRestore}
        <Button bind:element={restoreButton} variant={restoreFirst ? "primary" : "default"} describedby={offerIds} onclick={(event: MouseEvent) => choose(event, () => void app.restoreOffered())}><span class="long">{i18n.t("restore.page.restore", { kind: offerArgs.kind })}</span></Button>
      {/if}
    {:else if stage?.step === "notRuleSet"}
      <!-- Zurück returns to the ways-in page; "Andere Datei wählen…" opens the picker inside its click. -->
      <Button onclick={() => app.acceptOpen()}>{i18n.t("open.back")}</Button>
      <Button bind:element={first} variant="primary" onclick={() => fileCommands.pickAgain()}>{i18n.t("open.pickAgain")}</Button>
    {:else if stage !== undefined}
      <Button bind:element={first} variant="primary" onclick={accept}>{i18n.t("open.ok")}</Button>
    {/if}
  {/snippet}
</Dialog>

<style>
  @layer components {
    progress {
      inline-size: 100%;
    }

    .more {
      display: flex;
    }

    /* Long words and names wrap rather than widening the dialog, at any text size. */
    p {
      margin: 0;
      overflow-wrap: anywhere;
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

    /* With large text a long label wraps inside its button. */
    .long {
      white-space: normal;
      overflow-wrap: anywhere;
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
