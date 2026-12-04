// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import type { EditFailure, PlanEdit } from "../../../../src/engine/file/edit.ts";
import { LIMITS } from "../../../../src/engine/file/limits.ts";
import type { Color, Text } from "../../../../src/engine/file/types.ts";
import type { SourceResult } from "../../../../src/ui/plan/sources/results.ts";
import { FILE_COLOR, SourcesPage } from "../../../../src/ui/plan/sources/sources.svelte.ts";
import type { SourceMeta } from "../../../../src/ui/worker/protocol.ts";

const source = (id: string, name: Text = id, color: Color = { slot: "accent-1" }): SourceMeta => ({ id, name, type: "info", color, visible: true });

/** A page on a plan whose sources the fake edits change as the worker would; each edit and result is recorded. */
function setup(initial: readonly SourceMeta[], answer: (edit: PlanEdit) => boolean | EditFailure = () => true) {
  let sources = [...initial];
  const edits: { edit: PlanEdit; names: { de: string; en: string } }[] = [];
  const page = new SourcesPage({
    sources: () => sources,
    lang: () => "de",
    edit: (edit, names) => {
      edits.push({ edit, names: { ...names } });
      const outcome = answer(edit);
      if (outcome !== true) return Promise.resolve(outcome);
      const at = (id: string): number => sources.findIndex((item) => item.id === id);
      switch (edit.kind) {
        case "sourceRename":
          sources = sources.map((item) => (item.id === edit.id ? { ...item, name: edit.name } : item));
          break;
        case "sourceColor":
          sources = sources.map((item) => (item.id === edit.id ? { ...item, color: edit.color } : item));
          break;
        case "sourceVisible":
          sources = sources.map((item) => (item.id === edit.id ? { ...item, visible: edit.visible } : item));
          break;
        case "sourceMove": {
          const moved = sources.splice(at(edit.id), 1);
          sources.splice(edit.to, 0, ...moved);
          sources = [...sources];
          break;
        }
        case "sourceRemove":
          sources = sources.filter((item) => item.id !== edit.id);
          break;
        default:
          break;
      }
      return Promise.resolve(true);
    },
    resultText: (result: SourceResult) => `text:${JSON.stringify(result)}`,
  });
  page.reset();
  return { page, edits, sources: () => sources };
}

describe("the rows", () => {
  it("opens one row at a time, with its name in the field", () => {
    const { page } = setup([source("a", { de: "Kita", en: "Daycare" }), source("b")]);
    page.toggle("a");
    expect(page.openRow).toBe("a");
    expect(page.draft).toBe("Kita");
    page.toggle("b");
    expect(page.openRow).toBe("b");
    expect(page.draft).toBe("b");
    page.toggle("b");
    expect(page.openRow).toBeUndefined();
  });
});

describe("the name", () => {
  it("commits a changed name once, on Enter or on leaving the field, with the old name in the step and the result", async () => {
    const { page, edits } = setup([source("a", { de: "Kita", en: "Daycare" })]);
    page.toggle("a");
    // Unchanged: nothing goes out.
    await page.commitName();
    expect(edits).toEqual([]);
    page.input("Kita Sonnenschein");
    // Enter, then the blur that follows: one edit.
    const enter = page.commitName();
    const blur = page.commitName();
    await Promise.all([enter, blur]);
    expect(edits).toEqual([{ edit: { kind: "sourceRename", id: "a", name: "Kita Sonnenschein" }, names: { de: "Kita", en: "Daycare" } }]);
    expect(page.live).toBe(`text:${JSON.stringify({ kind: "renamed", old: "Kita", name: "Kita Sonnenschein" })}`);
    expect(page.last).toEqual({ kind: "renamed", old: "Kita", name: "Kita Sonnenschein" });
  });

  it("gets the name back on Escape and keeps the dialog open; an unchanged name leaves Escape to the dialog", () => {
    const { page, edits } = setup([source("a", "Kita")]);
    page.toggle("a");
    expect(page.escapeName()).toBe(false);
    page.input("Hort");
    expect(page.escapeName()).toBe(true);
    expect(page.draft).toBe("Kita");
    expect(page.escapeName()).toBe(false);
    expect(edits).toEqual([]);
  });

  it("shows an error for an empty name and sends nothing; typing clears it, and Escape too", async () => {
    const { page, edits } = setup([source("a", "Kita")]);
    page.toggle("a");
    page.input("   ");
    await page.commitName();
    expect(page.nameError).toBe("empty");
    expect(edits).toEqual([]);
    page.input("K");
    expect(page.nameError).toBeUndefined();
    page.input("");
    await page.commitName();
    expect(page.escapeName()).toBe(true);
    expect(page.nameError).toBeUndefined();
    expect(page.draft).toBe("Kita");
  });

  it("refuses a name over the limit without an edit", async () => {
    const { page, edits } = setup([source("a", "Kita")]);
    page.toggle("a");
    page.input("x".repeat(LIMITS.shortText + 1));
    await page.commitName();
    expect(page.nameError).toBe("long");
    expect(edits).toEqual([]);
  });
});

describe("the colour", () => {
  it("offers the eight slots and chooses one without a result in the live line", async () => {
    const { page, edits, sources } = setup([source("a", "Kita", { slot: "accent-2" })]);
    expect(page.colorValues("a")).toEqual(["accent-1", "accent-2", "accent-3", "accent-4", "accent-5", "accent-6", "accent-7", "accent-8"]);
    expect(page.colorValue(sources()[0]!)).toBe("accent-2");
    await page.chooseColor("a", "accent-5");
    expect(edits.map((entry) => entry.edit)).toEqual([{ kind: "sourceColor", id: "a", color: { slot: "accent-5" } }]);
    expect(page.live).toBe("");
    expect(page.last).toBeUndefined();
  });

  it("keeps the radio of a source's own colour until the dialog closes, so it can be chosen again", async () => {
    const own = { rgb: "#1a7f37" };
    const { page, edits, sources } = setup([source("a", "Kita", own)]);
    expect(page.colorValues("a")).toHaveLength(9);
    expect(page.colorValues("a").at(-1)).toBe(FILE_COLOR);
    expect(page.colorValue(sources()[0]!)).toBe(FILE_COLOR);
    await page.chooseColor("a", "accent-1");
    expect(page.colorValues("a")).toHaveLength(9);
    await page.chooseColor("a", FILE_COLOR);
    expect(edits.map((entry) => entry.edit)).toEqual([
      { kind: "sourceColor", id: "a", color: { slot: "accent-1" } },
      { kind: "sourceColor", id: "a", color: own },
    ]);
    // A new opening starts from the source's colour then.
    await page.chooseColor("a", "accent-3");
    page.reset();
    expect(page.colorValues("a")).toHaveLength(8);
  });

  it("keeps the last result shown before a colour for the close", async () => {
    const { page } = setup([source("a", "Kita")]);
    await page.setVisible("a", false);
    await page.chooseColor("a", "accent-4");
    expect(await page.finish()).toEqual({ kind: "hidden", name: "Kita" });
  });
});

describe("the order", () => {
  it("keeps the focus on the pressed button, or the other one when the pressed one is now disabled", async () => {
    const { page, edits, sources } = setup([source("a"), source("b"), source("c")]);
    page.toggle("b");
    await page.move("b", -1);
    expect(sources().map((item) => item.id)).toEqual(["b", "a", "c"]);
    expect(edits.at(-1)?.edit).toEqual({ kind: "sourceMove", id: "b", to: 0 });
    // First place: "Nach oben" is disabled.
    expect(page.focus).toEqual({ row: "b", control: "down" });
    expect(page.live).toBe(`text:${JSON.stringify({ kind: "moved", name: "b", place: 1, count: 3 })}`);
    await page.move("b", 1);
    expect(page.focus).toEqual({ row: "b", control: "down" });
    await page.move("b", 1);
    expect(page.focus).toEqual({ row: "b", control: "up" });
    expect(page.last).toEqual({ kind: "moved", name: "b", place: 3, count: 3 });
    // No place beyond the ends.
    const before = edits.length;
    await page.move("b", 1);
    expect(edits).toHaveLength(before);
  });
});

describe("removing", () => {
  it("asks first, with the focus on Abbrechen; cancelling (also Escape) brings back the panel with the focus on Bearbeiten", () => {
    const { page, edits } = setup([source("a"), source("b")]);
    page.toggle("a");
    page.askRemove();
    expect(page.confirming).toBe(true);
    expect(page.focus).toEqual({ row: "a", control: "cancel" });
    page.cancelRemove();
    expect(page.confirming).toBe(false);
    expect(page.openRow).toBe("a");
    expect(page.focus).toEqual({ row: "a", control: "edit" });
    expect(edits).toEqual([]);
  });

  it("gives the focus to the next row's checkbox, else the previous row's, else the add area", async () => {
    const { page } = setup([source("a"), source("b"), source("c")]);
    page.toggle("b");
    page.askRemove();
    await page.remove("b");
    expect(page.openRow).toBeUndefined();
    expect(page.confirming).toBe(false);
    expect(page.focus).toEqual({ row: "c", control: "visible" });
    expect(page.live).toBe(`text:${JSON.stringify({ kind: "removed", name: "b" })}`);
    await page.remove("c");
    expect(page.focus).toEqual({ row: "a", control: "visible" });
    await page.remove("a");
    expect(page.focus).toBe("add");
  });

  it("keeps the row and states nothing when the worker refuses", async () => {
    const { page } = setup([source("a")], () => false);
    page.toggle("a");
    page.askRemove();
    await page.remove("a");
    expect(page.openRow).toBe("a");
    expect(page.live).toBe("");
  });
});

describe("the live line", () => {
  it("is empty on open and states showing and hiding", async () => {
    const { page, edits } = setup([source("a", { de: "Kita", en: "Daycare" })]);
    expect(page.live).toBe("");
    await page.setVisible("a", false);
    expect(page.live).toBe(`text:${JSON.stringify({ kind: "hidden", name: "Kita" })}`);
    await page.setVisible("a", true);
    expect(page.live).toBe(`text:${JSON.stringify({ kind: "shown", name: "Kita" })}`);
    expect(edits.map((entry) => entry.edit)).toEqual([
      { kind: "sourceVisible", id: "a", visible: false },
      { kind: "sourceVisible", id: "a", visible: true },
    ]);
    page.reset();
    expect(page.live).toBe("");
    expect(await page.finish()).toBeUndefined();
  });

  it("gives the close the result of its own opening, also when the dialog opens again before the actions are done", async () => {
    const answers: ((outcome: boolean) => void)[] = [];
    const page = new SourcesPage({
      sources: () => [source("a", "Kita")],
      lang: () => "de",
      edit: () => new Promise((resolve) => answers.push(resolve)),
      resultText: (result: SourceResult) => `text:${JSON.stringify(result)}`,
    });
    page.reset();
    void page.setVisible("a", false);
    const closed = page.finish();
    page.reset();
    for (let i = 0; i < 10 && answers.length === 0; i++) await Promise.resolve();
    answers.shift()?.(true);
    expect(await closed).toEqual({ kind: "hidden", name: "Kita" });
    // The new opening states nothing of the earlier one's action, and keeps nothing for its own close.
    expect(page.live).toBe("");
    expect(await page.finish()).toBeUndefined();
  });

  it("empties on a change of page and keeps the last result for the close", async () => {
    const { page } = setup([source("a", "Kita")]);
    await page.setVisible("a", false);
    page.show("ics");
    expect(page.live).toBe("");
    page.show("list");
    expect(page.live).toBe("");
    expect(await page.finish()).toEqual({ kind: "hidden", name: "Kita" });
  });

  it("states a result another page announces", () => {
    const { page } = setup([]);
    page.announce({ kind: "added", name: "Kita" });
    expect(page.live).toBe(`text:${JSON.stringify({ kind: "added", name: "Kita" })}`);
    expect(page.last).toEqual({ kind: "added", name: "Kita" });
  });
});

describe("the add area and refusals", () => {
  it("is full at the most sources a plan may have", () => {
    const many = Array.from({ length: LIMITS.sources }, (_, index) => source(`s${String(index)}`));
    expect(setup(many.slice(1)).page.full).toBe(false);
    expect(setup(many).page.full).toBe(true);
  });

  it("shows a refusal at the top of the list, with the focus on it, until the next opening", () => {
    const { page } = setup([]);
    page.refuse("Das ist keine iCal-Datei (.ics).");
    expect(page.refusal).toBe("Das ist keine iCal-Datei (.ics).");
    expect(page.focus).toBe("refusal");
    page.reset();
    expect(page.refusal).toBeUndefined();
    expect(page.page).toBe("list");
  });
});

describe("the paragraph of an opening from Create", () => {
  it("shows on the list of that opening only", () => {
    const { page } = setup([source("a"), source("b")]);
    page.reset(2);
    expect(page.created).toBe(2);
    page.show("ics");
    expect(page.created).toBeUndefined();
    page.show("list");
    expect(page.created).toBeUndefined();
    page.reset(0);
    expect(page.created).toBe(0);
    page.reset();
    expect(page.created).toBeUndefined();
  });
});
