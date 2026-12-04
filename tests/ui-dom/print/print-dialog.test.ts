// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromIso } from "../../../src/engine/days.ts";
import { overviewLines, type OverviewRow } from "../../../src/engine/export/overview.ts";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";
import { PrintDialogState } from "../../../src/ui/print/print-dialog.svelte.ts";
import type { PrintSheet, SheetKind } from "../../../src/ui/print/sheet.ts";
import { templateChoices } from "../../../src/ui/print/typst/choices.ts";
import type { OwnTemplate } from "../../../src/ui/print/typst/download.ts";
import type { PrintOverview, TemplateMeta, TemplateText } from "../../../src/ui/worker/protocol.ts";

const catalogs: Record<"de" | "en", Catalog> = { de, en };

const MAY_10 = dayFromIso("2027-05-10");
const row = (id: string, first: number, units: number, left: number, kind: OverviewRow["kind"] = "leave"): OverviewRow => ({ id, kind, first, last: first + 4, units, partial: [], left });
const ROWS = [row("leave:1", MAY_10, 2400, 12000), row("leave:2", MAY_10 + 14, 1920, 10080), row("mandatory:3", MAY_10 + 28, 480, 9600, "mandatory")];
const TOTALS = { allowance: 14400, planned: 4800, remaining: 9600 };

/** The worker's answer for `ticked`, from `rows`. */
const answer = (ticked: readonly string[] | undefined, rows: readonly OverviewRow[] = ROWS): PrintOverview => {
  const plan = { rows, totals: TOTALS };
  return { ...plan, ...overviewLines(plan, new Set(ticked ?? rows.map((one) => one.id))) };
};

interface Asked {
  readonly ticked: readonly string[] | undefined;
  readonly answer: (made: PrintOverview | undefined) => Promise<void>;
}

/** Lets what waits for an answer or the press go on. */
const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 20; turn++) await new Promise<void>((resolve) => (globalThis as unknown as { setTimeout(run: () => void): void }).setTimeout(resolve));
};

/** An open dialog; `asked` are its requests, and `printed` the sheets it printed. */
function setup(view: "tiles" | "columns" = "tiles") {
  const asked: Asked[] = [];
  const printed: PrintSheet[] = [];
  const downloaded: { readonly sheet: PrintSheet; readonly output: "one" | "zip"; readonly own?: OwnTemplate }[] = [];
  /** The plan's own templates, and the fetches of their texts, each answered by the test. */
  const own = { templates: [] as TemplateMeta[], fetches: [] as { id: string; answer: (stored: TemplateText | undefined) => Promise<void> }[] };
  const page = { state: {} as object, shows: 1, dead: false, view, weeks: true, align: false, locale: "de" as "de" | "en" };
  /** `fail`: the download throws, as a writer does for an input that breaks its rules. */
  const deps = { fail: false };
  const dialog = new PrintDialogState({
    state: () => page.state,
    shows: () => page.shows,
    period: () => ({ from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } }),
    dead: () => page.dead,
    view: () => page.view,
    weeks: () => page.weeks,
    align: () => page.align,
    today: () => dayFromIso("2027-04-01"),
    ask: (ticked) =>
      new Promise((resolve) => {
        asked.push({ ticked, answer: async (made) => (resolve(made), settle()) });
      }),
    print: (sheet) => printed.push(sheet),
    download: (sheet, output, template) => {
      if (deps.fail) throw new Error("The writer refused");
      downloaded.push(template === undefined ? { sheet, output } : { sheet, output, own: template });
      return `${template === undefined ? sheet.heading : (typeof template.meta.name === "string" ? template.meta.name : template.meta.name.de)}.${output === "one" ? "typ" : "zip"}`;
    },
    templates: () => own.templates,
    storedTemplate: (id) =>
      new Promise((resolve) => {
        own.fetches.push({ id, answer: async (stored) => (resolve(stored), settle()) });
      }),
    i18n: {
      t: (key, args) => String(new IntlMessageFormat(catalogs[page.locale][key] ?? key, page.locale).format(args)),
      get locale() {
        return page.locale;
      },
    },
  });
  dialog.opened();
  /** Answers the newest request as the worker would. */
  const reply = async (rows: readonly OverviewRow[] = ROWS): Promise<void> => {
    const last = asked.at(-1)!;
    await last.answer(answer(last.ticked, rows));
  };
  return { dialog, asked, printed, downloaded, page, reply, deps, own };
}

describe("the sheet", () => {
  it("is the sheet of the view at first: the month tiles, or the year band for the columns", () => {
    expect(setup("tiles").dialog.sheet).toBe("tiles");
    expect(setup("columns").dialog.sheet).toBe("band");
  });

  it("is the one printed last for the plan on screen, and the view's again for another plan", () => {
    const { dialog, page, printed } = setup("tiles");
    dialog.choose("band");
    dialog.print();
    expect(printed.map((sheet) => sheet.sheet)).toEqual(["band"]);
    dialog.closed();
    dialog.choose("tiles");
    dialog.opened();
    expect(dialog.sheet).toBe("band");
    dialog.closed();
    page.shows++;
    dialog.opened();
    expect(dialog.sheet).toBe("tiles");
  });

  it("a choice that isn't printed lasts for the opening only", () => {
    const { dialog } = setup("tiles");
    dialog.choose("overview");
    dialog.closed();
    dialog.opened();
    expect(dialog.sheet).toBe("tiles");
  });
});

describe("the heading", () => {
  it("has a preset per sheet in the UI's language, with the period's years", () => {
    const { dialog, page } = setup("tiles");
    expect(dialog.heading).toBe("Urlaub 2027");
    dialog.choose("overview");
    expect(dialog.heading).toBe("Urlaubsübersicht 2027");
    page.locale = "en";
    expect(dialog.heading).toBe("Leave overview 2027");
  });

  it("keeps a typed heading per kind of sheet and for the plan on screen", () => {
    const { dialog, page } = setup("tiles");
    dialog.inputHeading("Wand");
    dialog.choose("band");
    expect(dialog.heading).toBe("Wand");
    dialog.choose("overview");
    expect(dialog.heading).toBe("Urlaubsübersicht 2027");
    dialog.inputHeading("Urlaubsantrag 2027");
    dialog.inputName("Anna");
    dialog.closed();
    dialog.opened();
    dialog.choose("overview");
    expect([dialog.heading, dialog.name]).toEqual(["Urlaubsantrag 2027", "Anna"]);
    dialog.closed();
    page.shows++;
    dialog.opened();
    dialog.choose("overview");
    expect([dialog.heading, dialog.name]).toEqual(["Urlaubsübersicht 2027", ""]);
  });
});

describe("the wall sheets' switches", () => {
  it("follow the app's weeks and alignment until changed, print the sources and no allowance", () => {
    const { dialog, page } = setup("columns");
    expect(dialog.options).toEqual({ sheet: "band", heading: "Urlaub 2027", weeks: true, align: false, sources: true, allowance: false });
    page.align = true;
    expect(dialog.align).toBe(true);
    dialog.setWall("weeks", false);
    dialog.setWall("allowance", true);
    dialog.setWall("sources", false);
    page.weeks = true;
    expect(dialog.options).toEqual({ sheet: "band", heading: "Urlaub 2027", weeks: false, align: true, sources: false, allowance: true });
  });
});

describe("the rows", () => {
  it("are asked for at once, all ticked, with the count", async () => {
    const { dialog, asked, reply } = setup();
    expect(asked.map((one) => one.ticked)).toEqual([undefined]);
    expect(dialog.busy).toBe(true);
    expect(dialog.rows).toBeUndefined();
    await reply();
    expect(dialog.busy).toBe(false);
    expect(dialog.rows).toEqual(ROWS);
    expect(dialog.count).toEqual({ chosen: 3, total: 3 });
  });

  it("a tick asks again for the ticked ids, and only the newest answer counts", async () => {
    const { dialog, asked, reply } = setup();
    await reply();
    dialog.choose("overview");
    dialog.tick("leave:2", false);
    expect(dialog.ticked("leave:2")).toBe(false);
    expect(dialog.count).toEqual({ chosen: 2, total: 3 });
    dialog.tick("leave:1", false);
    expect(asked.map((one) => one.ticked)).toEqual([undefined, ["leave:1", "mandatory:3"], ["mandatory:3"]]);
    await reply();
    // The answer before comes late and changes nothing.
    await asked[1]!.answer(answer(asked[1]!.ticked));
    const options = dialog.options;
    expect(options.sheet === "overview" && options.overview?.lines).toEqual([{ kind: "gap", units: 4320, left: 10080 }, ROWS[2]]);
  });

  it("Alle and Keine tick every row or none, and the live line says the count", async () => {
    const { dialog, reply } = setup();
    await reply();
    dialog.none();
    expect(dialog.count).toEqual({ chosen: 0, total: 3 });
    expect([dialog.live, dialog.liveCount]).toEqual([true, 1]);
    dialog.all();
    expect(dialog.count).toEqual({ chosen: 3, total: 3 });
    expect([dialog.live, dialog.liveCount]).toEqual([true, 2]);
    dialog.tick("leave:1", false);
    expect(dialog.live).toBe(false);
  });

  it("a row that an edit brings is ticked", async () => {
    const { dialog, asked, page, reply } = setup();
    await reply();
    dialog.tick("leave:1", false);
    await reply();
    const added = row("leave:9", MAY_10 + 60, 480, 9120);
    page.state = {};
    dialog.refresh();
    expect(asked.at(-1)!.ticked).toEqual(["leave:2", "mandatory:3"]);
    await reply([...ROWS, added]);
    // Asked again with the new row.
    expect(asked.at(-1)!.ticked).toEqual(["leave:2", "mandatory:3", "leave:9"]);
    await reply([...ROWS, added]);
    expect(dialog.ticked("leave:9")).toBe(true);
    expect(dialog.count).toEqual({ chosen: 3, total: 4 });
  });

  it("stay ticked as they were for the plan on screen, and start all ticked for another", async () => {
    const { dialog, page, reply } = setup();
    await reply();
    dialog.tick("leave:1", false);
    dialog.closed();
    dialog.opened();
    expect(dialog.ticked("leave:1")).toBe(false);
    dialog.closed();
    page.shows++;
    dialog.opened();
    expect(dialog.ticked("leave:1")).toBe(true);
    expect(dialog.rows).toBeUndefined();
  });
});

describe("Drucken…", () => {
  it("prints a wall sheet at once, with its options", () => {
    const { dialog, printed } = setup("columns");
    dialog.print();
    expect(printed).toEqual([{ sheet: "band", heading: "Urlaub 2027", weeks: true, align: false, sources: true, allowance: false }]);
  });

  it("prints the overview with its answer, name, signatures and date", async () => {
    const { dialog, printed, reply } = setup();
    await reply();
    dialog.choose("overview");
    dialog.inputName("Anna");
    dialog.setSignatures(true);
    dialog.print();
    expect(printed).toEqual([{ sheet: "overview", heading: "Urlaubsübersicht 2027", name: "Anna", signatures: true, date: dayFromIso("2027-04-01"), overview: answer(undefined) }]);
  });

  it("is unavailable while the answer to the ticks that show is on its way: a press prints nothing and nothing later", async () => {
    const { dialog, printed, reply } = setup();
    expect(dialog.waiting).toBe(false);
    await reply();
    dialog.choose("overview");
    dialog.tick("leave:1", false);
    expect(dialog.waiting).toBe(true);
    dialog.print();
    dialog.print();
    expect(printed).toEqual([]);
    await reply();
    // Nothing was queued: the answer prints nothing by itself.
    expect(printed).toEqual([]);
    expect(dialog.waiting).toBe(false);
    dialog.print();
    expect(printed).toHaveLength(1);
    const [sheet] = printed;
    expect(sheet?.sheet === "overview" && sheet.overview?.lines.map((line) => ("id" in line ? line.id : line.kind))).toEqual(["gap", "leave:2", "mandatory:3"]);
  });

  it("the wall sheets never wait for the answer", () => {
    const { dialog, printed } = setup("columns");
    expect(dialog.busy).toBe(true);
    expect(dialog.waiting).toBe(false);
    dialog.print();
    expect(printed.map((sheet) => sheet.sheet)).toEqual(["band"]);
  });

  it("with no row ticked gives the alert, moves the focus to the rows and prints nothing", async () => {
    const { dialog, printed, reply } = setup();
    await reply();
    dialog.choose("overview");
    dialog.none();
    dialog.print();
    expect([dialog.noRows, dialog.noRowsCount, dialog.focus]).toEqual([true, 1, "rows"]);
    expect(printed).toEqual([]);
    dialog.print();
    expect(dialog.noRowsCount).toBe(2);
    dialog.tick("leave:1", true);
    expect(dialog.noRows).toBe(false);
  });

  it("with no row ticked is available at once, also while the answer is on its way, and gives the alert", async () => {
    const { dialog, printed, reply } = setup();
    await reply();
    dialog.choose("overview");
    dialog.none();
    expect(dialog.busy).toBe(true);
    expect(dialog.waiting).toBe(false);
    dialog.print();
    expect([dialog.noRows, dialog.focus]).toEqual([true, "rows"]);
    expect(printed).toEqual([]);
    dialog.tick("leave:1", true);
    expect(dialog.waiting).toBe(true);
  });

  it("before the first answer has no rows, and waits", () => {
    const { dialog, printed } = setup();
    dialog.choose("overview");
    expect([dialog.rows, dialog.count.total, dialog.waiting]).toEqual([undefined, 0, true]);
    dialog.print();
    expect([dialog.noRows, printed]).toEqual([false, []]);
  });

  it("prints an overview without rows when the plan has none", async () => {
    const { dialog, printed, reply } = setup();
    await reply([]);
    dialog.choose("overview");
    dialog.print();
    expect(dialog.noRows).toBe(false);
    expect(printed).toHaveLength(1);
  });

  it("a failed answer is said only while the overview is chosen; a dead worker for every sheet", async () => {
    const { dialog, asked, page } = setup("columns");
    await asked[0]!.answer(undefined);
    expect(dialog.failed).toBeUndefined();
    dialog.choose("overview");
    expect(dialog.failed).toBe("other");
    dialog.choose("tiles");
    expect(dialog.failed).toBeUndefined();
    page.dead = true;
    page.state = {};
    dialog.refresh();
    await asked.at(-1)!.answer(undefined);
    expect([dialog.failed, dialog.rows]).toEqual(["dead", undefined]);
    dialog.choose("band");
    expect(dialog.failed).toBe("dead");
  });

  it("a worker that dies while the dialog is open is said at once, and no press prints or downloads, whichever sheet is chosen", async () => {
    const { dialog, page, printed, downloaded, reply } = setup("columns");
    await reply();
    expect(dialog.failed).toBeUndefined();
    page.dead = true;
    for (const sheet of ["band", "tiles", "overview"] as const) {
      dialog.choose(sheet);
      expect(dialog.failed).toBe("dead");
      const count = dialog.failedCount;
      dialog.press("print", 1);
      dialog.held.blur();
      dialog.press("download", 1);
      dialog.held.blur();
      expect(dialog.failedCount).toBe(count + 2);
    }
    expect([printed, downloaded, dialog.done]).toEqual([[], [], undefined]);
  });

  it("a failed worker is said, and the press asks again and prints nothing; a dead one is said again", async () => {
    const { dialog, asked, page, printed, reply } = setup();
    await asked[0]!.answer(undefined);
    dialog.choose("overview");
    expect([dialog.failed, dialog.failedCount]).toEqual(["other", 1]);
    dialog.print();
    expect(asked).toHaveLength(2);
    expect(dialog.waiting).toBe(true);
    await reply();
    expect(dialog.failed).toBeUndefined();
    expect(printed).toEqual([]);
    dialog.print();
    expect(printed).toHaveLength(1);
    page.dead = true;
    page.state = {};
    dialog.refresh();
    await asked.at(-1)!.answer(undefined);
    expect(dialog.failed).toBe("dead");
    dialog.print();
    expect(dialog.failedCount).toBe(3);
    expect(asked).toHaveLength(3);
    expect(printed).toHaveLength(1);
  });
});

describe("the Typst part", () => {
  it("opening or closing it keeps the rows' live line and the download's", async () => {
    const { dialog, reply } = setup("columns");
    await reply();
    dialog.choose("overview");
    dialog.all();
    expect(dialog.live).toBe(true);
    dialog.setTypstOpen(true);
    expect(dialog.live).toBe(true);
    dialog.choose("band");
    dialog.press("download", 1);
    expect(dialog.done).toBe("Urlaub 2027.typ");
    dialog.setTypstOpen(false);
    dialog.setTypstOpen(true);
    expect(dialog.done).toBe("Urlaub 2027.typ");
  });

  it("a download that throws leaves the sheet's preset as it was", () => {
    const { dialog, deps } = setup("columns");
    deps.fail = true;
    dialog.choose("tiles");
    expect(() => dialog.press("download", 1)).toThrow();
    dialog.closed();
    dialog.opened();
    expect(dialog.sheet).toBe("band");
  });

  it("is closed with one .typ file at first; open and the output are kept for the plan on screen, and reset for another", () => {
    const { dialog, page } = setup();
    expect([dialog.typstOpen, dialog.output]).toEqual([false, "one"]);
    dialog.setTypstOpen(true);
    dialog.chooseOutput("zip");
    dialog.closed();
    dialog.opened();
    expect([dialog.typstOpen, dialog.output]).toEqual([true, "zip"]);
    dialog.closed();
    page.shows++;
    dialog.opened();
    expect([dialog.typstOpen, dialog.output]).toEqual([false, "one"]);
  });

  it("Herunterladen downloads the chosen sheet in the chosen output, says the file's name and makes the sheet the preset", () => {
    const { dialog, downloaded, printed } = setup("columns");
    dialog.choose("tiles");
    dialog.chooseOutput("zip");
    dialog.press("download", 1);
    expect(downloaded).toEqual([{ sheet: { sheet: "tiles", heading: "Urlaub 2027", weeks: true, align: false, sources: true, allowance: false }, output: "zip" }]);
    expect(printed).toEqual([]);
    expect([dialog.done, dialog.liveCount]).toEqual(["Urlaub 2027.zip", 1]);
    dialog.press("download", 1);
    expect([dialog.done, dialog.liveCount]).toEqual(["Urlaub 2027.zip", 2]);
    // A change of a choice clears the live line.
    dialog.chooseOutput("one");
    expect(dialog.done).toBeUndefined();
    dialog.closed();
    dialog.opened();
    expect(dialog.sheet).toBe("tiles");
  });

  it("a print clears the live line", () => {
    const { dialog } = setup("columns");
    dialog.press("download", 1);
    dialog.press("print", 1);
    expect(dialog.done).toBeUndefined();
  });

  it("waits as Drucken… does while the overview's answer is on its way, and gives the alert with no row ticked", async () => {
    const { dialog, downloaded, reply } = setup();
    await reply();
    dialog.choose("overview");
    dialog.tick("leave:1", false);
    expect(dialog.waiting).toBe(true);
    dialog.press("download", 1);
    expect(downloaded).toEqual([]);
    await reply();
    expect(downloaded).toEqual([]);
    dialog.press("download", 1);
    expect(downloaded.map((one) => one.sheet.sheet)).toEqual(["overview"]);
    dialog.none();
    dialog.press("download", 1);
    expect([dialog.noRows, dialog.focus, downloaded.length]).toEqual([true, "rows", 1]);
  });

  it("presses once: the second click of a double click and a held key's repeats do nothing", () => {
    const { dialog, downloaded, printed } = setup("columns");
    dialog.press("download", 1);
    dialog.press("download", 2);
    dialog.press("print", 2);
    expect([downloaded.length, printed.length]).toEqual([1, 0]);
    const key = { code: "Enter", key: "Enter", repeat: false, preventDefault: () => {}, stopImmediatePropagation: () => {} };
    // A key that went down while nothing took its press: its clicks are repeats.
    dialog.held.keydown(key);
    dialog.held.keydown({ ...key, repeat: true });
    dialog.press("download", 0);
    expect(downloaded).toHaveLength(1);
    dialog.held.keyup(key);
    dialog.held.keydown(key);
    dialog.press("download", 0);
    expect(downloaded).toHaveLength(2);
  });
});

describe("a row's export on the Vorlagen page", () => {
  it("gives no-rows when the overview has rows and none is ticked, without the rows' alert or focus", async () => {
    const { dialog, reply } = setup();
    await reply();
    dialog.none();
    await reply();
    expect(dialog.pressFor("overview", 1)).toBe("noRows");
    expect([dialog.noRows, dialog.focus]).toEqual([false, undefined]);
  });

  it("does nothing for the overview while its answer is on its way; a wall sheet never waits", async () => {
    const { dialog, reply } = setup("tiles");
    expect(dialog.waitingFor("overview")).toBe(true);
    expect(dialog.waitingFor("band")).toBe(false);
    expect(dialog.pressFor("overview", 1)).toBeUndefined();
    dialog.held.blur();
    expect(dialog.pressFor("band", 1)).toMatchObject({ sheet: "band" });
    dialog.held.blur();
    await reply();
    expect(dialog.waitingFor("overview")).toBe(false);
    const sheet = dialog.pressFor("overview", 1);
    expect(sheet).toMatchObject({ sheet: "overview", heading: "Urlaubsübersicht 2027" });
    expect(sheet !== undefined && sheet !== "noRows" && sheet.sheet === "overview" ? sheet.overview?.rows : undefined).toEqual(ROWS);
  });

  it("presses once: the second click of a double click and a held key's repeats do nothing", async () => {
    const { dialog, reply } = setup();
    await reply();
    expect(dialog.pressFor("band", 2)).toBeUndefined();
    const key = { code: "Enter", key: "Enter", repeat: false, preventDefault: () => {}, stopImmediatePropagation: () => {} };
    dialog.held.keydown(key);
    dialog.held.keydown({ ...key, repeat: true });
    expect(dialog.pressFor("band", 0)).toBeUndefined();
    dialog.held.keyup(key);
    dialog.held.keydown(key);
    expect(dialog.pressFor("band", 0)).toMatchObject({ sheet: "band" });
  });

  it("with a dead worker does nothing and shows the alert again, for every sheet; stopped says so too", async () => {
    const { dialog, page, reply } = setup();
    await reply();
    expect(dialog.stopped()).toBe(false);
    page.dead = true;
    const count = dialog.failedCount;
    expect(dialog.pressFor("band", 1)).toBeUndefined();
    dialog.held.blur();
    expect(dialog.pressFor("overview", 1)).toBeUndefined();
    expect(dialog.failedCount).toBe(count + 2);
    expect(dialog.stopped()).toBe(true);
    expect(dialog.failedCount).toBe(count + 3);
  });

  it("after a failed request asks again and gives nothing", async () => {
    const { dialog, asked } = setup();
    await asked[0]!.answer(undefined);
    expect(dialog.pressFor("overview", 1)).toBeUndefined();
    expect(asked).toHaveLength(2);
  });

  it("after a failed request, an overview template's press asks again and the page says a new failure; a wall template's never waits", async () => {
    const { dialog, asked } = setup("tiles");
    await asked[0]!.answer(undefined);
    dialog.openTemplates();
    expect(dialog.failed).toBeUndefined();
    expect(dialog.pressFor("band", 1)).toMatchObject({ sheet: "band" });
    expect(asked).toHaveLength(1);
    dialog.held.blur();
    expect(dialog.pressFor("overview", 1)).toBeUndefined();
    expect(asked).toHaveLength(2);
    const count = dialog.failedCount;
    await asked[1]!.answer(undefined);
    expect([dialog.failed, dialog.failedCount]).toEqual(["other", count + 1]);
    // Back on the choices, the failure is said only while the overview is chosen, as before.
    dialog.closeTemplates();
    expect(dialog.failed).toBeUndefined();
  });

  it("the Vorlagen page doesn't show the rows' count line", async () => {
    const { dialog, reply } = setup();
    await reply();
    dialog.all();
    expect(dialog.live).toBe(true);
    dialog.openTemplates();
    expect(dialog.live).toBe(false);
  });

  it("once: false for the second click of a double click and for a held key's repeats", () => {
    const { dialog } = setup();
    expect(dialog.once(2)).toBe(false);
    expect(dialog.once(1)).toBe(true);
    const key = { code: "Enter", key: "Enter", repeat: false, preventDefault: () => {}, stopImmediatePropagation: () => {} };
    // A key that went down elsewhere and repeats onto the button.
    dialog.held.keydown(key);
    dialog.held.keydown({ ...key, repeat: true });
    expect(dialog.once(0)).toBe(false);
    dialog.held.keyup(key);
    // A press holds its key: the repeats are stopped before they click.
    dialog.held.keydown(key);
    expect(dialog.once(0)).toBe(true);
    let stopped = 0;
    dialog.held.keydown({ ...key, repeat: true, preventDefault: () => stopped++ });
    expect(stopped).toBe(1);
  });

  it("gives a wall sheet's template the wall choices while the overview is chosen, and leaves the preset alone", async () => {
    const { dialog, reply } = setup("tiles");
    await reply();
    dialog.inputHeading("Wand");
    dialog.setWall("weeks", false);
    dialog.setWall("allowance", true);
    dialog.choose("overview");
    expect(dialog.pressFor("band", 1)).toEqual({ sheet: "band", heading: "Wand", weeks: false, align: false, sources: true, allowance: true });
    dialog.closed();
    dialog.opened();
    expect(dialog.sheet).toBe("tiles");
  });
});

/** An own template's metadata: its sheet, data version and image keys. */
const meta = (id: string, sheet: SheetKind | undefined, api = 1, imageKeys: readonly string[] = []): TemplateMeta => ({
  id,
  name: id === "antrag" ? "Mein Antrag" : id,
  api,
  typst: ">=0.14",
  sheet,
  imageKeys,
  imageBytes: 12 * imageKeys.length,
  typBytes: 100,
  calls: [],
});

describe("the Vorlage select", () => {
  const t = (key: string, args?: Record<string, unknown>): string => String(new IntlMessageFormat(catalogs.de[key] ?? key, "de").format(args));

  it("isn't there without own templates; with one, it offers the built-in template of the chosen sheet and the template", () => {
    expect(templateChoices([], "overview", t, "de")).toBeUndefined();
    expect(templateChoices([meta("antrag", "overview")], "overview", t, "de")).toEqual([
      { value: "", label: "Eingebaut: Urlaubsübersicht" },
      { value: "antrag", label: "Mein Antrag" },
    ]);
  });

  it("offers a template of another data version or without the first lines as a disabled option with its reason", () => {
    expect(templateChoices([meta("neu", "overview", 2), meta("alt", undefined)], "band", t, "de")).toEqual([
      { value: "", label: "Eingebaut: Jahresband" },
      { value: "neu", label: "neu (braucht eine neuere Version von restlos)", disabled: true },
      { value: "alt", label: "alt (ihre ersten beiden Zeilen sind keine Vorlagenzeilen von restlos)", disabled: true },
    ]);
    const { dialog, own } = setup();
    own.templates = [meta("neu", "overview", 2)];
    dialog.chooseTemplate("neu");
    expect(dialog.template).toBe("");
  });

  it("choosing a band template chooses the year band, and the line under the select says so", () => {
    const { dialog, own } = setup("tiles");
    own.templates = [meta("wand", "band")];
    expect(dialog.template).toBe("");
    dialog.chooseTemplate("wand");
    expect([dialog.template, dialog.sheet, dialog.own?.id]).toEqual(["wand", "band", "wand"]);
    expect(t("typ.templateSheet", { sheet: "Jahresband" })).toBe("Diese Vorlage nutzt die Daten des Blatts „Jahresband“. Es ist oben gewählt.");
    expect(t("typ.foreign", { name: "wand" })).toMatch(/^Die Vorlage „wand“ ist in deinem Plan gespeichert\. Typst führt sie aus/);
    dialog.chooseTemplate("");
    expect([dialog.template, dialog.sheet]).toEqual(["", "band"]);
  });

  it("goes back to built in when another sheet is chosen, also after choosing the template's sheet again", () => {
    const { dialog, own } = setup("tiles");
    own.templates = [meta("wand", "band")];
    dialog.chooseTemplate("wand");
    dialog.choose("tiles");
    expect(dialog.template).toBe("");
    dialog.choose("band");
    expect(dialog.template).toBe("");
  });

  it("goes back to built in when the chosen template is removed or undone away, and stays so when it comes back", () => {
    const { dialog, own, page } = setup("tiles");
    const wand = meta("wand", "band");
    own.templates = [wand];
    dialog.chooseTemplate("wand");
    own.templates = [];
    page.state = {};
    dialog.refresh();
    expect(dialog.template).toBe("");
    own.templates = [wand];
    page.state = {};
    dialog.refresh();
    expect(dialog.template).toBe("");
  });

  it("is kept for the plan on screen with the other choices, and starts built in for another plan", async () => {
    const { dialog, own, page } = setup("tiles");
    own.templates = [meta("wand", "band")];
    dialog.chooseTemplate("wand");
    // A sheet that wasn't printed lasts for the opening, and the template with it.
    dialog.closed();
    dialog.opened();
    expect([dialog.sheet, dialog.template]).toEqual(["tiles", ""]);
    dialog.chooseTemplate("wand");
    dialog.press("download", 1);
    await own.fetches[0]!.answer({ typ: "x", images: [] });
    dialog.closed();
    dialog.opened();
    expect([dialog.sheet, dialog.template]).toEqual(["band", "wand"]);
    dialog.closed();
    page.shows++;
    dialog.opened();
    expect(dialog.template).toBe("");
  });
});

describe("a template whose id is the name of the built-in choice", () => {
  const t = (key: string, args?: Record<string, unknown>): string => String(new IntlMessageFormat(catalogs.de[key] ?? key, "de").format(args));

  it("is an option of its own, can be chosen and downloads with it", async () => {
    const own = meta("builtIn", "band");
    const options = templateChoices([own], "band", t, "de") ?? [];
    expect(options).toEqual([
      { value: "", label: "Eingebaut: Jahresband" },
      { value: "builtIn", label: "builtIn" },
    ]);
    expect(new Set(options.map((option) => option.value)).size).toBe(options.length);
    const { dialog, own: plan, downloaded } = setup("tiles");
    plan.templates = [own];
    dialog.chooseTemplate("builtIn");
    expect([dialog.template, dialog.sheet, dialog.own?.id]).toEqual(["builtIn", "band", "builtIn"]);
    dialog.press("download", 1);
    expect(plan.fetches.map((one) => one.id)).toEqual(["builtIn"]);
    const stored: TemplateText = { typ: "x", images: [] };
    await plan.fetches[0]!.answer(stored);
    expect(downloaded.map((one) => one.own)).toEqual([{ meta: own, stored }]);
    dialog.chooseTemplate("");
    expect([dialog.template, dialog.own]).toEqual(["", undefined]);
  });
});

describe("Herunterladen with an own template", () => {
  it("fetches its text inside the press and is unavailable until it comes; then downloads with it and names the file", async () => {
    const { dialog, own, downloaded } = setup("tiles");
    const wand = meta("wand", "band", 1, ["logo.png"]);
    own.templates = [wand];
    dialog.chooseTemplate("wand");
    dialog.press("download", 1);
    expect(own.fetches.map((one) => one.id)).toEqual(["wand"]);
    expect([dialog.downloadWaiting, dialog.waiting, downloaded]).toEqual([true, false, []]);
    dialog.held.blur();
    dialog.press("download", 1);
    expect(own.fetches).toHaveLength(1);
    const stored: TemplateText = { typ: "x", images: [] };
    await own.fetches[0]!.answer(stored);
    expect(downloaded).toEqual([{ sheet: { sheet: "band", heading: "Urlaub 2027", weeks: true, align: false, sources: true, allowance: false }, output: "one", own: { meta: wand, stored } }]);
    expect([dialog.done, dialog.downloadWaiting]).toEqual(["wand.typ", false]);
    // The download made the sheet the preset.
    dialog.closed();
    dialog.opened();
    expect(dialog.sheet).toBe("band");
  });

  it("says the template is gone and downloads nothing when its text doesn't come", async () => {
    const { dialog, own, downloaded } = setup("tiles");
    own.templates = [meta("wand", "band")];
    dialog.chooseTemplate("wand");
    dialog.press("download", 1);
    await own.fetches[0]!.answer(undefined);
    expect([dialog.refusedOwn?.meta.id, dialog.refusedOwn?.reason, dialog.refusedOwnCount, downloaded, dialog.done]).toEqual(["wand", "gone", 1, [], undefined]);
    dialog.chooseOutput("zip");
    expect(dialog.refusedOwn).toBeUndefined();
  });

  it("a writer that throws shows the engine's sentence, downloads nothing, and the next press downloads", async () => {
    const { dialog, own, downloaded, deps } = setup("tiles");
    own.templates = [meta("wand", "band")];
    dialog.chooseTemplate("wand");
    deps.fail = true;
    dialog.press("download", 1);
    await own.fetches[0]!.answer({ typ: "x", images: [] });
    expect([dialog.refusedOwn?.reason, dialog.refusedOwnCount, downloaded, dialog.done, dialog.downloadWaiting]).toEqual(["failed", 1, [], undefined, false]);
    deps.fail = false;
    dialog.held.blur();
    dialog.press("download", 1);
    await own.fetches[1]!.answer({ typ: "x", images: [] });
    expect([downloaded.length, dialog.refusedOwn, dialog.done]).toEqual([1, undefined, "wand.typ"]);
  });

  it.each([
    ["became unusable", meta("wand", undefined)],
    ["is now for another sheet", meta("wand", "tiles")],
  ])("an answer for a template that %s downloads nothing and says it changed", async (_, now) => {
    const { dialog, own, downloaded } = setup("tiles");
    own.templates = [meta("wand", "band")];
    dialog.chooseTemplate("wand");
    dialog.press("download", 1);
    own.templates = [now];
    await own.fetches[0]!.answer({ typ: "x", images: [] });
    expect([dialog.refusedOwn?.reason, downloaded, dialog.downloadWaiting]).toEqual(["changed", [], false]);
    expect(String(new IntlMessageFormat(catalogs.de["typ.refused"]!, "de").format({ reason: "changed", name: "wand" }))).toBe(
      "Die Vorlage „wand“ hat sich geändert, bevor sie heruntergeladen wurde. Es wurde nichts heruntergeladen.",
    );
  });

  it("an answer after the dialog closed downloads nothing", async () => {
    const { dialog, own, downloaded } = setup("tiles");
    own.templates = [meta("wand", "band")];
    dialog.chooseTemplate("wand");
    dialog.press("download", 1);
    dialog.closed();
    await own.fetches[0]!.answer({ typ: "x", images: [] });
    expect(downloaded).toEqual([]);
  });

  it("with images, the single file's hint names the package that Typst fetches", () => {
    const t = (key: string, args?: Record<string, unknown>): string => String(new IntlMessageFormat(catalogs.de[key] ?? key, "de").format(args));
    expect(t("typ.oneHint", { images: "yes" })).toContain("das Paket „based“");
    expect(t("typ.oneHint", { images: "no" })).not.toContain("based");
  });
});
