// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { NewWay } from "../../state/app.svelte.ts";

/**
 * The ways of New's ways-in page in their order: the next period first when there is a plan to continue, then the
 * empty plan, the rule sets from restlos when the page carries any, and the rule set file.
 */
export function waysIn(has: { readonly next: boolean; readonly bundled: boolean }): readonly NewWay[] {
  return [...(has.next ? (["next"] as const) : []), "empty", ...(has.bundled ? (["bundled"] as const) : []), "ruleSet"];
}
