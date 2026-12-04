// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The help in the dialogs (docs/dev/en/reference/help.md, "Entry points" and "The key `?`"): the "?" in a dialog's
// title row, the key `?` on the top layer, and the help over a dialog closing on its own. The gallery's dialog
// section has the help target "keyboard-shortcuts", a text field and a menu. Then each dialog's "?" at the anchor of
// the page that shows.
import { expect, test, type Locator, type Page } from "@playwright/test";
import beispiel from "../examples/rules/beispiel-gmbh.regeln.json" with { type: "json" };
import { dayFromYmd } from "../src/engine/days.ts";
import {
  afterDoublePress,
  editedPlan,
  exampleText,
  expectNoPageProblems,
  forceClose,
  icsFile,
  jsonFile,
  openApp,
  openExampleFromStart,
  openGallery,
  openThroughInput,
  openWithCopies,
  patientLookUps,
  useDownload,
  useFileInput,
} from "./helpers.ts";

test.use({ locale: "de-DE", viewport: { width: 1280, height: 800 } });

const helpDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Hilfe", exact: true });
const fileDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Datei öffnen", exact: true });
const topicHeading = (page: Page): Locator => helpDialog(page).getByRole("heading", { level: 2, name: "Tastenkürzel", exact: true });
const questionButton = (page: Page): Locator => fileDialog(page).getByRole("button", { name: "Hilfe zu „Datei öffnen“", exact: true });

/** The gallery's dialog section, in German, with its dialog open. */
async function showDialog(page: Page): Promise<void> {
  await openGallery(page, { section: "dialog", locale: "de", mode: "light" });
  await expect(fileDialog(page)).toBeVisible();
}

/** Two frames: the key would have opened the help within them. */
async function frames(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

test('"?" opens the dialog\'s topic', async ({ page }) => {
  await showDialog(page);
  await questionButton(page).click();
  await expect(helpDialog(page)).toBeVisible();
  await expect(topicHeading(page)).toBeFocused();
  await expectNoPageProblems(page);
});

test("one Escape closes only the help", async ({ page }) => {
  await showDialog(page);
  await questionButton(page).click();
  await expect(topicHeading(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(helpDialog(page)).toBeHidden();
  await expect(fileDialog(page)).toBeVisible();
  await expect(questionButton(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(fileDialog(page)).toBeHidden();
  await expectNoPageProblems(page);
});

test("the forced close of the help leaves the dialog open", async ({ page }) => {
  await showDialog(page);
  await questionButton(page).click();
  await expect(topicHeading(page)).toBeFocused();
  await forceClose(helpDialog(page));
  await expect(helpDialog(page)).toBeHidden();
  await expect(fileDialog(page)).toBeVisible();
  await expect(questionButton(page)).toBeFocused();
  // The help's layer left the stack: the key opens the dialog's topic again.
  await page.keyboard.press("?");
  await expect(topicHeading(page)).toBeFocused();
  await expectNoPageProblems(page);
});

test("the key ? in the dialog opens its topic", async ({ page }) => {
  await showDialog(page);
  const choose = fileDialog(page).getByRole("button", { name: "Datei wählen", exact: true });
  await expect(choose).toBeFocused();
  await page.keyboard.press("?");
  await expect(topicHeading(page)).toBeFocused();
  // While the help is open, the key does nothing: the help is the top layer, without a target.
  await page.keyboard.press("?");
  await frames(page);
  await expect(topicHeading(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(helpDialog(page)).toBeHidden();
  await expect(choose).toBeFocused();
  // The help's layer left the stack: the key opens the dialog's topic again.
  await page.keyboard.press("?");
  await expect(topicHeading(page)).toBeFocused();
  await expectNoPageProblems(page);
});

test("? in a field of the dialog types the character", async ({ page }) => {
  await showDialog(page);
  const folder = fileDialog(page).getByRole("textbox", { name: "Ordner", exact: true });
  await folder.fill("Urlaub");
  await folder.press("?");
  await expect(folder).toHaveValue("Urlaub?");
  await frames(page);
  await expect(helpDialog(page)).toBeHidden();
  await expectNoPageProblems(page);
});

test("? with a menu open does nothing", async ({ page }) => {
  await showDialog(page);
  await fileDialog(page).getByRole("button", { name: "Optionen", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "Dateioptionen", exact: true });
  await expect(menu).toBeVisible();
  await page.keyboard.press("?");
  await frames(page);
  await expect(helpDialog(page)).toBeHidden();
  await expect(menu).toBeVisible();
  // Closed, the menu leaves the dialog on top again. By its item, not by Escape: WebKit closes the dialog under a
  // popover with the same Escape.
  await menu.getByRole("button", { name: "Versteckte Dateien zeigen", exact: true }).click();
  await expect(menu).toBeHidden();
  await page.keyboard.press("?");
  await expect(topicHeading(page)).toBeFocused();
  await expectNoPageProblems(page);
});

test.describe("New", () => {
  const newDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Neuer Plan", exact: true });
  const newQuestion = (page: Page): Locator => newDialog(page).getByRole("button", { name: "Hilfe zu „Neuer Plan“", exact: true });
  const newButton = (page: Page, name: string): Locator => newDialog(page).getByRole("button", { name, exact: true });
  const section = (page: Page, name: string): Locator => helpDialog(page).getByRole("heading", { name, exact: true });

  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-21T12:00:00"));
    await useFileInput(page);
  });

  /** "?" opens the topic `new-plan` at the section `name`, and Escape gives the focus back to the "?". */
  async function expectSection(page: Page, name: string): Promise<void> {
    await newQuestion(page).click();
    await expect(section(page, name)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(newQuestion(page)).toBeFocused();
  }

  test("new-plan: ? opens its topic at the page that shows", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan", exact: true }).click();
    await expect(newDialog(page).getByRole("heading", { name: "Wie willst du anfangen?", exact: true })).toBeFocused();
    await expectSection(page, "Wege zum Plan");
    // Empty's steps: the target follows the step that shows.
    await newButton(page, "Leerer Plan").click();
    const state = newDialog(page).getByRole("combobox", { name: "Bundesland", exact: true });
    await expect(state).toBeVisible();
    await expectSection(page, "Arbeitsort");
    await state.selectOption("BE");
    await newButton(page, "Weiter").click();
    await expect(newDialog(page).getByRole("heading", { name: /^Schritt 2 von 3: / })).toBeFocused();
    await expectSection(page, "Arbeitszeit");
    await newButton(page, "Weiter").click();
    await expect(newDialog(page).getByRole("heading", { name: /^Schritt 3 von 3: / })).toBeFocused();
    await expectSection(page, "Zeitraum und Kontingent");
    // The key follows the step too.
    await newButton(page, "Zurück").click();
    await expect(newDialog(page).getByRole("heading", { name: /^Schritt 2 von 3: / })).toBeFocused();
    await page.keyboard.press("?");
    await expect(section(page, "Arbeitszeit")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(newDialog(page)).toBeVisible();
    await expectNoPageProblems(page);
  });

  /** The start screen's "Neuer Plan", "Aus Regelwerk-Datei…" with `file`, and "Plan damit anlegen". */
  async function fromRuleSet(page: Page, file: ReturnType<typeof jsonFile>): Promise<void> {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan", exact: true }).click();
    const chooser = page.waitForEvent("filechooser");
    await newButton(page, "Aus Regelwerk-Datei…").click();
    await (await chooser).setFiles(file);
    await page.getByRole("button", { name: "Plan damit anlegen", exact: true }).click();
  }

  test("new-plan: a rule set's steps open its section", async ({ page }) => {
    await fromRuleSet(page, jsonFile("beispiel-gmbh.regeln.json", JSON.stringify(beispiel)));
    await expect(newDialog(page).getByRole("heading", { name: "Schritt 1 von 2: Deine Arbeitszeit", exact: true })).toBeFocused();
    await expectSection(page, "Aus einem Regelwerk");
    await newButton(page, "Weiter").click();
    await expect(newDialog(page).getByRole("heading", { name: "Schritt 2 von 2: Zeitraum und Kontingent", exact: true })).toBeFocused();
    await expectSection(page, "Aus einem Regelwerk");
    await expectNoPageProblems(page);
  });

  test("new-plan: a rule set without a state opens its section on the place step too", async ({ page }) => {
    const region = { country: beispiel.contract.region.country };
    await fromRuleSet(page, jsonFile("ohne-land.regeln.json", JSON.stringify({ ...beispiel, contract: { ...beispiel.contract, region } })));
    await expect(newDialog(page).getByRole("heading", { name: "Schritt 1 von 3: Wo arbeitest du?", exact: true })).toBeFocused();
    await expectSection(page, "Aus einem Regelwerk");
    await expectNoPageProblems(page);
  });

  test("new-plan: the next period's page opens its section", async ({ page }) => {
    await openApp(page);
    await openThroughInput(page, jsonFile("beispiel.urlaub.json", await exampleText(page)));
    await expect(page.getByTestId("file-status")).toHaveText("beispiel.urlaub.json");
    await page.getByRole("button", { name: "Datei", exact: true }).click();
    await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
    await newButton(page, "Plan für den nächsten Zeitraum").click();
    await expect(newDialog(page).getByRole("heading", { name: "Plan für den nächsten Zeitraum", exact: true })).toBeFocused();
    await expectSection(page, "Nächster Zeitraum");
    // Back to the ways: the target follows the page.
    await newButton(page, "Zurück").click();
    await expect(newButton(page, "Plan für den nächsten Zeitraum")).toBeFocused();
    await expectSection(page, "Wege zum Plan");
    await expectNoPageProblems(page);
  });
});

test.describe("Plan settings", () => {
  const settingsDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Planeinstellungen", exact: true });
  const settingsQuestion = (page: Page): Locator =>
    settingsDialog(page).getByRole("button", { name: "Hilfe zu „Planeinstellungen“", exact: true });
  const settingsTitle = (page: Page): Locator => settingsDialog(page).getByRole("heading", { level: 2, name: "Planeinstellungen", exact: true });
  const topicTitle = (page: Page): Locator => helpDialog(page).getByRole("heading", { level: 2, name: "Planeinstellungen", exact: true });

  test("plan-settings: ? opens its topic at the page that shows", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await page.getByRole("dialog", { name: "Planbefehle" }).getByRole("button", { name: "Planeinstellungen…", exact: true }).click();
    await expect(settingsTitle(page)).toBeFocused();
    await expect(settingsDialog(page).getByRole("combobox", { name: "Bundesland", exact: true })).toBeVisible();
    // The one page has no anchor: the topic opens at its title.
    await settingsQuestion(page).click();
    await expect(topicTitle(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(settingsDialog(page)).toBeVisible();
    await expect(settingsQuestion(page)).toBeFocused();
    // The key opens it too, and the focus goes back to the element that had it.
    await settingsTitle(page).focus();
    await page.keyboard.press("?");
    await expect(topicTitle(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(settingsTitle(page)).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("Save as rule set", () => {
  const saveDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Als Regelwerk speichern", exact: true });
  const saveQuestion = (page: Page): Locator => saveDialog(page).getByRole("button", { name: "Hilfe zu „Als Regelwerk speichern“", exact: true });
  const saveTitle = (page: Page): Locator => saveDialog(page).getByRole("heading", { level: 2, name: "Als Regelwerk speichern", exact: true });
  const section = (page: Page): Locator => helpDialog(page).getByRole("heading", { name: "Als Regelwerk speichern", exact: true });

  test("rule-sets: ? opens its topic at the section Als Regelwerk speichern", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "Datei", exact: true }).click();
    await page.getByRole("dialog", { name: "Dateibefehle und Einstellungen" }).getByRole("button", { name: "Als Regelwerk speichern…", exact: true }).click();
    await expect(saveTitle(page)).toBeFocused();
    await expect(saveDialog(page).getByRole("heading", { level: 3, name: "Kommt ins Regelwerk", exact: true })).toBeVisible();
    await saveQuestion(page).click();
    await expect(section(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(saveDialog(page)).toBeVisible();
    await expect(saveQuestion(page)).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("Update rules", () => {
  const updateDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Regeln aktualisieren", exact: true });
  const updateQuestion = (page: Page): Locator => updateDialog(page).getByRole("button", { name: "Hilfe zu „Regeln aktualisieren“", exact: true });
  const updateTitle = (page: Page): Locator => updateDialog(page).getByRole("heading", { level: 2, name: "Regeln aktualisieren", exact: true });
  const section = (page: Page): Locator => helpDialog(page).getByRole("heading", { name: "Regeln aus einem Regelwerk aktualisieren", exact: true });

  test("rule-sets: ? opens its topic at the section Regeln aus einem Regelwerk aktualisieren", async ({ page }) => {
    await useFileInput(page);
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("dialog", { name: "Planbefehle" }).getByRole("button", { name: "Regeln aus Regelwerk aktualisieren…", exact: true }).click();
    await (await chooser).setFiles(jsonFile("beispiel-gmbh.regeln.json", JSON.stringify(beispiel)));
    await expect(updateTitle(page)).toBeFocused();
    await updateQuestion(page).click();
    await expect(section(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(updateDialog(page)).toBeVisible();
    await expect(updateQuestion(page)).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("Calendar sources", () => {
  const sourcesDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Kalenderquellen", exact: true });
  const sourcesQuestion = (page: Page): Locator =>
    sourcesDialog(page).getByRole("button", { name: "Hilfe zu „Kalenderquellen“", exact: true });
  const sourcesButton = (page: Page, name: string): Locator => sourcesDialog(page).getByRole("button", { name, exact: true });
  const topicTitle = (page: Page): Locator => helpDialog(page).getByRole("heading", { level: 2, name: "Kalenderquellen", exact: true });
  const section = (page: Page, name: string): Locator => helpDialog(page).getByRole("heading", { name, exact: true });

  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-21T12:00:00"));
  });

  /** The example, and "Plan" → "Kalenderquellen…", with the focus on the dialog's title. */
  async function openSources(page: Page): Promise<void> {
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await page.getByRole("dialog", { name: "Planbefehle" }).getByRole("button", { name: "Kalenderquellen…", exact: true }).click();
    await expect(sourcesDialog(page).getByRole("heading", { level: 2, name: "Kalenderquellen", exact: true })).toBeFocused();
  }

  /** The add button `name` and the picker it opens, inside its click, with `file`. */
  async function pick(page: Page, name: string, file: string | ReturnType<typeof icsFile>): Promise<void> {
    const chooser = page.waitForEvent("filechooser");
    await sourcesButton(page, name).click();
    await (await chooser).setFiles(file);
  }

  /** "?" opens the topic at `heading`, and Escape gives the focus back to the "?" with the dialog still open. */
  async function expectHelpAt(page: Page, heading: Locator): Promise<void> {
    await sourcesQuestion(page).click();
    await expect(heading).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(sourcesDialog(page)).toBeVisible();
    await expect(sourcesQuestion(page)).toBeFocused();
  }

  test("calendar-sources: ? opens its topic at the page that shows", async ({ page }) => {
    await openSources(page);
    // The list has no anchor: the topic opens at its title.
    await expectHelpAt(page, topicTitle(page));
    // The iCal import page.
    await pick(page, "Aus iCal-Datei…", "e2e/fixtures/kmk.ics");
    await expect(sourcesDialog(page).getByRole("heading", { level: 3, name: "Termine aus „kmk.ics“", exact: true })).toBeFocused();
    await expectHelpAt(page, section(page, "iCal-Import"));
    // The key follows the page too.
    await sourcesDialog(page).getByRole("heading", { level: 3, name: "Termine aus „kmk.ics“", exact: true }).focus();
    await page.keyboard.press("?");
    await expect(section(page, "iCal-Import")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    // Back to the list: the target follows the page.
    await sourcesButton(page, "Abbrechen").click();
    await expect(sourcesButton(page, "Aus iCal-Datei…")).toBeFocused();
    await expectHelpAt(page, topicTitle(page));
    // Another plan's leave.
    await pick(page, "Urlaub aus anderem Plan…", "e2e/fixtures/urlaub-2028-alt.urlaub.json");
    await expect(sourcesDialog(page).getByRole("heading", { level: 3, name: "Urlaub aus „urlaub-2028-alt.urlaub.json“", exact: true })).toBeFocused();
    await expectHelpAt(page, section(page, "Urlaub aus anderem Plan"));
    await sourcesButton(page, "Abbrechen").click();
    // A source's export.
    await sourcesButton(page, "„Projektphase“ bearbeiten").click();
    await sourcesButton(page, "Als .ics exportieren…").click();
    await expect(sourcesDialog(page).getByRole("heading", { level: 3, name: /^„\u2068?Projektphase\u2069?“ als \.ics exportieren$/ })).toBeFocused();
    await expectHelpAt(page, section(page, "Export als .ics"));
    await expectNoPageProblems(page);
  });

  // The first Escape closes the help and uses up the page's activation, so Chromium and the Firefox ESR close the
  // dialog on the second one, after a `cancel` the page can't prevent; `forceClose` does what they do then. The dialog
  // closes for good, and "Kalenderquellen…" opens it again on the list.
  const subPages: readonly { name: string; open: (page: Page) => Promise<void>; heading: (page: Page) => Locator }[] = [
    { name: "the iCal import page", heading: (page) => section(page, "iCal-Import"), open: (page) => pick(page, "Aus iCal-Datei…", "e2e/fixtures/kmk.ics") },
    { name: "another plan's page", heading: (page) => section(page, "Urlaub aus anderem Plan"), open: (page) => pick(page, "Urlaub aus anderem Plan…", "e2e/fixtures/urlaub-2028-alt.urlaub.json") },
    {
      name: "the export page",
      heading: (page) => section(page, "Export als .ics"),
      open: async (page) => {
        await sourcesButton(page, "„Projektphase“ bearbeiten").click();
        await sourcesButton(page, "Als .ics exportieren…").click();
      },
    },
    {
      name: "the remove confirmation",
      // The confirmation is on the list, which has no anchor.
      heading: topicTitle,
      open: async (page) => {
        await sourcesButton(page, "„Projektphase“ bearbeiten").click();
        await sourcesButton(page, "Entfernen").click();
        await expect(sourcesButton(page, "Abbrechen")).toBeFocused();
      },
    },
  ];
  for (const { name, open, heading } of subPages) {
    test(`calendar-sources: Escape after the help on ${name} closes the dialog, which opens again on the list`, async ({ page }) => {
      await openSources(page);
      await open(page);
      await expectHelpAt(page, heading(page));
      await forceClose(sourcesDialog(page));
      await expect(sourcesDialog(page)).toBeHidden();
      await page.getByRole("button", { name: "Plan", exact: true }).click();
      await page.getByRole("dialog", { name: "Planbefehle" }).getByRole("button", { name: "Kalenderquellen…", exact: true }).click();
      await expect(sourcesDialog(page).getByRole("heading", { level: 2, name: "Kalenderquellen", exact: true })).toBeFocused();
      await expect(sourcesButton(page, "Aus iCal-Datei…")).toBeVisible();
      await expect(sourcesButton(page, "Abbrechen")).toHaveCount(0);
      await expectNoPageProblems(page);
    });
  }

  test("calendar-sources: Mehr dazu in the list's refusal opens its section over the dialog", async ({ page }) => {
    await openSources(page);
    await pick(page, "Aus iCal-Datei…", icsFile("notizen.ics", "Einkaufsliste"));
    const alert = sourcesDialog(page).getByRole("alert");
    await expect(alert).toHaveText("Das ist keine iCal-Datei (.ics).");
    await expect(alert).toBeFocused();
    const more = sourcesButton(page, "Mehr dazu: Abgelehnte Dateien");
    await expect(more).toHaveText("Mehr dazu");
    // After the alert's sentence: the next Tab stop.
    await page.keyboard.press("Tab");
    await expect(more).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(section(page, "Abgelehnte Dateien")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(sourcesDialog(page)).toBeVisible();
    await expect(more).toBeFocused();
    // Before the refusal's own button.
    await pick(page, "Urlaub aus anderem Plan…", "e2e/fixtures/kmk.ics");
    await expect(alert).toHaveText("„kmk.ics“ ist kein Urlaubsexport von restlos. Seine Termine kannst du als iCal-Datei hinzufügen.");
    await expect(alert).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(more).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(sourcesButton(page, "Als iCal-Datei hinzufügen…")).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("Notes and days changed by hand", () => {
  const TITLE = "Notizen und von Hand geänderte Tage";
  const listDialog = (page: Page): Locator => page.getByRole("dialog", { name: TITLE, exact: true });
  const listQuestion = (page: Page): Locator => listDialog(page).getByRole("button", { name: `Hilfe zu „${TITLE}“`, exact: true });
  const listTitle = (page: Page): Locator => listDialog(page).getByRole("heading", { level: 2, name: TITLE, exact: true });
  const topicTitle = (page: Page): Locator => helpDialog(page).getByRole("heading", { level: 2, name: TITLE, exact: true });

  test("notes-and-changes: ? opens its topic at its title", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await page.getByRole("dialog", { name: "Planbefehle" }).getByRole("button", { name: `${TITLE}…`, exact: true }).click();
    await expect(listTitle(page)).toBeFocused();
    // The one page has no anchor: the topic opens at its title.
    await listQuestion(page).click();
    await expect(topicTitle(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(listDialog(page)).toBeVisible();
    await expect(listQuestion(page)).toBeFocused();
    // The key opens it too, and the focus goes back to the element that had it.
    await listTitle(page).focus();
    await page.keyboard.press("?");
    await expect(topicTitle(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(listTitle(page)).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("Calendar file", () => {
  const icsDialog = (page: Page): Locator => page.locator("dialog#ics-export");
  const icsQuestion = (page: Page): Locator => icsDialog(page).getByRole("button", { name: "Hilfe zu „Als Kalenderdatei exportieren“", exact: true });
  const icsTitle = (page: Page): Locator => icsDialog(page).getByRole("heading", { level: 2, name: "Als Kalenderdatei exportieren", exact: true });
  const topicTitle = (page: Page): Locator => helpDialog(page).getByRole("heading", { level: 2, name: "Kalenderdatei", exact: true });

  test("calendar-file: ? opens its topic at the page that shows", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "Datei", exact: true }).click();
    await page.getByRole("dialog", { name: "Dateibefehle und Einstellungen" }).getByRole("button", { name: "Als Kalenderdatei exportieren…", exact: true }).click();
    await expect(icsTitle(page)).toBeFocused();
    await expect(icsDialog(page).locator("p[tabindex='-1']")).not.toBeEmpty();
    // The one page has no anchor: the topic opens at its title.
    await icsQuestion(page).click();
    await expect(topicTitle(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(icsDialog(page)).toBeVisible();
    await expect(icsQuestion(page)).toBeFocused();
    // The key opens it too, and the focus goes back to the element that had it.
    await icsTitle(page).focus();
    await page.keyboard.press("?");
    await expect(topicTitle(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(icsTitle(page)).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("Print", () => {
  const printDialog = (page: Page): Locator => page.locator("dialog#print-dialog");
  const printQuestion = (page: Page): Locator => printDialog(page).getByRole("button", { name: "Hilfe zu „Drucken“", exact: true });
  const printTitle = (page: Page): Locator => printDialog(page).getByRole("heading", { level: 2, name: "Drucken", exact: true });
  const templatesButton = (page: Page): Locator => printDialog(page).getByRole("button", { name: "Vorlagen…", exact: true });
  const templatesHeading = (page: Page): Locator => printDialog(page).getByRole("heading", { level: 3, name: "Vorlagen", exact: true });
  const topicTitle = (page: Page): Locator => helpDialog(page).getByRole("heading", { level: 2, name: "Drucken", exact: true });

  /** "?" opens the topic at `heading`, and Escape gives the focus back to the "?" with the dialog still open. */
  async function expectHelpAt(page: Page, heading: Locator): Promise<void> {
    await printQuestion(page).click();
    await expect(heading).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(printDialog(page)).toBeVisible();
    await expect(printQuestion(page)).toBeFocused();
  }

  /** Opens the example's print dialog from the File menu, with its title focused. */
  async function openPrint(page: Page): Promise<void> {
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "Datei", exact: true }).click();
    await page.getByRole("dialog", { name: "Dateibefehle und Einstellungen" }).getByRole("button", { name: "Drucken…", exact: true }).click();
    // The title takes the focus on opening.
    await expect(printTitle(page)).toBeFocused();
  }

  test("print: ? opens its topic at the page that shows", async ({ page }) => {
    await openPrint(page);
    // The main page has no anchor: the topic opens at its title.
    await expectHelpAt(page, topicTitle(page));
    await expectNoPageProblems(page);
  });

  test("typst-templates: the Vorlagen page's ? opens the how-to", async ({ page }) => {
    const howTo = helpDialog(page).getByRole("heading", { level: 2, name: "Eigene PDF-Vorlage erstellen", exact: true });
    await openPrint(page);
    // The Vorlagen page, through the Typst part.
    await printDialog(page).locator("details > summary").click();
    await templatesButton(page).click();
    await expect(templatesHeading(page)).toBeFocused();
    await printQuestion(page).click();
    await expect(howTo).toBeFocused();
    for (const id of ["starter", "local", "typst-app", "load", "overlay"]) await expect(helpDialog(page).locator(`[data-anchor="${id}"]`)).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(printDialog(page)).toBeVisible();
    await expect(printQuestion(page)).toBeFocused();
    // The key follows the page too, and the focus goes back to the element that had it.
    await templatesHeading(page).focus();
    await page.keyboard.press("?");
    await expect(howTo).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(templatesHeading(page)).toBeFocused();
    // Back to the choices: the target follows the page.
    await printDialog(page).getByRole("button", { name: "Zurück", exact: true }).click();
    await expect(templatesButton(page)).toBeFocused();
    await expectHelpAt(page, topicTitle(page));
    await expectNoPageProblems(page);
  });
});

test.describe("Files", () => {
  const ID = "11111111-2222-4333-8444-555555555555";
  const section = (page: Page, name: string): Locator => helpDialog(page).getByRole("heading", { name, exact: true });
  const button = (scope: Page | Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });
  const title = (page: Page): Locator => page.getByRole("heading", { level: 1 });

  test.beforeEach(async ({ page }) => {
    // The look-ups of the revision record and of the copies take as long as they take.
    await patientLookUps(page);
    await useFileInput(page);
  });

  /** "?" of `dialog`, titled `name`, opens the topic `files` at `heading`; Escape gives the focus back with the dialog open. */
  async function expectHelpAt(page: Page, dialog: Locator, name: string, heading: string): Promise<void> {
    const question = button(dialog, `Hilfe zu „${name}“`);
    await question.click();
    await expect(section(page, heading)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(dialog).toBeVisible();
    await expect(question).toBeFocused();
  }

  /** "Mehr dazu" named for `subject` opens the topic at `heading`, and Escape gives the focus back to it. */
  async function expectMore(page: Page, more: Locator, heading: string): Promise<void> {
    await expect(more).toHaveText("Mehr dazu");
    await more.click();
    await expect(section(page, heading)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(more).toBeFocused();
  }

  /** The example as plan `ID` at `revision`, with the contract name "Muster-AG". */
  async function plan(page: Page, revision: number): Promise<string> {
    return editedPlan(await exampleText(page), (file) => {
      file.id = ID;
      file.revision = revision;
      file.contract.name = "Muster-AG";
    });
  }

  test("files: ? opens its topic at the page that shows", async ({ page }) => {
    await openApp(page);
    // A plan with a Warning: the list.
    const warned = editedPlan(await exampleText(page), (file) => (file.plan.days as object[]).push({ date: "2027-06-14", take: "1/4" }));
    await openThroughInput(page, jsonFile("warnung.urlaub.json", warned));
    const listed = page.getByRole("dialog", { name: "warnung.urlaub.json öffnen", exact: true });
    await expect(button(listed, "OK")).toBeFocused();
    await expectHelpAt(page, listed, "warnung.urlaub.json öffnen", "Eine Datei öffnen");
    // The key opens it too, and the focus goes back to the element that had it.
    await button(listed, "OK").focus();
    await page.keyboard.press("?");
    await expect(section(page, "Eine Datei öffnen")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(button(listed, "OK")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(listed).toBeHidden();
    // A refusal.
    await openThroughInput(page, jsonFile("kaputt.json", "{"));
    const refused = page.getByRole("dialog", { name: "kaputt.json öffnen", exact: true });
    await expect(refused).toContainText("Diese Datei ist kein gültiges JSON.");
    await expectHelpAt(page, refused, "kaputt.json öffnen", "Abgelehnte Dateien");
    await page.keyboard.press("Escape");
    await expect(refused).toBeHidden();
    await expectNoPageProblems(page);
  });

  test("files: the page for a copy opens its section", async ({ page }) => {
    await useDownload(page);
    await openApp(page);
    const text = await plan(page, 2);
    // A copy of the plan with changes, which no tab holds.
    const copy = { id: ID, text: `${text} `, revision: 2, fingerprint: "1:0000000000000001", neverSaved: false, downloaded: false, changed: true, name: "Plan", time: new Date(2026, 10, 3, 12, 0).getTime() };
    await page.evaluate(async (value) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("urlaubsplaner");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error(request.error?.message));
      });
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction("recovery", "readwrite");
        transaction.objectStore("recovery").put({ app: "0", schema: 1, value }, "a");
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(new Error(transaction.error?.message));
      });
      db.close();
    }, copy);
    await openThroughInput(page, jsonFile("Urlaub.rev2.urlaub.json", text));
    const offered = page.getByRole("dialog", { name: "Urlaub.rev2.urlaub.json öffnen", exact: true });
    await expect(button(offered, "Änderungen wiederherstellen")).toBeFocused();
    await expectHelpAt(page, offered, "Urlaub.rev2.urlaub.json öffnen", "Eine Wiederherstellungskopie der Datei");
    await page.keyboard.press("Escape");
    await expect(offered).toBeHidden();
    await expectNoPageProblems(page);
  });

  test("files: the Open dialog of the shortcut and the question on unsaved changes open their sections", async ({ page }) => {
    await openApp(page);
    // Ctrl+O on the start screen.
    await page.keyboard.press("Control+o");
    const choose = page.getByRole("dialog", { name: "Datei öffnen", exact: true });
    await expect(button(choose, "Datei wählen…")).toBeFocused();
    await expectHelpAt(page, choose, "Datei öffnen", "Datei wählen");
    await page.keyboard.press("Escape");
    await expect(choose).toBeHidden();
    // The example with a change, then Ctrl+O.
    await openExampleFromStart(page);
    await page.locator(`[data-day="${String(dayFromYmd(2027, 6, 14))}"]`).focus();
    await page.keyboard.press(" ");
    await expect(page).toHaveTitle(/^• /);
    await page.keyboard.press("Control+o");
    const prompt = page.getByRole("dialog", { name: "Ungespeicherte Änderungen", exact: true });
    await expect(button(prompt, "Abbrechen")).toBeFocused();
    await expectHelpAt(page, prompt, "Ungespeicherte Änderungen", "Ungespeicherte Änderungen");
    await page.keyboard.press("Escape");
    await expect(prompt).toBeHidden();
    await expectNoPageProblems(page);
  });

  test("files: Mehr dazu in the refusals newerSchema and settingsFile opens its section over the dialog", async ({ page }) => {
    await openApp(page);
    const newer = editedPlan(await exampleText(page), (file) => (file.schema = "restlos/2"));
    for (const [name, text, sentence] of [
      ["neu.urlaub.json", newer, "Diese Datei wurde mit einer neueren Version von restlos erstellt."],
      ["restlos.einstellungen.json", '{"schema":"restlos/1","kind":"settings"}', "Diese Datei enthält Einstellungen."],
    ] as const) {
      await openThroughInput(page, jsonFile(name, text));
      const refused = page.getByRole("dialog", { name: `${name} öffnen`, exact: true });
      await expect(refused).toContainText(sentence);
      const more = button(refused, "Mehr dazu: Abgelehnte Dateien");
      // The help opens over the dialog, and one Escape closes only the help.
      await expectMore(page, more, "Abgelehnte Dateien");
      await expect(refused).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(refused).toBeHidden();
    }
    // Another refusal has none.
    await openThroughInput(page, jsonFile("kaputt.json", "{"));
    const refused = page.getByRole("dialog", { name: "kaputt.json öffnen", exact: true });
    await expect(refused).toContainText("Diese Datei ist kein gültiges JSON.");
    await expect(refused.getByRole("button", { name: /^Mehr dazu/ })).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  test("files: Mehr dazu on a refused recovery copy opens its section over the dialog", async ({ page }) => {
    await openApp(page);
    // A copy whose text a newer version of restlos wrote: its restore is refused with newerSchema.
    const newer = editedPlan(await plan(page, 2), (file) => (file.schema = "restlos/2"));
    const copy = { id: ID, text: newer, revision: 2, neverSaved: false, downloaded: false, changed: true, name: "Plan", time: new Date(2026, 10, 3, 12, 0).getTime() };
    await page.evaluate(async (value) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("urlaubsplaner");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error(request.error?.message));
      });
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction("recovery", "readwrite");
        transaction.objectStore("recovery").put({ app: "0", schema: 1, value }, "a");
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(new Error(transaction.error?.message));
      });
      db.close();
    }, copy);
    await page.reload();
    await page.getByRole("button", { name: /^Wiederherstellen: „Plan“/ }).click();
    const refused = page.getByRole("dialog", { name: "„Plan“ wiederherstellen", exact: true });
    await expect(refused).toContainText("Diese Kopie ließ sich nicht wiederherstellen.");
    await expect(refused).toContainText("Diese Datei wurde mit einer neueren Version von restlos erstellt.");
    const more = button(refused, "Mehr dazu: Abgelehnte Dateien");
    // "Mehr dazu" can sit within 16 px of where "Wiederherstellen" was: a press on it within 500 ms of that click
    // would be the second press of a double one, which does nothing in a dialog that just opened
    // (docs/dev/en/reference/calendar-interaction.md, "Double press").
    await afterDoublePress(page);
    await expectMore(page, more, "Abgelehnte Dateien");
    await expect(refused).toBeVisible();
    // Its "?" opens the same section.
    await expectHelpAt(page, refused, "„Plan“ wiederherstellen", "Abgelehnte Dateien");
    await page.keyboard.press("Escape");
    await expect(refused).toBeHidden();
    await expectNoPageProblems(page);
  });

  test("files: Mehr dazu in the first-save note opens its section", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan", exact: true }).click();
    const newDialog = page.getByRole("dialog", { name: "Neuer Plan", exact: true });
    await button(newDialog, "Leerer Plan").click();
    await newDialog.getByRole("combobox", { name: "Bundesland", exact: true }).selectOption("BE");
    await button(newDialog, "Weiter").click();
    await button(newDialog, "Weiter").click();
    await newDialog.getByRole("textbox", { name: "Kontingent in Tagen", exact: true }).fill("30");
    await button(newDialog, "Plan anlegen").click();
    await expect(newDialog).toBeHidden();
    const note = page.getByRole("note").filter({ hasText: "Dieser Plan ist noch nicht gespeichert." });
    // "Mehr dazu" comes after the text, before "Speichern…".
    await expect(note.getByRole("button")).toHaveText(["Mehr dazu", "Speichern…"]);
    await expectMore(page, button(note, "Mehr dazu: Erstes Speichern"), "Erstes Speichern");
    await expectNoPageProblems(page);
  });

  test("files: Mehr dazu in the revision note opens its section, outside the live region", async ({ page }) => {
    await openApp(page);
    const region = page.getByTestId("revision-note");
    await openThroughInput(page, jsonFile("Plan.rev3.urlaub.json", await plan(page, 3)));
    await expect(page.getByTestId("file-status")).toHaveText("Plan.rev3.urlaub.json");
    // The record of revision 3 is written after the open.
    await expect
      .poll(() =>
        page.evaluate(async (id) => {
          const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open("urlaubsplaner");
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(new Error(request.error?.message));
          });
          const record = await new Promise<unknown>((resolve, reject) => {
            const request = db.transaction("revisions", "readonly").objectStore("revisions").get(id);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(new Error(request.error?.message));
          });
          db.close();
          return (record as { value?: { revision?: number } } | undefined)?.value?.revision;
        }, ID),
      )
      .toBe(3);
    await openThroughInput(page, jsonFile("Plan.rev2.urlaub.json", await plan(page, 2)));
    await expect(region.getByRole("note")).toContainText("In dieser Datei steht Revision 2.");
    // The live region holds only the note's text.
    await expect(region.locator("[aria-live]").getByRole("button")).toHaveCount(0);
    await expect(region.getByRole("button")).toHaveText(["Mehr dazu", ""]);
    await expectMore(page, button(region, "Mehr dazu: Revisionen"), "Revisionen");
    await expect(title(page)).toHaveText("Muster-AG");
    await expectNoPageProblems(page);
  });

  test("files: Mehr dazu in the other-tab note opens its section, outside the live region", async ({ page, context }) => {
    const other = await context.newPage();
    await openApp(other);
    await openApp(page);
    const text = await plan(page, 2);
    await openThroughInput(other, jsonFile("Plan.rev2.urlaub.json", text));
    await expect(other.getByTestId("file-status")).toHaveText("Plan.rev2.urlaub.json");
    await openThroughInput(page, jsonFile("Plan.rev2.urlaub.json", text));
    const region = page.getByTestId("revision-note");
    await expect(region.getByRole("note")).toContainText("Dieser Plan war beim Öffnen auch in einem anderen Tab offen.");
    await expect(region.locator("[aria-live]").getByRole("button")).toHaveCount(0);
    await expect(region.getByRole("button")).toHaveText(["Mehr dazu", ""]);
    await expectMore(page, button(region, "Mehr dazu: Ein Plan in zwei Tabs"), "Ein Plan in zwei Tabs");
    await expectNoPageProblems(page);
  });
});

test.describe("Settings and recovery", () => {
  const section = (page: Page, name: string): Locator => helpDialog(page).getByRole("heading", { name, exact: true });
  const button = (scope: Page | Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });
  const settingsDialog = (page: Page): Locator => page.locator("dialog#settings");
  const settingsQuestion = (page: Page): Locator => button(settingsDialog(page), "Hilfe zu „Einstellungen“");
  const settingsTitle = (page: Page): Locator => settingsDialog(page).getByRole("heading", { level: 2, name: "Einstellungen", exact: true });
  const copiesBox = (page: Page): Locator => settingsDialog(page).getByRole("checkbox", { name: "Wiederherstellungskopien behalten", exact: true });

  /** "?" of `dialog` opens the help at `heading`; Escape gives the focus back to the "?" with the dialog open. */
  async function expectHelpAt(page: Page, dialog: Locator, question: Locator, heading: Locator): Promise<void> {
    await question.click();
    await expect(heading).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(dialog).toBeVisible();
    await expect(question).toBeFocused();
  }

  test("settings: ? opens its topic at the page that shows", async ({ page }) => {
    await openWithCopies(page);
    await button(page, "Einstellungen…").click();
    // The title takes the focus on opening.
    await expect(settingsTitle(page)).toBeFocused();
    // The controls have no anchor: the topic opens at its title.
    const topicTitle = helpDialog(page).getByRole("heading", { level: 2, name: "Einstellungen", exact: true });
    await expectHelpAt(page, settingsDialog(page), settingsQuestion(page), topicTitle);
    // The import page.
    const chooser = page.waitForEvent("filechooser");
    await button(settingsDialog(page), "Importieren…").click();
    await (await chooser).setFiles(jsonFile("restlos.einstellungen.json", JSON.stringify({ schema: "restlos/1", kind: "settings", settings: { mode: "dark" } })));
    const importHeading = settingsDialog(page).getByRole("heading", { level: 3, name: "Einstellungen importieren", exact: true });
    await expect(importHeading).toBeFocused();
    // The key follows the page that shows now, and the focus goes back to the element that had it.
    await page.keyboard.press("?");
    await expect(section(page, "Einstellungen importieren")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(importHeading).toBeFocused();
    await expectHelpAt(page, settingsDialog(page), settingsQuestion(page), section(page, "Einstellungen importieren"));
    // Back to the controls: the target follows the page.
    await button(settingsDialog(page), "Zurück").click();
    await expect(button(settingsDialog(page), "Importieren…")).toBeFocused();
    await expectHelpAt(page, settingsDialog(page), settingsQuestion(page), topicTitle);
    // The confirmation page.
    await copiesBox(page).click();
    await expect(button(settingsDialog(page), "Abbrechen")).toBeFocused();
    // The section of the settings, a level-3 heading under the title "Einstellungen", not the topic recovery's title.
    const recoverySection = helpDialog(page).getByRole("heading", { level: 3, name: "Wiederherstellungskopien", exact: true });
    await settingsQuestion(page).click();
    await expect(recoverySection).toBeFocused();
    await expect(topicTitle).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(settingsQuestion(page)).toBeFocused();
    // The dialog keeps its title, which keeps the focus on opening.
    await expect(settingsTitle(page)).toBeVisible();
    await button(settingsDialog(page), "Abbrechen").click();
    await expect(copiesBox(page)).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("settings: Mehr dazu after Farbschema opens the topic colors at its schemes", async ({ page }) => {
    await openWithCopies(page);
    await button(page, "Einstellungen…").click();
    await expect(settingsTitle(page)).toBeFocused();
    const more = button(settingsDialog(page), "Mehr dazu: Farbschema");
    await expect(more).toHaveText("Mehr dazu");
    // After the group's last radio and before the next control.
    await settingsDialog(page).getByRole("radio", { name: "Standard", exact: true }).focus();
    await page.keyboard.press("Tab");
    await expect(more).toBeFocused();
    await page.keyboard.press("Enter");
    // The section on the schemes, a level-3 heading under the title "Farben".
    await expect(helpDialog(page).getByRole("heading", { level: 3, name: "Farbschemas", exact: true })).toBeFocused();
    await expect(helpDialog(page).getByRole("heading", { level: 2, name: "Farben", exact: true })).toBeAttached();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(settingsDialog(page)).toBeVisible();
    await expect(more).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("recovery: ? opens its topic in the dialogs Discard and Off", async ({ page }) => {
    await openWithCopies(page);
    // Discard.
    await page.getByRole("button", { name: /^Verwerfen…: „Crash“/ }).click();
    const discard = page.getByRole("dialog", { name: "Kopie verwerfen?", exact: true });
    await expect(button(discard, "Abbrechen")).toBeFocused();
    await expect(discard.getByRole("button")).toHaveText(["", "Abbrechen", "Verwerfen"]);
    await expectHelpAt(page, discard, button(discard, "Hilfe zu „Kopie verwerfen?“"), section(page, "Verwerfen"));
    await page.keyboard.press("Escape");
    await expect(discard).toBeHidden();
    // Off.
    await page.getByRole("checkbox", { name: "Keine Wiederherstellungskopien mehr behalten (in den Einstellungen änderbar)", exact: true }).click();
    const off = page.getByRole("dialog", { name: "Wiederherstellungskopien löschen?", exact: true });
    await expect(button(off, "Abbrechen")).toBeFocused();
    await expect(off.getByRole("button")).toHaveText(["", "Abbrechen", "Löschen und ausschalten"]);
    await expectHelpAt(page, off, button(off, "Hilfe zu „Wiederherstellungskopien löschen?“"), section(page, "Die Kopien ausschalten"));
    // The key opens it too.
    await button(off, "Abbrechen").focus();
    await page.keyboard.press("?");
    await expect(section(page, "Die Kopien ausschalten")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(button(off, "Abbrechen")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(off).toBeHidden();
    await expectNoPageProblems(page);
  });
});

test.describe("Day detail", () => {
  const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);
  const detail = (page: Page): Locator => page.getByRole("dialog", { name: /^Details für / });
  const question = (scope: Locator): Locator => scope.getByRole("button", { name: /^Hilfe zu „Details für .+“$/ });
  const topicTitle = (page: Page): Locator => helpDialog(page).getByRole("heading", { level: 2, name: "Tagesdetail", exact: true });
  const contents = (page: Page): Locator => helpDialog(page).getByRole("heading", { level: 2, name: "Inhalt", exact: true });

  /** With no detail open, the key opens the Contents page: no layer of the detail stayed on the stack. */
  async function expectNoLayerLeft(page: Page, focused: Locator): Promise<void> {
    await page.keyboard.press("?");
    await expect(contents(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(focused).toBeFocused();
  }

  test.describe("at 1280 px", () => {
    test.beforeEach(async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      await expect(page.getByRole("grid", { name: "Kalender" })).toBeVisible();
    });

    test("day detail: ? from the popover returns to the day", async ({ page }) => {
      const day = cell(page, 6, 14);
      await day.click({ button: "right" });
      const popover = detail(page);
      await expect(popover).toBeVisible();
      // The "?" ends the heading row, and the first control in the body keeps the focus on opening.
      await expect(popover.getByRole("checkbox", { name: "Ganzer Tag", exact: true })).toBeFocused();
      await expect(question(popover)).toHaveAccessibleName(/^Hilfe zu „Details für Montag, 14\. Juni 2027“$/);
      await question(popover).click();
      // The help's showModal() closes the popover.
      await expect(topicTitle(page)).toBeFocused();
      await expect(popover).toBeHidden();
      await page.keyboard.press("Escape");
      await expect(helpDialog(page)).toBeHidden();
      await expect(day).toBeFocused();
      await expect(detail(page)).toHaveCount(0);
      await expectNoLayerLeft(page, day);
      await expect(detail(page)).toHaveCount(0);
      await expectNoPageProblems(page);
    });

    test("day detail: the key ? opens its topic", async ({ page }) => {
      const day = cell(page, 6, 14);
      await day.focus();
      await page.keyboard.press("Enter");
      const popover = detail(page);
      const fullDay = popover.getByRole("checkbox", { name: "Ganzer Tag", exact: true });
      await expect(fullDay).toBeFocused();
      await page.keyboard.press("?");
      await expect(topicTitle(page)).toBeFocused();
      await expect(popover).toBeHidden();
      // The focus that had it is gone with the popover: the help gives it to the day.
      await page.keyboard.press("Escape");
      await expect(helpDialog(page)).toBeHidden();
      await expect(day).toBeFocused();
      await expect(detail(page)).toHaveCount(0);
      await expectNoLayerLeft(page, day);
      // From the "?" by the keyboard too.
      await page.keyboard.press("Enter");
      await expect(fullDay).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(question(popover)).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(topicTitle(page)).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(day).toBeFocused();
      await expect(detail(page)).toHaveCount(0);
      await expectNoPageProblems(page);
    });

    for (const [button, title, section] of [
      ["Notiz hinzufügen…", "Notiz für Montag, 14. Juni 2027", "Notiz"],
      ["Soll ändern…", "Soll für Montag, 14. Juni 2027 ändern", "Änderung von Hand"],
    ] as const) {
      test(`day detail: the ? of the dialog ${button} opens the topic at the section ${section}`, async ({ page }) => {
        await cell(page, 6, 14).click({ button: "right" });
        await detail(page).getByRole("button", { name: button, exact: true }).click();
        const dialog = page.getByRole("dialog", { name: title, exact: true });
        await expect(dialog).toBeVisible();
        await dialog.getByRole("button", { name: `Hilfe zu „${title}“`, exact: true }).click();
        await expect(helpDialog(page).getByRole("heading", { name: section, exact: true })).toBeFocused();
        await expect(topicTitle(page)).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(helpDialog(page)).toBeHidden();
        await expect(dialog).toBeVisible();
        await expectNoPageProblems(page);
      });
    }
  });

  test.describe("at 375 px", () => {
    test.use({ viewport: { width: 375, height: 800 } });

    test("day detail: ? from the sheet returns to the ?", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      const day = cell(page, 6, 14);
      await day.scrollIntoViewIfNeeded();
      await day.click({ button: "right" });
      const sheet = detail(page);
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole("button", { name: "Schließen", exact: true })).toBeFocused();
      await question(sheet).click();
      // The help opens over the sheet.
      await expect(topicTitle(page)).toBeFocused();
      await expect(page.locator("dialog[open]")).toHaveCount(2);
      await page.keyboard.press("Escape");
      await expect(helpDialog(page)).toBeHidden();
      await expect(sheet).toBeVisible();
      await expect(question(sheet)).toBeFocused();
      // The key opens it too, and the focus goes back to the element that had it.
      await page.keyboard.press("?");
      await expect(topicTitle(page)).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(helpDialog(page)).toBeHidden();
      await expect(question(sheet)).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(day).toBeFocused();
      await expectNoLayerLeft(page, day);
      await expectNoPageProblems(page);
    });
  });

  test("day detail: the inline ? of the gallery returns to the ?", async ({ page }) => {
    await openGallery(page, { section: "day-detail", locale: "de", mode: "light" });
    await expect(page.getByRole("region")).toHaveCount(40);
    const first = page.getByRole("region").first();
    await question(first).click();
    await expect(topicTitle(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(question(first)).toBeFocused();
    await expect(page.getByRole("button", { name: /^Hilfe zu „Details für .+“$/ })).toHaveCount(40);
    await expectNoPageProblems(page);
  });
});
