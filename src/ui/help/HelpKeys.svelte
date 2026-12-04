<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // One key combination of the help: a <kbd> holding one <kbd> per key, joined by "+"
  // (docs/dev/en/reference/help.md, "Rendering").
  import { i18n, type Locale } from "../i18n/i18n.svelte.ts";
  import { keyLabel } from "../state/key-labels.ts";
  import type { KeyToken } from "../state/shortcut-table.ts";

  interface Props {
    combo: readonly KeyToken[];
    locale: Locale;
    mac: boolean;
  }

  let { combo, locale, mac }: Props = $props();

  const t = (key: string): string => i18n.t(key, undefined, locale);
</script>

<kbd>{#each combo as token, index (index)}{#if index > 0}+{/if}<kbd>{keyLabel(token, t, mac)}</kbd>{/each}</kbd>
