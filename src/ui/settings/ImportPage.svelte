<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Icon from "../controls/Icon.svelte";
  import { formatList, formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { textLanguage } from "../i18n/locale.ts";
  import { settings, type Settings } from "../state/settings.svelte.ts";
  import type { Imported } from "./dialog.svelte.ts";
  import { changedFields, shownNames } from "./file.ts";
  import { settingName, settingValue } from "./labels.ts";

  // The import page of the settings dialog (docs/dev/en/reference/settings.md, "Import page"): the file's name, what
  // the file changes, what of it isn't taken over, and that it deletes the recovery copies. The dialog's actions are
  // its "Zurück" and "Übernehmen", which `listId`, `noticeId` and `warningId` describe.

  interface Props {
    imported: Imported;
    /** What the file sets here. */
    values: Partial<Settings>;
    /** The id of the list of changes. */
    listId: string;
    /** The id of the lines about what isn't taken over. */
    noticeId: string;
    /** That the import deletes the recovery copies, if it does. */
    warning: string | undefined;
    /** The id of the warning. */
    warningId: string;
    /** The heading, for the focus. */
    heading?: HTMLHeadingElement | undefined;
  }

  let { imported, values, listId, noticeId, warning, warningId, heading = $bindable() }: Props = $props();

  const t = (key: string, args?: Record<string, string | number>): string => i18n.t(key, args);

  const content = $derived({ ...imported.content, values });
  const language = $derived(textLanguage(i18n.locale));
  const rows = $derived(changedFields(content, settings.values, language));
  const then = $derived({ ...settings.values, ...content.values });

  // A name of the file turns no sentence round, its own name neither.
  const file = $derived(shownNames([imported.file]).names.join());

  const unknown = $derived.by(() => {
    if (content.unknown.length === 0) return undefined;
    const { names, more } = shownNames(content.unknown);
    const items = names.map((name) => i18n.t("settings.import.unknownName", { name }));
    if (more > 0) items.push(i18n.t("settings.import.moreNames", { number: formatNumber(more, i18n.locale) }));
    return i18n.t("settings.import.unknown", { count: content.unknown.length, names: formatList(items, i18n.locale) });
  });
  const invalid = $derived.by(() => {
    if (content.invalid.length === 0) return undefined;
    const names = formatList(
      content.invalid.map((field) => settingName(field, t)),
      i18n.locale,
    );
    return i18n.t("settings.import.invalid", { count: content.invalid.length, names });
  });

  /** A row: the setting, its value that applies and the file's. */
  function change(field: keyof Settings): string {
    return i18n.t("settings.import.change", {
      name: settingName(field, t),
      from: settingValue(field, settings.values, language, t, i18n.locale),
      to: settingValue(field, then, content.values.language ?? language, t, i18n.locale),
    });
  }
</script>

<div class="page">
  <h3 bind:this={heading} tabindex="-1">{i18n.t("settings.import.title")}</h3>
  <p>{i18n.t("settings.import.intro", { changes: rows.length > 0 ? "some" : "none", file })}</p>
  {#if rows.length > 0}
    <ul id={listId}>
      {#each rows as field (field)}
        <li>{change(field)}</li>
      {/each}
    </ul>
  {/if}
  {#if unknown !== undefined || invalid !== undefined}
    <div id={noticeId} class="notice">
      <Icon name="warning" />
      <div class="lines">
        {#if unknown !== undefined}
          <p>{unknown}</p>
        {/if}
        {#if invalid !== undefined}
          <p>{invalid}</p>
        {/if}
      </div>
    </div>
  {/if}
  {#if warning !== undefined}
    <div id={warningId} class="notice"><Icon name="warning" /><p>{warning}</p></div>
  {/if}
</div>

<style>
  @layer components {
    .page {
      display: grid;
      /* No wider than the content, so a long name can't make the dialog scroll sideways. */
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-4);
      overflow-wrap: anywhere;
    }

    h3 {
      margin: 0;
      font-size: var(--font-size-3);
    }

    p {
      margin: 0;
    }

    ul {
      margin: 0;
      padding-inline-start: var(--space-5);
    }

    /* The note style of the Plan settings warnings, but without its background, which would hide the dialog's scroll cue. */
    .notice {
      display: flex;
      align-items: start;
      gap: var(--space-2);
      padding: var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
    }

    .lines {
      display: grid;
      gap: var(--space-2);
      min-inline-size: 0;
    }
  }
</style>
