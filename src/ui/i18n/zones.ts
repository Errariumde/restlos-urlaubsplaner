// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The time zones of a zone select, on the iCal import page and in the dialog of the calendar file.

/** The device's time zone. */
export const deviceZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

const supported = Intl.supportedValuesOf("timeZone");
const device = deviceZone();

/** The options of a zone select: the zones the browser knows, with the device's and the chosen one where it lacks them. */
export const zoneOptions = (chosen: string): { readonly value: string; readonly label: string }[] =>
  [...new Set([...supported, device, chosen])].sort().map((zone) => ({ value: zone, label: zone }));
