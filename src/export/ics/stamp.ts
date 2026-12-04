// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// UTC times of a calendar file (docs/dev/en/reference/calendar-file.md, "Times").

/** Milliseconds since the epoch, as `Date.now()` gives, as a UTC `DATE-TIME`: `20270510T060000Z`. */
export const stampOf = (utcMs: number): string => new Date(utcMs).toISOString().replace(/[-:]|\.\d+/g, "");

/** Whether `text` has the form `stampOf` gives for the years up to 9999. */
export const isStamp = (text: string): boolean => /^\d{8}T\d{6}Z$/.test(text);
