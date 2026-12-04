// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// What the help dialog shows for a page (docs/dev/en/reference/help.md, "The dialog").

import type { AboutData } from "../about/types.ts";
import type { HelpEntry, HelpHistory, HelpPage } from "./history.ts";
import type { HelpData, HelpTopic } from "./tree.ts";

export type HelpView =
  | { readonly kind: "missing" }
  | { readonly kind: "contents"; readonly data: HelpData }
  | { readonly kind: "topic"; readonly topic: HelpTopic }
  | { readonly kind: "about"; readonly data: AboutData };

/**
 * The page's view. The About page shows from the About data, whatever the help data, and is "missing" without it.
 * The other pages are "missing" without help data or when the data lacks the page's topic.
 */
export function viewOf(data: HelpData | undefined, page: HelpPage, about: AboutData | undefined): HelpView {
  if (page.kind === "about") return about ? { kind: "about", data: about } : { kind: "missing" };
  if (!data) return { kind: "missing" };
  if (page.kind === "contents") return { kind: "contents", data };
  const topic = Object.hasOwn(data.topics, page.topic) ? data.topics[page.topic] : undefined;
  return topic ? { kind: "topic", topic } : { kind: "missing" };
}

/** Where the focus lands once a page shows: "Schließen", the place "Zurück" returned to, or the page's anchor or title. */
export type HelpLanding =
  | { readonly kind: "close" }
  | { readonly kind: "back"; readonly scrollTop: number; readonly linkIndex: number | undefined }
  | { readonly kind: "page"; readonly anchor: string | undefined };

/**
 * The landing for the history's page in its view. `backed` is the step "Zurück" made last; it counts only for the
 * history it made. The missing view has nothing to focus but "Schließen".
 */
export function landingOf(view: HelpView, history: HelpHistory, backed: { readonly history: HelpHistory; readonly entry: HelpEntry } | undefined): HelpLanding {
  if (view.kind === "missing") return { kind: "close" };
  if (backed?.history === history) return { kind: "back", scrollTop: backed.entry.scrollTop, linkIndex: backed.entry.linkIndex };
  const page = history.page;
  return { kind: "page", anchor: page.kind === "topic" ? page.anchor : undefined };
}
