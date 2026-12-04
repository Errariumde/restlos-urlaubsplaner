// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The press of "Exportieren" in the dialog of the calendar file and on the Kalenderquellen dialog's export page
// (docs/dev/en/reference/calendar-file.md, "The dialog", and calendar-sources.md, "Exportieren"): one file per press,
// of the newest answer, and nothing for a press whose dialog or page the user left.

/** What a press asks of the state it belongs to. */
export interface PressHooks<M extends { readonly placed: readonly unknown[] }, F> {
  /** Counts the openings or showings: a press of another one downloads nothing. */
  readonly showing: () => number;
  /** Called once the press counts, before anything is checked. */
  readonly begin?: () => void;
  /** An invalid field takes the focus: true when one did, and the press stops. */
  readonly refused: () => boolean;
  /** Why the last request has no answer: a dead worker never answers again, any other failure is asked again. */
  readonly failed: () => "dead" | "other" | undefined;
  /** The request on its way, if any. */
  readonly asking: () => Promise<void> | undefined;
  /** Asks the worker again. */
  readonly ask: () => void;
  /** A press found the worker dead; it asks nothing. */
  readonly dead: () => void;
  /** The newest answer. */
  readonly made: () => M | undefined;
  /** The answer has no event: the preview takes the focus. */
  readonly empty: () => void;
  /** The file of the answer. */
  readonly file: (made: M) => Promise<F>;
  /** Downloads the file and says so. */
  readonly done: (file: F) => void;
}

/** The press of one dialog or page; `running` while a press waits, so another one does nothing. */
export class ExportPress {
  #running = false;

  get running(): boolean {
    return this.#running;
  }

  /** The dialog or the page went: a press that still waits no longer holds the next one back. */
  stop(): void {
    this.#running = false;
  }

  /**
   * "Exportieren": the file of the choices that show, once the worker's answer for them is there. Another press
   * meanwhile does nothing. An invalid field takes the focus, also when the answer brought one, and without an
   * event the preview does.
   */
  async press<M extends { readonly placed: readonly unknown[] }, F>(hooks: PressHooks<M, F>): Promise<void> {
    if (this.#running) return;
    hooks.begin?.();
    if (hooks.refused()) return;
    const showing = hooks.showing();
    this.#running = true;
    try {
      if (hooks.asking() === undefined) {
        const failed = hooks.failed();
        if (failed === "dead") hooks.dead();
        else if (failed === "other") hooks.ask();
      }
      for (let asking = hooks.asking(); asking !== undefined; asking = hooks.asking()) await asking;
      if (showing !== hooks.showing()) return;
      // What showed at the press may have changed by the answer: a refusal it brought takes the focus, also when
      // there is no answer to export.
      if (hooks.failed() !== undefined || hooks.refused()) return;
      const made = hooks.made();
      if (made === undefined) return;
      if (made.placed.length === 0) {
        hooks.empty();
        return;
      }
      const file = await hooks.file(made);
      if (showing !== hooks.showing()) return;
      hooks.done(file);
    } finally {
      if (showing === hooks.showing()) this.#running = false;
    }
  }
}
