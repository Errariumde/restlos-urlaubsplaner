// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the dialog "Notizen und von Hand geänderte Tage" (docs/dev/en/reference/controls.md, "Plan menu"):
// the rows the worker builds, under their months and the rows outside the plan period at the end, each row's words,
// the removal of a row as one edit, the live line with its result and where the focus goes after it.
import { ymdFromDay } from "../../engine/days.ts";
import type { EditFailure, PlanEdit } from "../../engine/file/edit.ts";
import { textFor } from "../../engine/file/text.ts";
import type { Units } from "../../engine/weight.ts";
import { amountText } from "../calendar/detail.ts";
import type { Translate } from "../calendar/label.ts";
import { formatDate, formatNumber, isolated } from "../i18n/format.ts";
import { textLanguage, type Locale } from "../i18n/locale.ts";
import type { ByHandList, ByHandRow } from "../worker/protocol.ts";

/** The edits a row's "Entfernen" sends. */
export type ByHandEdit = Extract<PlanEdit, { kind: "note" | "override" | "needExceptionRemove" }>;

export interface ByHandListDeps {
  /** The rows of the plan on screen; `undefined` without a plan. */
  readonly load: () => Promise<ByHandList | undefined>;
  /**
   * Sends one edit as a removal from the list; true when it made its step, false when it didn't start. `withYear`:
   * the result names the date with the year, as the row's remove button does.
   */
  readonly edit: (edit: ByHandEdit, withYear: boolean) => Promise<boolean | EditFailure>;
  /** The words of the result the last edit reported, as the hint line has them. */
  readonly said: () => string;
  readonly t: Translate;
  readonly locale: () => Locale;
}

/** A row as the dialog shows it. */
export interface ListedRow {
  /** Tells the row apart from every other: its kind, its date and, for an exception, its source. */
  readonly key: string;
  readonly row: ByHandRow;
  /** The date; a button that jumps to the day when `jump`, else text. */
  readonly date: string;
  /** Only a day inside the plan period has a day in the calendar to jump to. */
  readonly jump: boolean;
  readonly text: string;
  /** The name of the row's "Entfernen". */
  readonly removeLabel: string;
}

/** The rows of one month, or those outside the plan period, under their heading. */
export interface RowGroup {
  readonly key: string;
  readonly heading: string;
  readonly rows: readonly ListedRow[];
}

/** Where the focus goes after a removal: a row's "Entfernen", or the dialog's heading. */
export type ByHandFocus = { readonly key: string } | "heading";

const keyOf = (row: ByHandRow): string => `${row.kind}:${String(row.day)}${row.kind === "exception" ? `:${row.sourceId}` : ""}`;

export class ByHandListState {
  readonly #deps: ByHandListDeps;
  /** The rows the worker built for this opening; `undefined` until they came. */
  list = $state.raw<ByHandList | undefined>(undefined);
  /** The live line: the last removal's result or refusal, empty on opening. */
  live = $state("");
  /** Counts what the live line said, for `announced`. */
  count = $state(0);
  /** Where the focus goes once the rows show; the dialog takes it and sets it back to `undefined`. */
  focus = $state.raw<ByHandFocus | undefined>(undefined);
  /** Counts the loads; only the newest one's answer is taken. */
  #run = 0;
  /** A removal runs; another press waits for nothing and does nothing. */
  #busy = false;

  constructor(deps: ByHandListDeps) {
    this.#deps = deps;
  }

  /** The rows, under their months in date order, and those outside the plan period under their own heading at the end. */
  get groups(): readonly RowGroup[] {
    const rows = this.list?.rows ?? [];
    const locale = this.#deps.locale();
    const groups: { key: string; heading: string; rows: ListedRow[] }[] = [];
    const outside: ListedRow[] = [];
    const repeated = repeatedDayMonths(rows);
    for (const row of rows) {
      const listed = this.#listed(row, locale, !row.inPeriod || repeated(dayMonthKey(row.day)));
      if (!row.inPeriod) {
        outside.push(listed);
        continue;
      }
      const { year, month } = ymdFromDay(row.day);
      const key = `${String(year)}-${String(month)}`;
      const last = groups.at(-1);
      if (last?.key === key) last.rows.push(listed);
      else groups.push({ key, heading: formatDate(row.day, locale, "monthLongYear"), rows: [listed] });
    }
    if (outside.length > 0) groups.push({ key: "outside", heading: this.#deps.t("byHand.outside"), rows: outside });
    return groups;
  }

  /** The rows came and there are none. */
  get empty(): boolean {
    return this.list !== undefined && this.list.rows.length === 0 && this.list.moreExceptions === 0;
  }

  get emptyText(): string {
    return this.#deps.t("byHand.empty");
  }

  /** How many exceptions the list leaves out, inside and outside the period; "" for none. */
  get more(): string {
    const count = this.list?.moreExceptions ?? 0;
    return count === 0 ? "" : this.#deps.t("byHand.more", { count, number: formatNumber(count, this.#deps.locale()) });
  }

  /** Every opening starts afresh: no rows until the worker built them, an empty live line, no focus. */
  async open(): Promise<void> {
    this.list = undefined;
    this.live = "";
    this.focus = undefined;
    this.#busy = false;
    await this.#load();
  }

  /**
   * A row's "Entfernen": one edit, one undo step. The rows load again; the focus goes to the row in its place, else
   * the last row, else the heading, and the live line says what went. A refusal keeps the rows and says why.
   */
  async remove(key: string): Promise<void> {
    if (this.#busy) return;
    const before = this.#order();
    const index = before.findIndex((row) => keyOf(row) === key);
    const row = before[index];
    if (row === undefined) return;
    this.#busy = true;
    try {
      const withYear = !row.inPeriod || repeatedDayMonths(this.list?.rows ?? [])(dayMonthKey(row.day));
      const outcome = await this.#deps.edit(editOf(row), withYear);
      if (outcome === false) return;
      if (outcome !== true) {
        this.#say(this.#deps.t("byHand.refused", { reason: outcome }));
        return;
      }
      await this.#load();
      const after = this.#order();
      const next = after[index] ?? after[index - 1];
      this.focus = next === undefined ? "heading" : { key: keyOf(next) };
      this.#say(this.#deps.said());
    } finally {
      this.#busy = false;
    }
  }

  #say(text: string): void {
    this.live = text;
    this.count += 1;
  }

  async #load(): Promise<void> {
    const run = ++this.#run;
    const list = await this.#deps.load();
    if (run === this.#run) this.list = list;
  }

  /** The rows in the order the dialog shows them: those inside the period first. */
  #order(): ByHandRow[] {
    const rows = this.list?.rows ?? [];
    return [...rows.filter((row) => row.inPeriod), ...rows.filter((row) => !row.inPeriod)];
  }

  /** `withYear`: the remove button's name gives the year, where the day and month alone could mean another row's date. */
  #listed(row: ByHandRow, locale: Locale, withYear: boolean): ListedRow {
    const t = this.#deps.t;
    const date = formatDate(row.day, locale, "long");
    const source = row.kind === "exception" ? isolated(textFor(row.name, textLanguage(locale))) : "";
    const removeLabel = t("byHand.removeOn", { kind: row.kind, date: formatDate(row.day, locale, withYear ? "short" : "dayMonth"), source });
    return { key: keyOf(row), row, date, jump: row.inPeriod, text: this.#text(row, locale), removeLabel };
  }

  #text(row: ByHandRow, locale: Locale): string {
    const t = this.#deps.t;
    const i18n = { t, locale };
    switch (row.kind) {
      case "note":
        return t("byHand.note", { text: isolated(row.cut ? `${row.text}…` : row.text) });
      case "override": {
        const value = row.required === 0 ? t("detail.off") : amountText(row.required, i18n);
        const computed = (units: Units): string => (units <= 0 ? t("detail.off") : amountText(units, i18n));
        return t("byHand.override", { value, computed: row.computed === undefined ? "" : computed(row.computed), hasComputed: row.computed === undefined ? "no" : "yes" });
      }
      case "exception":
        return t("byHand.exception", { source: isolated(textFor(row.name, textLanguage(locale))) });
    }
  }
}

/** The day and month of `day`, without the year. */
function dayMonthKey(day: number): number {
  const { month, day: date } = ymdFromDay(day);
  return month * 32 + date;
}

/**
 * The days and months that the rows hold in more than one year, where "3. Jan." alone would name two dates: a plan
 * period can be up to 36 months long.
 */
function repeatedDayMonths(rows: readonly ByHandRow[]): (key: number) => boolean {
  // Plain records: the list is built afresh for each reading and nothing reacts to its changes.
  const yearOf: Record<number, number> = {};
  const repeated: Record<number, boolean> = {};
  for (const row of rows) {
    const key = dayMonthKey(row.day);
    const { year } = ymdFromDay(row.day);
    const seen = yearOf[key];
    if (seen === undefined) yearOf[key] = year;
    else if (seen !== year) repeated[key] = true;
  }
  return (key) => repeated[key] === true;
}

function editOf(row: ByHandRow): ByHandEdit {
  switch (row.kind) {
    case "note":
      return { kind: "note", day: row.day, text: null };
    case "override":
      return { kind: "override", day: row.day, required: null };
    case "exception":
      return { kind: "needExceptionRemove", day: row.day, sourceId: row.sourceId };
  }
}
