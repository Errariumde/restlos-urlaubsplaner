// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Whether the help dialog shows, and its history (docs/dev/en/reference/help.md, "The dialog").

import { HelpHistory, type HelpPage } from "./history.ts";
import type { HelpTopicId } from "./topics.ts";

/** What to open: a topic, with an optional anchor in it, or without a topic the Contents page. */
export interface HelpRequest {
  readonly topic?: HelpTopicId | undefined;
  readonly anchor?: string | undefined;
}

class Help {
  /** The help dialog shows. */
  open = $state(false);
  /** The page shown and the way back. */
  history = $state.raw(HelpHistory.start({ kind: "contents", continueWith: undefined }));
  /** The last topic shown in this page session, for "Weiterlesen"; never stored. */
  lastRead = $state<HelpTopicId | undefined>();
  /** Where the focus goes when the dialog closes; unset: the element that had the focus when it opened. */
  opener: HTMLElement | undefined;

  /** Opens the help on the request's page, with a fresh history. */
  show(request: HelpRequest, opener: HTMLElement | undefined): void {
    const page: HelpPage = request.topic === undefined ? this.contentsPage() : { kind: "topic", topic: request.topic, anchor: request.anchor };
    this.opener = opener;
    this.go(HelpHistory.start(page));
    this.open = true;
  }

  /** The Contents page as it shows now: "Weiterlesen" links to the last topic read. */
  contentsPage(): HelpPage {
    return { kind: "contents", continueWith: this.lastRead };
  }

  /** Shows the history's page; a topic page becomes the last one read. */
  go(history: HelpHistory): void {
    this.history = history;
    if (history.page.kind === "topic") this.lastRead = history.page.topic;
  }

  close(): void {
    this.open = false;
  }
}

export const help = new Help();
