// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

/**
 * A box that scrolls sideways, such as a wide table in the help: while its content is wider than the box, the box
 * is a Tab stop, so the keyboard can scroll it (docs/dev/en/reference/help.md, "Rendering").
 */
export function sideScroll(node: HTMLElement): { destroy(): void } {
  const update = (): void => {
    if (node.scrollWidth > node.clientWidth) node.tabIndex = 0;
    else node.removeAttribute("tabindex");
  };
  const observer = new ResizeObserver(update);
  observer.observe(node);
  for (const child of node.children) observer.observe(child);
  update();
  return { destroy: () => observer.disconnect() };
}
