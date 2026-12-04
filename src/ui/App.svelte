<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { textFor } from "../engine/file/text.ts";
  import FileLayer from "./files/FileLayer.svelte";
  import { i18n } from "./i18n/i18n.svelte.ts";
  import MainScreen from "./screens/MainScreen.svelte";
  import StartScreen from "./screens/StartScreen.svelte";
  import { app } from "./state/app.svelte.ts";

  // The mode is color-scheme on <html> (docs/dev/en/reference/colors.md, "Mode"); with "light dark" the
  // light-dark() tokens follow prefers-color-scheme, also when it changes.
  const COLOR_SCHEME = { light: "light", dark: "dark", auto: "light dark" } as const;

  $effect(() => {
    document.documentElement.lang = i18n.lang;
    document.documentElement.dir = i18n.dir;
  });

  $effect(() => {
    document.documentElement.style.colorScheme = COLOR_SCHEME[app.mode];
  });

  /**
   * The window title (docs/dev/en/reference/file-operations.md, "Unsaved state"): "restlos" on the start screen, on
   * the main screen the file's name, or the example's contract name, with "• " in front while there are unsaved
   * changes.
   */
  const windowTitle = $derived.by(() => {
    const state = app.state;
    if (app.screen !== "main" || state === undefined) return i18n.t("app.name");
    const name = app.file?.name ?? (state.meta.name === undefined ? undefined : textFor(state.meta.name, i18n.lang));
    return i18n.t("app.title", { changed: state.changed ? "yes" : "no", named: name === undefined ? "no" : "yes", name: name ?? "" });
  });

  $effect(() => {
    document.title = windowTitle;
  });

  // The browser asks before the tab closes or reloads, only while there are unsaved changes: a listener that calls
  // preventDefault always makes it ask.
  $effect(() => {
    if (!app.state?.changed) return;
    const ask = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  });
</script>

{#if app.screen === "start"}
  <StartScreen />
{:else}
  <MainScreen />
{/if}
<FileLayer />
