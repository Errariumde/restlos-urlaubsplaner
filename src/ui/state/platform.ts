// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

/** Whether the page runs on a Mac, where Ctrl+click stands for the right-click and Cmd for Ctrl. */
export function isMac(): boolean {
  const data = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData;
  // navigator.platform is the only source in Firefox and Safari.
  return [data?.platform, navigator.platform].some((platform) => platform?.includes("Mac") === true);
}
