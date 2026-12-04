<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The overview of one group of the shortcut table, for `{shortcuts:group}` (docs/dev/en/reference/help.md, "Rendering").
  import { i18n, type Locale } from "../i18n/i18n.svelte.ts";
  import { SHORTCUTS, type ShortcutGroup } from "../state/shortcut-table.ts";
  import HelpKeys from "./HelpKeys.svelte";

  interface Props {
    group: ShortcutGroup;
    locale: Locale;
    mac: boolean;
  }

  let { group, locale, mac }: Props = $props();

  const t = (key: string): string => i18n.t(key, undefined, locale);
  const entries = $derived(SHORTCUTS.filter((entry) => entry.group === group));
</script>

<table>
  <thead>
    <tr><th scope="col">{t("help.keyColumn")}</th><th scope="col">{t("help.actionColumn")}</th></tr>
  </thead>
  <tbody>
    {#each entries as entry (entry.action)}
      <tr><td>{#each entry.keys as combo, index (index)}{index > 0 ? ", " : ""}<HelpKeys {combo} {locale} {mac} />{/each}</td><td>{t(entry.describe)}</td></tr>
    {/each}
  </tbody>
</table>
