// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The open layers, in the order they opened, each with the help it leads to (docs/dev/en/reference/help.md,
// "The key `?`"): the key reads the top one. `Dialog`, `Sheet` and `Popover` push theirs; the help dialog pushes one
// without a target, so the key does nothing while the help is open.
import type { HelpAnchor, HelpTopicId } from "./topics.ts";

/** Where a layer's help leads: a topic, and an anchor in it, which the type check holds to that topic's anchors. */
export type HelpTarget = {
  readonly [T in HelpTopicId]: { readonly topic: T; readonly anchor?: HelpAnchor<T> | undefined };
}[HelpTopicId];

/**
 * A layer's target is read when the key is pressed, so it follows the page that shows. Its opener, when it has one,
 * is where the focus goes when the help that the key opened closes: a popover's anchor, since the help's opening
 * closes the popover and takes the focused element away with it. The module has no DOM types (its tests run without
 * them), so the opener is `unknown` here and the help dialog checks that it is an element.
 */
interface Layer {
  readonly target: () => HelpTarget | undefined;
  readonly opener: (() => unknown) | undefined;
}

const layers: Layer[] = [];

/**
 * Records an open layer (a modal dialog, a sheet, a popover) with its help target, or none, and optionally the help's
 * opener; returns its removal.
 */
export function pushLayer(target: () => HelpTarget | undefined, opener?: () => unknown): () => void {
  const layer: Layer = { target, opener };
  layers.push(layer);
  // A layer below the top can close first, as a popover that a dialog's opening closes; a second call does nothing.
  return () => {
    const index = layers.indexOf(layer);
    if (index !== -1) layers.splice(index, 1);
  };
}

/** The top layer: undefined without a layer, else its target and its opener (each undefined when it has none). */
export function topLayer(): { readonly target: HelpTarget | undefined; readonly opener: unknown } | undefined {
  const layer = layers.at(-1);
  return layer && { target: layer.target(), opener: layer.opener?.() };
}
