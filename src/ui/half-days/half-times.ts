// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The half-day times: their order and their text, for their fields on the iCal import page, in the settings
// dialog and in the dialog of the calendar file, the stored setting and the settings file.
import type { IcsHalves } from "../../engine/file/ics.ts";

/** The four half-day times, in the order of their fields. */
export type HalfField = "morningFrom" | "morningTo" | "afternoonFrom" | "afternoonTo";
export const HALF_FIELDS: readonly HalfField[] = ["morningFrom", "morningTo", "afternoonFrom", "afternoonTo"];

/** Why a time is out of order: an end not after its start, or a morning that ends after the afternoon starts. */
export type OrderError = "order" | "overlap";

/** The times of `halves` by field. */
export function halfMinutes(halves: IcsHalves): Readonly<Record<HalfField, number>> {
  return {
    morningFrom: halves.morning.from,
    morningTo: halves.morning.to,
    afternoonFrom: halves.afternoon.from,
    afternoonTo: halves.afternoon.to,
  };
}

/** The errors in the order of the times known, in minutes after midnight; each belongs to an end. */
export function orderErrors(at: Readonly<Partial<Record<HalfField, number>>>): Partial<Record<HalfField, OrderError>> {
  const errors: Partial<Record<HalfField, OrderError>> = {};
  const before = (start: HalfField, end: HalfField, error: OrderError): void => {
    const from = at[start];
    const to = at[end];
    if (errors[end] === undefined && from !== undefined && to !== undefined && (error === "order" ? to <= from : to > from)) errors[end] = error;
  };
  before("morningFrom", "morningTo", "order");
  before("afternoonFrom", "afternoonTo", "order");
  before("afternoonFrom", "morningTo", "overlap");
  return errors;
}

/** Minutes after midnight as the value of an `<input type="time">`, "HH:MM". */
export function timeValue(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** The minutes after midnight of a time field's value; undefined for an empty or incomplete one. */
export function minutesOf(value: string): number | undefined {
  const match = /^(\d{2}):(\d{2})(?::00(?:\.0+)?)?$/.exec(value);
  if (match === null) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : undefined;
}
