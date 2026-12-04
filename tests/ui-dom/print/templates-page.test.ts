// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The print dialog's Vorlagen page (docs/dev/en/reference/print.md, "The Vorlagen page") on a worker session of the
// example plan: the page switch, loading, replacing, images, removing, the export and the starter, the press rules,
// and the own template's file (docs/dev/en/reference/typst-export.md, "Own templates").
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromIso } from "../../../src/engine/days.ts";
import { EditError } from "../../../src/engine/file/edit.ts";
import { LIMITS } from "../../../src/engine/file/limits.ts";
import type { TemplateImage } from "../../../src/engine/file/types.ts";
import de from "../../../src/ui/i18n/de.json";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";
import { PrintDialogState } from "../../../src/ui/print/print-dialog.svelte.ts";
import type { PrintSheet, SheetKind } from "../../../src/ui/print/sheet.ts";
import { TemplatesPageState, type PickedFile } from "../../../src/ui/print/templates-page.svelte.ts";
import type { TypstInput } from "../../../src/ui/print/typst/data.ts";
import { templateChoices } from "../../../src/ui/print/typst/choices.ts";
import { typstFile } from "../../../src/ui/print/typst/download.ts";
import { ownTemplate, typstTemplateKey } from "../../../src/ui/print/typst/own.ts";
import { TYPST_TEMPLATES } from "../../../src/ui/print/typst/templates.ts";
import type { TemplateEdit } from "../../../src/ui/worker/protocol.ts";
import { Session } from "../../../src/ui/worker/session.ts";
import { readZip } from "../../export/typst/zip-reader.ts";
import { openPlan } from "../../fixtures/open-plan.ts";
import example from "../../../examples/plans/beispiel-gmbh-2027.urlaub.json?raw";
import ruleSetText from "../../../examples/rules/beispiel-gmbh.regeln.json?raw";

const catalog: Catalog = de;
const t = (key: string, args?: Record<string, unknown>): string => String(new IntlMessageFormat(catalog[key] ?? key, "de").format(args as never));

const OVERVIEW = TYPST_TEMPLATES.overview.text;
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>');

/** A picked file of `bytes`, which counts how often it was read. */
function file(name: string, bytes: Uint8Array | string, size?: number): PickedFile & { reads: number } {
  const data = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  const picked = {
    name,
    size: size ?? data.length,
    reads: 0,
    slice: (start: number, end: number) => ({
      arrayBuffer: () => {
        picked.reads++;
        return Promise.resolve(data.slice(start, end).buffer);
      },
    }),
  };
  return picked;
}

/** Lets what waits for the queue go on. */
const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 20; turn++) await new Promise<void>((resolve) => (globalThis as unknown as { setTimeout(run: () => void): void }).setTimeout(resolve));
};

/** A session holding the example rule set on screen, previewed in 2027, and its state. */
function editing(session: Session) {
  if (session.open(ruleSetText, false).kind !== "ruleSet") throw new Error("Not a rule set");
  const opened = session.editRuleSet(2027);
  if (opened.kind !== "plan") throw new Error("Not opened");
  return opened.state;
}

/**
 * The page on a session of the example plan, or with `ruleSet` of the example rule set on screen as the Vorlagen
 * dialog shows it; `edits` are its edits, `exported` and `starters` its downloads.
 */
function setup(text = example, ruleSet = false) {
  const session = new Session();
  let state = ruleSet ? editing(session) : openPlan(session, text, true);
  const edits: TemplateEdit[] = [];
  const exported: { sheet: PrintSheet; name: string }[] = [];
  const starters: string[] = [];
  /**
   * `refuse`: the worker refuses each edit with it, or `false` as for a worker that failed; `gone`: `template` answers
   * undefined; `throws`: the export's writer throws, as for an input that breaks its rules.
   */
  const world = { dead: false, alerts: 0, refuse: undefined as string | false | undefined, gone: false, throws: false };
  /** The real dialog state of a test that drives the press rules through it; without one a stub press. */
  const real: { dialog?: PrintDialogState } = {};
  /** The stub press: a double click and a dead worker do nothing, any other press writes the overview. */
  const stubPress = (detail: number): PrintSheet | undefined => {
    if (detail > 1) return undefined;
    if (world.dead) {
      world.alerts++;
      return undefined;
    }
    return { sheet: "overview", heading: "Urlaubsübersicht 2027", name: "", signatures: false, date: dayFromIso("2027-04-01"), overview: session.printOverview(undefined) };
  };
  const page = new TemplatesPageState({
    templates: () => state.meta.templates,
    edit: (edit) => {
      if (world.dead) return Promise.resolve(false);
      edits.push(edit);
      if (world.refuse !== undefined) return Promise.resolve(world.refuse as "template" | false);
      try {
        state = session.edit(edit, { de: "x", en: "x" });
        return Promise.resolve(true);
      } catch (error) {
        if (error instanceof EditError) return Promise.resolve(error.reason);
        throw error;
      }
    },
    storedTemplate: (id) => Promise.resolve(world.dead || world.gone ? undefined : session.template(id)),
    once: (detail) => (real.dialog === undefined ? detail <= 1 : real.dialog.once(detail)),
    press: (sheet: SheetKind, detail: number) => (real.dialog === undefined ? stubPress(detail) : real.dialog.pressFor(sheet, detail)),
    waiting: (sheet) => real.dialog?.waitingFor(sheet) ?? false,
    dead: () => {
      if (real.dialog !== undefined) return real.dialog.stopped();
      if (world.dead) world.alerts++;
      return world.dead;
    },
    exportFile: (sheet, meta) => {
      if (world.throws) throw new Error("The writer refused");
      const name = `${typeof meta.name === "string" ? meta.name : ""}.zip`;
      exported.push({ sheet, name });
      return name;
    },
    starter: () => {
      starters.push("Startvorlage.zip");
      return "Startvorlage.zip";
    },
    undo: (redo) => {
      state = (redo ? session.redo() : session.undo()).state;
      return Promise.resolve(redo ? "Wiederholt." : "Rückgängig.");
    },
    lang: () => "de",
    t,
    locale: () => "de",
    ...(ruleSet ? { ruleSet: () => true } : {}),
  });
  page.reset();
  page.show();
  return { page, edits, exported, starters, world, real, session, templates: () => state.meta.templates, state: () => state };
}

/** Loads the built-in overview's text as the file `name`. */
async function loadOverview(page: TemplatesPageState, name = "overview.typ", text = OVERVIEW): Promise<void> {
  await page.pickTemplate(file(name, text));
  await settle();
}

/** A print dialog of a plan without requests in the way. */
function dialogOf() {
  return new PrintDialogState({
    state: () => ({}),
    shows: () => 1,
    period: () => ({ from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } }),
    dead: () => false,
    view: () => "tiles",
    weeks: () => true,
    align: () => false,
    today: () => dayFromIso("2027-04-01"),
    ask: () => new Promise(() => undefined),
    print: () => undefined,
    download: () => "x.typ",
    templates: () => [],
    storedTemplate: () => Promise.resolve(undefined),
    i18n: { t, locale: "de" },
  });
}

/** A key's press, and its repeats, as the window's key events reach the dialog's held key. */
const ENTER = { code: "Enter", key: "Enter", repeat: false, preventDefault: () => {}, stopImmediatePropagation: () => {} };

describe("the page switch", () => {
  it("opens the page, and Zurück or Escape goes back with the focus on Vorlagen…; the choices stay", () => {
    const dialog = dialogOf();
    dialog.opened();
    dialog.setTypstOpen(true);
    dialog.choose("band");
    dialog.inputHeading("Wand");
    expect(dialog.page).toBe("main");
    dialog.openTemplates();
    expect(dialog.page).toBe("templates");
    dialog.closeTemplates();
    expect(dialog.page).toBe("main");
    expect(dialog.focus).toBe("templates");
    expect([dialog.sheet, dialog.heading, dialog.typstOpen]).toEqual(["band", "Wand", true]);
    dialog.openTemplates();
    dialog.closed();
    dialog.opened();
    expect(dialog.page).toBe("main");
  });

  it("puts the focus on the page's heading when it shows", () => {
    const { page } = setup();
    expect(page.focus).toBe("heading");
  });
});

describe("loading a template", () => {
  it("adds a row, and the live line names it", async () => {
    const { page, templates } = setup();
    await loadOverview(page);
    expect(templates().map((one) => one.name)).toEqual(["Leave overview"]);
    expect(page.live).toBe("„Leave overview“ geladen. Du wählst sie unter „Vorlage“ in „Mit Typst als PDF“.");
    expect(page.refusal).toBeUndefined();
  });

  it("shows the warning once while the plan has a template, for one and for more", async () => {
    const { page } = setup();
    expect(page.warning).toBeUndefined();
    await loadOverview(page);
    expect(page.warning).toBe(
      "Die Vorlage ist in deinem Plan gespeichert. Typst führt sie aus: Sie kann Dateien im selben Ordner lesen und ins PDF schreiben. Nimm nur Vorlagen, denen du vertraust, und einen neuen, leeren Ordner.",
    );
    await loadOverview(page, "b.typ", OVERVIEW.replace("name=Leave overview", "name=B"));
    expect(page.warning).toMatch(/^Die Vorlagen sind in deinem Plan gespeichert\. Typst führt sie aus: Sie können Dateien im selben Ordner lesen/);
    expect(t("typ.loadHelp", { doc: "plan" })).toBe("Lade hier eine Vorlagendatei (.typ), etwa die geänderte template-starter.typ aus der Startvorlage. Danach wählst du sie unter „Vorlage“ in „Mit Typst als PDF“.");
  });

  it("asks to replace a template of the same name, with the focus on Abbrechen; Ersetzen replaces it and keeps its id", async () => {
    const { page, templates, edits } = setup();
    await loadOverview(page);
    const id = templates()[0]!.id;
    await loadOverview(page, "again.typ", OVERVIEW.replace("rl-check", "// changed\n  rl-check"));
    expect(page.confirmation).toMatchObject({ kind: "replace", id });
    expect(page.focus).toEqual({ row: id, control: "cancel" });
    expect(edits).toHaveLength(1);
    await page.replace();
    expect(edits.at(-1)).toMatchObject({ kind: "templateReplace", id });
    expect(templates().map((one) => one.id)).toEqual([id]);
    expect(page.live).toBe("„Leave overview“ ersetzt.");
    expect(page.focus).toEqual({ row: id, control: "name" });
  });

  it("Abbrechen leaves the template as it was, with the focus on Vorlage laden…", async () => {
    const { page, edits } = setup();
    await loadOverview(page);
    await loadOverview(page);
    page.cancel();
    expect(page.confirmation).toBeUndefined();
    expect(page.focus).toBe("load");
    expect(edits).toHaveLength(1);
  });

  it.each([
    ["a file that isn't a template", "notes.typ", "Hallo", "„notes.typ“ ist keine Vorlage für restlos"],
    ["a template for a later data version", "new.typ", OVERVIEW.replace("api=1", "api=2"), "„new.typ“ braucht eine neuere Version von restlos."],
    ["a file over 512 KB", "big.typ", `${OVERVIEW}//${"x".repeat(LIMITS.typBytes)}`, "„big.typ“ ist größer als 512 KB."],
    [
      "a header name with a bracket",
      "renamed.typ",
      OVERVIEW.replace("name=Leave overview", "name=Antrag (Team Ost)"),
      "Der Name in Zeile 2 von „renamed.typ“ passt nicht: Er darf bis zu 200 Zeichen haben, nur Buchstaben, Ziffern, Leerzeichen, „.“, „_“ und „-“.",
    ],
    [
      "a project's main file",
      "plan.typ",
      '#import "restlos.typ": *\n#import "template-starter.typ": sheet\n#let data = json("data.json")\n',
      "„plan.typ“ ist die Hauptdatei eines Typst-Projekts. Lade die Datei daneben, deren Name mit „template-“ beginnt.",
    ],
  ])("refuses %s with the alert, and the focus on it", async (_, name, text, sentence) => {
    const { page, templates } = setup();
    await loadOverview(page, name, text);
    expect(page.refusal).toContain(sentence);
    expect(page.focus).toBe("refusal");
    expect(templates()).toEqual([]);
  });

  it("refuses a 21st template, and with 20 still replaces one of the same name", async () => {
    const { page, templates, edits } = setup();
    for (let index = 0; index < LIMITS.templates; index++) await loadOverview(page, `t${String(index)}.typ`, OVERVIEW.replace("name=Leave overview", `name=T${String(index)}`));
    expect(templates()).toHaveLength(LIMITS.templates);
    await loadOverview(page, "more.typ", OVERVIEW.replace("name=Leave overview", "name=More"));
    expect(page.refusal).toBe("Ein Plan hat höchstens 20 Vorlagen. Entferne eine, um eine neue zu laden.");
    const id = templates()[3]!.id;
    await loadOverview(page, "t3.typ", OVERVIEW.replace("name=Leave overview", "name=T3").replace("rl-check", "// changed\n  rl-check"));
    expect(page.confirmation).toMatchObject({ kind: "replace", id });
    await page.replace();
    expect(edits.at(-1)).toMatchObject({ kind: "templateReplace", id });
    expect(templates()).toHaveLength(LIMITS.templates);
  });

  it("reads a file only up to the limit and 1 byte", async () => {
    const { page } = setup();
    const picked = file("big.typ", "x".repeat(10), LIMITS.typBytes + 1);
    await page.pickTemplate(picked);
    expect(picked.reads).toBe(0);
    expect(page.refusal).toBe("„big.typ“ ist größer als 512 KB.");
  });

  it("a pick while another reads does nothing", async () => {
    const { page, templates } = setup();
    const first = page.pickTemplate(file("a.typ", OVERVIEW));
    expect(page.picking).toBe(true);
    await page.pickTemplate(file("b.typ", OVERVIEW.replace("name=Leave overview", "name=B")));
    await first;
    await settle();
    expect(page.picking).toBe(false);
    expect(templates().map((one) => one.name)).toEqual(["Leave overview"]);
  });

  it("shows the portability notice with the calls of a template that reads files", async () => {
    const { page, templates } = setup();
    await loadOverview(page, "logo.typ", `${OVERVIEW}\n#image("x.png")\n`);
    expect(page.portability(templates()[0]!)).toBe("Die Vorlage liest selbst Dateien (image). In der einzelnen .typ-Datei gibt es die nicht. Nimm die Funktionen von restlos.typ.");
  });
});

describe("images", () => {
  it("adds them with one edit, and the live line names them", async () => {
    const { page, templates, edits } = setup();
    await loadOverview(page);
    const id = templates()[0]!.id;
    await page.pickImages(id, [file("Firmen Logo.png", PNG), file("sign.svg", SVG)]);
    await settle();
    expect(edits.at(-1)).toMatchObject({ kind: "templateImages", id });
    expect(templates()[0]!.imageKeys).toEqual(["Firmen_Logo.png", "sign.svg"]);
    expect(page.live).toBe("Zu „Leave overview“ hinzugefügt: Firmen_Logo.png und sign.svg.");
  });

  it("replaces an image of the same key and keeps the others", async () => {
    const { page, templates } = setup();
    await loadOverview(page);
    const id = templates()[0]!.id;
    await page.pickImages(id, [file("logo.png", PNG), file("sign.svg", SVG)]);
    await settle();
    await page.pickImages(id, [file("logo.png", PNG)]);
    await settle();
    expect(templates()[0]!.imageKeys).toEqual(["sign.svg", "logo.png"]);
  });

  it("replaces an image from a file whose stored name isn't its key, by the key", async () => {
    const plan = JSON.parse(example) as { templates?: unknown[] };
    plan.templates = [{ id: "own", name: "Antrag", api: 1, typst: ">=0.14", typ: OVERVIEW, images: [{ name: "Firmen Logo.png", type: "image/png", data: "iVBORw0KGgoAAAAA" }] }];
    const { page, templates, edits } = setup(JSON.stringify(plan));
    expect(templates()[0]!.imageKeys).toEqual(["Firmen_Logo.png"]);
    await page.pickImages("own", [file("Firmen Logo.png", PNG)]);
    await settle();
    expect(page.refusal).toBeUndefined();
    expect(edits.at(-1)).toMatchObject({ kind: "templateImages", id: "own", images: [{ name: "Firmen_Logo.png" }] });
    expect(templates()[0]!.imageKeys).toEqual(["Firmen_Logo.png"]);
  });

  it("refuses two files of one key and names both", async () => {
    const { page, templates, edits } = setup();
    await loadOverview(page);
    await page.pickImages(templates()[0]!.id, [file("logo.png", PNG), file("Logo.png", PNG)]);
    await settle();
    expect(page.refusal).toBe("logo.png und Logo.png bekämen in Typst denselben Dateinamen. Benenne eine der Dateien um.");
    expect(page.focus).toBe("refusal");
    expect(edits).toHaveLength(1);
  });

  it("refuses a PNG named .svg and names it", async () => {
    const { page, templates } = setup();
    await loadOverview(page);
    await page.pickImages(templates()[0]!.id, [file("logo.svg", PNG)]);
    await settle();
    expect(page.refusal).toBe("„logo.svg“ ist kein Bild im Format PNG, JPEG oder SVG.");
    expect(templates()[0]!.imageKeys).toEqual([]);
  });

  it("names the files the worker's check refuses", async () => {
    const { page, templates, world } = setup();
    await loadOverview(page);
    world.refuse = "template";
    await page.pickImages(templates()[0]!.id, [file("logo.png", PNG)]);
    await settle();
    expect(page.refusal).toBe("logo.png besteht die Prüfung der Plandatei nicht.");
  });

  it("refuses a pick whose files together would take the images over 2 MB before reading any", async () => {
    const { page, templates, edits } = setup();
    await loadOverview(page);
    const id = templates()[0]!.id;
    const picked = [file("a.png", PNG, 1_000_000), file("b.png", PNG, 1_000_000), file("c.png", PNG, 200_000)];
    await page.pickImages(id, picked);
    await settle();
    expect(picked.map((one) => one.reads)).toEqual([0, 0, 0]);
    expect(page.refusal).toBe("Mit diesen Bildern wären die Bilder der Vorlage zusammen größer als 2 MB.");
    expect(edits).toHaveLength(1);
  });

  it("counts the stored images too before reading, unless a picked file may replace one", async () => {
    const { page, templates } = setup();
    await loadOverview(page);
    const id = templates()[0]!.id;
    await page.pickImages(id, [file("big.png", PNG, 12)]);
    await settle();
    // Two new files of 1 MB each reach the total alone; with the stored image's 12 bytes they would pass it.
    const fresh = [file("x.png", PNG, LIMITS.imageBytes), file("y.png", PNG, LIMITS.imageBytes)];
    page.show();
    await page.pickImages(id, fresh);
    await settle();
    expect(fresh.map((one) => one.reads)).toEqual([0, 0]);
    expect(page.refusal).toBe("Mit diesen Bildern wären die Bilder der Vorlage zusammen größer als 2 MB.");
    // A file of a stored key may replace it, so the pick is read and checked after.
    const replacing = [file("big.png", PNG), file("x.png", PNG)];
    page.show();
    await page.pickImages(id, replacing);
    await settle();
    expect(replacing.map((one) => one.reads)).toEqual([1, 1]);
    expect(page.refusal).toBeUndefined();
  });

  it("refuses an image over 1 MB before reading it", async () => {
    const { page, templates } = setup();
    await loadOverview(page);
    const big = file("big.jpg", PNG, LIMITS.imageBytes + 1);
    await page.pickImages(templates()[0]!.id, [big]);
    expect(big.reads).toBe(0);
    expect(page.refusal).toBe("„big.jpg“ ist größer als 1 MB.");
  });
});

describe("failures that say something", () => {
  it("a worker that failed shows the engine's sentence", async () => {
    const { page, world } = setup();
    world.refuse = false;
    await loadOverview(page);
    expect(page.refusal).toBe("Das hat wegen eines Fehlers in restlos nicht geklappt.");
    expect(page.focus).toBe("refusal");
  });

  it("a template that is gone says so, for an edit and for a fetch", async () => {
    const { page, templates, world, exported } = setup();
    await loadOverview(page);
    const id = templates()[0]!.id;
    world.refuse = "unknownTemplate";
    page.askRemove(id);
    await page.remove(id);
    expect(page.refusal).toBe("Die Vorlage „Leave overview“ gibt es im Plan nicht mehr.");
    world.refuse = undefined;
    world.gone = true;
    page.show();
    await page.pickImages(id, [file("logo.png", PNG)]);
    await settle();
    expect(page.refusal).toBe("Die Vorlage „Leave overview“ gibt es im Plan nicht mehr.");
    page.show();
    await page.exportRow(id, 1);
    expect(page.refusal).toBe("Die Vorlage „Leave overview“ gibt es im Plan nicht mehr.");
    expect(exported).toEqual([]);
  });
});

describe("removing", () => {
  it("asks first, then the focus goes to the next row, the previous row, or Vorlage laden…", async () => {
    const { page, templates } = setup();
    for (const name of ["A", "B", "C"]) await loadOverview(page, `${name}.typ`, OVERVIEW.replace("name=Leave overview", `name=${name}`));
    const [a, b, c] = templates().map((one) => one.id) as [string, string, string];
    page.askRemove(b);
    expect(page.confirmation).toEqual({ kind: "remove", id: b });
    expect(page.focus).toEqual({ row: b, control: "cancel" });
    page.cancel();
    expect(page.focus).toEqual({ row: b, control: "remove" });
    page.askRemove(b);
    await page.remove(b);
    expect(page.focus).toEqual({ row: c, control: "name" });
    expect(page.live).toBe("„B“ entfernt.");
    await page.remove(c);
    expect(page.focus).toEqual({ row: a, control: "name" });
    await page.remove(a);
    expect(page.focus).toBe("load");
  });
});

describe("a rule set's templates", () => {
  it("are loaded as an edit of the rule set on screen, which can be undone and counts as a change", async () => {
    const { page, templates, edits, state } = setup(example, true);
    expect(state().meta.kind).toBe("ruleSet");
    await loadOverview(page);
    expect(edits).toMatchObject([{ kind: "templateAdd" }]);
    expect(templates().map((one) => one.name)).toEqual(["Leave overview"]);
    expect(state()).toMatchObject({ meta: { kind: "ruleSet" }, canUndo: true, changed: true });
    expect(page.live).toBe("„Leave overview“ geladen. In einem Plan aus dem Regelwerk wählst du sie unter „Vorlage“ in „Mit Typst als PDF“.");
  });

  it("have no project export: the page says so, and an export does nothing", async () => {
    const { page, templates, exported } = setup(example, true);
    expect(page.exports).toBe(false);
    expect(setup().page.exports).toBe(true);
    await loadOverview(page);
    await page.exportRow(templates()[0]!.id, 1);
    expect(exported).toEqual([]);
    expect(page.live).toBe("„Leave overview“ geladen. In einem Plan aus dem Regelwerk wählst du sie unter „Vorlage“ in „Mit Typst als PDF“.");
  });

  it("speak of the rule set, not of a plan", async () => {
    const { page, templates, world } = setup(example, true);
    expect(page.doc).toBe("ruleSet");
    expect(setup().page.doc).toBe("plan");
    expect(page.loadHelp).toBe("Lade hier eine Vorlagendatei (.typ), etwa die geänderte template-starter.typ aus der Startvorlage. In einem Plan aus dem Regelwerk wählst du sie danach unter „Vorlage“ in „Mit Typst als PDF“.");
    expect(setup().page.loadHelp).toBe(t("typ.loadHelp", { doc: "plan" }));
    await loadOverview(page);
    expect(page.warning).toBe(
      "Die Vorlage ist im Regelwerk gespeichert. Typst führt sie aus: Sie kann Dateien im selben Ordner lesen und ins PDF schreiben. Nimm nur Vorlagen, denen du vertraust, und einen neuen, leeren Ordner.",
    );
    expect(t("typ.removeConfirm", { name: "A", doc: page.doc })).toBe("Vorlage „A“ entfernen? Du kannst es danach im Regelwerk rückgängig machen.");
    expect(t("typ.replaceConfirm", { name: "A", doc: page.doc })).toBe("Das Regelwerk hat schon eine Vorlage „A“. Durch die geladene Datei ersetzen? Ihre Bilder bleiben.");
    const id = templates()[0]!.id;
    world.refuse = "unknownTemplate";
    page.askRemove(id);
    await page.remove(id);
    expect(page.refusal).toBe("Die Vorlage „Leave overview“ gibt es im Regelwerk nicht mehr.");
    world.refuse = "templates";
    await loadOverview(page, "b.typ", OVERVIEW.replace("name=Leave overview", "name=B"));
    expect(page.refusal).toBe("Ein Regelwerk hat höchstens 20 Vorlagen. Entferne eine, um eine neue zu laden.");
    world.refuse = "fileBytes";
    await loadOverview(page, "c.typ", OVERVIEW.replace("name=Leave overview", "name=C"));
    expect(page.refusal).toBe("Damit wäre das Regelwerk zu groß, um es wieder zu öffnen.");
    world.refuse = "template";
    await loadOverview(page, "d.typ", OVERVIEW.replace("name=Leave overview", "name=D"));
    expect(page.refusal).toBe("d.typ besteht die Prüfung der Regelwerksdatei nicht.");
  });
});

describe("a row's state", () => {
  it("of an api 2 template from a file shows its reason, and an export does nothing", async () => {
    const plan = JSON.parse(example) as { templates?: unknown[] };
    plan.templates = [{ id: "own", name: "Neu", api: 2, typst: ">=0.14", typ: OVERVIEW.replace("api=1", "api=2") }];
    const { page, templates, exported } = setup(JSON.stringify(plan));
    const meta = templates()[0]!;
    expect(page.unusable(meta)).toBe("newer");
    expect(t("typ.api", { reason: "newer" })).toMatch(/^Diese Vorlage braucht eine neuere Version von restlos\./);
    await page.exportRow(meta.id, 1);
    expect(exported).toEqual([]);
  });

  it("of a template from a file whose header names another api than its field can't be exported", async () => {
    const plan = JSON.parse(example) as { templates?: unknown[] };
    plan.templates = [{ id: "own", name: "Gelogen", api: 1, typst: ">=0.14", typ: OVERVIEW.replace("api=1", "api=2") }];
    const { page, templates, exported } = setup(JSON.stringify(plan));
    const meta = templates()[0]!;
    expect([meta.api, meta.sheet, page.unusable(meta)]).toEqual([1, undefined, "header"]);
    expect(templateChoices(templates(), "overview", t, "de")).toEqual([
      { value: "", label: "Eingebaut: Urlaubsübersicht" },
      { value: "own", label: "Gelogen (ihre ersten beiden Zeilen sind keine Vorlagenzeilen von restlos)", disabled: true },
    ]);
    await page.exportRow(meta.id, 1);
    expect(exported).toEqual([]);
  });

  it("shows the sheet, the Typst version, the data version and the image count", async () => {
    const { page, templates } = setup();
    await loadOverview(page);
    expect(page.facts(templates()[0]!)).toBe("Urlaubsübersicht · Typst ab 0.14 · Daten-Version 1 · keine Bilder");
  });
});

describe("undo", () => {
  it("Ctrl+Z on the page undoes the load: the row goes, and the live line names the step", async () => {
    const { page, templates } = setup();
    await loadOverview(page);
    await page.undo(false);
    expect(templates()).toEqual([]);
    expect(page.live).toBe("Rückgängig.");
    await page.undo(true);
    expect(templates()).toHaveLength(1);
    expect(page.live).toBe("Wiederholt.");
  });
});

describe("downloads", () => {
  it("Startvorlage herunterladen downloads the starter, and the live line names it", () => {
    const { page, starters } = setup();
    page.starter(1);
    expect(starters).toEqual(["Startvorlage.zip"]);
    expect(page.live).toBe("Heruntergeladen als Startvorlage.zip.");
  });

  it("Startvorlage herunterladen downloads once for a held Enter, by the dialog's press rules", () => {
    const { page, starters, real } = setup();
    const dialog = dialogOf();
    real.dialog = dialog;
    dialog.opened();
    dialog.held.keydown(ENTER);
    page.starter(0);
    expect(starters).toEqual(["Startvorlage.zip"]);
    // The press holds the key: its repeats are stopped before they click again.
    let stopped = 0;
    dialog.held.keydown({ ...ENTER, repeat: true, preventDefault: () => stopped++ });
    expect(stopped).toBe(1);
    dialog.held.keyup(ENTER);
    // A key that went down elsewhere and repeats onto the button: its clicks are no press.
    dialog.held.keydown(ENTER);
    dialog.held.keydown({ ...ENTER, repeat: true });
    page.starter(0);
    page.starter(2);
    expect(starters).toHaveLength(1);
    dialog.held.keyup(ENTER);
    page.starter(1);
    expect(starters).toHaveLength(2);
  });

  it("exports a row's project with the dialog's sheet", async () => {
    const { page, templates, exported } = setup();
    await loadOverview(page);
    await page.exportRow(templates()[0]!.id, 1);
    expect(exported.map((one) => one.name)).toEqual(["Leave overview.zip"]);
    expect(page.live).toBe("Heruntergeladen als Leave overview.zip.");
  });

  it("a writer that throws shows the engine's sentence, and the export is available again", async () => {
    const { page, templates, exported, world } = setup();
    await loadOverview(page);
    const id = templates()[0]!.id;
    world.throws = true;
    await page.exportRow(id, 1);
    expect([page.refusal, page.focus, page.exporting, exported]).toEqual(["Das hat wegen eines Fehlers in restlos nicht geklappt.", "refusal", false, []]);
    world.throws = false;
    await page.exportRow(id, 1);
    expect(exported.map((one) => one.name)).toEqual(["Leave overview.zip"]);
  });

  it("with no row ticked, the export shows the alert and downloads nothing, by the dialog's press rules", async () => {
    const { page, templates, exported, real, session } = setup();
    const dialog = new PrintDialogState({
      state: () => ({}),
      shows: () => 1,
      period: () => ({ from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } }),
      dead: () => false,
      view: () => "tiles",
      weeks: () => true,
      align: () => false,
      today: () => dayFromIso("2027-04-01"),
      ask: (ticked) => Promise.resolve(session.printOverview(ticked)),
      print: () => undefined,
      download: () => "x.typ",
      templates: () => [],
      storedTemplate: () => Promise.resolve(undefined),
      i18n: { t, locale: "de" },
    });
    real.dialog = dialog;
    dialog.opened();
    await settle();
    await loadOverview(page);
    const id = templates()[0]!.id;
    dialog.none();
    await settle();
    await page.exportRow(id, 1);
    expect(exported).toEqual([]);
    expect(page.refusal).toBe("Für die Urlaubsübersicht ist kein Zeitraum gewählt. Hake im Dialog „Drucken“ unter „Zeiträume auf dem Blatt“ mindestens einen an.");
    expect(page.focus).toBe("refusal");
    // With a row ticked again, the same press exports the overview with the dialog's choices.
    dialog.all();
    await settle();
    dialog.held.blur();
    await page.exportRow(id, 1);
    expect(exported.map((one) => one.sheet)).toMatchObject([{ sheet: "overview", heading: "Urlaubsübersicht 2027" }]);
  });

  it("with a dead worker, no button changes or downloads anything, and each shows the dialog's alert again", async () => {
    const { page, templates, exported, starters, edits, world } = setup();
    await loadOverview(page);
    const id = templates()[0]!.id;
    world.dead = true;
    const before = edits.length;
    await page.pickTemplate(file("b.typ", OVERVIEW.replace("name=Leave overview", "name=B")));
    await page.pickImages(id, [file("logo.png", PNG)]);
    page.askRemove(id);
    await page.remove(id);
    await page.exportRow(id, 1);
    page.starter(1);
    await settle();
    expect(edits).toHaveLength(before);
    expect(exported).toEqual([]);
    expect(starters).toEqual([]);
    expect(page.confirmation).toBeUndefined();
    expect(world.alerts).toBeGreaterThanOrEqual(6);
  });
});

describe("the own template's file", () => {
  it("has a key for Typst: the id when it matches, else t- and 16 hexadecimal digits", () => {
    expect(typstTemplateKey('a "b')).toMatch(/^t-[0-9a-f]{16}$/);
    const uuid = "0f0961ad-cf29-420c-8637-f4fdf5ad76c4";
    expect(typstTemplateKey(uuid)).toBe(uuid);
  });

  it("in a zip is template-{key}.typ, with its images under images/{key}, and named after the template", () => {
    const session = new Session();
    const state = openPlan(session, example, true);
    const image: TemplateImage = { name: "Firmen Logo.png", type: "image/png", data: "iVBORw0KGgoAAAAA" };
    const meta = { id: 'a "b', name: "Mein Antrag", api: 1, typst: ">=0.14", sheet: "overview" as const, imageKeys: ["Firmen_Logo.png"], imageBytes: 12, typBytes: OVERVIEW.length, calls: [] };
    const stored = { typ: OVERVIEW, images: [image] };
    const input: TypstInput = { result: state.result, meta: state.meta, period: state.meta.period, language: "de", t, locale: "de" };
    const sheet: PrintSheet = { sheet: "overview", heading: "Urlaubsübersicht 2027", name: "", signatures: false, date: dayFromIso("2027-04-01"), overview: session.printOverview(undefined) };
    const key = typstTemplateKey(meta.id);
    expect(ownTemplate(meta, stored).images).toEqual({ "Firmen_Logo.png": Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]) });
    const zip = typstFile(sheet, "zip", input, { meta, stored });
    expect(zip.name).toBe("Mein Antrag_2027.zip");
    if (typeof zip.part === "string") throw new Error("not bytes");
    expect(readZip(zip.part).map((one) => one.name)).toEqual(["plan.typ", `template-${key}.typ`, "restlos.typ", "data.json", "images/Firmen_Logo.png", "LIESMICH.txt"]);
    const one = typstFile(sheet, "one", input, { meta, stored });
    expect(one.name).toBe("Mein Antrag_2027.typ");
    expect(one.part).toContain('#import "@preview/based:0.2.0"');
    expect(one.part).toContain('"Firmen_Logo.png":{"base64":"iVBORw0KGgoAAAAA"}');
  });
});
