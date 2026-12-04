// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the start screen's recovery copies (docs/dev/en/reference/start-screen.md, "Recovery copies"): when they
// are read, what shows of them, the question before a deletion, the status line and where the focus goes.
import type { DayNumber } from "../../engine/days.ts";
import type { How } from "../files/revisions.ts";
import type { Discarded } from "./copies.ts";
import type { CopyKind, CopyRow } from "./list.ts";
import type { ExportedCopy, FoundCopies, RefusedCopy } from "./recovery.svelte.ts";

/** What the revision record says of a copy whose base it is above. */
export interface CopyNote {
  readonly newest: number;
  readonly date: DayNumber;
  readonly how: How;
}

export interface RestoreListDeps {
  /** Reads the copies that can be offered; rejects when they can't be read. */
  readonly look: () => Promise<FoundCopies>;
  /** Tells apart the states of the copies' storage and switch. */
  readonly state: () => string;
  /** The copies can't be read any more. */
  readonly lost: () => boolean;
  /** Ends when the copy of the plan that was closed is free. */
  readonly settled: () => Promise<void>;
  /** Ends when the copy whose restore ended is free. */
  readonly freed: () => Promise<void>;
  readonly note: (row: CopyRow) => Promise<CopyNote | undefined>;
  readonly refused: () => ReadonlyMap<string, RefusedCopy>;
  /** A copy is being restored, or the open dialog says why it wasn't. */
  readonly restoring: () => boolean;
  /** Something else is going on that a row's buttons wait for. */
  readonly busy: () => boolean;
  readonly discard: (rows: readonly CopyRow[]) => Promise<Discarded>;
  readonly export: (row: CopyRow) => Promise<ExportedCopy | "gone" | "unavailable">;
  /** Downloads the text of a copy. */
  readonly download: (file: ExportedCopy) => void;
  /** The row with the focus in it, "part" for another element of the list. */
  readonly at: () => { readonly row: string } | "part" | undefined;
  readonly hidden: () => boolean;
  /** Runs `run` in the next frame. */
  readonly frame: (run: () => void) => void;
  /** Milliseconds that only go up. */
  readonly now: () => number;
  /** Calls `run` after `ms` milliseconds; returns the function that takes it back. */
  readonly later: (ms: number, run: () => void) => () => void;
}

/** A copy in the list. */
export interface ListedCopy {
  readonly row: CopyRow;
  /** Its kind, with a refusal in this page session. */
  readonly kind: CopyKind;
  readonly note: CopyNote | undefined;
}

/** What the status line says. */
export type ListMessage =
  | { readonly kind: "unsaved"; readonly count: number }
  | { readonly kind: "discarded"; readonly count: number; readonly kept: number; readonly failed: number }
  | { readonly kind: "exported"; readonly name: string }
  | { readonly kind: "gone" | "unavailable" | "off" | "offNewer" | "offFailed" };

/** Where the focus goes: to the first button of a row, the screen's heading or the downloads' button. */
export interface ListFocus {
  readonly to: { readonly row: string } | "heading" | "downloads";
  /** Only when nothing has it any more. */
  readonly lost: boolean;
}

/** The copies to delete, while the user is asked. */
export interface DiscardQuestion {
  readonly kind: "unsaved" | "downloaded" | "unreadable" | "all";
  /** As they showed when the question came. */
  readonly rows: readonly CopyRow[];
}

/** What the user did that the list is shown after. */
interface End {
  /** The copy it was about, whose row gives the focus on. */
  readonly id?: string;
  readonly message?: ListMessage;
  /** Where the focus goes instead. */
  readonly focus?: () => ListFocus["to"];
  /** Called right before the list is shown. */
  readonly done?: () => void;
}

/** The rows that show above the buttons before "Alle anzeigen". */
const FIRST_ROWS = 2;

/** When a list with a held copy is read again, in milliseconds after it showed. */
const QUERIES = [1000, 3000, 10_000] as const;

interface Found {
  readonly held: boolean;
  readonly rows: readonly { readonly row: CopyRow; readonly note: CopyNote | undefined }[];
}

/** Reads for other tabs' messages are so far apart, in milliseconds. */
const MESSAGE_MS = 1000;

/** One showing of the start screen. */
class Showing {
  readonly start: number;
  /** The plan that was closed still has its copy. */
  waiting = true;
  /** The reads that run, one after the other. */
  loop: Promise<void> | undefined;
  /** The list was read. */
  read = false;
  /** Read again once nothing holds it up. */
  again = false;
  /** Counts what makes a read that runs old. */
  epoch = 0;
  /** What the user did, for the read that comes after it. */
  ends: End[] = [];
  /** When another tab's message was last read for, and what takes back the read that waits. */
  heard: number | undefined;
  cancelHeard: (() => void) | undefined;
  constructor(start: number) {
    this.start = start;
  }
}

const idsOf = (list: readonly ListedCopy[]): readonly string[] => list.map(({ row }) => row.copyId);

export class RestoreList {
  readonly #deps: RestoreListDeps;
  #rows = $state.raw<Found["rows"]>([]);
  readonly #listed = $derived.by<readonly ListedCopy[]>(() =>
    this.#rows.map(({ row, note }) => ({ row, note, kind: this.#deps.refused().get(row.copyId) ?? row.kind })),
  );
  readonly #section = $derived(this.#listed.filter(({ kind }) => kind !== "downloaded"));
  readonly #downloads = $derived(this.#listed.filter(({ kind }) => kind === "downloaded"));
  #all = $state(false);
  #open = $state(false);
  #question = $state.raw<DiscardQuestion>();
  #deleting = $state(false);
  #messages = $state.raw<readonly ListMessage[]>([]);
  #count = $state(0);
  #due = $state.raw<readonly ListMessage[]>([]);
  #focus = $state.raw<ListFocus>();
  #showing: Showing | undefined;
  #first: Promise<void> = Promise.resolve();
  #cancelTimer: () => void = () => undefined;
  #isHeld = false;
  #state = "";
  /** The unsaved copies that were there at the last read. */
  #known: readonly string[] = [];
  #pressed = false;
  /** A found list that waits for the pointer's release. */
  #late: Found | undefined;
  /** The copy whose restore began last, until it ended. */
  #restoring: string | undefined;
  /** What goes on that reads and presses wait for. */
  #work: "discard" | "export" | "off" | undefined;

  constructor(deps: RestoreListDeps) {
    this.#deps = deps;
  }

  /** The copies above the buttons: with unsaved changes, or unreadable. */
  get section(): readonly ListedCopy[] {
    return this.#section;
  }

  /** Those of the section that show. */
  get shown(): readonly ListedCopy[] {
    return this.#all ? this.#section : this.#section.slice(0, FIRST_ROWS);
  }

  /** The unchanged copies of downloads. */
  get downloads(): readonly ListedCopy[] {
    return this.#downloads;
  }

  /** The downloads show. */
  get open(): boolean {
    return this.#open;
  }

  get unsaved(): number {
    return this.#section.filter(({ kind }) => kind === "unsaved").length;
  }

  get question(): DiscardQuestion | undefined {
    return this.#question;
  }

  /** The copies asked about are being deleted. */
  get deleting(): boolean {
    return this.#deleting;
  }

  /** What the status line says, in this order. */
  get messages(): readonly ListMessage[] {
    return this.#messages;
  }

  /** Counts the messages, so that the same one is announced again. */
  get messageCount(): number {
    return this.#count;
  }

  /** What the status line is to say once no dialog is open (`tell`). */
  get due(): readonly ListMessage[] {
    return this.#due;
  }

  /** Where the focus is to go once no dialog is open (`focused`). */
  get focus(): ListFocus | undefined {
    return this.#focus;
  }

  /** The start screen shows, or is about to: reads the list, once. Ends with that read. */
  show(): Promise<void> {
    if (this.#showing !== undefined) return this.#first;
    const showing = (this.#showing = new Showing(this.#deps.now()));
    this.#plan();
    this.#first = this.#deps.settled().then(async () => {
      if (showing !== this.#showing) return;
      showing.waiting = false;
      await this.read();
    });
    return this.#first;
  }

  /** The start screen is gone, and with it its list. */
  hide(): void {
    this.#showing?.cancelHeard?.();
    this.#showing = undefined;
    this.#cancelTimer();
    this.#rows = [];
    this.#known = [];
    this.#all = this.#open = this.#deleting = this.#isHeld = this.#pressed = false;
    this.#messages = this.#due = [];
    this.#question = this.#focus = this.#late = this.#restoring = this.#work = undefined;
  }

  /** Reads the list again: the page shows again, or something may have changed. Ends with the reads that are due. */
  read(): Promise<void> {
    const showing = this.#showing;
    if (showing === undefined) return Promise.resolve();
    showing.again = true;
    return this.#run(showing);
  }

  /** Another tab discarded, restored or freed a copy: a read, a second after the one before. A hidden page looks when it shows. */
  othersChanged(): void {
    const showing = this.#showing;
    if (showing === undefined || showing.cancelHeard !== undefined || this.#deps.hidden()) return;
    const wait = showing.heard === undefined ? 0 : showing.heard + MESSAGE_MS - this.#deps.now();
    if (wait <= 0) {
      showing.heard = this.#deps.now();
      void this.read();
      return;
    }
    showing.cancelHeard = this.#deps.later(wait, () => {
      showing.cancelHeard = undefined;
      this.othersChanged();
    });
  }

  /** The storage or the switch may have changed. */
  stateChanged(): void {
    if (this.#showing?.read === true && this.#deps.state() !== this.#state) void this.read();
  }

  /** A pointer went down or up: nothing moves under a pressed one. */
  pointer(pressed: boolean): void {
    this.#pressed = pressed;
    const showing = this.#showing;
    if (pressed || this.#late === undefined) return;
    // After the click that comes with the release.
    this.#deps.frame(() => {
      const late = this.#late;
      if (showing === undefined || showing !== this.#showing || this.#pressed || late === undefined) return;
      this.#late = undefined;
      if (this.#blocked) showing.again = true;
      else this.#apply(late);
    });
  }

  /** "Alle anzeigen": the first row that was hidden takes the focus. */
  showAll(): void {
    const first = this.#section[FIRST_ROWS];
    this.#all = true;
    if (first !== undefined) this.#move({ row: first.row.copyId });
  }

  /** The button of the downloads. */
  toggle(): void {
    this.#open = !this.#open;
  }

  /** A press of a row's button, of "Alle verwerfen…" or of the checkbox: whether it counts. */
  press(): boolean {
    if (this.#blocked || this.#deleting || this.#deps.busy()) return false;
    this.#messages = this.#due = [];
    return true;
  }

  /** The restore of the copy begins; a read that runs may find it held. */
  restores(row: CopyRow): void {
    this.#begin();
    this.#restoring = row.copyId;
  }

  /** The restore failed at its copy. */
  async failed(row: CopyRow, why: "gone" | "unavailable"): Promise<void> {
    if (why === "unavailable") {
      this.#say({ kind: "unavailable" });
      this.#resume();
    } else await this.#refresh({ id: row.copyId, message: { kind: "gone" } });
  }

  /**
   * No restore runs any more, and the open dialog is gone. A download that was refused is in the section now, where its
   * row takes the focus.
   */
  restoreEnded(): void {
    const id = this.#restoring;
    this.#restoring = undefined;
    if (id !== undefined && this.#deps.refused().has(id) && this.#rows.some(({ row }) => row.copyId === id && row.kind === "downloaded")) {
      this.#reveal(id);
      this.#move({ row: id });
    }
    this.#resume();
  }

  /** "Verwerfen…" of a row: asks first. */
  ask({ row, kind }: ListedCopy): void {
    this.#question = { kind: kind === "unsaved" || kind === "downloaded" ? kind : "unreadable", rows: [row] };
  }

  /** "Alle verwerfen…": asks about the downloads that show now. */
  askAll(): void {
    this.#question = { kind: "all", rows: this.#downloads.map(({ row }) => row) };
  }

  /** "Abbrechen"; not while the copies are being deleted. */
  cancel(): void {
    if (this.#deleting) return;
    this.#question = undefined;
    this.#resume();
  }

  /** "Verwerfen": deletes the copies asked about that are as they showed and that no tab holds. */
  async confirm(): Promise<void> {
    const question = this.#question;
    const showing = this.#showing;
    if (question === undefined || this.#deleting) return;
    this.#begin();
    this.#deleting = true;
    this.#work = "discard";
    const result = await this.#deps.discard(question.rows).catch(() => undefined);
    if (showing !== this.#showing) return;
    this.#work = undefined;
    // The question stays until the list is read.
    const done = (): void => {
      this.#deleting = false;
      this.#question = undefined;
    };
    if (result === undefined) {
      done();
      this.#say({ kind: "unavailable" });
      this.#resume();
    } else if (question.kind === "all") {
      const message: ListMessage = { kind: "discarded", count: result.discarded, kept: result.kept, failed: result.failed };
      await this.#refresh({ message, done, focus: () => (this.#downloads.length > 0 ? "downloads" : "heading") });
    } else {
      const message: ListMessage = result.discarded > 0 ? { kind: "discarded", count: 1, kept: 0, failed: 0 } : { kind: "gone" };
      const id = question.rows[0]?.copyId;
      await this.#refresh(id === undefined ? { message, done } : { id, message, done });
    }
  }

  /** "Als Datei sichern"; its lock counts as held by a tab until the export ends. */
  async export(row: CopyRow): Promise<void> {
    const showing = this.#showing;
    this.#begin();
    this.#work = "export";
    const result = await this.#deps.export(row);
    if (showing !== this.#showing) return;
    this.#work = undefined;
    if (typeof result === "object") {
      this.#deps.download(result);
      this.#say({ kind: "exported", name: result.name });
      this.#resume();
    } else await this.failed(row, result);
  }

  /** The copies are counted for the question whether to turn them off, which then shows. */
  offBegins(): void {
    this.#begin();
    this.#work = "off";
  }

  /**
   * That question is gone: the copies are deleted and off, their switch is a newer version's, the turning off failed,
   * their storage went before it was tried, or nothing came of it.
   */
  async offEnded(how?: "off" | "newer" | "failed" | "unavailable"): Promise<void> {
    this.#work = undefined;
    if (how === undefined || how === "failed" || how === "unavailable") {
      if (how === "failed") this.#say({ kind: "offFailed" });
      else if (how === "unavailable") this.#say({ kind: "unavailable" });
      this.#resume();
      return;
    }
    // Before the dialog gives it back to the checkbox, which goes.
    this.#move("heading");
    await this.#refresh({ message: { kind: how === "off" ? "off" : "offNewer" }, focus: () => "heading" });
  }

  /** The focus is where it was to go. */
  focused(): void {
    this.#focus = undefined;
  }

  /** The status line says what is due. */
  tell(): void {
    if (this.#due.length === 0) return;
    this.#messages = this.#due;
    this.#count += 1;
    this.#due = [];
  }

  /** The list stays as it is, and takes no presses. */
  get #blocked(): boolean {
    return this.#work !== undefined || this.#deps.restoring();
  }

  /** Reads what became due while the list was blocked. */
  #resume(): void {
    if (this.#showing?.again === true) void this.read();
  }

  /** One read at a time, until none is due or the list is blocked. A read that something made old is made again. */
  #run(showing: Showing): Promise<void> {
    if (showing.loop !== undefined) return showing.loop;
    if (this.#blocked) return Promise.resolve();
    const loop = async (): Promise<void> => {
      try {
        while (showing === this.#showing && showing.again && !this.#blocked) {
          showing.again = false;
          const { epoch } = showing;
          const found = await this.#find();
          if (showing !== this.#showing) return;
          if (epoch !== showing.epoch || this.#blocked) showing.again = true;
          else if (showing.ends.length > 0) for (const end of showing.ends.splice(0)) this.#apply(found, end);
          else if (this.#pressed) this.#late = found;
          else this.#apply(found);
        }
      } finally {
        // In the step of the last look at what is due: a read that comes later starts anew.
        showing.loop = undefined;
      }
    };
    showing.loop = loop();
    return showing.loop;
  }

  /** Whatever was found before is old. */
  #begin(): void {
    const showing = this.#showing;
    if (showing !== undefined) {
      showing.epoch += 1;
      if (this.#late !== undefined) showing.again = true;
    }
    this.#late = undefined;
  }

  #say(message: ListMessage): void {
    this.#due = [...this.#due.filter(({ kind }) => kind !== message.kind), message];
  }

  #move(to: ListFocus["to"], lost = false): void {
    this.#focus = { to, lost };
  }

  /** The row shows, also behind "Alle anzeigen". */
  #reveal(id: string): void {
    if (idsOf(this.#section).indexOf(id) >= FIRST_ROWS) this.#all = true;
  }

  /** The copies there are; undefined when they can't be told. */
  async #find(): Promise<Found | undefined> {
    await this.#deps.freed();
    try {
      const { rows, held } = await this.#deps.look();
      const notes: Found["rows"][number][] = [];
      for (const row of rows) notes.push({ row, note: await this.#deps.note(row) });
      return { held, rows: notes };
    } catch {
      return undefined;
    }
  }

  /** A copy went elsewhere. Without the storage none can be told to have gone. */
  #gone(): ListMessage | undefined {
    return this.#deps.lost() ? undefined : { kind: "gone" };
  }

  /** Reads the list after what the user did. */
  async #refresh(end: End): Promise<void> {
    this.#begin();
    this.#showing?.ends.push(end);
    await this.read();
  }

  /**
   * Shows what was found; rows keep their place by key. A row that goes with the focus in it gives it to the next one,
   * and so does a question about it.
   */
  #apply(found: Found | undefined, end: End = {}): void {
    const showing = this.#showing;
    if (showing === undefined) return;
    end.done?.();
    const before = { section: idsOf(this.#section), downloads: idsOf(this.#downloads) };
    const at = this.#deps.at();
    const asked = this.#question;
    showing.read = true;
    this.#state = this.#deps.state();
    if (found !== undefined || this.#deps.lost()) {
      this.#rows = found?.rows ?? [];
      this.#isHeld = found?.held ?? false;
    }
    this.#plan();
    let { message } = end;
    let id = end.id ?? (typeof at === "object" ? at.row : undefined);
    let moved: ListFocus["to"] | undefined;
    const ids = idsOf(this.#listed);
    if (asked !== undefined && !this.#deleting && !asked.rows.some(({ copyId }) => ids.includes(copyId))) {
      this.#question = undefined;
      message ??= this.#gone() ?? { kind: "unavailable" };
      if (asked.kind === "all") moved = this.#downloads.length > 0 ? "downloads" : "heading";
      else id = asked.rows[0]?.copyId;
    }
    // A row that went before gave its focus on then.
    const wasThere = id !== undefined && (before.section.includes(id) || before.downloads.includes(id));
    if (id !== undefined && wasThere) {
      const group = before.section.includes(id) ? "section" : "downloads";
      const now = idsOf(group === "section" ? this.#section : this.#downloads);
      if (now.includes(id)) {
        if (group === "section") this.#reveal(id);
        if (moved === undefined && end.focus === undefined) this.#move({ row: id }, true);
      } else {
        message ??= this.#gone();
        moved ??= this.#next(before[group], id, group === "section" ? idsOf(this.shown) : now);
      }
    } else if (at === "part") this.#move("heading", true);
    moved = end.focus?.() ?? moved;
    if (moved !== undefined) this.#move(moved);
    const unsaved = this.#section.filter(({ kind }) => kind === "unsaved").map(({ row }) => row.copyId);
    const isNew = unsaved.some((copyId) => !this.#known.includes(copyId));
    this.#known = unsaved;
    if (message !== undefined) this.#say(message);
    if (isNew) this.#say({ kind: "unsaved", count: unsaved.length });
    else {
      // A count that isn't true any more.
      const holds = (said: ListMessage): boolean => said.kind !== "unsaved" || said.count === unsaved.length;
      if (!this.#messages.every(holds)) this.#messages = this.#messages.filter(holds);
      if (!this.#due.every(holds)) {
        this.#due = this.#due.filter(holds);
        if (unsaved.length > 0) this.#say({ kind: "unsaved", count: unsaved.length });
      }
    }
  }

  /** The row after `id` that still shows, else the one before it. */
  #next(before: readonly string[], id: string, shown: readonly string[]): ListFocus["to"] {
    const index = before.indexOf(id);
    const row = [...before.slice(index + 1), ...before.slice(0, index).reverse()].find((other) => shown.includes(other));
    return row === undefined ? "heading" : { row };
  }

  /** Sets the next query, while a copy is held that can become free. */
  #plan(): void {
    this.#cancelTimer();
    const showing = this.#showing;
    if (showing === undefined || !(this.#isHeld || showing.waiting)) return;
    const passed = this.#deps.now() - showing.start;
    const next = QUERIES.find((query) => query > passed);
    if (next === undefined) return;
    this.#cancelTimer = this.#deps.later(next - passed, () => {
      this.#plan();
      void this.read();
    });
  }
}
