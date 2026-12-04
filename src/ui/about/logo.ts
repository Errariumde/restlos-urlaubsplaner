// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The About page's logo as an image: the stored SVG with the page's text colour put into its wordmark.

const WORDMARK_FILL = 'fill="currentColor"';

/** Whether the SVG holds the wordmark's `fill="currentColor"` exactly once, as `logoUrl` needs. */
export function hasWordmarkFill(svg: string): boolean {
  return svg.split(WORDMARK_FILL).length === 2;
}

/**
 * A `data:` URL of the SVG, percent-encoded, with its one `fill="currentColor"` (the wordmark) given `colour`:
 * an image doesn't inherit the page's colour. Throws when the SVG doesn't hold that fill exactly once.
 */
export function logoUrl(svg: string, colour: string): string {
  const parts = svg.split(WORDMARK_FILL);
  if (parts.length !== 2) {
    throw new Error(`The logo needs exactly one ${WORDMARK_FILL}, it has ${String(parts.length - 1)}.`);
  }
  return `data:image/svg+xml,${encodeURIComponent(parts.join(`fill="${colour}"`))}`;
}
