// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The About data of the page: the build's JSON data block (docs/dev/en/reference/about.md, "The data block"),
// read on first use and kept.

import { hasWordmarkFill } from "./logo.ts";
import type { AboutComponent, AboutData, HolidayStatus } from "./types.ts";

/** The block's id, `ABOUT_BLOCK_ID` in scripts/build/about/plugin.ts. */
const ABOUT_BLOCK_ID = "about";

let kept: { readonly data: AboutData | undefined } | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isComponent(value: unknown): value is AboutComponent {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.version === "string" &&
    typeof value.licence === "string" &&
    typeof value.text === "string" &&
    (value.source === undefined || typeof value.source === "string")
  );
}

function isHolidayStatus(value: unknown): value is HolidayStatus {
  return (
    isRecord(value) &&
    typeof value.country === "string" &&
    typeof value.nameKey === "string" &&
    isIsoDate(value.first) &&
    isIsoDate(value.last)
  );
}

/**
 * Whether the value has the shape of the About data: every field with its type, `source` optional, and a logo with
 * the wordmark's fill exactly once, so a bad logo gives the missing view instead of an error from `logoUrl`.
 */
export function isAboutData(value: unknown): value is AboutData {
  return (
    isRecord(value) &&
    typeof value.version === "string" &&
    typeof value.repository === "string" &&
    Array.isArray(value.holidays) &&
    value.holidays.every(isHolidayStatus) &&
    isRecord(value.licence) &&
    typeof value.licence.id === "string" &&
    typeof value.licence.text === "string" &&
    Array.isArray(value.components) &&
    value.components.every(isComponent) &&
    typeof value.logo === "string" &&
    hasWordmarkFill(value.logo)
  );
}

/**
 * Logs the message as text first, so that every browser's console shows which block it is (Firefox reports
 * a logged `Error` alone as the text "Error"), and an error with it, its stack and its cause, after it.
 */
function logError(message: string, cause?: unknown): void {
  console.error(message, new Error(message, { cause }));
}

/** The block's data, or undefined with one logged error when the block is missing, isn't JSON or isn't the About data. */
function read(): AboutData | undefined {
  const text = document.getElementById(ABOUT_BLOCK_ID)?.textContent;
  if (!text) {
    logError(`The page has no #${ABOUT_BLOCK_ID} data block.`);
    return undefined;
  }
  try {
    const data: unknown = JSON.parse(text);
    if (isAboutData(data)) return data;
    logError(`The #${ABOUT_BLOCK_ID} data block isn't the About data.`);
  } catch (error) {
    logError(`The #${ABOUT_BLOCK_ID} data block isn't valid JSON.`, error);
  }
  return undefined;
}

/** The About data, parsed from the page's block on the first call and kept, also when it is missing. */
export function aboutData(): AboutData | undefined {
  kept ??= { data: read() };
  return kept.data;
}
