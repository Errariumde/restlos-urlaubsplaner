<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Icon from "../controls/Icon.svelte";
  import Segmented from "../controls/Segmented.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";

  // The language switch of the toolbar, the start screen, the New dialog and the settings dialog: a press changes the
  // UI language at once.

  interface Props {
    /** Show the visible label "Sprache / Language" with the `languages` icon before the switch, which names it. */
    labelled?: boolean;
    /** Takes the choice in place of `i18n.choose`. */
    onchange?: (language: "de" | "en") => void;
  }

  let { labelled = false, onchange = (language) => i18n.choose(language) }: Props = $props();

  const uid = $props.id();

  const LANGUAGES = ["de", "en"] as const;

  const options = $derived([
    { value: "de", label: i18n.t("toolbar.language.de") },
    { value: "en", label: i18n.t("toolbar.language.en") },
  ]);

  function setLanguage(value: string): void {
    const language = LANGUAGES.find((candidate) => candidate === value);
    if (language) onchange(language);
  }
</script>

{#if labelled}
  <div class="labelled">
    <span class="label">
      <Icon name="languages" />
      <span id="{uid}-label">{i18n.t("language.label")}</span>
    </span>
    <Segmented labelledby="{uid}-label" {options} value={i18n.locale === "de" ? "de" : "en"} onchange={setLanguage} />
  </div>
{:else}
  <Segmented label={i18n.t("toolbar.language")} {options} value={i18n.locale === "de" ? "de" : "en"} onchange={setLanguage} />
{/if}

<style>
  @layer components {
    .labelled {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
    }

    .label {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
    }
  }
</style>
