<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import DownloadNote from "../../ui/files/DownloadNote.svelte";
  import { i18n } from "../../ui/i18n/i18n.svelte.ts";
  import Toolbar from "../../ui/screens/Toolbar.svelte";
  import { app } from "../../ui/state/app.svelte.ts";
  import type { PlanState } from "../../ui/worker/protocol.ts";

  // A plan from a file with unsaved changes: the toolbar's status line, and the note after a download. The status
  // has no time in it, so the screenshots don't depend on the clock or the time zone.
  const stub = {
    meta: {
      name: { de: "Beispiel GmbH", en: "Example Ltd" },
      period: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
      example: false,
    },
    canUndo: true,
    canRedo: false,
    changed: true,
    revision: 3,
  } as unknown as PlanState;
  app.state = stub;
  app.file = { name: "Urlaub_2027.rev3.urlaub.json" };
  app.view = "columns";
</script>

<section class="stack">
  <h2>{i18n.t("gallery.toolbar.wide")}</h2>
  <div class="frame wide">
    <Toolbar compact={false} />
    <DownloadNote onclose={() => {}} />
  </div>
</section>
<section class="stack">
  <h2>{i18n.t("gallery.toolbar.compact")}</h2>
  <div class="frame narrow">
    <Toolbar compact={true} />
    <DownloadNote onclose={() => {}} />
  </div>
</section>

<style>
  @layer components {
    h2 {
      font-size: var(--font-size-2);
    }

    .frame {
      border: 1px solid var(--r-border);
    }

    .narrow {
      max-inline-size: 22rem;
    }
  }
</style>
