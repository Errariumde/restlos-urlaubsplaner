// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The queue of one recovery copy: what the copy should be, and the one request at a time that gets it there.
import { LIMITS, utf8Length } from "../../engine/file/limits.ts";
import { EngineError } from "../worker/client.ts";
import type { PlanIdentity, Snapshot } from "../worker/protocol.ts";
import { told } from "./listener.ts";
import { isDownload, type CopyRecord } from "./record.ts";

/** The base of a copy; its fingerprint is undefined when its whole content isn't known. */
export interface CopyBase {
  readonly id: string;
  readonly revision: number;
  readonly fingerprint: string | undefined;
}

/** What a copy keeps of a plan: the text, its base, whether a download wrote the base, and whether the text differs from it. */
export interface CopyContent {
  readonly text: string;
  readonly base: CopyBase;
  readonly downloaded: boolean;
  readonly changed: boolean;
}

/**
 * What the copy should be: "content" is what is on screen, or for an unchanged plan what its base asks for; "downloaded"
 * the text of the last download; "restored" the copy as it was restored; "none" no copy; "off" no copy unless the
 * switch is on in the store.
 */
export type WantedCopy = "content" | "downloaded" | "restored" | "none" | "off";

export interface CopyQueueDeps {
  /** What is on screen, from the worker. An `EngineError` is a failed copy; any other rejection, as by a stopped worker, isn't. */
  snapshot(): Promise<Snapshot>;
  /** Writes the copy; "off" when the switch is off, which deleted every copy; "refused" when it is a newer app's, which left the copy before. */
  write(content: CopyContent): Promise<"written" | "off" | "refused">;
  /** Writes a restored copy as it was stored; it answers as `write` does. */
  putBack(copy: CopyRecord): Promise<"written" | "off" | "refused">;
  remove(): Promise<void>;
  /** Deletes the copy unless the switch is "on" in the store. */
  removeOff(): Promise<"removed" | "on">;
  /** A copy was written. */
  onwritten(): void;
  /** A write, or the snapshot for it, failed; the copy before stays. */
  onfailed(what: "content" | "downloaded" | "restored"): void;
  /** This write found the switch off, or a newer app's; another tab may have turned it on since. */
  onoff(): void;
  /** `stored` or `pending` may have changed. */
  onstate(): void;
}

const sameFile = (a: Pick<CopyBase, "id" | "revision">, b: Pick<CopyBase, "id" | "revision">): boolean => a.id === b.id && a.revision === b.revision;
const sameBase = (a: CopyBase, b: CopyBase): boolean => sameFile(a, b) && a.fingerprint === b.fingerprint;

/**
 * One transaction runs at a time and ends before the next, and one snapshot is asked for at a time. The newest wanted
 * state replaces the one that waits. A snapshot's answer counts only when nothing was wanted since it was asked for, so
 * a late one never brings a copy back or replaces a newer one. What failed waits for the next call.
 *
 * A queue is for one `copyId`. When another tab took the copy's lock, `successor` makes the queue of the plan's new
 * `copyId`, which knows the plan's base and last download.
 *
 * The queue of a restored plan starts with the copy as it is stored. Until the first save, that copy's base is the
 * base: the worker, which opened the changed text, names another one. A restored download is its own base. With
 * `original`, that copy stays under another `copyId`: this queue's own starts empty and nothing is put back.
 */
export class CopyQueue {
  readonly #deps: CopyQueueDeps;
  #wanted: WantedCopy = "none";
  /** Counts the wanted states. */
  #count = 0;
  /** The wanted state isn't reached. */
  #pending = false;
  /** The last try at the wanted state failed. */
  #stalled = false;
  #asking = false;
  #writing = false;
  #held = false;
  /** The next snapshot is asked for in spite of the hold. */
  #urgent = false;
  #stored = false;
  /** The last write was refused, so the store holds less than was wanted. */
  #behind = false;
  /** Counts the calls of `unsure`. */
  #unsures = 0;
  /** The wanted text of the download takes the place of changes that are to go: if it can't be written, no copy is wanted. */
  #discarding = false;
  /** The last download, until a save through a handle. */
  #download: { readonly text: string; readonly base: PlanIdentity } | undefined;
  /** The base a handle gave; an opened file's or a new plan's once a snapshot named it. */
  #base: PlanIdentity | undefined;
  /** The copy as it was restored, until the first save; without its text when the original stays. */
  #restored: CopyRecord | undefined;
  readonly #original: boolean;
  #retired: Promise<void> | undefined;
  #empty: (() => void) | undefined;

  constructor(deps: CopyQueueDeps, restored?: CopyRecord, original = false) {
    this.#deps = deps;
    this.#restored = original && restored !== undefined ? { ...restored, text: "" } : restored;
    this.#original = original;
    this.#stored = restored !== undefined && !original;
  }

  /** The store holds the copy, for certain. */
  get stored(): boolean {
    return this.#stored;
  }

  /** The wanted state isn't reached, or the store didn't take it. */
  get pending(): boolean {
    return this.#pending || this.#writing || this.#behind;
  }

  /** The text of the last download is kept here; a copy's base can be a download's without it. */
  get hasDownload(): boolean {
    return this.#download !== undefined || (!this.#original && this.#restored !== undefined && isDownload(this.#restored));
  }

  /** `discard` puts the copy back as it was restored, if copies are possible. */
  get putsBack(): boolean {
    return this.#restored !== undefined && !this.#original && this.#stored;
  }

  /** The wanted state waits for a snapshot of the plan. */
  get needsPlan(): boolean {
    return this.#pending && this.#wanted === "content";
  }

  want(state: WantedCopy): void {
    // Without a download there is nothing to put in the copy's place.
    if (this.#retired !== undefined || (state === "downloaded" && !this.hasDownload)) return;
    this.#wanted = state;
    this.#discarding = false;
    this.#count++;
    this.#urgent = false;
    this.#stalled = false;
    this.#pending = true;
    this.#next();
    this.#told();
  }

  /** The store may not hold the copy any more: another tab could have the copy's lock meanwhile. */
  unsure(): void {
    this.#unsures++;
    this.#stored = false;
    this.#told();
  }

  /**
   * The changes go. A restored copy is put back as it was, if it is stored and copies are `possible`: they are on and
   * can be kept. Else the text of the last download is the copy, or there is none.
   */
  discard(possible: boolean): void {
    if (possible && this.putsBack) {
      this.want("restored");
      return;
    }
    this.want(this.hasDownload ? "downloaded" : "none");
    // A put-back that isn't taken leaves what is stored.
    this.#discarding = this.#download !== undefined;
  }

  /** A save by download is committed: its text is the copy. */
  downloaded(text: string, base: PlanIdentity): void {
    if (this.#retired !== undefined) return;
    this.#restored = undefined;
    this.#download = { text, base };
    this.want("downloaded");
  }

  /** A save through a handle is committed and made `base`: there is nothing to keep. */
  saved(base: PlanIdentity): void {
    if (this.#retired !== undefined) return;
    this.#restored = undefined;
    this.#download = undefined;
    this.#base = base;
    this.want("none");
  }

  /** No snapshot is asked for while a gesture or a change is going on. */
  hold(on: boolean): void {
    this.#held = on;
    this.#next();
  }

  /** The page is hidden: what waits runs at once, also during a hold. */
  flush(): void {
    if (this.#retired !== undefined || !this.#pending) return;
    this.#urgent = true;
    this.#stalled = false;
    this.#next();
  }

  /**
   * The plan is gone from the screen. Takes no more states, tries what waits once, and ends when the queue is empty or
   * that failed.
   */
  retire(): Promise<void> {
    if (this.#retired !== undefined) return this.#retired;
    this.#retired = new Promise((resolve) => (this.#empty = resolve));
    this.#stalled = false;
    this.#next();
    return this.#retired;
  }

  /**
   * The queue of the same plan's new copy, under the hold of this one, with nothing wanted yet. This queue drops what
   * waits and takes no more states: its copy is another tab's.
   */
  successor(deps: CopyQueueDeps): CopyQueue {
    const next = new CopyQueue(deps, this.#restored, this.#original);
    next.#stored = false;
    next.#download = this.#download;
    next.#base = this.#base;
    next.#held = this.#held;
    this.#count++;
    this.#pending = false;
    void this.retire();
    return next;
  }

  #next(): void {
    if (this.#writing) return;
    if (!this.#pending || this.#stalled) {
      this.#empty?.();
      return;
    }
    if (this.#wanted === "none" || this.#wanted === "off") void this.#remove(this.#wanted);
    else if (this.#wanted === "downloaded") void this.#writeDownload();
    else if (this.#wanted === "restored") void this.#putBack(this.#restored!, "restored");
    else if (!this.#asking && (!this.#held || this.#urgent || this.#retired !== undefined)) void this.#ask();
  }

  async #ask(): Promise<void> {
    const count = this.#count;
    this.#asking = true;
    this.#urgent = false;
    let snapshot: Snapshot | undefined;
    let refused = false;
    try {
      snapshot = await this.#deps.snapshot();
    } catch (error) {
      // Otherwise the worker says so itself, or was stopped on purpose.
      refused = error instanceof EngineError;
    }
    this.#asking = false;
    if (count === this.#count) {
      if (snapshot !== undefined) {
        this.#take(snapshot);
        return;
      }
      this.#stalled = true;
      if (refused) told(() => this.#deps.onfailed("content"));
    }
    this.#next();
  }

  /** The answer to the newest wanted state. */
  #take({ text, changed, base }: Snapshot): void {
    const restored = this.#restored;
    // On another base, the worker committed a save the queue hasn't heard of.
    if (restored !== undefined && sameFile(base, restored)) {
      const { id, revision, fingerprint, downloaded } = restored;
      if (!isDownload(restored)) void this.#write("content", { text, base: { id, revision, fingerprint }, downloaded, changed: true });
      else if (changed) void this.#write("content", { text, base, downloaded: true, changed });
      else if (this.#original) void this.#remove("none");
      else void this.#writeDownload();
      return;
    }
    const downloaded = this.#download !== undefined && sameBase(base, this.#download.base);
    // After a download, a base that nobody named yet may be the next download's.
    if (this.#download === undefined && restored === undefined) this.#base ??= base;
    if (changed) void this.#write("content", { text, base, downloaded, changed });
    else if (downloaded) void this.#writeDownload();
    else if (this.#base !== undefined && sameBase(base, this.#base)) void this.#remove("none");
    else {
      // A save the queue hasn't heard of made this base; only the save says whether the copy may go.
      this.#stalled = true;
      this.#next();
    }
  }

  async #writeDownload(): Promise<void> {
    if (this.#restored !== undefined) return this.#putBack(this.#restored, "downloaded");
    const { text, base } = this.#download!;
    await this.#write("downloaded", { text, base, downloaded: true, changed: false });
  }

  async #write(what: "content" | "downloaded", content: CopyContent): Promise<void> {
    await this.#put(what, () => this.#deps.write(content));
  }

  async #putBack(copy: CopyRecord, what: "downloaded" | "restored"): Promise<void> {
    await this.#put(what, () => this.#deps.putBack(copy));
  }

  async #put(what: "content" | "downloaded" | "restored", write: () => Promise<"written" | "off" | "refused">): Promise<void> {
    const count = this.#count;
    this.#writing = true;
    let result: "written" | "off" | "refused" | undefined;
    try {
      result = await write();
    } catch {
      // The copy before is still there.
    }
    this.#writing = false;
    if (result === "written" || result === "off") this.#stored = result === "written";
    if (result !== undefined) this.#behind = result === "refused";
    // A download that no write can store counts as refused.
    const refused = result === "refused" || (result === undefined && utf8Length(this.#download?.text ?? "") > LIMITS.fileBytes);
    if (refused && this.#discarding && count === this.#count) this.#wanted = "none";
    else this.#ended(count, result !== undefined);
    if (result === "written") {
      told(() => this.#deps.onwritten());
    } else if (result !== undefined) told(() => this.#deps.onoff());
    else if (count === this.#count) told(() => this.#deps.onfailed(what));
    this.#next();
    this.#told();
  }

  async #remove(why: "none" | "off"): Promise<void> {
    const count = this.#count;
    const stored = this.#stored;
    const unsures = this.#unsures;
    const stays = (): void => {
      if (unsures === this.#unsures) this.#stored = stored;
    };
    this.#writing = true;
    // Not for certain while it is deleted.
    this.#stored = false;
    this.#told();
    let done = false;
    try {
      const result = why === "off" ? await this.#deps.removeOff() : await this.#deps.remove();
      done = true;
      if (result === "on") stays();
      else this.#behind = false;
    } catch {
      // It stays wanted.
      stays();
    }
    this.#writing = false;
    this.#ended(count, done);
    this.#next();
    this.#told();
  }

  #told(): void {
    told(() => this.#deps.onstate());
  }

  /** A transaction that began at `count` ended. */
  #ended(count: number, done: boolean): void {
    if (count !== this.#count) return;
    if (done) this.#pending = false;
    else this.#stalled = true;
  }
}
