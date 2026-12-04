// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// A plan from a rule set in the open dialog (docs/dev/en/reference/file-operations.md, "Rule sets"): the notice
// with "Regelwerk bearbeiten" and "Plan damit anlegen", with an Error their forms "without these parts", within a New
// run without editing, and the returns of a New run through
// "Aus Regelwerk-Datei…": a cancelled picker, Cancel and Escape, a refusal's OK, and a plan file, which never opens there.
// Then the rule set's steps (docs/dev/en/reference/new-plan.md, "From rule set"): the source line, the steps the rule
// set leaves open, the week preset with a fourth choice and a later week entry, the unit line, the marked summary,
// Back, Cancel, the language and Create. The dialog "Vorlagen" of a rule set on screen (docs/dev/en/reference/print.md,
// "The Vorlagen dialog"). The clock is fixed at 21 November 2026.
import { readFileSync } from "node:fs";
import { expect, test, type FileChooser, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import beispiel from "../examples/rules/beispiel-gmbh.regeln.json" with { type: "json" };
import {
  afterDoublePress,
  axeViolations,
  editedPlan,
  exampleText,
  expectNoPageProblems,
  jsonFile,
  openApp,
  openThroughInput,
  stubSavePicker,
  useFileInput,
  writes,
} from "./helpers.ts";

test.use({ locale: "de-DE" });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-21T12:00:00"));
  await useFileInput(page);
});

/** The built-in overview's text, which loads as an own template. */
const TEMPLATE = readFileSync("templates/typst/overview.typ");

const RULE_SET = jsonFile("beispiel-gmbh.regeln.json", JSON.stringify(beispiel));

/** The example rule set with its first rule citing a reference the contract lacks: one Error (`unknownReference`). */
const RULE_SET_WITH_ERROR = jsonFile(
  "kaputt.regeln.json",
  JSON.stringify({
    ...beispiel,
    contract: { ...beispiel.contract, rules: beispiel.contract.rules.map((rule, index) => (index === 0 ? { ...rule, references: ["missing"] } : rule)) },
  }),
);

const NOTICE =
  "Diese Datei ist ein Regelwerk. Mit „Plan damit anlegen“ machst du daraus deinen Urlaubsplan. „Regelwerk bearbeiten“ ändert die Regeln selbst, für alle, die das Regelwerk bekommen.";
const NOTICE_ERRORS =
  "Die Teile mit einem Fehler werden nicht übernommen. Diese Datei ist ein Regelwerk. Mit „Plan ohne diese Teile anlegen“ machst du daraus deinen Urlaubsplan. „Ohne diese Teile bearbeiten“ ändert die Regeln selbst, für alle, die das Regelwerk bekommen. Speicherst du das Regelwerk, fehlen diese Teile auch in den Plänen, die daraus aktualisiert werden.";
/** Within a New run, which takes the rule set only for a plan. */
const NOTICE_RUN = "Diese Datei ist ein Regelwerk. Du kannst damit einen Plan anlegen.";
const NOTICE_EN = "This file is a rule set. “Create a plan from it” makes your leave plan from it. “Edit rule set” changes the rules themselves, for everyone who gets the rule set.";
const NOTICE_ERRORS_EN =
  "The parts with an Error aren't taken over. This file is a rule set. “Create a plan without these parts” makes your leave plan from it. “Edit without these parts” changes the rules themselves, for everyone who gets the rule set. If you save the rule set, these parts are missing from the plans updated from it too.";
const NOT_RULE_SET = "Diese Datei ist eine Plandatei, kein Regelwerk. Um sie zu öffnen, wähle „Datei öffnen“.";
/** The same page on the main screen, whose open button is "Öffnen". */
const NOT_RULE_SET_MAIN = "Diese Datei ist eine Plandatei, kein Regelwerk. Um sie zu öffnen, wähle „Öffnen“.";

const openDialog = (page: Page): Locator => page.getByRole("dialog", { name: /(öffnen|Open .*)$/ });
const newDialog = (page: Page): Locator => page.getByRole("dialog", { name: /^(Neuer Plan|New plan)$/ });
const waysHeading = (page: Page): Locator => newDialog(page).getByRole("heading", { name: "Wie willst du anfangen?" });
const ruleSetWay = (page: Page): Locator => newDialog(page).getByRole("button", { name: "Aus Regelwerk-Datei…", exact: true });
const title = (page: Page): Locator => page.getByRole("heading", { level: 1 });
const status = (page: Page): Locator => page.getByTestId("file-status");
const button = (page: Page, name: string): Locator => openDialog(page).getByRole("button", { name, exact: true });

/** The example rule set on screen, and "Regelwerk" → "Vorlagen…", with the focus on the dialog's title. */
async function templatesDialog(page: Page): Promise<{ templates: Locator; menuButton: Locator }> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openApp(page);
  await openThroughInput(page, RULE_SET);
  await button(page, "Regelwerk bearbeiten").click();
  await expect(page.getByText("Regelwerk, Revision 1")).toBeVisible();
  const menuButton = page.getByRole("toolbar").getByRole("button", { name: "Regelwerk", exact: true });
  await menuButton.click();
  await page.locator("#toolbar-plan").getByRole("button", { name: "Vorlagen…", exact: true }).click();
  const templates = page.getByRole("dialog", { name: "Vorlagen", exact: true });
  await expect(templates.getByRole("heading", { level: 2, name: "Vorlagen" })).toBeFocused();
  return { templates, menuButton };
}

/** Loads the built-in overview's text through the dialog's "Vorlage laden…". */
async function loadTemplate(page: Page, templates: Locator): Promise<void> {
  // A click within half a second near the menu's entry would be the second press of a double one.
  await page.waitForTimeout(500);
  const chooser = page.waitForEvent("filechooser");
  await templates.getByRole("button", { name: "Vorlage laden…", exact: true }).click();
  await (await chooser).setFiles({ name: "my-overview.typ", mimeType: "text/plain", buffer: TEMPLATE });
  await expect(templates.getByRole("status")).toHaveText(/^„Leave overview“ geladen\. In einem Plan aus dem Regelwerk wählst du sie unter/);
}

/** Opens a plan file "Test AG", without changes. */
async function testPlan(page: Page): Promise<string> {
  await openApp(page);
  const text = editedPlan(await exampleText(page), (file) => (file.contract.name = "Test AG"));
  await openThroughInput(page, jsonFile("test.urlaub.json", text));
  await expect(title(page)).toHaveText("Test AG");
  return text;
}

/** "Aus Regelwerk-Datei…" on the ways-in page, and the picker it opens. */
async function pickFromWays(page: Page): Promise<FileChooser> {
  await expect(ruleSetWay(page)).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await ruleSetWay(page).click();
  const picker = await chooser;
  await expect(newDialog(page)).toBeHidden();
  return picker;
}

/** The ways-in page again, with the focus on "Aus Regelwerk-Datei…". */
async function expectWays(page: Page): Promise<void> {
  await expect(openDialog(page)).toBeHidden();
  await expect(waysHeading(page)).toBeVisible();
  await expect(ruleSetWay(page)).toBeFocused();
}

/**
 * The plan "Test AG" is still on screen, with its unsaved changes. A modal dialog makes the screen behind it inert, so
 * the heading and Undo are found with hidden elements included.
 */
async function expectChangedPlan(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, includeHidden: true })).toHaveText("Test AG");
  await expect(status(page)).toHaveText("test.urlaub.json – ungespeicherte Änderungen");
  await expect(page).toHaveTitle("• test.urlaub.json – restlos");
  await expect(page.getByRole("button", { name: "Rückgängig", exact: true, includeHidden: true })).toBeEnabled();
}

test.describe("plain Open of a rule set", () => {
  test("the notice offers Plan damit anlegen with the focus, and Cancel and Escape keep the screen before", async ({ page }) => {
    await openApp(page);
    await openThroughInput(page, RULE_SET);
    await expect(openDialog(page)).toContainText(NOTICE);
    await expect(openDialog(page).getByRole("button")).toHaveText(["", "Abbrechen", "Regelwerk bearbeiten", "Plan damit anlegen"]);
    await expect(button(page, "Plan damit anlegen")).toBeFocused();
    await button(page, "Abbrechen").click();
    await expect(openDialog(page)).toBeHidden();
    await expect(newDialog(page)).toHaveCount(0);
    await expect(title(page)).toHaveText("restlos");

    await openThroughInput(page, RULE_SET);
    await expect(button(page, "Plan damit anlegen")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(openDialog(page)).toBeHidden();
    await expect(newDialog(page)).toHaveCount(0);
    await expect(title(page)).toHaveText("restlos");
    await expectNoPageProblems(page);
  });

  test("Plan damit anlegen opens the New dialog on the rule set, and its Cancel keeps the plan on screen", async ({ page }) => {
    await testPlan(page);
    await page.locator(`[data-day="${String(dayFromYmd(2027, 6, 14))}"]`).click();
    await expect(status(page)).toHaveText("test.urlaub.json – ungespeicherte Änderungen");
    await openThroughInput(page, RULE_SET);
    await expect(button(page, "Plan damit anlegen")).toBeFocused();
    await button(page, "Plan damit anlegen").click();
    await expect(openDialog(page)).toBeHidden();
    await expect(newDialog(page)).toBeVisible();
    await expect(waysHeading(page)).toHaveCount(0);
    await newDialog(page).getByRole("button", { name: "Abbrechen", exact: true }).click();
    await expect(newDialog(page)).toBeHidden();
    await expectChangedPlan(page);
    await expectNoPageProblems(page);
  });

  test("a rule set with an Error offers Plan ohne diese Teile anlegen, with the focus on Cancel", async ({ page }) => {
    await openApp(page);
    await openThroughInput(page, RULE_SET_WITH_ERROR);
    await expect(openDialog(page).getByRole("heading", { name: "Fehler (1)" })).toBeVisible();
    await expect(openDialog(page)).toContainText(NOTICE_ERRORS);
    await expect(openDialog(page).getByRole("button")).toHaveText(["", "Abbrechen", "Ohne diese Teile bearbeiten", "Plan ohne diese Teile anlegen"]);
    await expect(button(page, "Abbrechen")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(openDialog(page)).toBeHidden();
    await expect(title(page)).toHaveText("restlos");

    await openThroughInput(page, RULE_SET_WITH_ERROR);
    await button(page, "Plan ohne diese Teile anlegen").click();
    await expect(openDialog(page)).toBeHidden();
    await expect(newDialog(page)).toBeVisible();
    await expect(waysHeading(page)).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  test("Regelwerk bearbeiten puts the rule set on screen in place of the plan", async ({ page }) => {
    await testPlan(page);
    await openThroughInput(page, RULE_SET);
    await button(page, "Regelwerk bearbeiten").click();
    await expect(openDialog(page)).toBeHidden();
    await expect(newDialog(page)).toHaveCount(0);
    await expect(page).toHaveTitle("beispiel-gmbh.regeln.json (Regelwerk) – restlos");
    await expectNoPageProblems(page);
  });

  test("the main screen shows the rule set without leave or allowance", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await testPlan(page);
    await openThroughInput(page, RULE_SET);
    await button(page, "Regelwerk bearbeiten").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Beispiel GmbH (ohne Tarifvertrag, Stand 2026)");
    await expect(page.getByText("Regelwerk, Revision 1")).toBeVisible();
    const year = page.getByRole("combobox", { name: "Vorschaujahr" });
    // The clock stands at 21 November 2026: New's year select starts with 2027 and offers 2025 to 2029.
    await expect(year).toHaveValue("2027");
    await expect(year.locator("option")).toHaveText(["2025", "2026", "2027", "2028", "2029"]);
    await expect(page.getByText("Nur zur Ansicht, wird nicht gespeichert.")).toBeVisible();
    const panel = page.getByRole("complementary", { name: "Regelwerk" });
    await expect(panel).toContainText("Der Kalender zeigt, wie viel an jedem Tag des Jahres 2027 zu arbeiten ist.");
    await expect(panel).toContainText("Einen eigenen Plan legst du mit „Neuer Plan…“ → „Aus Regelwerk-Datei…“ an.");
    await expect(panel).not.toContainText("Ohne Bundesland");
    await expect(panel.getByRole("button", { name: /Kalenderquelle/ })).toBeVisible();
    await expect(page.getByTestId("hint-line")).toHaveText("Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist.");

    const tools = page.getByRole("toolbar");
    await tools.getByRole("button", { name: "Datei", exact: true }).click();
    await expect(page.locator("#toolbar-file").getByRole("button")).toHaveText(["Neuer Plan…", "Speichern unter", "Datei schließen", "Einstellungen…"]);
    await page.keyboard.press("Escape");
    await tools.getByRole("button", { name: "Regelwerk", exact: true }).click();
    await expect(page.locator("#toolbar-plan").getByRole("button")).toHaveText(["Regelwerkseinstellungen…", "Kalenderquellen…", "Vorlagen…"]);
    await page.keyboard.press("Escape");

    // A click on a day opens its detail without the leave bar; H says why nothing happens.
    const day = page.locator(`[data-day="${String(dayFromYmd(2027, 6, 14))}"]`);
    await day.click();
    const detail = page.getByRole("dialog").or(page.locator("[popover]:popover-open")).first();
    await expect(detail).toContainText("Montag, 14. Juni 2027");
    await expect(detail.getByRole("checkbox")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await day.focus();
    await page.keyboard.press("h");
    await expect(page.getByTestId("hint-line")).toHaveText("Ein Regelwerk hat keinen Urlaub. Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist.");
    await expect(page.getByRole("button", { name: "Rückgängig" })).toBeDisabled();

    await year.selectOption("2028");
    await expect(panel).toContainText("an jedem Tag des Jahres 2028");
    await expect(page.getByRole("button", { name: "Rückgängig" })).toBeDisabled();
    await expect(page).toHaveTitle("beispiel-gmbh.regeln.json (Regelwerk) – restlos");
    await expectNoPageProblems(page);
  });

  test("Regelwerk → Vorlagen… loads a template into the rule set, without a project export, and Schließen gives the focus back", async ({ page }) => {
    const { templates, menuButton } = await templatesDialog(page);
    await expect(templates.getByRole("heading", { level: 3 })).toHaveCount(0);
    await expect(templates.getByRole("button", { name: "Vorlage laden…", exact: true })).toHaveAccessibleDescription(/In einem Plan aus dem Regelwerk wählst du sie danach unter/);
    await loadTemplate(page, templates);
    await expect(templates.getByText(/^Die Vorlage ist im Regelwerk gespeichert\./)).toBeVisible();
    const row = templates.locator("li");
    await expect(row.getByRole("button")).toHaveText(["Bilder hinzufügen…", "Entfernen"]);
    await expect(templates.getByRole("button", { name: "Zurück" })).toHaveCount(0);
    await expect(templates.getByRole("button", { name: "Drucken…" })).toHaveCount(0);
    await templates.getByRole("button", { name: "Schließen", exact: true }).click();
    await expect(templates).toBeHidden();
    await expect(menuButton).toBeFocused();
    await expect(page.getByTestId("hint-line")).toContainText("Vorlage „Leave overview“ geladen.");
    await expect(status(page)).toHaveText("beispiel-gmbh.regeln.json – ungespeicherte Änderungen");
    await expect(page.getByRole("button", { name: "Rückgängig" })).toBeEnabled();
    await expectNoPageProblems(page);
  });

  test.describe("in English", () => {
    test.use({ locale: "en-US" });

    test("the notices and buttons", async ({ page }) => {
      await openApp(page);
      await openThroughInput(page, RULE_SET);
      await expect(openDialog(page)).toContainText(NOTICE_EN);
      await expect(openDialog(page).getByRole("button")).toHaveText(["", "Cancel", "Edit rule set", "Create a plan from it"]);
      await page.keyboard.press("Escape");
      await expect(openDialog(page)).toBeHidden();

      await openThroughInput(page, RULE_SET_WITH_ERROR);
      await expect(openDialog(page)).toContainText(NOTICE_ERRORS_EN);
      await expect(openDialog(page).getByRole("button")).toHaveText(["", "Cancel", "Edit without these parts", "Create a plan without these parts"]);
      await page.keyboard.press("Escape");
      await expect(openDialog(page)).toBeHidden();

      await page.getByRole("button", { name: "New plan" }).click();
      const fromRuleSet = newDialog(page).getByRole("button", { name: "From rule set file…", exact: true });
      await expect(fromRuleSet).toBeVisible();
      const chooser = page.waitForEvent("filechooser");
      await fromRuleSet.click();
      await (await chooser).setFiles(jsonFile("test.urlaub.json", await exampleText(page)));
      await expect(openDialog(page)).toContainText("This file is a plan file, not a rule set. To open it, choose “Open file”.");
      await expect(openDialog(page).getByRole("button")).toHaveText(["", "Back", "Choose another file…"]);
      await expectNoPageProblems(page);
    });
  });
});

test.describe("within a New run", () => {
  /** The start screen's "Neuer Plan", then "Aus Regelwerk-Datei…" and its picker. */
  async function startRun(page: Page): Promise<FileChooser> {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await expect(waysHeading(page)).toBeFocused();
    return pickFromWays(page);
  }

  test("a cancelled picker returns to the ways-in page", async ({ page }) => {
    await startRun(page);
    await page.locator("input[type=file]").dispatchEvent("cancel");
    await expectWays(page);
    await expectNoPageProblems(page);
  });

  test("Cancel and Escape in the open dialog return to the ways-in page", async ({ page }) => {
    const picker = await startRun(page);
    await picker.setFiles(RULE_SET);
    await expect(button(page, "Plan damit anlegen")).toBeFocused();
    await button(page, "Abbrechen").click();
    await expectWays(page);

    const again = await pickFromWays(page);
    await again.setFiles(RULE_SET);
    await expect(button(page, "Plan damit anlegen")).toBeFocused();
    await page.keyboard.press("Escape");
    await expectWays(page);
    await expectNoPageProblems(page);
  });

  test("a refusal's OK returns to the ways-in page", async ({ page }) => {
    const picker = await startRun(page);
    await picker.setFiles(jsonFile("kaputt.regeln.json", "{"));
    await expect(openDialog(page)).toContainText("Diese Datei ist kein gültiges JSON.");
    await button(page, "OK").click();
    await expectWays(page);
    await expectNoPageProblems(page);
  });

  test("Plan damit anlegen ends the run in the New dialog on the rule set", async ({ page }) => {
    const picker = await startRun(page);
    await picker.setFiles(RULE_SET);
    await button(page, "Plan damit anlegen").click();
    await expect(openDialog(page)).toBeHidden();
    await expect(newDialog(page)).toBeVisible();
    await expect(waysHeading(page)).toHaveCount(0);
    await newDialog(page).getByRole("button", { name: "Abbrechen", exact: true }).click();
    await expect(newDialog(page)).toBeHidden();
    await expect(title(page)).toHaveText("restlos");
    await expectNoPageProblems(page);
  });

  test("a plan file never opens: Zurück, Escape and Andere Datei wählen…, and the plan on screen keeps its changes", async ({ page }) => {
    const text = await testPlan(page);
    const plan = jsonFile("anderer.urlaub.json", text);
    await page.locator(`[data-day="${String(dayFromYmd(2027, 6, 14))}"]`).click();
    await expect(status(page)).toHaveText("test.urlaub.json – ungespeicherte Änderungen");
    await page.getByRole("button", { name: "Datei", exact: true }).click();
    await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
    await page.getByRole("dialog", { name: "Ungespeicherte Änderungen" }).getByRole("button", { name: "Nicht speichern" }).click();
    await expect(waysHeading(page)).toBeFocused();

    let picker = await pickFromWays(page);
    await picker.setFiles(plan);
    await expect(openDialog(page)).toContainText(NOT_RULE_SET_MAIN);
    await expect(openDialog(page).getByRole("button")).toHaveText(["", "Zurück", "Andere Datei wählen…"]);
    await expect(button(page, "Andere Datei wählen…")).toBeFocused();
    await expectChangedPlan(page);

    // "Andere Datei wählen…" opens the picker inside its click, and the run goes on with the next file.
    const chooser = page.waitForEvent("filechooser");
    await button(page, "Andere Datei wählen…").click();
    picker = await chooser;
    await expect(openDialog(page)).toBeHidden();
    await picker.setFiles(plan);
    await expect(openDialog(page)).toContainText(NOT_RULE_SET_MAIN);
    await page.keyboard.press("Escape");
    await expectWays(page);
    await expectChangedPlan(page);

    picker = await pickFromWays(page);
    await picker.setFiles(plan);
    await expect(button(page, "Andere Datei wählen…")).toBeFocused();
    await button(page, "Zurück").click();
    await expectWays(page);
    await expectChangedPlan(page);

    await newDialog(page).getByRole("button", { name: "Abbrechen", exact: true }).click();
    await expect(newDialog(page)).toBeHidden();
    await expectChangedPlan(page);
    await expectNoPageProblems(page);
  });

  test("a cancelled picker after Andere Datei wählen… returns to the ways-in page", async ({ page }) => {
    const picker = await startRun(page);
    await picker.setFiles(jsonFile("test.urlaub.json", await exampleText(page)));
    await expect(button(page, "Andere Datei wählen…")).toBeFocused();
    const chooser = page.waitForEvent("filechooser");
    await button(page, "Andere Datei wählen…").click();
    await chooser;
    await expect(openDialog(page)).toBeHidden();
    await page.locator("input[type=file]").dispatchEvent("cancel");
    await expectWays(page);
    await expectNoPageProblems(page);
  });

  test("Andere Datei wählen… can go on to a rule set", async ({ page }) => {
    const picker = await startRun(page);
    await picker.setFiles(jsonFile("test.urlaub.json", await exampleText(page)));
    await expect(openDialog(page)).toContainText(NOT_RULE_SET);
    await expect(button(page, "Andere Datei wählen…")).toBeFocused();
    const chooser = page.waitForEvent("filechooser");
    await button(page, "Andere Datei wählen…").click();
    await (await chooser).setFiles(RULE_SET);
    await expect(openDialog(page)).toContainText(NOTICE_RUN);
    await expect(openDialog(page).getByRole("button")).toHaveText(["", "Abbrechen", "Plan damit anlegen"]);
    await expect(button(page, "Plan damit anlegen")).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("axe", () => {
  test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
  // axe is injected as a script, which the app's CSP would block.
  test.use({ bypassCSP: true });

  test("the dialog Vorlagen of a rule set passes axe, with a template", async ({ page }) => {
    const { templates } = await templatesDialog(page);
    expect(await axeViolations(page)).toEqual([]);
    await loadTemplate(page, templates);
    expect(await axeViolations(page)).toEqual([]);
  });

  test("the rule set's notice and the plan file's page pass axe", async ({ page }) => {
    await openApp(page);
    await openThroughInput(page, RULE_SET);
    await expect(button(page, "Plan damit anlegen")).toBeFocused();
    expect(await axeViolations(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(openDialog(page)).toBeHidden();

    await openThroughInput(page, RULE_SET_WITH_ERROR);
    await expect(button(page, "Abbrechen")).toBeFocused();
    expect(await axeViolations(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(openDialog(page)).toBeHidden();

    await page.getByRole("button", { name: "Neuer Plan" }).click();
    const picker = await pickFromWays(page);
    await picker.setFiles(jsonFile("test.urlaub.json", await exampleText(page)));
    await expect(button(page, "Andere Datei wählen…")).toBeFocused();
    expect(await axeViolations(page)).toEqual([]);
    await expectNoPageProblems(page);
  });
});

/** The example rule set without a state, and so without its local rules, which a rule set without a state can't name. */
const RULE_SET_NO_STATE = jsonFile(
  "ohne-land.regeln.json",
  JSON.stringify({ ...beispiel, contract: { ...beispiel.contract, region: { country: beispiel.contract.region.country } } }),
);

/**
 * The example rule set with a smallest leave unit of ¼, Friday ¾ in its first week entry, and a second week entry
 * from 1 July 2027 with a full Friday.
 */
const RULE_SET_QUARTER = jsonFile(
  "viertel.regeln.json",
  JSON.stringify({
    ...beispiel,
    contract: {
      ...beispiel.contract,
      minUnit: "1/4",
      week: [
        { from: "2026-01-01", required: { ...beispiel.contract.week[0]?.required, fri: "3/4" } },
        { from: "2027-07-01", required: { ...beispiel.contract.week[0]?.required } },
      ],
    },
  }),
);

test.describe("the rule set's steps", () => {
  const stepHeading = (page: Page, name: string): Locator => newDialog(page).getByRole("heading", { name, exact: true });
  const newButton = (page: Page, name: RegExp): Locator => newDialog(page).getByRole("button", { name });
  const nextStep = (page: Page): Locator => newButton(page, /^(Weiter|Continue)$/);
  const backStep = (page: Page): Locator => newButton(page, /^(Zurück|Back)$/);
  const createPlan = (page: Page): Locator => newButton(page, /^(Plan anlegen|Create plan)$/);
  const cancelNew = (page: Page): Locator => newButton(page, /^(Abbrechen|Cancel)$/);
  const weekday = (page: Page, name: string): Locator => newDialog(page).getByRole("group", { name, exact: true });
  const workWeek = (page: Page): Locator => newDialog(page).getByRole("group", { name: /^(Arbeitswoche|Work week)$/ });
  const stateSelect = (page: Page): Locator => newDialog(page).getByRole("combobox", { name: /^(Bundesland|State)$/ });
  const allowance = (page: Page): Locator => newDialog(page).getByRole("textbox", { name: /^(Kontingent in Tagen|Allowance in days)$/ });
  const summary = (page: Page): Locator => newDialog(page).getByRole("region", { name: /^(Deine Angaben|Your answers)$/ });
  /** The row of the summary whose label is `label`, label and value. */
  const row = (page: Page, label: string): Locator => summary(page).locator("dl > div").filter({ has: page.getByRole("term").filter({ hasText: label }) });
  /** A summary row's value and, below it on a line of its own, its mark, or no mark. */
  async function expectRow(page: Page, label: string, value: string, mark?: string): Promise<void> {
    const lines = row(page, label).locator("dd > span");
    await expect(lines).toHaveText(mark === undefined ? [value] : [value, mark]);
    if (mark === undefined) return;
    const [top, below] = await Promise.all([lines.nth(0).boundingBox(), lines.nth(1).boundingBox()]);
    expect(below!.y).toBeGreaterThanOrEqual(top!.y + top!.height - 1);
  }
  const SOURCE = "Regelwerk: Beispiel GmbH (ohne Tarifvertrag, Stand 2026)";
  const FIRST_OF_TWO = "Schritt 1 von 2: Deine Arbeitszeit";

  /** On the ways-in page: "Aus Regelwerk-Datei…", the file, "Plan damit anlegen", and the first step's heading `first` with the focus. */
  async function fromWays(page: Page, file: ReturnType<typeof jsonFile>, first: string): Promise<void> {
    const picker = await pickFromWays(page);
    await picker.setFiles(file);
    await expect(button(page, "Plan damit anlegen")).toBeFocused();
    await button(page, "Plan damit anlegen").click();
    await expect(stepHeading(page, first)).toBeFocused();
  }

  /** The start screen's "Neuer Plan", then the rule set `file` up to its first step. */
  async function startRuleSet(page: Page, file: ReturnType<typeof jsonFile>, first: string): Promise<void> {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await expect(waysHeading(page)).toBeFocused();
    await fromWays(page, file, first);
  }

  /** On "Deine Arbeitszeit": on to the last step, the allowance 30, Create, and the landing. */
  async function createFromWorkingTime(page: Page): Promise<void> {
    await expect(workWeek(page)).toBeVisible();
    await nextStep(page).click();
    await expect(stepHeading(page, "Schritt 2 von 2: Zeitraum und Kontingent")).toBeFocused();
    await allowance(page).fill("30");
    await createPlan(page).click();
    await expect(newDialog(page)).toBeHidden();
  }

  /** Saves the new plan through the first-save note into the stubbed save picker, and gives the written file. */
  async function savedFile(page: Page): Promise<{ contract: { week: { from: string; required: Record<string, string> }[] } }> {
    await page.getByRole("note").getByRole("button", { name: "Speichern…", exact: true }).click();
    await expect.poll(() => writes(page)).toHaveLength(1);
    const [written] = await writes(page);
    return JSON.parse(written?.text ?? "{}") as { contract: { week: { from: string; required: Record<string, string> }[] } };
  }

  test("Beispiel GmbH: the source line, two steps, the unit line, the marked summary and Create", async ({ page }) => {
    await startRuleSet(page, RULE_SET, FIRST_OF_TWO);
    await expect(newDialog(page).getByText(SOURCE, { exact: true })).toBeVisible();
    await expect(newDialog(page)).toHaveAccessibleDescription(SOURCE);
    await expect(workWeek(page)).toBeVisible();
    await expect(newDialog(page).getByRole("checkbox")).toHaveCount(0);
    await expect(newDialog(page).getByRole("group", { name: "Kleinste Urlaubseinheit" })).toHaveCount(0);
    await expect(newDialog(page)).toContainText("Kleinste Urlaubseinheit: Halbe Tage (aus dem Regelwerk)");
    await expect(newDialog(page)).not.toContainText("Das Regelwerk ändert die Arbeitswoche");
    await expect(weekday(page, "Freitag").getByRole("radio", { name: "ganz" })).toBeChecked();
    await expect(newDialog(page).getByRole("combobox")).toHaveCount(0);
    // The first button is the title row's "?", an icon button without text.
    await expect(newDialog(page).getByRole("button")).toHaveText(["", "Abbrechen", "Zurück", "Weiter"]);

    await nextStep(page).click();
    await expect(stepHeading(page, "Schritt 2 von 2: Zeitraum und Kontingent")).toBeFocused();
    await allowance(page).fill("30");
    await expect(summary(page).locator("dt").first()).toHaveText("Regelwerk");
    await expect(row(page, "Regelwerk")).toContainText("Beispiel GmbH (ohne Tarifvertrag, Stand 2026)");
    // The rows the rule set fixes carry its mark on a line of their own, without parentheses.
    await expectRow(page, "Arbeitsort", "Bayern, Deutschland", "aus dem Regelwerk");
    await expectRow(page, "Örtliche Feiertage", "Mariä Himmelfahrt (Gemeinde mit überwiegend katholischer Bevölkerung)", "aus dem Regelwerk");
    await expectRow(page, "Arbeitswoche", "5 Arbeitstage");
    await expectRow(page, "Kleinste Urlaubseinheit", "Halbe Tage", "aus dem Regelwerk");
    await expect(row(page, "Zeitraum")).toContainText("Januar 2027 bis Dezember 2027");
    await expect(row(page, "Kontingent")).toContainText("30 Tage");

    // Back on a later step goes to the step before.
    await backStep(page).click();
    await expect(stepHeading(page, FIRST_OF_TWO)).toBeFocused();
    await createFromWorkingTime(page);
    await expect(title(page)).toHaveText("Beispiel GmbH (ohne Tarifvertrag, Stand 2026)");
    await expect(title(page)).toBeFocused();
    await expect(page).toHaveTitle("• Neuer Plan – restlos");
    await expect(page.getByRole("note").filter({ hasText: "Dieser Plan ist noch nicht gespeichert." })).toBeVisible();
    await expect(page.locator(`[data-day="${String(dayFromYmd(2027, 8, 15))}"]`)).toHaveAttribute("aria-label", /Feiertag Mariä Himmelfahrt/);
    await expectNoPageProblems(page);
  });

  test("from a rule set with sources, the paragraph counts them", async ({ page }) => {
    const sources = page.getByRole("dialog", { name: "Kalenderquellen" });
    const fromIcs = sources.getByRole("button", { name: "Aus iCal-Datei…", exact: true });
    const paragraph = sources.locator('[role="status"] + p');
    const box = newDialog(page).getByRole("checkbox", { name: "Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien", exact: true });
    const CREATED = "Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist.";
    /** The example rule set with `count` sources of background bands, one event each. */
    const withSources = (count: number): ReturnType<typeof jsonFile> =>
      jsonFile(
        `quellen-${String(count)}.regeln.json`,
        JSON.stringify({
          ...beispiel,
          sources: Array.from({ length: count }, (_, index) => ({
            id: `quelle-${String(index + 1)}`,
            name: `Quelle ${String(index + 1)}`,
            type: "info",
            color: { slot: "accent-1" },
            visible: true,
            entries: [{ date: "2027-03-01", name: "Termin" }],
          })),
        }),
      );
    /** From the ways-in page: the rule set `file`, its last step with the box, Create, and Kalenderquellen. */
    async function createWithBox(file: ReturnType<typeof jsonFile>): Promise<void> {
      await fromWays(page, file, FIRST_OF_TWO);
      await nextStep(page).click();
      await expect(stepHeading(page, "Schritt 2 von 2: Zeitraum und Kontingent")).toBeFocused();
      await expect(box).not.toBeChecked();
      await allowance(page).fill("30");
      await box.check();
      await createPlan(page).click();
      await expect(newDialog(page)).toBeHidden();
      await expect(sources).toBeVisible();
    }
    /** New again over the unsaved new plan, without saving it. */
    async function newAgain(): Promise<void> {
      await page.getByRole("button", { name: "Datei", exact: true }).click();
      await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
      await page.getByRole("dialog", { name: "Ungespeicherte Änderungen" }).getByRole("button", { name: "Nicht speichern" }).click();
      await expect(waysHeading(page)).toBeFocused();
    }

    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await expect(waysHeading(page)).toBeFocused();
    await createWithBox(withSources(2));
    await expect(fromIcs).toBeFocused();
    await expect(paragraph).toHaveText(`${CREATED} 2 Kalenderquellen kommen aus dem Regelwerk.`);
    await expect(sources).toHaveAccessibleDescription("");
    await page.keyboard.press("Escape");
    await expect(sources).toBeHidden();
    await expect(title(page)).toBeFocused();

    await newAgain();
    await createWithBox(withSources(1));
    await expect(fromIcs).toBeFocused();
    await expect(paragraph).toHaveText(`${CREATED} Eine Kalenderquelle kommt aus dem Regelwerk.`);
    await page.keyboard.press("Escape");
    await expect(sources).toBeHidden();

    // At 50 sources the title takes the focus, the paragraph describes the dialog, and it comes before the line on the
    // limit.
    await newAgain();
    await createWithBox(withSources(50));
    await expect(sources.getByRole("heading", { level: 2, name: "Kalenderquellen" })).toBeFocused();
    await expect(fromIcs).toBeDisabled();
    await expect(paragraph).toHaveText(`${CREATED} 50 Kalenderquellen kommen aus dem Regelwerk.`);
    await expect(sources).toHaveAccessibleDescription(/^Plan angelegt\./);
    const full = sources.getByText("Ein Plan hat höchstens 50 Kalenderquellen. Entferne eine, um eine neue hinzuzufügen.", { exact: true });
    const ids = ((await fromIcs.getAttribute("aria-describedby")) ?? "").split(" ");
    expect(ids.slice(0, 2)).toEqual([await paragraph.getAttribute("id"), await full.getAttribute("id")]);
    await page.keyboard.press("Escape");
    await expect(sources).toBeHidden();
    await expect(title(page)).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("without a state: three steps, the country as text, and the state asked", async ({ page }) => {
    await startRuleSet(page, RULE_SET_NO_STATE, "Schritt 1 von 3: Wo arbeitest du?");
    await expect(stateSelect(page)).toBeVisible();
    await expect(newDialog(page)).toContainText("Land: Deutschland");
    await expect(newDialog(page).getByRole("combobox", { name: "Land", exact: true })).toHaveCount(0);
    await nextStep(page).click();
    await expect(stateSelect(page)).toBeFocused();
    await expect(stateSelect(page)).toHaveAttribute("aria-invalid", "true");
    await stateSelect(page).selectOption("BY");
    await newDialog(page).getByRole("checkbox", { name: /^Mariä Himmelfahrt/ }).check();
    await nextStep(page).click();
    await expect(stepHeading(page, "Schritt 2 von 3: Deine Arbeitszeit")).toBeFocused();
    await expect(newDialog(page)).toContainText("Kleinste Urlaubseinheit: Halbe Tage (aus dem Regelwerk)");
    await backStep(page).click();
    await expect(stepHeading(page, "Schritt 1 von 3: Wo arbeitest du?")).toBeFocused();
    await expect(stateSelect(page)).toHaveValue("BY");
    await nextStep(page).click();
    await expect(stepHeading(page, "Schritt 2 von 3: Deine Arbeitszeit")).toBeFocused();
    await nextStep(page).click();
    await expect(stepHeading(page, "Schritt 3 von 3: Zeitraum und Kontingent")).toBeFocused();
    await expect(row(page, "Arbeitsort")).toHaveText(/Bayern, Deutschland$/);
    await expect(row(page, "Örtliche Feiertage")).toHaveText(/Mariä Himmelfahrt \(Gemeinde mit überwiegend katholischer Bevölkerung\)$/);
    await allowance(page).fill("30");
    await createPlan(page).click();
    await expect(newDialog(page)).toBeHidden();
    await expect(title(page)).toHaveText("Beispiel GmbH (ohne Tarifvertrag, Stand 2026)");
    await expect(page.locator(`[data-day="${String(dayFromYmd(2027, 8, 15))}"]`)).toHaveAttribute("aria-label", /Feiertag Mariä Himmelfahrt/);
    await expectNoPageProblems(page);
  });

  test.describe("the ¼ rule set", () => {
    test.beforeEach(async ({ page }) => {
      await stubSavePicker(page, { name: "viertel.urlaub.json" });
    });

    test("the unit line, a fourth choice and the later week entry; an unchanged week keeps both entries", async ({ page }) => {
      await startRuleSet(page, RULE_SET_QUARTER, FIRST_OF_TWO);
      await expect(newDialog(page)).toContainText("Kleinste Urlaubseinheit: ¼ Tag (aus dem Regelwerk)");
      const friday = weekday(page, "Freitag").getByRole("radio");
      await expect(friday).toHaveCount(4);
      for (const [index, name] of ["frei", "halb", "¾", "ganz"].entries()) await expect(friday.nth(index)).toHaveAccessibleName(name);
      await expect(weekday(page, "Freitag").getByRole("radio", { name: "¾" })).toBeChecked();
      // The fourth choice keeps the columns: "ganz" lines up in every row, on the row's one line.
      const full = async (day: string): Promise<{ x: number; y: number }> => (await weekday(page, day).getByRole("radio", { name: "ganz" }).boundingBox())!;
      const [mondayFull, fridayFull] = [await full("Montag"), await full("Freitag")];
      expect(Math.abs(fridayFull.x - mondayFull.x)).toBeLessThan(1);
      const fridayFree = (await weekday(page, "Freitag").getByRole("radio", { name: "frei" }).boundingBox())!;
      expect(Math.abs(fridayFull.y - fridayFree.y)).toBeLessThan(1);
      await expect(weekday(page, "Mittwoch").getByRole("radio")).toHaveCount(3);
      await expect(newDialog(page)).toContainText(
        "Das Regelwerk ändert die Arbeitswoche am Donnerstag, 1. Juli 2027. Änderst du hier einen Tag, gilt deine Woche für den ganzen Zeitraum.",
      );
      await nextStep(page).click();
      await expect(row(page, "Arbeitswoche")).toHaveText(/4,75 Arbeitstage$/);
      await expectRow(page, "Kleinste Urlaubseinheit", "¼ Tag", "aus dem Regelwerk");
      await backStep(page).click();
      await createFromWorkingTime(page);
      const file = await savedFile(page);
      expect(file.contract.week).toHaveLength(2);
      expect(file.contract.week.map((entry) => entry.from)).toEqual(["2026-01-01", "2027-07-01"]);
      await expectNoPageProblems(page);
    });

    test("on a phone the four columns still line up on one line per weekday", async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 740 });
      await startRuleSet(page, RULE_SET_QUARTER, FIRST_OF_TWO);
      const box = async (day: string, name: string): Promise<{ x: number; y: number; width: number }> =>
        (await weekday(page, day).getByRole("radio", { name }).boundingBox())!;
      const week = (await workWeek(page).boundingBox())!;
      for (const day of ["Montag", "Donnerstag", "Freitag", "Sonntag"]) {
        const [free, full] = [await box(day, "frei"), await box(day, "ganz")];
        expect(Math.abs(full.y - free.y)).toBeLessThan(1);
        expect(Math.abs(full.x - (await box("Freitag", "ganz")).x)).toBeLessThan(1);
        // The label "ganz" ends inside the week's box.
        const label = (await weekday(page, day).getByText("ganz", { exact: true }).boundingBox())!;
        expect(label.x + label.width).toBeLessThanOrEqual(week.x + week.width + 1);
      }
      // The summary stacks each row: the label on its own line, the value below it.
      await nextStep(page).click();
      await expect(stepHeading(page, "Schritt 2 von 2: Zeitraum und Kontingent")).toBeFocused();
      const place = row(page, "Arbeitsort");
      const [term, value] = [(await place.getByRole("term").boundingBox())!, (await place.getByRole("definition").boundingBox())!];
      expect(value.y).toBeGreaterThanOrEqual(term.y + term.height - 1);
      expect(Math.abs(value.x - term.x)).toBeLessThan(1);
      await expectNoPageProblems(page);
    });

    test("a changed Wednesday gives one week entry, and the summary says so", async ({ page }) => {
      await startRuleSet(page, RULE_SET_QUARTER, FIRST_OF_TWO);
      await weekday(page, "Mittwoch").getByRole("radio", { name: "halb" }).check();
      await nextStep(page).click();
      await expect(stepHeading(page, "Schritt 2 von 2: Zeitraum und Kontingent")).toBeFocused();
      await expectRow(page, "Arbeitswoche", "4,25 Arbeitstage", "eigene Woche, ersetzt die des Regelwerks");
      await allowance(page).fill("30");
      await createPlan(page).click();
      await expect(newDialog(page)).toBeHidden();
      const file = await savedFile(page);
      expect(file.contract.week).toHaveLength(1);
      expect(file.contract.week[0]).toMatchObject({ from: "2027-01-01", required: { wed: "1/2", fri: "3/4" } });
      await expectNoPageProblems(page);
    });
  });

  test("Zurück on the first step returns to the ways, with the focus on Aus Regelwerk-Datei… and the hint to choose again", async ({ page }) => {
    await startRuleSet(page, RULE_SET, FIRST_OF_TWO);
    await expect(workWeek(page)).toBeVisible();
    await backStep(page).click();
    await expectWays(page);
    await expect(ruleSetWay(page)).toHaveAccessibleDescription("Wähle das Regelwerk noch einmal, um damit weiterzumachen.");
    // The rule set can be chosen again from there.
    await fromWays(page, RULE_SET_NO_STATE, "Schritt 1 von 3: Wo arbeitest du?");
    await expect(stateSelect(page)).toBeVisible();
    await backStep(page).click();
    await expectWays(page);
    await expectNoPageProblems(page);
  });

  test("English on the ways-in page gives the rule set's steps in English", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await expect(waysHeading(page)).toBeFocused();
    await newDialog(page).getByRole("button", { name: "EN", exact: true }).click();
    const fromRuleSet = newDialog(page).getByRole("button", { name: "From rule set file…", exact: true });
    await expect(fromRuleSet).toBeVisible();
    const chooser = page.waitForEvent("filechooser");
    await fromRuleSet.click();
    await (await chooser).setFiles(RULE_SET_QUARTER);
    await openDialog(page).getByRole("button", { name: "Create a plan from it", exact: true }).click();
    await expect(stepHeading(page, "Step 1 of 2: Your working time")).toBeFocused();
    await expect(newDialog(page)).toHaveAccessibleDescription("Rule set: Beispiel GmbH (no collective agreement, as of 2026)");
    await expect(newDialog(page)).toContainText("Smallest leave unit: ¼ day (from the rule set)");
    // WebKit's English date has no comma after the weekday.
    await expect(newDialog(page)).toContainText(
      /The rule set changes the work week on Thursday,? 1 July 2027\. If you change a day here, your week applies to the whole period\./,
    );
    await expect(weekday(page, "Friday").getByRole("radio", { name: "¾" })).toBeChecked();
    await weekday(page, "Wednesday").getByRole("radio", { name: "half" }).check();
    await nextStep(page).click();
    await expect(stepHeading(page, "Step 2 of 2: Period and allowance")).toBeFocused();
    await expect(row(page, "Rule set")).toContainText("Beispiel GmbH (no collective agreement, as of 2026)");
    await expectRow(page, "Place of work", "Bavaria, Germany", "from the rule set");
    await expect(row(page, "Work week").locator("dd > span").nth(1)).toHaveText("own week, replaces the rule set's");
    await expectRow(page, "Smallest leave unit", "¼ day", "from the rule set");
    const german = /Schritt|Zeitraum|Kontingent|Tage\b|Arbeitswoche|Abbrechen|Zurück|Weiter|Regelwerk\b/;
    expect(await newDialog(page).innerText()).not.toMatch(german);
    await expectNoPageProblems(page);
  });

  test("Cancel and Escape at each step keep the plan on screen", async ({ page }) => {
    const steps = ["Schritt 1 von 3: Wo arbeitest du?", "Schritt 2 von 3: Deine Arbeitszeit", "Schritt 3 von 3: Zeitraum und Kontingent"];
    const fields = [stateSelect, workWeek, allowance];
    await testPlan(page);
    const before = { status: await status(page).textContent(), title: await page.title() };
    for (const [index, step] of steps.entries()) {
      for (const close of ["cancel", "escape"] as const) {
        await openThroughInput(page, RULE_SET_NO_STATE);
        await expect(button(page, "Plan damit anlegen")).toBeFocused();
        await button(page, "Plan damit anlegen").click();
        await expect(stepHeading(page, steps[0] ?? "")).toBeFocused();
        if (index > 0) {
          await stateSelect(page).selectOption("BE");
          for (const later of steps.slice(1, index + 1)) {
            await nextStep(page).click();
            await expect(stepHeading(page, later)).toBeFocused();
          }
        }
        await expect(stepHeading(page, step)).toBeFocused();
        await expect(fields[index]?.(page) ?? stateSelect(page)).toBeVisible();
        if (close === "cancel") await cancelNew(page).click();
        else await page.keyboard.press("Escape");
        await expect(newDialog(page)).toBeHidden();
        await expect(title(page)).toHaveText("Test AG");
        await expect(status(page)).toHaveText(before.status ?? "");
        await expect(page).toHaveTitle(before.title);
        // The next dialog's button may lie where Cancel was.
        await afterDoublePress(page);
      }
    }
    // Empty's steps then start without the rule set's answers.
    await page.getByRole("button", { name: "Datei", exact: true }).click();
    await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
    await expect(waysHeading(page)).toBeFocused();
    await expect(ruleSetWay(page)).toHaveAccessibleDescription("Hat dein Arbeitgeber ein Regelwerk (.regeln.json), übernimmt der Plan dessen Regeln.");
    await expect(newDialog(page).getByRole("button", { name: "Leerer Plan" })).toHaveAccessibleDescription(
      "Du gibst Arbeitsort, Arbeitszeit, Zeitraum und Kontingent selbst an.",
    );
    await expectNoPageProblems(page);
  });
});

test.describe("axe on the rule set's steps", () => {
  test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
  test.use({ bypassCSP: true });

  test("each step, with the state's error, the fourth choice and the later week entry", async ({ page }) => {
    const dialog = newDialog(page);
    await openApp(page);
    await openThroughInput(page, RULE_SET_NO_STATE);
    await button(page, "Plan damit anlegen").click();
    await expect(dialog.getByRole("heading", { name: "Schritt 1 von 3: Wo arbeitest du?" })).toBeFocused();
    await expect(dialog.getByRole("combobox", { name: "Bundesland" })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    await dialog.getByRole("button", { name: "Weiter" }).click();
    await expect(dialog.getByRole("combobox", { name: "Bundesland" })).toHaveAttribute("aria-invalid", "true");
    await dialog.getByRole("combobox", { name: "Bundesland" }).selectOption("BY");
    expect(await axeViolations(page)).toEqual([]);
    await dialog.getByRole("button", { name: "Weiter" }).click();
    await expect(dialog.getByRole("heading", { name: "Schritt 2 von 3: Deine Arbeitszeit" })).toBeFocused();
    expect(await axeViolations(page)).toEqual([]);
    await dialog.getByRole("button", { name: "Weiter" }).click();
    await expect(dialog.getByRole("heading", { name: "Schritt 3 von 3: Zeitraum und Kontingent" })).toBeFocused();
    expect(await axeViolations(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await openThroughInput(page, RULE_SET_QUARTER);
    await button(page, "Plan damit anlegen").click();
    await expect(dialog.getByRole("heading", { name: "Schritt 1 von 2: Deine Arbeitszeit" })).toBeFocused();
    await expect(dialog.getByRole("group", { name: "Freitag", exact: true }).getByRole("radio", { name: "¾" })).toBeChecked();
    expect(await axeViolations(page)).toEqual([]);
    await dialog.getByRole("group", { name: "Mittwoch", exact: true }).getByRole("radio", { name: "halb" }).check();
    await dialog.getByRole("button", { name: "Weiter" }).click();
    await expect(dialog.getByRole("heading", { name: "Schritt 2 von 2: Zeitraum und Kontingent" })).toBeFocused();
    expect(await axeViolations(page)).toEqual([]);
  });
});
