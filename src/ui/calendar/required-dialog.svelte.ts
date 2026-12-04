// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { Part } from "../../engine/counting/types.ts";
import type { EditFailure } from "../../engine/file/edit.ts";
import { LIMITS } from "../../engine/file/limits.ts";
import { UNITS_PER_DAY, type Units } from "../../engine/weight.ts";
import { formatNumber } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";
import type { DayByHand } from "../worker/protocol.ts";
import { amountText } from "./detail.ts";
import type { Translate } from "./label.ts";

/** The choice that follows the rules: no change by hand. */
export const COMPUTED = "computed";

/** Up to this many choices show as radios, more as a select. */
export const MAX_RADIOS = 5;

export interface RequiredDialogDeps {
  /** The day's note, change and computed value, as the worker gives them; read for the labels. */
  readonly byHand: () => DayByHand;
  /** The plan's smallest leave unit. */
  readonly minUnit: Units;
  /** Saves a fixed value with its free part, or `null` to follow the rules: true when saved, the reason when refused. */
  readonly onsave: (required: Units | null, part: Part | undefined) => Promise<boolean | EditFailure>;
  readonly i18n: { readonly t: Translate; readonly locale: Locale };
}

export interface RequiredOption {
  readonly value: string;
  readonly label: string;
}

const partlyFree = (units: Units): boolean => units > 0 && units < UNITS_PER_DAY;

/**
 * The state of the dialog that changes a day's required work (docs/dev/en/reference/day-detail.md): "Wie berechnet",
 * "Kein Soll", the multiples of the plan's smallest leave unit and a whole day, and for a value strictly between none
 * and a whole day the part of the day that is free.
 */
export class RequiredDialogState {
  readonly #deps: RequiredDialogDeps;
  #choice = $state(COMPUTED);
  #part = $state<Part>("end");
  /** Why the last save was refused; `false` when the worker didn't answer. */
  #refusal = $state<EditFailure | false | undefined>();
  #busy = false;

  constructor(deps: RequiredDialogDeps) {
    this.#deps = deps;
    const { override, computed } = deps.byHand();
    if (override !== undefined) this.#choice = String(override.required);
    if (override !== undefined && partlyFree(override.required)) this.#part = override.part;
    else if (partlyFree(computed.required)) this.#part = computed.free;
  }

  /** "computed", or a fixed value in units as a string. */
  get choice(): string {
    return this.#choice;
  }

  /** The free part of a fixed value strictly between none and a whole day. */
  get part(): Part {
    return this.#part;
  }

  /** Whether the day has a change by hand, which "Änderung entfernen" removes. */
  get hasChange(): boolean {
    return this.#deps.byHand().override !== undefined;
  }

  /**
   * The choices: the computed value, none, the multiples of the plan's unit and a whole day. A change that isn't a
   * multiple of the unit (the reader keeps it) is listed in its place, so the preset shows it.
   */
  get options(): RequiredOption[] {
    // Called on the catalog, not taken off it: the page's `i18n.t` is a method that reads the locale.
    const t: Translate = (key, args) => this.#deps.i18n.t(key, args);
    const { override, computed } = this.#deps.byHand();
    const values: Units[] = [];
    for (let units = 0; units < UNITS_PER_DAY; units += this.#deps.minUnit) values.push(units);
    values.push(UNITS_PER_DAY);
    if (override !== undefined && !values.includes(override.required)) values.push(override.required);
    const fixed = values.sort((a, b) => a - b).map((units) => ({ value: String(units), label: units === 0 ? t("override.none") : this.#amount(units) }));
    return [{ value: COMPUTED, label: t("override.computed", { value: this.#amount(computed.required) }) }, ...fixed];
  }

  /** Radios for up to five choices, else a select. */
  get asRadios(): boolean {
    return this.options.length <= MAX_RADIOS;
  }

  /** The fixed value chosen, undefined for "Wie berechnet". */
  get #units(): Units | undefined {
    return this.#choice === COMPUTED ? undefined : Number(this.#choice);
  }

  /** Whether the free part is asked: for a fixed value strictly between none and a whole day. */
  get showsPart(): boolean {
    const units = this.#units;
    return units !== undefined && partlyFree(units);
  }

  /** The two free parts, as the morning and the afternoon for half a day. */
  get partOptions(): { readonly value: Part; readonly label: string }[] {
    // Called on the catalog, not taken off it: the page's `i18n.t` is a method that reads the locale.
    const t: Translate = (key, args) => this.#deps.i18n.t(key, args);
    const half = this.#units === UNITS_PER_DAY / 2 ? "yes" : "no";
    return (["start", "end"] as const).map((part) => ({ value: part, label: t("override.part", { part, half }) }));
  }

  /** The refusal of the last save in words. */
  get error(): string | undefined {
    if (this.#refusal === undefined) return undefined;
    const reason = this.#refusal === false ? "other" : this.#refusal;
    return this.#deps.i18n.t("override.refused", { reason, max: formatNumber(LIMITS.overrides, this.#deps.i18n.locale) });
  }

  choose(value: string): void {
    this.#choice = value;
    this.#refusal = undefined;
  }

  choosePart(part: Part): void {
    this.#part = part;
    this.#refusal = undefined;
  }

  /** "Speichern": `null` for "Wie berechnet", else the value, with the free part where it is asked. True when saved. */
  async save(): Promise<boolean> {
    const units = this.#units;
    return await this.#send(units ?? null, this.showsPart ? this.#part : undefined);
  }

  /** "Änderung entfernen". True when the change went. */
  async remove(): Promise<boolean> {
    return await this.#send(null, undefined);
  }

  async #send(required: Units | null, part: Part | undefined): Promise<boolean> {
    if (this.#busy) return false;
    this.#busy = true;
    this.#refusal = undefined;
    const outcome = await this.#deps.onsave(required, part);
    this.#busy = false;
    if (outcome === true) return true;
    this.#refusal = outcome;
    return false;
  }

  #amount(units: Units): string {
    return units <= 0 ? this.#deps.i18n.t("detail.off") : amountText(units, this.#deps.i18n);
  }
}
