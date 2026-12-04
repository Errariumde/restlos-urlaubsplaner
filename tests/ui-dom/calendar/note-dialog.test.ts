// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayFromIso } from "../../../src/engine/days.ts";
import type { EditFailure } from "../../../src/engine/file/edit.ts";
import { NoteDialogState } from "../../../src/ui/calendar/note-dialog.svelte.ts";
import { NoteDrafts } from "../../../src/ui/calendar/note-drafts.svelte.ts";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import type { Catalog, Locale } from "../../../src/ui/i18n/locale.ts";

const catalogs: Record<"de" | "en", Catalog> = { de, en };
const i18n = (locale: "de" | "en"): { t: (key: string, args?: Record<string, string | number>) => string; locale: Locale } => ({
  t: (key, args) => String(new IntlMessageFormat(catalogs[locale][key] ?? key, locale).format(args)),
  locale,
});

const MAY_3 = dayFromIso("2027-05-03");

/** A dialog on 3 May 2027; `sent` are the texts it asked to save, each answered with `answer`. */
function setup(options: { note?: string; drafts?: NoteDrafts; answer?: boolean | EditFailure; locale?: "de" | "en" } = {}) {
  const sent: (string | null)[] = [];
  const drafts = options.drafts ?? new NoteDrafts();
  const dialog = new NoteDialogState({
    day: MAY_3,
    note: options.note,
    drafts,
    onsave: (text) => {
      sent.push(text);
      return Promise.resolve(options.answer ?? true);
    },
    i18n: i18n(options.locale ?? "de"),
  });
  return { dialog, sent, drafts };
}

// The note dialog (docs/dev/en/reference/day-detail.md): the counter, the refusals, the trimmed text and the drafts.
describe("NoteDialogState", () => {
  it("starts with the note, or empty without one", () => {
    expect(setup({ note: "Arzt" }).dialog.text).toBe("Arzt");
    expect(setup().dialog.text).toBe("");
  });

  it("shows no counter under 1800 code points", () => {
    const { dialog } = setup();
    dialog.input("a".repeat(1799));
    expect(dialog.counter).toBeUndefined();
    expect(dialog.invalid).toBe(false);
  });

  it("shows the characters left from 1800 code points", () => {
    const { dialog } = setup();
    dialog.input("a".repeat(1800));
    expect(dialog.counter).toBe("Noch 200 Zeichen");
    dialog.input("a".repeat(2000));
    expect(dialog.counter).toBe("Noch 0 Zeichen");
    expect(dialog.invalid).toBe(false);
  });

  it("counts the trimmed text", () => {
    const { dialog } = setup();
    dialog.input(`  ${"a".repeat(1799)}\n\n  `);
    expect(dialog.counter).toBeUndefined();
  });

  it("says in English how many characters are left", () => {
    const { dialog } = setup({ locale: "en" });
    dialog.input("a".repeat(1999));
    expect(dialog.counter).toBe("1 character left");
    dialog.input("a".repeat(2001));
    expect(dialog.counter).toBe("1 character too many");
  });

  it("counts emoji as one character each and refuses over 2000 without saving", async () => {
    const { dialog, sent } = setup();
    dialog.input("😀".repeat(1990));
    expect(dialog.counter).toBe("Noch 10 Zeichen");
    dialog.input("😀".repeat(2050));
    expect(dialog.counter).toBe("50 Zeichen zu viel");
    expect(dialog.invalid).toBe(true);
    expect(await dialog.save()).toBe(false);
    expect(sent).toEqual([]);
    expect(dialog.error).toBe("Die Notiz darf höchstens 2.000 Zeichen haben.");
  });

  it("clears the refusal when the text changes", async () => {
    const { dialog } = setup();
    dialog.input("a".repeat(2001));
    await dialog.save();
    dialog.input("a".repeat(2000));
    expect(dialog.error).toBeUndefined();
  });

  it("sends the text trimmed at both ends", async () => {
    const { dialog, sent } = setup();
    dialog.input("  Arzt um 9\n");
    expect(await dialog.save()).toBe(true);
    expect(sent).toEqual(["Arzt um 9"]);
  });

  it("sends null for an empty text", async () => {
    const { dialog, sent } = setup({ note: "Arzt" });
    dialog.input(" \n ");
    expect(await dialog.save()).toBe(true);
    expect(sent).toEqual([null]);
  });

  it("deletes the note with null", async () => {
    const { dialog, sent } = setup({ note: "Arzt" });
    expect(dialog.hasNote).toBe(true);
    expect(await dialog.remove()).toBe(true);
    expect(sent).toEqual([null]);
    expect(setup().dialog.hasNote).toBe(false);
  });

  it("shows a refusal of the save in words and stays open", async () => {
    const { dialog } = setup({ answer: "notes" });
    dialog.input("Arzt");
    expect(await dialog.save()).toBe(false);
    expect(dialog.error).toBe("Der Plan hat schon 2.000 Notizen. Lösche eine, bevor du eine neue anlegst.");
    const other = setup({ answer: false });
    other.dialog.input("Arzt");
    expect(await other.dialog.save()).toBe(false);
    expect(other.dialog.error).toBe("Die Notiz konnte nicht gespeichert werden. Versuche es noch einmal.");
  });

  it("names each refusal of a note edit", async () => {
    for (const reason of ["notes", "text", "outsidePeriod", "fileBytes"] as const) {
      for (const locale of ["de", "en"] as const) {
        const { dialog } = setup({ answer: reason, locale });
        dialog.input("Arzt");
        await dialog.save();
        expect(dialog.error).not.toMatch(/\{|dayNote/);
        expect(dialog.error).not.toBe(i18n(locale).t("dayNote.refused", { reason: "other", max: "" }));
      }
    }
  });

  it("keeps a changed draft on cancel and offers it on reopening", () => {
    const drafts = new NoteDrafts();
    const first = setup({ note: "Arzt", drafts });
    expect(first.dialog.restored).toBe(false);
    first.dialog.input("Arzt um 9");
    first.dialog.cancel();
    const again = setup({ note: "Arzt", drafts });
    expect(again.dialog.text).toBe("Arzt um 9");
    expect(again.dialog.restored).toBe(true);
    expect(i18n("de").t("dayNote.restored")).toBe("Nicht gespeicherter Entwurf wiederhergestellt.");
  });

  it("keeps no draft when the text is the note again", () => {
    const drafts = new NoteDrafts();
    const first = setup({ note: "Arzt", drafts });
    first.dialog.input("Arzt um 9");
    first.dialog.input("Arzt");
    first.dialog.cancel();
    expect(drafts.get(MAY_3)).toBeUndefined();
    expect(setup({ note: "Arzt", drafts }).dialog.restored).toBe(false);
  });

  it("drops a draft that equals the note on opening", () => {
    const drafts = new NoteDrafts();
    drafts.set(MAY_3, "Arzt");
    const { dialog } = setup({ note: "Arzt", drafts });
    expect(dialog.restored).toBe(false);
    expect(drafts.get(MAY_3)).toBeUndefined();
  });

  it("discards the draft and shows the note again", () => {
    const drafts = new NoteDrafts();
    drafts.set(MAY_3, "Arzt um 9");
    const { dialog } = setup({ note: "Arzt", drafts });
    expect(dialog.restored).toBe(true);
    dialog.discard();
    expect(dialog.text).toBe("Arzt");
    expect(dialog.restored).toBe(false);
    expect(drafts.get(MAY_3)).toBeUndefined();
  });

  it("drops the draft once the text is saved", async () => {
    const drafts = new NoteDrafts();
    const { dialog } = setup({ drafts });
    dialog.input("Zahnarzt");
    expect(drafts.get(MAY_3)).toBe("Zahnarzt");
    await dialog.save();
    expect(drafts.get(MAY_3)).toBeUndefined();
  });

  it("keeps the draft when the save is refused", async () => {
    const drafts = new NoteDrafts();
    const { dialog } = setup({ drafts, answer: "fileBytes" });
    dialog.input("Zahnarzt");
    await dialog.save();
    expect(drafts.get(MAY_3)).toBe("Zahnarzt");
  });

  describe("the spoken counter", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("says the counter once the typing pauses", () => {
      const { dialog } = setup();
      dialog.input("a".repeat(1800));
      dialog.input("a".repeat(1801));
      expect(dialog.spoken).toBe("");
      vi.advanceTimersByTime(999);
      expect(dialog.spoken).toBe("");
      vi.advanceTimersByTime(1);
      expect(dialog.spoken).toBe("Noch 199 Zeichen");
    });

    it("says nothing under 1800 code points", () => {
      const { dialog } = setup();
      dialog.input("a".repeat(1800));
      vi.advanceTimersByTime(1000);
      dialog.input("a");
      vi.advanceTimersByTime(1000);
      expect(dialog.spoken).toBe("");
    });

    it("stops when the dialog closes", () => {
      const { dialog } = setup();
      dialog.input("a".repeat(1800));
      dialog.close();
      vi.advanceTimersByTime(1000);
      expect(dialog.spoken).toBe("");
    });
  });
  it("calls the page's catalog as a method, which reads its locale through `this`", async () => {
    const catalog = new (class {
      locale: Locale = "de";
      t(key: string, args?: Record<string, string | number>): string {
        return String(new IntlMessageFormat(catalogs[this.locale === "de" ? "de" : "en"][key] ?? key, this.locale).format(args));
      }
    })();
    const dialog = new NoteDialogState({ day: 0, note: undefined, drafts: new NoteDrafts(), onsave: () => Promise.resolve("notes"), i18n: catalog });
    dialog.input("x".repeat(1900));
    expect(dialog.counter).toBe("Noch 100 Zeichen");
    await dialog.save();
    expect(dialog.error).toBe("Der Plan hat schon 2.000 Notizen. Lösche eine, bevor du eine neue anlegst.");
  });
});
