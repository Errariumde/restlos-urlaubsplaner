<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // "Mehr dazu" in a note or a refusal (docs/dev/en/reference/help.md, "Entry points"): opens the help at its target,
  // and the focus comes back to the button when the help closes.
  import Button from "../controls/Button.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { help } from "./help.svelte.ts";
  import type { HelpTarget } from "./layers.svelte.ts";

  interface Props {
    /** The topic, and the anchor in it, that the help opens at. */
    target: HelpTarget;
    /** What the note or refusal is about, for the accessible name "Mehr dazu: {subject}". */
    subject: string;
  }

  let { target, subject }: Props = $props();

  let element = $state<HTMLButtonElement>();
</script>

<Button label={i18n.t("help.moreAbout", { subject })} bind:element onclick={() => help.show(target, element)}>{i18n.t("help.more")}</Button>
