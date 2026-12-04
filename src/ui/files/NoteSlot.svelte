<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { announced } from "../calendar/status.ts";
  import { modals } from "../controls/modals.svelte.ts";
  import { HeldKey } from "../controls/held-key.ts";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import type { HelpAnchor } from "../help/topics.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { app } from "../state/app.svelte.ts";
  import { pointerGesture } from "../state/pointer-gesture.svelte.ts";
  import DownloadNote from "./DownloadNote.svelte";
  import FirstSaveNote from "./FirstSaveNote.svelte";
  import RevisionNote from "./RevisionNote.svelte";
  import { revisionText } from "./revision-text.ts";
  import type { RevisionNote as Note } from "./revisions.ts";

  // The place under the toolbar that shows one note at a time (docs/dev/en/reference/screen-sizes.md, "Notes").

  interface Props {
    /** The first-save note's "Speichern…", inside its click. */
    onsave: (opener: HTMLElement) => void;
    /** Gives the focus to Save, or to More on the compact toolbar. */
    focusSave: () => void;
  }

  let { onsave, focusSave }: Props = $props();

  let slot = $state<HTMLElement>();

  type Warning = { readonly revision: Note } | { readonly otherTab: object };

  /** The note due for the live region: the revision note, else the other-tab note. */
  const next = $derived.by((): Warning | undefined => {
    const revision = app.revisionNote;
    if (revision !== undefined) return { revision };
    const otherTab = app.recovery?.otherTab;
    return otherTab === undefined ? undefined : { otherTab };
  });

  /** The note that went into the live region last, until none is due, and how many did. */
  let filled = $state.raw<Warning>();
  let count = $state(0);
  /** It was the first in a row, or a revision note: the window scrolls to it. */
  let scrolls = false;

  /**
   * The note in the live region. It goes when it is no longer due itself; a revision note also when another one is due.
   * The other-tab note shows until a revision note takes its place.
   */
  const shown = $derived.by(() => {
    if (filled === undefined) return undefined;
    const still = "revision" in filled ? app.revisionNote === filled.revision : app.recovery?.otherTab === filled.otherTab;
    return still ? filled : undefined;
  });

  /** The same note, also when another one came and went meanwhile. */
  const same = (a: Warning, b: Warning): boolean =>
    "revision" in a ? "revision" in b && a.revision === b.revision : "otherTab" in b && a.otherTab === b.otherTab;

  const warningText = (warning: Warning): string =>
    "revision" in warning ? revisionText(warning.revision, (key, args) => i18n.t(key, args), i18n.locale) : i18n.t("note.otherTab");
  const text = $derived(shown === undefined ? "" : announced(warningText(shown), count));

  const REVISION_HELP: HelpTarget = { topic: "files", anchor: "revision" satisfies HelpAnchor<"files"> };
  const OTHER_TAB_HELP: HelpTarget = { topic: "files", anchor: "other-tab" satisfies HelpAnchor<"files"> };
  /** The note's "Mehr dazu": the revision note's or the other-tab note's section of the topic `files`. */
  const more = $derived.by(() => {
    if (shown === undefined) return undefined;
    return "revision" in shown
      ? { target: REVISION_HELP, subject: i18n.t("revision.subject") }
      : { target: OTHER_TAB_HELP, subject: i18n.t("note.otherTabSubject") };
  });

  /**
   * The note whose turn it is. A lower one shows until one of the live region takes its place, but not for the frame
   * between two of these. The download note is due after the first download of the page session, until its close
   * button (docs/dev/en/reference/file-operations.md, "Download note"), but not over a new plan's first-save note: a
   * download from before New waits for the new plan's first save.
   */
  const due = $derived.by(() => {
    if (shown !== undefined) return "warning";
    if (filled !== undefined && next !== undefined) return undefined;
    if (app.downloads > 0 && !app.downloadNoteClosed && !app.isNew) return "download";
    return app.isNew ? "firstSave" : undefined;
  });

  // A frame after the screen is in place and the last modal dialog has closed, so screen readers announce the note:
  // behind a modal dialog the live region is inert. While a pointer is pressed on the calendar or the leave bar or a
  // change runs, the note waits: it scrolls the window. A selection that rests doesn't hold it. What was restored is
  // said first.
  $effect(() => {
    const note = next;
    if (note === undefined) {
      filled = undefined;
      return;
    }
    if ((filled !== undefined && same(note, filled)) || modals.count > 0 || pointerGesture.active || app.applying || app.restoredDue !== undefined) return;
    const frame = requestAnimationFrame(() => {
      count += 1;
      scrolls = filled === undefined || "revision" in note;
      filled = note;
      if ("revision" in note) app.revisionNoteShown();
    });
    return () => cancelAnimationFrame(frame);
  });

  // The note may come for a file opened over a scrolled calendar.
  $effect(() => {
    if (shown !== undefined && scrolls) window.scrollTo(0, 0);
  });

  // A note that goes while the focus is inside it, as after Ctrl+S, leaves the focus to Save. Before the DOM changes,
  // to see where the focus is; what moved the focus itself meanwhile keeps it.
  $effect.pre(() => {
    void due;
    void shown;
    const active = document.activeElement;
    if (active === null || !untrack(() => slot)?.contains(active)) return;
    void tick().then(() => {
      if (!active.isConnected && (document.activeElement === null || document.activeElement === document.body)) toSave();
    });
  });

  function closeWarning(): void {
    if (shown !== undefined && "revision" in shown) app.closeRevisionNote();
    else app.recovery?.closeOtherTab();
    toSave();
  }

  function closeDownload(): void {
    app.downloadNoteClosed = true;
    toSave();
  }

  /** A key held from the press that closed a note. */
  const held = new HeldKey();

  function toSave(): void {
    held.hold();
    focusSave();
  }
</script>

<!-- The focus goes to Save inside the press that closes a note, so a held key would press Save too. -->
<svelte:window onkeydowncapture={(event: KeyboardEvent) => held.keydown(event)} onkeyupcapture={(event: KeyboardEvent) => held.keyup(event)} onblur={() => held.blur()} />

<div bind:this={slot}>
  <!-- Always here, for its live region. -->
  <RevisionNote {text} {more} onclose={closeWarning} />
  {#if due === "download"}
    <DownloadNote onclose={closeDownload} />
  {:else if due === "firstSave"}
    <FirstSaveNote {onsave} />
  {/if}
</div>
