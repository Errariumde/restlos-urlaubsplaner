<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../controls/Button.svelte";
  import Icon from "../../controls/Icon.svelte";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { app, type NewWay } from "../../state/app.svelte.ts";
  import { bundledRuleSets } from "./bundled.ts";
  import { waysIn } from "./ways.ts";

  // The ways-in page of New, before any step: the next period (with a plan other than the example on screen, then
  // first), the empty plan, the rule sets from restlos (when the page carries any) and the rule set file, each a
  // button that acts at once, with its hint under its label. With unsaved changes, a note above way 1 offers Save;
  // while its save runs, the ways are disabled, their hints as they are.

  interface Props {
    /** A way's click; the rule set file's opens the picker inside it. */
    onchoose: (way: NewWay) => void;
    /** The way whose button takes the focus, the one the user came back from; else the heading. */
    focusWay: NewWay | undefined;
  }

  let { onchoose, focusWay }: Props = $props();

  const uid = $props.id();

  let heading = $state<HTMLHeadingElement>();
  const buttons: Partial<Record<NewWay, HTMLButtonElement>> = $state({});
  /** New is open. The page stays in the closed dialog, so each opening starts the save's result afresh. */
  const isOpen = $derived(app.newStage !== undefined);
  /** The note's save succeeded: the live region says so. */
  let saved = $derived.by(() => {
    void isOpen;
    return false;
  });
  /** The note's save failed, with the engine's failure. */
  let saveFailed = $derived.by<"failed" | "dead" | undefined>(() => {
    void isOpen;
    return undefined;
  });

  const basis = $derived(app.nextBasis);
  /** The page carries rule sets from restlos; read once, as the page's data block doesn't change. */
  const hasBundled = bundledRuleSets().length > 0;
  const ways = $derived(waysIn({ next: basis !== undefined, bundled: hasBundled }));
  const unsaved = $derived(app.state?.changed === true);
  const labels = $derived<Record<NewWay, string>>({
    next: i18n.t("new.ways.next"),
    empty: i18n.t("new.ways.empty"),
    bundled: i18n.t("new.ways.bundled"),
    ruleSet: i18n.t("new.ways.ruleSet"),
  });
  const hints = $derived<Record<NewWay, string>>({
    next: basis === undefined ? "" : i18n.t("new.ways.nextHint", { name: basis.name }),
    empty: app.newAnswers === undefined ? i18n.t("new.ways.emptyHint") : i18n.t("new.ways.emptyKept"),
    bundled: i18n.t("new.ways.bundledHint"),
    ruleSet: app.newRuleSetAgain ? i18n.t("new.ways.ruleSetAgain") : i18n.t("new.ways.ruleSetHint"),
  });

  /** The element that takes the focus when the page shows: the button of `focusWay`, else the heading. */
  export function target(): HTMLElement | undefined {
    return (focusWay === undefined ? undefined : buttons[focusWay]) ?? heading;
  }

  /** Gives the focus to `target()`. */
  export function focus(): void {
    target()?.focus();
  }

  /**
   * The note's Save, inside its click. A success takes the note away, as the plan has no unsaved changes then, and
   * gives the focus to way 1; a cancel keeps the note and the focus; a failure shows inside the note.
   */
  function save(): void {
    const failures = app.engineErrorCount;
    saved = false;
    saveFailed = undefined;
    void app.save("save").then(async (done) => {
      // A result after the dialog closed belongs to no page any more: the next opening starts afresh.
      if (!isOpen) return;
      if (done) {
        saved = true;
        await tick();
        const first = ways[0];
        if (first !== undefined) buttons[first]?.focus();
      } else if (app.engineError === "dead" || app.engineErrorCount !== failures) saveFailed = app.engineError ?? "failed";
    });
  }
</script>

<form class="ways" onsubmit={(event) => event.preventDefault()}>
  <fieldset>
    <legend>
      <h3 bind:this={heading} tabindex="-1">{i18n.t("new.ways.question")}</h3>
    </legend>
    {#if unsaved}
      <div class="note" role="note">
        <p>{i18n.t("new.unsaved.text", { restored: app.recovery?.promised === true ? "yes" : "no", kind: app.state?.meta.kind === "ruleSet" ? "ruleSet" : "plan" })}</p>
        {#if saveFailed !== undefined}
          <p class="alert" role="alert">
            <Icon name="warning" /><span>{saveFailed === "dead" ? i18n.t("main.engineDead", { copy: app.recovery?.afterDeath ?? "none" }) : i18n.t("main.engineFailed")}</span>
          </p>
        {/if}
        <Button icon="save" onclick={save}>{i18n.t("new.unsaved.save")}</Button>
      </div>
    {/if}
    <ul>
      {#each ways as way (way)}
        <li>
          <button
            bind:this={buttons[way]}
            type="button"
            class="way"
            aria-labelledby="{uid}-{way}-label"
            aria-describedby="{uid}-{way}-hint"
            disabled={app.saving}
            onclick={() => onchoose(way)}
          >
            <span id="{uid}-{way}-label" class="label">{labels[way]}</span>
            <span id="{uid}-{way}-hint" class="hint">{hints[way]}</span>
          </button>
        </li>
      {/each}
    </ul>
  </fieldset>
  <!-- Polite, as `role="status"` is by itself: the focus moves to way 1 at the same time. No `aria-live`: the closed
       dialog keeps this page in the DOM, and the main screen has its own `aria-live` regions.
       Outside the fieldset's grid, so its gap shows only with a text. -->
  <p class="saved" role="status">{saved ? i18n.t("new.unsaved.saved") : ""}</p>
</form>

<style>
  @layer components {
    /* Room above the heading for its focus ring, which the scrolling content box would otherwise cut. */
    .ways {
      padding-block: var(--space-1);
    }

    fieldset {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    legend {
      padding: 0;
      margin-block-end: var(--space-4);
    }

    h3 {
      margin: 0;
      font-size: var(--font-size-3);
    }

    p {
      margin: 0;
    }

    .saved:not(:empty) {
      margin-block-start: var(--space-3);
    }

    .note {
      display: grid;
      justify-items: start;
      gap: var(--space-2);
      padding: var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
    }

    .alert {
      display: flex;
      align-items: start;
      gap: var(--space-1);
      color: var(--r-overdraft);
      font-weight: 600;
    }

    ul {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    /* A way: its label above its hint, the whole box one button. */
    .way {
      display: grid;
      gap: var(--space-1);
      inline-size: 100%;
      padding-block: var(--space-3);
      padding-inline: var(--space-4);
      border: 1px solid var(--r-border-strong);
      border-block-end-color: var(--r-control-edge);
      border-radius: var(--radius-control);
      background: var(--r-surface-raised);
      color: var(--r-text);
      font: inherit;
      text-align: start;
      cursor: pointer;
    }

    .way:hover:not(:disabled) {
      background: var(--r-control-hover);
    }

    .way:active:not(:disabled) {
      border-block-end-color: var(--r-border-strong);
    }

    /* As a disabled control is (docs/dev/en/reference/controls.md, "Buttons"). */
    .way:disabled {
      border-block-end-color: var(--r-border-strong);
      opacity: 0.5;
      cursor: not-allowed;
    }

    .way:focus-visible {
      outline: 2px solid var(--r-focus);
      outline-offset: 2px;
    }

    .label {
      font-weight: 600;
    }

    .hint {
      color: var(--r-text-muted);
      font-size: var(--font-size-1);
    }
  }
</style>
