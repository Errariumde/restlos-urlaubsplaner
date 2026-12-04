// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the Kalenderquellen dialog (docs/dev/en/reference/calendar-sources.md): its page, the open row with
// its name text and remove confirmation, the live line with the last result, the refusal at the top of the list,
// and where the focus goes after an action. Each action is one edit of the plan on screen; the actions run one
// after another, each on the plan as the one before left it.
import type { EditFailure, PlanEdit } from "../../../engine/file/edit.ts";
import { LIMITS } from "../../../engine/file/limits.ts";
import { textFor } from "../../../engine/file/text.ts";
import type { Color } from "../../../engine/file/types.ts";
import type { SourceMeta } from "../../worker/protocol.ts";
import type { SourceResult } from "./results.ts";

/** A control of a row that takes the focus. */
export type RowControl = "visible" | "edit" | "up" | "down" | "cancel" | "name" | "export";

/** The dialog's pages: the list, the iCal import, another plan's leave, and a source's export. */
export type SourcesPageName = "list" | "ics" | "other" | "export";

/**
 * Where the focus goes once the dialog has updated: a row's control, the first add button, the add button of
 * `adder` (the one that opened a page), or the refusal.
 */
export type FocusTarget = { readonly row: string; readonly control: RowControl } | { readonly adder: string } | "add" | "refusal";

/** The palette slots a source can take, `accent-1` to `accent-8`. */
export const SLOTS = 8;

/** The colour radio of a source's own colour, which the file gave it. */
export const FILE_COLOR = "file";

export interface SourcesDeps {
  /** The plan's sources, as they are now. */
  readonly sources: () => readonly SourceMeta[];
  /** The UI language, for the names. */
  readonly lang: () => string;
  /** `app.edit`: true once the state updated, else the reason or false. */
  readonly edit: (edit: PlanEdit, names: { readonly de: string; readonly en: string }) => Promise<boolean | EditFailure>;
  /** The result in words, from the plan as it is now. */
  readonly resultText: (result: SourceResult) => string;
}

/** A file picked in one of the dialog's file pickers: a `File` has all of it. */
export interface PickedFile {
  readonly name: string;
  readonly size: number;
  text(): Promise<string>;
}

/** A button right after the refusal, which offers the way that fits the file refused. */
export interface RefusalAction {
  readonly label: string;
  readonly run: () => void;
}

/** Why the name field shows an error: no name, or a name over `LIMITS.shortText`. */
export type NameError = "empty" | "long";

/** The colour radio a new source starts with: the first palette slot no source uses, else the slot of its place. */
export function freeSlot(sources: readonly SourceMeta[]): string {
  const used = sources.map((source) => slotOf(source.color));
  for (let slot = 1; slot <= SLOTS; slot++) if (!used.includes(slot)) return `accent-${String(slot)}`;
  return `accent-${String((sources.length % SLOTS) + 1)}`;
}

/** The palette slot `accent-N` of `color`, as its number; undefined for an own colour or an unknown slot. */
export function slotOf(color: Color): number | undefined {
  if (!("slot" in color)) return undefined;
  const match = /^accent-([1-8])$/.exec(color.slot);
  return match ? Number(match[1]) : undefined;
}

/** What an opening of the dialog keeps for its close. */
interface Opening {
  last: SourceResult | undefined;
}

export class SourcesPage {
  readonly #deps: SourcesDeps;

  /** The dialog's page; the iCal import and another plan's page come with their add buttons, the export with a row's action. */
  page = $state<SourcesPageName>("list");
  /** The id of the open row; one at a time. */
  openRow = $state<string | undefined>();
  /** The open row shows its remove confirmation. */
  confirming = $state(false);
  /** The text of the open row's name field. */
  draft = $state("");
  nameError = $state<NameError | undefined>();
  /** The live line: the last action's result, empty on open. */
  live = $state("");
  /** The refusal at the top of the page. */
  refusal = $state<string | undefined>();
  /** Lines under the refusal, such as what a file without events held. */
  refusalDetails = $state.raw<readonly string[]>([]);
  /** The button right after the refusal, such as "Aus iCal-Datei…" for a calendar that isn't a leave export. */
  refusalAction = $state.raw<RefusalAction | undefined>();
  /** Where the focus goes next; the dialog moves it once the page updated, then clears it. */
  focus = $state.raw<FocusTarget | undefined>();
  /** A picked file is being read: the whole add area is unavailable until the read answers. */
  picking = $state(false);
  /**
   * The count of the "Plan angelegt" paragraph, for an opening right after a Create: it shows on the list of that
   * opening until another page shows; `undefined` otherwise.
   */
  created = $state<number | undefined>();
  /** Counts the openings and the picks: a pick's answer counts only while no opening and no pick came after it. */
  #ticket = 0;
  /** This opening's last result; an action keeps writing into the opening it was started in. */
  #opening: Opening = { last: undefined };
  /** The opening of the action that runs, while it runs. */
  #running: Opening | undefined;
  /** The own colours of the sources that had one when the dialog opened: their radio stays until it closes. */
  #fileColors = $state.raw<Readonly<Record<string, Color>>>({});
  /** The actions in flight, one after another. */
  #queue: Promise<void> = Promise.resolve();

  constructor(deps: SourcesDeps) {
    this.#deps = deps;
  }

  get sources(): readonly SourceMeta[] {
    return this.#deps.sources();
  }

  /** The plan has the most sources: the add buttons are disabled, with the line that names the limit. */
  get full(): boolean {
    return this.sources.length >= LIMITS.sources;
  }

  /** A source's name in the UI language. */
  nameOf(source: Pick<SourceMeta, "name">): string {
    return textFor(source.name, this.#deps.lang());
  }

  /** The last action's result, for the hint line when the dialog closes; a colour has none. */
  get last(): SourceResult | undefined {
    return this.#opening.last;
  }

  /**
   * Every opening starts afresh: the list, no row open, an empty live line and no refusal. A pick of an earlier
   * opening that still reads no longer counts, and the add area is enabled. An opening right after a Create passes
   * the count of its paragraph (`created`).
   */
  reset(created?: number): void {
    this.created = created;
    this.page = "list";
    this.openRow = undefined;
    this.confirming = false;
    this.draft = "";
    this.nameError = undefined;
    this.live = "";
    this.refusal = undefined;
    this.refusalDetails = [];
    this.refusalAction = undefined;
    this.focus = undefined;
    this.picking = false;
    this.#ticket++;
    this.#opening = { last: undefined };
    this.#fileColors = Object.fromEntries(this.sources.flatMap((source) => (slotOf(source.color) === undefined ? [[source.id, source.color] as const] : [])));
  }

  /**
   * Waits for the actions in flight, then gives this opening's last result, for the hint line; a new opening before
   * they are done changes neither.
   */
  finish(): Promise<SourceResult | undefined> {
    const opening = this.#opening;
    return this.#queue.then(() => opening.last);
  }

  /** States `result` in the live line and keeps it for the close; an action of an earlier opening only keeps it. */
  announce(result: SourceResult): void {
    this.keep(result);
    if (this.current) this.live = this.#deps.resultText(result);
  }

  /** Keeps `result` for the close of the opening the running action was started in, without stating it. */
  keep(result: SourceResult): void {
    (this.#running ?? this.#opening).last = result;
  }

  /**
   * The running action, or the code outside one, belongs to this opening: an action of an earlier opening changes
   * neither the page, nor the focus, nor the live line.
   */
  get current(): boolean {
    return (this.#running ?? this.#opening) === this.#opening;
  }

  /** Starts reading a picked file: undefined while another pick reads, else the ticket for `counts` and `endPick`. */
  startPick(): number | undefined {
    if (this.picking) return undefined;
    this.picking = true;
    return ++this.#ticket;
  }

  /** The answer of the pick with `ticket` still counts: no opening and no other pick came after it. */
  counts(ticket: number): boolean {
    return ticket === this.#ticket;
  }

  /** The pick with `ticket` has answered: the add area is enabled again, unless a later opening already did. */
  endPick(ticket: number): void {
    if (this.counts(ticket)) this.picking = false;
  }

  /** Shows `text` at the top of the page, with `details` under it and `action` after it, and the focus on it. */
  refuse(text: string, details: readonly string[] = [], action?: RefusalAction): void {
    this.refusal = text;
    this.refusalDetails = details;
    this.refusalAction = action;
    this.focus = "refusal";
  }

  /**
   * Shows another page of the dialog; the refusal, the live line and the "Plan angelegt" paragraph of the page before
   * go. The last result stays for the close.
   */
  show(page: SourcesPageName): void {
    this.page = page;
    this.created = undefined;
    this.live = "";
    this.refusal = undefined;
    this.refusalDetails = [];
    this.refusalAction = undefined;
  }

  /** "Bearbeiten": opens the row and closes any other, or closes it. */
  toggle(id: string): void {
    this.confirming = false;
    this.nameError = undefined;
    if (this.openRow === id) {
      this.openRow = undefined;
      return;
    }
    const source = this.#find(id);
    if (source === undefined) return;
    this.openRow = id;
    this.draft = this.nameOf(source);
  }

  /** A keystroke in the name field; an error clears. */
  input(text: string): void {
    this.draft = text;
    this.nameError = undefined;
  }

  /**
   * Enter or leaving the name field: a changed name is one edit. An empty name shows its error and sends nothing,
   * and so does a name over the limit.
   */
  commitName(): Promise<void> {
    const id = this.openRow;
    if (id === undefined) return this.#queue;
    const name = this.draft.trim();
    if (name === "") {
      this.nameError = "empty";
      return this.#queue;
    }
    if ([...name].length > LIMITS.shortText) {
      this.nameError = "long";
      return this.#queue;
    }
    return this.run(async () => {
      const source = this.#find(id);
      if (source === undefined) return;
      const old = this.nameOf(source);
      if (name === old) return;
      const outcome = await this.#deps.edit({ kind: "sourceRename", id, name }, this.#names(source));
      if (outcome === "name") this.nameError = "long";
      if (outcome !== true) return;
      if (this.openRow === id && this.draft.trim() === name) this.draft = name;
      this.announce({ kind: "renamed", old, name });
    });
  }

  /**
   * Escape in the name field: a changed text, or one with an error, gets the name back, and the dialog stays open
   * (true). Otherwise Escape is the dialog's (false).
   */
  escapeName(): boolean {
    const source = this.openRow === undefined ? undefined : this.#find(this.openRow);
    if (source === undefined) return false;
    const name = this.nameOf(source);
    if (this.draft === name && this.nameError === undefined) return false;
    this.draft = name;
    this.nameError = undefined;
    return true;
  }

  /** The row's checkbox: shows or hides the source in the calendar. */
  setVisible(id: string, visible: boolean): Promise<void> {
    return this.run(async () => {
      const source = this.#find(id);
      if (source === undefined || source.visible === visible) return;
      if ((await this.#deps.edit({ kind: "sourceVisible", id, visible }, this.#names(source))) !== true) return;
      this.announce({ kind: visible ? "shown" : "hidden", name: this.nameOf(source) });
    });
  }

  /**
   * The colour radios' values: the eight slots, and the source's own colour while the dialog is open, when it had
   * one at the opening.
   */
  colorValues(id: string): readonly string[] {
    const slots = Array.from({ length: SLOTS }, (_, index) => `accent-${String(index + 1)}`);
    return Object.hasOwn(this.#fileColors, id) ? [...slots, FILE_COLOR] : slots;
  }

  /** The chosen radio: the source's slot, or its own colour. */
  colorValue(source: SourceMeta): string {
    const slot = slotOf(source.color);
    return slot === undefined ? FILE_COLOR : `accent-${String(slot)}`;
  }

  /** A colour radio: one edit, without a result in the live line, since the radio names itself. */
  chooseColor(id: string, value: string): Promise<void> {
    const color: Color | undefined = value === FILE_COLOR ? (Object.hasOwn(this.#fileColors, id) ? this.#fileColors[id] : undefined) : { slot: value };
    if (color === undefined) return this.#queue;
    return this.run(async () => {
      const source = this.#find(id);
      if (source === undefined || JSON.stringify(source.color) === JSON.stringify(color)) return;
      await this.#deps.edit({ kind: "sourceColor", id, color }, this.#names(source));
    });
  }

  /**
   * "Nach oben" (-1) and "Nach unten" (+1): one place up or down. The focus stays on the pressed button, or goes to
   * the other one when the pressed one is disabled at its new place.
   */
  move(id: string, by: -1 | 1): Promise<void> {
    return this.run(async () => {
      const sources = this.sources;
      const index = sources.findIndex((source) => source.id === id);
      const source = sources[index];
      const to = index + by;
      if (source === undefined || to < 0 || to >= sources.length) return;
      if ((await this.#deps.edit({ kind: "sourceMove", id, to }, this.#names(source))) !== true) return;
      const count = this.sources.length;
      const pressed: RowControl = by < 0 ? "up" : "down";
      const disabled = pressed === "up" ? to === 0 : to === count - 1;
      this.focus = { row: id, control: disabled ? (pressed === "up" ? "down" : "up") : pressed };
      this.announce({ kind: "moved", name: this.nameOf(source), place: to + 1, count });
    });
  }

  /** "Entfernen": the confirmation takes the place of the panel's actions, with the focus on "Abbrechen". */
  askRemove(): void {
    if (this.openRow === undefined) return;
    this.confirming = true;
    this.focus = { row: this.openRow, control: "cancel" };
  }

  /** "Abbrechen" or Escape in the confirmation: the panel's actions come back, with the focus on "Bearbeiten". */
  cancelRemove(): void {
    if (this.openRow === undefined) return;
    this.confirming = false;
    this.focus = { row: this.openRow, control: "edit" };
  }

  /**
   * The confirmation's "Entfernen": one edit. The focus goes to the next row's checkbox, else the previous row's,
   * else the first add button.
   */
  remove(id: string): Promise<void> {
    return this.run(async () => {
      const index = this.sources.findIndex((source) => source.id === id);
      const source = this.sources[index];
      if (source === undefined) return;
      if ((await this.#deps.edit({ kind: "sourceRemove", id }, this.#names(source))) !== true) return;
      if (this.openRow === id) {
        this.openRow = undefined;
        this.confirming = false;
      }
      const after = this.sources;
      const next = after[index] ?? after[index - 1];
      this.focus = next === undefined ? "add" : { row: next.id, control: "visible" };
      this.announce({ kind: "removed", name: this.nameOf(source) });
    });
  }

  #find(id: string): SourceMeta | undefined {
    return this.sources.find((source) => source.id === id);
  }

  /** The source's name in German and English, for the step's label. */
  #names(source: SourceMeta): { de: string; en: string } {
    return { de: textFor(source.name, "de"), en: textFor(source.name, "en") };
  }

  /**
   * Runs `action` after the actions before it, also an import page's add, so the close waits for it. Its result
   * goes to the opening it was started in.
   */
  run(action: () => Promise<void>): Promise<void> {
    const opening = this.#opening;
    const next = this.#queue
      .then(async () => {
        this.#running = opening;
        try {
          await action();
        } finally {
          this.#running = undefined;
        }
      })
      .catch((error: unknown) => {
        console.error(error);
      });
    this.#queue = next;
    return next;
  }
}
