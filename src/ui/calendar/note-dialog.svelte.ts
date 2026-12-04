// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { DayNumber } from "../../engine/days.ts";
import type { EditFailure } from "../../engine/file/edit.ts";
import { LIMITS, textLength } from "../../engine/file/limits.ts";
import { formatNumber } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";
import type { Translate } from "./label.ts";
import type { NoteDrafts } from "./note-drafts.svelte.ts";

/** From how many code points of the trimmed text the counter shows. */
export const COUNTER_FROM = 1800;

/** How long the typing pauses before the counter is said, in milliseconds. */
export const SPEAK_AFTER = 1000;

export interface NoteDialogDeps {
  readonly day: DayNumber;
  /** The day's note as the plan has it; undefined without one. */
  readonly note: string | undefined;
  readonly drafts: NoteDrafts;
  /** Saves the trimmed text, `null` to delete the note: true when it was saved, the reason when it was refused. */
  readonly onsave: (text: string | null) => Promise<boolean | EditFailure>;
  readonly i18n: { readonly t: Translate; readonly locale: Locale };
}

/**
 * The state of the dialog that writes a day's note (docs/dev/en/reference/day-detail.md): the text,
 * the counter from 1800 code points of the trimmed text, the refusal over 2000 without asking the worker, and the
 * draft, kept per date in page memory while the text differs from the note.
 */
export class NoteDialogState {
  readonly #deps: NoteDialogDeps;
  #text = $state("");
  #restored = $state(false);
  /** Why the last save was refused; `false` when the worker didn't answer. */
  #refusal = $state<EditFailure | false | undefined>();
  #busy = false;
  #spoken = $state("");
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(deps: NoteDialogDeps) {
    this.#deps = deps;
    const saved = deps.note ?? "";
    const draft = deps.drafts.get(deps.day);
    if (draft === undefined || draft === saved) {
      deps.drafts.drop(deps.day);
      this.#text = saved;
    } else {
      this.#text = draft;
      this.#restored = true;
    }
  }

  get text(): string {
    return this.#text;
  }

  /** Whether the text shown is a draft from before, not the note. */
  get restored(): boolean {
    return this.#restored;
  }

  /** Whether the day has a note, which "Notiz löschen" deletes. */
  get hasNote(): boolean {
    return this.#deps.note !== undefined;
  }

  /** The trimmed text's length in code points, as the worker counts it. */
  get length(): number {
    return textLength(this.#text.trim());
  }

  /** The text is longer than a note can be. */
  get invalid(): boolean {
    return this.length > LIMITS.longText;
  }

  /** The line below the field: how many characters are left, or how many too many; undefined under 1800. */
  get counter(): string | undefined {
    const length = this.length;
    if (length < COUNTER_FROM) return undefined;
    // Called on the catalog, not taken off it: the page's `i18n.t` is a method that reads the locale.
    const { locale } = this.#deps.i18n;
    const t: Translate = (key, args) => this.#deps.i18n.t(key, args);
    const count = Math.abs(LIMITS.longText - length);
    const args = { count, number: formatNumber(count, locale) };
    return length > LIMITS.longText ? t("dayNote.over", args) : t("dayNote.left", args);
  }

  /** The counter once the typing paused, for a polite live region; "" while there is none. */
  get spoken(): string {
    return this.#spoken;
  }

  /** The refusal of the last save in words. */
  get error(): string | undefined {
    if (this.#refusal === undefined) return undefined;
    // Called on the catalog, not taken off it: the page's `i18n.t` is a method that reads the locale.
    const { locale } = this.#deps.i18n;
    const t: Translate = (key, args) => this.#deps.i18n.t(key, args);
    const reason = this.#refusal === false ? "other" : this.#refusal;
    const max = formatNumber(reason === "notes" ? LIMITS.notes : LIMITS.longText, locale);
    return t("dayNote.refused", { reason, max });
  }

  /** A keystroke: the text, the draft and the counter follow; a refusal goes. */
  input(text: string): void {
    this.#text = text;
    this.#refusal = undefined;
    if (text === (this.#deps.note ?? "")) this.#deps.drafts.drop(this.#deps.day);
    else this.#deps.drafts.set(this.#deps.day, text);
    this.#speakLater();
  }

  /** "Entwurf verwerfen": the note shows again and the draft goes. */
  discard(): void {
    this.#deps.drafts.drop(this.#deps.day);
    this.#text = this.#deps.note ?? "";
    this.#restored = false;
    this.#refusal = undefined;
    this.#stopSpeaking();
  }

  /**
   * "Speichern": the trimmed text, `null` when it is empty. Over 2000 code points it refuses without asking.
   * True when the note was saved and the dialog may close.
   */
  async save(): Promise<boolean> {
    if (this.invalid) {
      this.#refusal = "text";
      return false;
    }
    const text = this.#text.trim();
    return await this.#send(text === "" ? null : text);
  }

  /** "Notiz löschen". True when the note went and the dialog may close. */
  async remove(): Promise<boolean> {
    return await this.#send(null);
  }

  /** Escape and "Abbrechen": nothing changes; a changed text stays as the date's draft. */
  cancel(): void {
    this.close();
  }

  /** The dialog goes: the counter is no longer said. */
  close(): void {
    this.#stopSpeaking();
  }

  async #send(text: string | null): Promise<boolean> {
    if (this.#busy) return false;
    this.#busy = true;
    this.#refusal = undefined;
    const outcome = await this.#deps.onsave(text);
    this.#busy = false;
    if (outcome === true) {
      this.#deps.drafts.drop(this.#deps.day);
      this.close();
      return true;
    }
    this.#refusal = outcome;
    return false;
  }

  #speakLater(): void {
    this.#stopSpeaking();
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      this.#spoken = this.counter ?? "";
    }, SPEAK_AFTER);
  }

  #stopSpeaking(): void {
    if (this.#timer !== undefined) clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#spoken = "";
  }
}
