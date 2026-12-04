// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import type { Part } from "../../../src/engine/counting/types.ts";
import type { EditFailure } from "../../../src/engine/file/edit.ts";
import type { Units } from "../../../src/engine/weight.ts";
import { RequiredDialogState } from "../../../src/ui/calendar/required-dialog.svelte.ts";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import type { Catalog, Locale } from "../../../src/ui/i18n/locale.ts";
import type { DayByHand } from "../../../src/ui/worker/protocol.ts";

const catalogs: Record<"de" | "en", Catalog> = { de, en };
const i18n = (locale: "de" | "en"): { t: (key: string, args?: Record<string, string | number>) => string; locale: Locale } => ({
  t: (key, args) => String(new IntlMessageFormat(catalogs[locale][key] ?? key, locale).format(args)),
  locale,
});

const plain: DayByHand = { computed: { required: 480, free: "end" } };

/** A dialog; `sent` are the values it asked to save, each answered with `answer`. */
function setup(options: { byHand?: DayByHand; minUnit?: Units; answer?: boolean | EditFailure; locale?: "de" | "en" } = {}) {
  const sent: [Units | null, Part | undefined][] = [];
  const byHand = options.byHand ?? plain;
  const dialog = new RequiredDialogState({
    byHand: () => byHand,
    minUnit: options.minUnit ?? 240,
    onsave: (required, part) => {
      sent.push([required, part]);
      return Promise.resolve(options.answer ?? true);
    },
    i18n: i18n(options.locale ?? "de"),
  });
  return { dialog, sent };
}

const labels = (dialog: RequiredDialogState): string[] => dialog.options.map((option) => option.label);

// The dialog that changes a day's required work (docs/dev/en/reference/day-detail.md): the choices, the free part and
// what it sends.
describe("RequiredDialogState", () => {
  it("offers the computed value, none, the plan's units and a whole day as radios for half days", () => {
    const { dialog } = setup();
    expect(labels(dialog)).toEqual(["Wie berechnet (1 Tag)", "Kein Soll (frei)", "½ Tag", "1 Tag"]);
    expect(dialog.options.map((option) => option.value)).toEqual(["computed", "0", "240", "480"]);
    expect(dialog.asRadios).toBe(true);
  });

  it("offers a select with quarters", () => {
    const { dialog } = setup({ minUnit: 120 });
    expect(labels(dialog)).toEqual(["Wie berechnet (1 Tag)", "Kein Soll (frei)", "¼ Tag", "½ Tag", "¾ Tag", "1 Tag"]);
    expect(dialog.asRadios).toBe(false);
  });

  it("offers radios for whole days", () => {
    const { dialog } = setup({ minUnit: 480 });
    expect(dialog.options.map((option) => option.value)).toEqual(["computed", "0", "480"]);
    expect(dialog.asRadios).toBe(true);
  });

  it("names the computed value, free when there is none, in both languages", () => {
    expect(labels(setup({ byHand: { computed: { required: 0, free: "end" } } }).dialog)[0]).toBe("Wie berechnet (frei)");
    expect(labels(setup({ byHand: { computed: { required: 240, free: "start" } } }).dialog)[0]).toBe("Wie berechnet (½ Tag)");
    expect(labels(setup({ locale: "en" }).dialog)).toEqual(["As computed (1 day)", "No required work (off)", "½ day", "1 day"]);
  });

  it("presets the computed value without a change, else the change's value", () => {
    expect(setup().dialog.choice).toBe("computed");
    expect(setup({ byHand: { override: { required: 240, part: "start" }, computed: { required: 480, free: "end" } } }).dialog.choice).toBe("240");
    expect(setup({ byHand: { override: { required: 0, part: "end" }, computed: { required: 480, free: "end" } } }).dialog.choice).toBe("0");
  });

  it("lists a change that isn't a multiple of the plan's unit, so it stays the preset", () => {
    const { dialog } = setup({ byHand: { override: { required: 120, part: "end" }, computed: { required: 480, free: "end" } } });
    expect(dialog.options.map((option) => option.value)).toEqual(["computed", "0", "120", "240", "480"]);
    expect(dialog.choice).toBe("120");
  });

  it("asks for the free part only strictly between none and a whole day", () => {
    const { dialog } = setup({ minUnit: 120 });
    expect(dialog.showsPart).toBe(false);
    for (const [value, shows] of [["0", false], ["120", true], ["240", true], ["360", true], ["480", false], ["computed", false]] as const) {
      dialog.choose(value);
      expect(dialog.showsPart).toBe(shows);
    }
  });

  it("words the free part of half a day as morning and afternoon, else as the start and end of the day", () => {
    const { dialog } = setup({ minUnit: 120 });
    dialog.choose("240");
    expect(dialog.partOptions.map((option) => [option.value, option.label])).toEqual([
      ["start", "Frei ist der Vormittag"],
      ["end", "Frei ist der Nachmittag"],
    ]);
    dialog.choose("120");
    expect(dialog.partOptions.map((option) => option.label)).toEqual(["Frei ist der Anfang des Tages", "Frei ist das Ende des Tages"]);
  });

  it("presets the free part from the computed day when it is partly free, else the end", () => {
    expect(setup({ byHand: { computed: { required: 240, free: "start" } } }).dialog.part).toBe("start");
    expect(setup({ byHand: { computed: { required: 480, free: "start" } } }).dialog.part).toBe("end");
    expect(setup({ byHand: { computed: { required: 0, free: "start" } } }).dialog.part).toBe("end");
  });

  it("presets the free part of a change from the change", () => {
    const { dialog } = setup({ byHand: { override: { required: 240, part: "start" }, computed: { required: 240, free: "end" } } });
    expect(dialog.part).toBe("start");
  });

  it("sends null for the computed value", async () => {
    const { dialog, sent } = setup({ byHand: { override: { required: 240, part: "end" }, computed: { required: 480, free: "end" } } });
    dialog.choose("computed");
    expect(await dialog.save()).toBe(true);
    expect(sent).toEqual([[null, undefined]]);
  });

  it("sends a fixed value with its free part, and none for a whole or no day", async () => {
    const { dialog, sent } = setup();
    dialog.choose("240");
    dialog.choosePart("start");
    await dialog.save();
    dialog.choose("0");
    await dialog.save();
    dialog.choose("480");
    await dialog.save();
    expect(sent).toEqual([
      [240, "start"],
      [0, undefined],
      [480, undefined],
    ]);
  });

  it("offers to remove only an existing change, which sends null", async () => {
    expect(setup().dialog.hasChange).toBe(false);
    const { dialog, sent } = setup({ byHand: { override: { required: 0, part: "end" }, computed: { required: 480, free: "end" } } });
    expect(dialog.hasChange).toBe(true);
    expect(await dialog.remove()).toBe(true);
    expect(sent).toEqual([[null, undefined]]);
  });

  it("shows a refusal in words, clears it on another choice", async () => {
    const { dialog } = setup({ answer: "overrides" });
    dialog.choose("240");
    expect(await dialog.save()).toBe(false);
    expect(dialog.error).toBe("Der Plan hat schon 2.000 von Hand geänderte Tage. Entferne einen, bevor du einen weiteren änderst.");
    dialog.choose("0");
    expect(dialog.error).toBeUndefined();
  });

  it("names each refusal of an override edit", async () => {
    for (const reason of ["overrides", "units", "outsidePeriod", "fileBytes"] as const) {
      for (const locale of ["de", "en"] as const) {
        const { dialog } = setup({ answer: reason, locale });
        dialog.choose("240");
        await dialog.save();
        expect(dialog.error).not.toMatch(/\{|override\./);
        expect(dialog.error).not.toBe(i18n(locale).t("override.refused", { reason: "other", max: "" }));
      }
    }
    const { dialog } = setup({ answer: false });
    await dialog.save();
    expect(dialog.error).toBe("Das Soll konnte nicht geändert werden. Versuche es noch einmal.");
  });
  it("calls the page's catalog as a method, which reads its locale through `this`", () => {
    const catalog = new (class {
      locale: Locale = "de";
      t(key: string, args?: Record<string, string | number>): string {
        return String(new IntlMessageFormat(catalogs[this.locale === "de" ? "de" : "en"][key] ?? key, this.locale).format(args));
      }
    })();
    const dialog = new RequiredDialogState({ byHand: () => plain, minUnit: 240, onsave: () => Promise.resolve(true), i18n: catalog });
    expect(labels(dialog)).toEqual(labels(setup().dialog));
    dialog.choose("240");
    expect(dialog.partOptions.map((option) => option.label)).toEqual(["Frei ist der Vormittag", "Frei ist der Nachmittag"]);
  });
});
