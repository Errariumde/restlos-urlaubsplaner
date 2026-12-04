<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { i18n } from "../ui/i18n/i18n.svelte.ts";
  import type { Scheme } from "../ui/state/schemes.ts";
  import { allCombinations, SECTIONS, searchFor, type Combination, type Mode, type SectionId } from "./params.ts";
  import AboutSection from "./sections/AboutSection.svelte";
  import AllowanceSection from "./sections/AllowanceSection.svelte";
  import ControlsSection from "./sections/ControlsSection.svelte";
  import DayCellSection from "./sections/DayCellSection.svelte";
  import DayDetailSection from "./sections/DayDetailSection.svelte";
  import DialogScrollSection from "./sections/DialogScrollSection.svelte";
  import DialogSection from "./sections/DialogSection.svelte";
  import FormSection from "./sections/FormSection.svelte";
  import FileStatusSection from "./sections/FileStatusSection.svelte";
  import HelpSection from "./sections/HelpSection.svelte";
  import MainColumnsSection from "./sections/MainColumnsSection.svelte";
  import MainTilesSection from "./sections/MainTilesSection.svelte";
  import SelectionBarSection from "./sections/SelectionBarSection.svelte";
  import PopoverSection from "./sections/PopoverSection.svelte";
  import SheetSection from "./sections/SheetSection.svelte";
  import ToolbarSection from "./sections/ToolbarSection.svelte";

  /** One section in one locale, mode and colour scheme (from the URL), or undefined for the overview of all of them. */
  let { combination }: { combination: Combination | undefined } = $props();

  // Before the content, as in the app: the About page reads the text colour of the mode when it mounts.
  $effect.pre(() => {
    const root = document.documentElement;
    root.lang = i18n.lang;
    root.dir = i18n.dir;
    // One combination in its mode; the overview follows the system.
    root.style.colorScheme = combination ? combination.mode : "light dark";
    // As in the app (App.svelte): "standard" is the block :root without data-scheme.
    if (combination === undefined || combination.scheme === "standard") delete root.dataset["scheme"];
    else root.dataset["scheme"] = combination.scheme;
    document.title = i18n.t("gallery.title");
  });

  function sectionTitle(section: SectionId): string {
    switch (section) {
      case "controls":
        return i18n.t("gallery.section.controls");
      case "form":
        return i18n.t("gallery.section.form");
      case "popover":
        return i18n.t("gallery.section.popover");
      case "sheet":
        return i18n.t("gallery.section.sheet");
      case "dialog":
        return i18n.t("gallery.section.dialog");
      case "dialog-scroll":
        return i18n.t("gallery.section.dialogScroll");
      case "help":
        return i18n.t("gallery.section.help");
      case "about":
        return i18n.t("gallery.section.about");
      case "toolbar":
        return i18n.t("gallery.section.toolbar");
      case "file-status":
        return i18n.t("gallery.section.fileStatus");
      case "day-cell":
        return i18n.t("gallery.section.dayCell");
      case "day-detail":
        return i18n.t("gallery.section.dayDetail");
      case "allowance":
        return i18n.t("gallery.section.allowance");
      case "main-tiles":
        return i18n.t("gallery.section.mainTiles");
      case "main-columns":
        return i18n.t("gallery.section.mainColumns");
      case "selection-bar":
        return i18n.t("gallery.section.selectionBar");
    }
  }

  function modeName(mode: Mode): string {
    return mode === "light" ? i18n.t("gallery.mode.light") : i18n.t("gallery.mode.dark");
  }

  function schemeName(scheme: Scheme): string {
    switch (scheme) {
      case "standard":
        return i18n.t("settings.scheme.standard");
      case "contrast":
        return i18n.t("settings.scheme.contrast");
      case "cvd":
        return i18n.t("settings.scheme.cvd");
    }
  }

  /** The text of a link in the overview; the scheme "standard" isn't named, as in the URL. */
  function linkText(link: Combination): string {
    const section = sectionTitle(link.section);
    const mode = modeName(link.mode);
    if (link.scheme === "standard") return i18n.t("gallery.link", { section, mode, locale: link.locale });
    return i18n.t("gallery.linkScheme", { section, scheme: schemeName(link.scheme), mode, locale: link.locale });
  }

  const combinations = allCombinations();
</script>

{#if combination}
  <!-- The main screen brings its own main landmark. -->
  <svelte:element this={combination.section === "main-tiles" || combination.section === "main-columns" ? "div" : "main"} class="page stack" data-section={combination.section}>
    <h1>{sectionTitle(combination.section)}</h1>
    {#if combination.section === "controls"}
      <ControlsSection />
    {:else if combination.section === "form"}
      <FormSection />
    {:else if combination.section === "popover"}
      <PopoverSection />
    {:else if combination.section === "sheet"}
      <SheetSection />
    {:else if combination.section === "dialog"}
      <DialogSection />
    {:else if combination.section === "dialog-scroll"}
      <DialogScrollSection />
    {:else if combination.section === "help"}
      <HelpSection />
    {:else if combination.section === "about"}
      <AboutSection />
    {:else if combination.section === "toolbar"}
      <ToolbarSection />
    {:else if combination.section === "file-status"}
      <FileStatusSection />
    {:else if combination.section === "day-cell"}
      <DayCellSection />
    {:else if combination.section === "day-detail"}
      <DayDetailSection />
    {:else if combination.section === "allowance"}
      <AllowanceSection />
    {:else if combination.section === "main-tiles"}
      <MainTilesSection />
    {:else if combination.section === "main-columns"}
      <MainColumnsSection />
    {:else}
      <SelectionBarSection />
    {/if}
  </svelte:element>
{:else}
  <main class="page stack">
    <hgroup class="stack">
      <h1>{i18n.t("gallery.title")}</h1>
      <p>{i18n.t("gallery.overview")}</p>
    </hgroup>
    {#each SECTIONS as section (section)}
      <section class="stack">
        <h2>{sectionTitle(section)}</h2>
        <!-- Links, not frames: the gallery runs under the app's CSP, whose default-src 'none' blocks frames. -->
        <ul class="links">
          {#each combinations.filter((candidate) => candidate.section === section) as link (searchFor(link))}
            <li>
              <a href={searchFor(link)}>{linkText(link)}</a>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </main>
{/if}

<style>
  @layer components {
    .page {
      --gap: var(--space-4);
      padding: var(--space-4);
    }

    h1 {
      font-size: var(--font-size-4);
    }

    h2 {
      font-size: var(--font-size-3);
    }

    hgroup {
      --gap: var(--space-1);
    }

    .links {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
      gap: var(--space-1) var(--space-3);
      padding: 0;
      list-style: none;
    }

    a {
      color: var(--r-text);
    }
  }
</style>
