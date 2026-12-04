// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The two rule set commands on the main screen (docs/dev/en/reference/rule-sets.md, "The dialog" and "The dialog of
// the update"). "Als Regelwerk speichern…": a source left out, the write through the save picker with its name and the
// hint line, the plan unchanged, the download with its note, and a cancelled picker. "Regeln aus Regelwerk
// aktualisieren…": the example plan, made from examples/rules/beispiel-gmbh.regeln.json at revision 1, against edited
// copies of that rule set built here: revision 2 with a changed rule and a new mandatory source (the rows, the warning,
// the update and its undo), another rule set, an older revision, a plan file refused and another file chosen, a file
// that matches, no row checked for the same revision, and revision 2 with only the week changed, which only records
// the rule set. Then the keyboard, the compact toolbar and axe. The clock is fixed at 21 November 2026.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import beispiel from "../examples/rules/beispiel-gmbh.regeln.json" with { type: "json" };
import {
  axeViolations,
  downloadedText,
  editedPlan,
  exampleText,
  expectNoPageProblems,
  hintLive,
  jsonFile,
  openApp,
  openExampleFromStart,
  openThroughInput,
  stubSavePicker,
  useDownload,
  useFileInput,
  writes,
} from "./helpers.ts";

test.use({ locale: "de-DE", viewport: { width: 1280, height: 800 } });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-21T12:00:00"));
  await useFileInput(page);
});

const EXAMPLE_NAME = "Beispiel GmbH (ohne Tarifvertrag, Stand 2026)";

/** The example rule set as the tests edit it. */
interface RuleSetFile {
  id: string;
  revision: number;
  contract: Record<string, unknown> & { rules: Record<string, unknown>[] };
  sources: Record<string, unknown>[];
}

/** A copy of the example rule set after `edit`, as a file to pick. */
function ruleSet(name: string, edit: (file: RuleSetFile) => void = () => undefined): ReturnType<typeof jsonFile> {
  const file = structuredClone(beispiel) as unknown as RuleSetFile;
  edit(file);
  return jsonFile(name, JSON.stringify(file));
}

/** A mandatory source over Monday 14 and Tuesday 15 June 2027, two working days without leave in the example. */
const JUNE_CLOSURE = {
  id: "june-closure",
  name: { de: "Betriebsferien Juni", en: "Company holidays June" },
  type: "mandatory",
  color: { slot: "accent-4" },
  visible: true,
  entries: [
    { date: "2027-06-14", take: "1" },
    { date: "2027-06-15", take: "1" },
  ],
};

/** Revision 2 of the example rule set: Christmas Eve is off all day, and the company closes on 14 and 15 June. */
const REVISION_2 = ruleSet("beispiel-gmbh-2.regeln.json", (file) => {
  file.revision = 2;
  file.contract.rules[0] = { ...file.contract.rules[0], requiredAtMost: "0" };
  file.sources.push(JUNE_CLOSURE);
});

const saveDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Als Regelwerk speichern", exact: true });
const updateDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Regeln aktualisieren", exact: true });
const updateTitle = (page: Page): Locator => updateDialog(page).getByRole("heading", { level: 2, name: "Regeln aktualisieren", exact: true });
const button = (scope: Page | Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });
const group = (scope: Locator, name: string): Locator => scope.getByRole("group", { name, exact: true });
const warning = (page: Page): Locator => updateDialog(page).getByRole("status");
const legend = (page: Page): Locator => page.getByRole("list", { name: "Legende" });
const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);

/** Opens the app and the example plan's text, with `edit` applied, as the file `name` through the page's file input. */
async function openPlan(page: Page, name: string, edit: Parameters<typeof editedPlan>[1] = () => undefined): Promise<string> {
  await openApp(page);
  const text = editedPlan(await exampleText(page), edit);
  await openThroughInput(page, jsonFile(name, text));
  await expect(page).toHaveTitle(`${name} – restlos`);
  return text;
}

/** "Datei" → "Als Regelwerk speichern…", with the focus on the dialog's title once its lists show. */
async function openSave(page: Page): Promise<void> {
  await button(page, "Datei").click();
  await button(page.getByRole("dialog", { name: "Dateibefehle und Einstellungen" }), "Als Regelwerk speichern…").click();
  await expect(saveDialog(page).getByRole("heading", { level: 2, name: "Als Regelwerk speichern" })).toBeFocused();
  await expect(saveDialog(page).getByRole("heading", { level: 3, name: "Kommt ins Regelwerk" })).toBeVisible();
}

/** "Plan" → "Regeln aus Regelwerk aktualisieren…" and `file` in the picker it opens; the dialog's title has the focus. */
async function pickRuleSet(page: Page, file: ReturnType<typeof jsonFile>): Promise<void> {
  await button(page, "Plan").click();
  const chooser = page.waitForEvent("filechooser");
  await button(page.getByRole("dialog", { name: "Planbefehle" }), "Regeln aus Regelwerk aktualisieren…").click();
  await (await chooser).setFiles(file);
  await expect(updateTitle(page)).toBeFocused();
}

/** The example from the start screen and the update dialog on `file`. */
async function exampleWith(page: Page, file: ReturnType<typeof jsonFile>): Promise<void> {
  await openApp(page);
  await openExampleFromStart(page);
  await pickRuleSet(page, file);
}

test.describe("Als Regelwerk speichern", () => {
  /** The example as a plan file named "Muster AG", with a second Info source. */
  const withTwoSources = (name: string) => (file: Parameters<Parameters<typeof editedPlan>[1]>[0]) => {
    file.contract.name = name;
    (file["sources"] as object[]).push({
      id: "family",
      name: { de: "Familie", en: "Family" },
      type: "info",
      color: { slot: "accent-5" },
      visible: true,
      entries: [{ date: "2027-07-01" }],
    });
  };

  test("the save picker writes the rule set without the unchecked source, under its name, and the plan stays as it was", async ({ page }) => {
    await stubSavePicker(page, { name: "Muster AG.regeln.json" });
    await openPlan(page, "Muster.urlaub.json", withTwoSources("Muster AG"));
    await openSave(page);
    const sources = group(saveDialog(page), "Kalenderquellen");
    await expect(sources.getByRole("checkbox")).toHaveCount(2);
    await expect(sources.getByRole("checkbox", { name: "Projektphase" })).toBeChecked();
    await sources.getByRole("checkbox", { name: "Familie" }).uncheck();
    await button(saveDialog(page), "Speichern…").click();
    await expect(saveDialog(page)).toBeHidden();
    await expect(button(page, "Datei")).toBeFocused();
    await expect(hintLive(page)).toHaveText("Regelwerk „Muster AG.regeln.json“ gespeichert.");
    expect(await page.evaluate(() => window.__savePickerCalls)).toMatchObject([{ suggestedName: "Muster AG.regeln.json" }]);
    const written = await writes(page);
    expect(written.map((entry) => entry.name)).toEqual(["Muster AG.regeln.json"]);
    const saved = JSON.parse(written[0]?.text ?? "") as { kind: string; contract: { name: unknown }; sources: { id: string }[]; plan?: object };
    expect(saved.kind).toBe("ruleSet");
    expect(saved.contract.name).toBe("Muster AG");
    expect(saved.sources.map((source) => source.id)).toEqual(["project"]);
    expect(saved.plan).toBeUndefined();
    // No unsaved change, no undo step, the same file.
    await expect(page).toHaveTitle("Muster.urlaub.json – restlos");
    await expect(page.getByTestId("file-status")).toHaveText("Muster.urlaub.json");
    await expect(button(page, "Rückgängig")).toBeDisabled();

    // The written rule set fed back to the update: nothing differs (the left-out source is the plan's own, not one of
    // the rule set's), and Aktualisieren records the new rule set.
    await pickRuleSet(page, jsonFile("Muster AG.regeln.json", written[0]?.text ?? ""));
    const dialog = updateDialog(page);
    await expect(dialog).toContainText("Dein Plan stimmt mit diesem Regelwerk überein.");
    await expect(dialog.getByRole("checkbox")).toHaveCount(0);
    await button(dialog, "Aktualisieren").click();
    await expect(dialog).toBeHidden();
    await expect(hintLive(page)).toHaveText("Revision 1 von „Muster AG“ vermerkt, keine Regeln geändert.");
    await expect(button(page, "Rückgängig")).toBeEnabled();
    await expectNoPageProblems(page);
  });

  test("without the save picker the rule set downloads, and the download note shows", async ({ page }) => {
    await useDownload(page);
    await openPlan(page, "Muster.urlaub.json", withTwoSources("Muster-AG"));
    await openSave(page);
    await expect(page.getByRole("note")).toHaveCount(0);
    const download = page.waitForEvent("download");
    await button(saveDialog(page), "Speichern…").click();
    const downloaded = await download;
    expect(downloaded.suggestedFilename()).toBe("Muster-AG.regeln.json");
    await expect(saveDialog(page)).toBeHidden();
    await expect(hintLive(page)).toHaveText("Regelwerk als „Muster-AG.regeln.json“ heruntergeladen.");
    await expect(page.getByRole("note")).toContainText("Die Datei liegt in deinem Download-Ordner.");
    const saved = JSON.parse(await downloadedText(page, downloaded)) as { kind: string; sources: { id: string }[] };
    expect(saved.kind).toBe("ruleSet");
    expect(saved.sources.map((source) => source.id)).toEqual(["project", "family"]);
    await expect(page).toHaveTitle("Muster.urlaub.json – restlos");
    await expectNoPageProblems(page);
  });

  test("a cancelled save picker leaves the dialog open with its checks, and nothing is written", async ({ page }) => {
    await stubSavePicker(page, "cancel");
    const downloads: string[] = [];
    page.on("download", (download) => downloads.push(download.suggestedFilename()));
    await openPlan(page, "Muster.urlaub.json", withTwoSources("Muster AG"));
    await openSave(page);
    const family = group(saveDialog(page), "Kalenderquellen").getByRole("checkbox", { name: "Familie" });
    await family.uncheck();
    await button(saveDialog(page), "Speichern…").click();
    await expect.poll(() => page.evaluate(() => window.__savePickerCalls?.length)).toBe(1);
    await expect(saveDialog(page)).toBeVisible();
    await expect(family).not.toBeChecked();
    expect(await writes(page)).toEqual([]);
    expect(downloads).toEqual([]);
    await button(saveDialog(page), "Abbrechen").click();
    await expect(saveDialog(page)).toBeHidden();
    await expect(button(page, "Datei")).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("Regeln aus Regelwerk aktualisieren", () => {
  test("revision 2 with a changed rule and a new source: the rows, the warning, the update and its undo", async ({ page }) => {
    await exampleWith(page, REVISION_2);
    const dialog = updateDialog(page);
    await expect(dialog).toHaveAccessibleDescription(`„${EXAMPLE_NAME}“, Revision 2. Dein Plan stammt aus Revision 1.`);
    await expect(dialog).toContainText("Hast du etwas davon in deinem Plan selbst geändert oder entfernt, nimm das Häkchen weg.");
    await expect(dialog.getByRole("heading", { level: 3 })).toHaveText(["Tagesregeln", "Kalenderquellen"]);
    const rule = group(dialog, "Tagesregeln").getByRole("checkbox", { name: "Heiligabend: nachmittags frei – anders als in deinem Plan", exact: true });
    await expect(rule).toBeChecked();
    await expect(rule).toHaveAccessibleDescription("Andere Wirkung");
    const source = group(dialog, "Kalenderquellen").getByRole("checkbox", { name: "Betriebsferien Juni – nicht in deinem Plan", exact: true });
    await expect(source).toBeChecked();
    await expect(dialog.getByRole("checkbox")).toHaveCount(2);
    await expect(dialog.getByText("Unverändert: 8", { exact: true })).toBeVisible();
    await expect(warning(page)).toHaveText("Danach bleiben 6 Tage Urlaub statt 8.");
    await expect(button(dialog, "Aktualisieren")).toHaveAccessibleDescription("Danach bleiben 6 Tage Urlaub statt 8.");
    // Without the source the days left stay; the warning goes, and comes back with it.
    await source.uncheck();
    await expect(warning(page)).toHaveText("");
    await source.check();
    await expect(warning(page)).toHaveText("Danach bleiben 6 Tage Urlaub statt 8.");

    await button(dialog, "Aktualisieren").click();
    await expect(dialog).toBeHidden();
    await expect(button(page, "Plan")).toBeFocused();
    await expect(hintLive(page)).toHaveText("Regeln aktualisiert: 2 Änderungen übernommen. 6 Tage übrig.");
    await expect(legend(page)).toContainText("Betriebsferien Juni");
    await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /Betriebsferien Juni/);

    await page.keyboard.press("Control+z");
    await expect(hintLive(page)).toHaveText("Rückgängig: Regeln aktualisiert. 8 Tage übrig.");
    await expect(legend(page)).not.toContainText("Betriebsferien Juni");
    await expect(cell(page, 6, 14)).not.toHaveAttribute("aria-label", /Betriebsferien Juni/);
    await expectNoPageProblems(page);
  });

  test("another rule set: its parts' rows as for a newer one, the parts it lacks unchecked under nicht mehr im Regelwerk", async ({ page }) => {
    const other = ruleSet("andere.regeln.json", (file) => {
      file.id = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";
      file.contract.name = { de: "Andere GmbH", en: "Andere GmbH" };
      file.contract.rules.splice(1, 1);
      file.sources.push(JUNE_CLOSURE);
    });
    await exampleWith(page, other);
    const dialog = updateDialog(page);
    await expect(dialog).toHaveAccessibleDescription(
      `„Andere GmbH“, Revision 1. Dein Plan stammt aus „${EXAMPLE_NAME}“, diese Datei ist ein anderes Regelwerk: „Andere GmbH“. Teile aus „${EXAMPLE_NAME}“, die es darin nicht gibt, stehen unter „nicht mehr im Regelwerk“.`,
    );
    await expect(dialog.getByRole("checkbox", { name: "Silvester: nachmittags frei – nicht mehr im Regelwerk", exact: true })).not.toBeChecked();
    await expect(dialog.getByRole("checkbox", { name: "Betriebsferien Juni – nicht in deinem Plan", exact: true })).toBeChecked();
    await expect(dialog.getByRole("checkbox", { name: "Name – anders als in deinem Plan", exact: true })).toBeChecked();
    await expectNoPageProblems(page);
  });

  test("an older revision: every row unchecked, and the notice says so", async ({ page }) => {
    await openPlan(page, "Plan.urlaub.json", (file) => {
      (file["ruleSet"] as { revision: number }).revision = 3;
    });
    await pickRuleSet(page, REVISION_2);
    const dialog = updateDialog(page);
    await expect(dialog).toHaveAccessibleDescription(
      `„${EXAMPLE_NAME}“, Revision 2. Diese Datei ist älter als die, aus der dein Plan stammt (Revision 3). Setzt du Häkchen, gehen diese Regeln auf den älteren Stand zurück.`,
    );
    await expect(dialog.getByRole("checkbox")).toHaveCount(2);
    for (const box of await dialog.getByRole("checkbox").all()) await expect(box).not.toBeChecked();
    await expectNoPageProblems(page);
  });

  test("a plan file is refused, and Andere Datei wählen… reads a rule set in its place", async ({ page }) => {
    await openApp(page);
    const plan = await exampleText(page);
    await openExampleFromStart(page);
    await pickRuleSet(page, jsonFile("beispiel.urlaub.json", plan));
    const dialog = updateDialog(page);
    await expect(dialog).toContainText("Diese Datei ist eine Plandatei, kein Regelwerk.");
    await expect(dialog.getByRole("checkbox")).toHaveCount(0);
    await expect(button(dialog, "Abbrechen")).toBeVisible();
    const chooser = page.waitForEvent("filechooser");
    await button(dialog, "Andere Datei wählen…").click();
    await (await chooser).setFiles(REVISION_2);
    await expect(updateTitle(page)).toBeFocused();
    await expect(dialog).not.toContainText("Diese Datei ist eine Plandatei");
    await expect(dialog.getByRole("checkbox")).toHaveCount(2);
    await expect(button(dialog, "Aktualisieren")).toBeVisible();
    await expect(button(dialog, "Andere Datei wählen…")).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  test("the rule set the plan was made from: nothing differs, and Schließen is the only action", async ({ page }) => {
    await exampleWith(page, ruleSet("beispiel-gmbh.regeln.json"));
    const dialog = updateDialog(page);
    await expect(dialog).toContainText("Dein Plan stimmt mit diesem Regelwerk überein.");
    await expect(dialog).toContainText(
      "Diese Datei hat dieselbe Revision wie die, aus der dein Plan stammt. Was abweicht, wurde wahrscheinlich in deinem Plan geändert.",
    );
    await expect(dialog.getByRole("checkbox")).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: /^(Abbrechen|Aktualisieren|Schließen)$/ })).toHaveText(["Schließen"]);
    await button(dialog, "Schließen").click();
    await expect(dialog).toBeHidden();
    await expect(button(page, "Plan")).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("the same revision with a change: no row checked, and Aktualisieren asks for one until a box is checked", async ({ page }) => {
    await exampleWith(
      page,
      ruleSet("beispiel-gmbh.regeln.json", (file) => {
        file.contract.rules[0] = { ...file.contract.rules[0], requiredAtMost: "0" };
      }),
    );
    const dialog = updateDialog(page);
    const rule = dialog.getByRole("checkbox", { name: "Heiligabend: nachmittags frei – anders als in deinem Plan", exact: true });
    await expect(rule).not.toBeChecked();
    await button(dialog, "Aktualisieren").click();
    await expect(dialog.getByRole("alert")).toHaveText("Wähle mindestens eine Änderung.");
    await expect(rule).toBeFocused();
    await expect(dialog).toBeVisible();
    await rule.check();
    await expect(dialog.getByRole("alert")).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  test("revision 2 with only the week changed: its row starts unchecked, and Aktualisieren records the rule set", async ({ page }) => {
    const weekOnly = ruleSet("beispiel-gmbh-2.regeln.json", (file) => {
      file.revision = 2;
      file.contract.week = [{ from: "2026-01-01", required: { mon: "1", tue: "1", wed: "1", thu: "1", fri: "1/2", sat: "0", sun: "0" } }];
    });
    await exampleWith(page, weekOnly);
    const dialog = updateDialog(page);
    await expect(dialog.getByRole("heading", { level: 3 })).toHaveText(["Vertrag"]);
    const week = dialog.getByRole("checkbox", { name: "Arbeitswoche – anders als in deinem Plan", exact: true });
    await expect(week).not.toBeChecked();
    await expect(week).toHaveAccessibleDescription(
      "Im Regelwerk: Mo–Do ganz, Fr halb und Sa–So frei In deinem Plan: Mo–Fr ganz und Sa–So frei Deine Woche kann von der des Regelwerks abweichen, zum Beispiel bei Teilzeit. Mit Häkchen gilt die Woche des Regelwerks.",
    );
    await button(dialog, "Aktualisieren").click();
    await expect(dialog).toBeHidden();
    await expect(hintLive(page)).toHaveText(`Revision 2 von „${EXAMPLE_NAME}“ vermerkt, keine Regeln geändert.`);
    // The same file again matches now: the plan comes from revision 2, and its week stayed.
    await pickRuleSet(page, weekOnly);
    await expect(dialog).toHaveAccessibleDescription(/^„.+“, Revision 2\. Diese Datei hat dieselbe Revision/);
    await expect(week).not.toBeChecked();
    await expectNoPageProblems(page);
  });

  test("the keyboard: the title has the focus, Tab reaches Alle of Tagesregeln before its first box, Escape goes back to Plan", async ({ page }) => {
    await exampleWith(page, REVISION_2);
    const rules = group(updateDialog(page), "Tagesregeln");
    const all = button(rules, "Alle");
    const first = rules.getByRole("checkbox").first();
    const isFocused = (locator: Locator): Promise<boolean> => locator.evaluate((element) => element === document.activeElement);
    let presses = 0;
    while (!(await isFocused(all))) {
      expect(await isFocused(first), "the first box before Alle").toBe(false);
      expect(presses++, "Tab presses to Alle").toBeLessThan(10);
      await page.keyboard.press("Tab");
    }
    await page.keyboard.press("Tab");
    await expect(button(rules, "Keine")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(first).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(updateDialog(page)).toBeHidden();
    await expect(button(page, "Plan")).toBeFocused();
    await expect(legend(page)).not.toContainText("Betriebsferien Juni");
    await expectNoPageProblems(page);
  });
});

test.describe("on the compact toolbar", () => {
  test.use({ viewport: { width: 375, height: 700 } });

  const more = (page: Page): Locator => button(page, "Mehr");
  const moreEntry = (page: Page, name: string): Locator => button(page.getByRole("dialog", { name: "Weitere Optionen" }), name);

  test("both commands are in Mehr, the focus goes back to it, and the update dialog's actions are in view", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await more(page).click();
    await moreEntry(page, "Als Regelwerk speichern…").click();
    await expect(saveDialog(page).getByRole("heading", { level: 2, name: "Als Regelwerk speichern" })).toBeFocused();
    await button(saveDialog(page), "Abbrechen").click();
    await expect(more(page)).toBeFocused();

    await more(page).click();
    const chooser = page.waitForEvent("filechooser");
    await moreEntry(page, "Regeln aus Regelwerk aktualisieren…").click();
    await (await chooser).setFiles(REVISION_2);
    await expect(updateTitle(page)).toBeFocused();
    await expect(warning(page)).toHaveText("Danach bleiben 6 Tage Urlaub statt 8.");
    await expect(warning(page)).toBeInViewport();
    await expect(button(updateDialog(page), "Abbrechen")).toBeInViewport();
    await expect(button(updateDialog(page), "Aktualisieren")).toBeInViewport();
    await button(updateDialog(page), "Abbrechen").click();
    await expect(more(page)).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("axe", () => {
  for (const width of [320, 1280]) {
    for (const colorScheme of ["light", "dark"] as const) {
      test.describe(`${String(width)} px, ${colorScheme}`, () => {
        test.use({ bypassCSP: true, colorScheme, viewport: { width, height: 800 } });

        test("finds nothing in either dialog", async ({ page }) => {
          await openApp(page);
          await openExampleFromStart(page);
          const menu = (name: string): Promise<void> =>
            width < 400
              ? button(page, "Mehr").click()
              : button(page, name).click();
          const entry = (menuName: string, name: string): Locator =>
            button(page.getByRole("dialog", { name: width < 400 ? "Weitere Optionen" : menuName }), name);
          await menu("Datei");
          await entry("Dateibefehle und Einstellungen", "Als Regelwerk speichern…").click();
          await expect(saveDialog(page).getByRole("heading", { level: 3, name: "Kommt ins Regelwerk" })).toBeVisible();
          expect(await axeViolations(page)).toEqual([]);
          await button(saveDialog(page), "Abbrechen").click();
          await expect(saveDialog(page)).toBeHidden();

          await menu("Plan");
          const chooser = page.waitForEvent("filechooser");
          await entry("Planbefehle", "Regeln aus Regelwerk aktualisieren…").click();
          await (await chooser).setFiles(REVISION_2);
          await expect(warning(page)).toHaveText("Danach bleiben 6 Tage Urlaub statt 8.");
          expect(await axeViolations(page)).toEqual([]);
        });
      });
    }
  }
});
