// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// What the key `?` opens (docs/dev/en/reference/help.md, "The key `?`"). Pure: the caller reads the page.
import { shortcut } from "../state/keys.ts";
import type { HelpTarget } from "./layers.svelte.ts";

/**
 * What a key press opens: on `?` while the single-key shortcuts are on (`single`), the Contents page without a layer,
 * or the target of the top layer (`top`). Nothing on a layer without a target, the help itself included; once for a
 * held key; not when another handler took the press; not in a field that takes text.
 */
export function helpKeyAction(
  event: { readonly repeat: boolean; readonly defaultPrevented: boolean } & Parameters<typeof shortcut>[0],
  context: { readonly single: boolean; readonly takesText: boolean; readonly top: { readonly target: HelpTarget | undefined } | undefined },
): "contents" | HelpTarget | undefined {
  if (event.repeat || event.defaultPrevented || context.takesText) return undefined;
  if (shortcut(event, context.single) !== "help") return undefined;
  return context.top === undefined ? "contents" : context.top.target;
}
