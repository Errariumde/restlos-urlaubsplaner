// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the half-day times' fields (HalfDayTimes.svelte), on the iCal import page, in the settings dialog, in
// the dialog of the calendar file and on a source's export page, and the line of the times that apply.
import { DEFAULT_HALVES, type IcsHalves } from "../../engine/file/ics.ts";
import type { Translate } from "../calendar/label.ts";
import { formatClock } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";
import { HALF_FIELDS, halfMinutes, minutesOf, orderErrors, timeValue, type HalfField, type OrderError } from "./half-times.ts";

export interface HalfTimesDeps {
  /** The half-day times that apply. */
  readonly halves: () => IcsHalves;
  /** Keeps four valid half-day times. */
  readonly setHalves: (halves: IcsHalves) => void;
}

/** The fields' values as the browser gives them, "HH:MM", or empty. */
export type HalfFields = Readonly<Record<HalfField, string>>;

/** Why a time field shows an error: no time, or times out of order. */
export type TimeError = "empty" | OrderError;

export type TimeErrors = Readonly<Partial<Record<HalfField, TimeError>>>;

/** The fields' values for `halves`. */
function fieldsOf(halves: IcsHalves): HalfFields {
  const at = halfMinutes(halves);
  return {
    morningFrom: timeValue(at.morningFrom),
    morningTo: timeValue(at.morningTo),
    afternoonFrom: timeValue(at.afternoonFrom),
    afternoonTo: timeValue(at.afternoonTo),
  };
}

const DEFAULT_FIELDS = fieldsOf(DEFAULT_HALVES);

export class HalfTimesState {
  readonly #deps: HalfTimesDeps;
  #fields = $state.raw<HalfFields>(DEFAULT_FIELDS);

  constructor(deps: HalfTimesDeps) {
    this.#deps = deps;
  }

  get fields(): HalfFields {
    return this.#fields;
  }

  /** Each field's error: empty, an end not after its start, or a morning that ends after the afternoon starts. */
  get errors(): TimeErrors {
    const errors: Partial<Record<HalfField, TimeError>> = {};
    const at: Partial<Record<HalfField, number>> = {};
    for (const field of HALF_FIELDS) {
      const minutes = minutesOf(this.#fields[field]);
      if (minutes === undefined) errors[field] = "empty";
      else at[field] = minutes;
    }
    return { ...errors, ...orderErrors(at) };
  }

  /** "Standardzeiten" shows: a field differs from the default times. */
  get defaultsShown(): boolean {
    return HALF_FIELDS.some((field) => this.#fields[field] !== DEFAULT_FIELDS[field]);
  }

  /** The fields show the times that apply. */
  reset(): void {
    this.#fields = fieldsOf(this.#deps.halves());
  }

  /** A field's `change`; true when all four times are valid and were kept. */
  set(field: HalfField, value: string): boolean {
    this.#fields = { ...this.#fields, [field]: value };
    if (Object.keys(this.errors).length > 0) return false;
    const at = (name: HalfField): number => minutesOf(this.#fields[name]) ?? 0;
    this.#deps.setHalves({ morning: { from: at("morningFrom"), to: at("morningTo") }, afternoon: { from: at("afternoonFrom"), to: at("afternoonTo") } });
    return true;
  }

  /** "Standardzeiten": the fields show the default times, which are kept. */
  defaults(): void {
    this.#fields = DEFAULT_FIELDS;
    this.#deps.setHalves(DEFAULT_HALVES);
  }
}

/**
 * The fieldset's line: "Ganzer Tag: {from}–{to}" of `halves`, the half-day times that apply; while a field of `times`
 * has an error, which times apply until all four are valid.
 */
export function fullDayLine(times: Pick<HalfTimesState, "errors">, halves: IcsHalves, t: Translate, locale: Locale): string {
  const clock = (minutes: number): string => formatClock(minutes, locale);
  if (Object.keys(times.errors).length === 0) return t("sources.ics.fullDay", { from: clock(halves.morning.from), to: clock(halves.afternoon.to) });
  const at = halfMinutes(halves);
  const value = t("settings.halvesValue", {
    morningFrom: clock(at.morningFrom),
    morningTo: clock(at.morningTo),
    afternoonFrom: clock(at.afternoonFrom),
    afternoonTo: clock(at.afternoonTo),
  });
  return t("settings.halvesKept", { times: value });
}
