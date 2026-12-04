// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Editing a rule set (docs/dev/en/reference/rule-sets.md, "The rule set on screen"; docs/dev/en/reference/file-operations.md,
// "Editing a rule set"). Flow B end to end: examples/rules/beispiel-gmbh.regeln.json opened through the picker,
// "Regelwerk bearbeiten", a day's detail, an iCal source in the Kalenderquellen dialog's rule set mode, the smallest
// leave unit in "Regelwerkseinstellungen", and Save through the handle; then the example plan, made from revision 1,
// updated from the written text. A rule set without a state, "Kein Bundesland" over a stored state, every leave input
// path (docs/dev/en/reference/calendar-interaction.md, "A rule set on screen"), the preview year, the prompts before
// Close and New, "Ohne diese Teile bearbeiten", the keyboard, the compact layout, touch, and axe. The clock is fixed at
// 21 November 2026, so the preview year starts at 2027.
import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import beispiel from "../examples/rules/beispiel-gmbh.regeln.json" with { type: "json" };
import oeffentlicherDienst from "../examples/rules/oeffentlicher-dienst.regeln.json" with { type: "json" };
import {
  afterDoublePress,
  axeViolations,
  expectNoPageProblems,
  hintLive,
  jsonFile,
  openApp,
  openExampleFromStart,
  openThroughInput,
  stubFilePicker,
  stubSavePicker,
  useFileInput,
  writes,
} from "./helpers.ts";

test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width: 1280, height: 800 } });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-21T12:00:00"));
});

const EXAMPLE_NAME = "Beispiel GmbH (ohne Tarifvertrag, Stand 2026)";
const RULE_SET_TEXT = JSON.stringify(beispiel);
const RULE_SET = jsonFile("beispiel-gmbh.regeln.json", RULE_SET_TEXT);
const NO_STATE = jsonFile("oeffentlicher-dienst.regeln.json", JSON.stringify(oeffentlicherDienst));
/** The example rule set with its first rule citing a reference the contract lacks: one Error (`unknownReference`). */
const BROKEN_TEXT = JSON.stringify({
  ...beispiel,
  contract: { ...beispiel.contract, rules: beispiel.contract.rules.map((rule, index) => (index === 0 ? { ...rule, references: ["missing"] } : rule)) },
});

const NO_LEAVE = "Ein Regelwerk hat keinen Urlaub. Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist.";
const IDLE = "Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist.";
const NO_STATE_NOTE = "Ohne Bundesland zeigt der Kalender nur die bundesweiten Feiertage; ein neuer Plan fragt nach dem Bundesland.";

/** The written rule set as the tests read it. */
interface Written {
  kind: string;
  id: string;
  revision: number;
  contract: { minUnit: string; region: { country: string; state?: string; options?: object }; rules: unknown[] };
  sources: { id: string; name: unknown; type: string }[];
  plan?: unknown;
}

const button = (scope: Page | Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });
const openDialog = (page: Page): Locator => page.getByRole("dialog", { name: /öffnen$/ });
const title = (page: Page): Locator => page.getByRole("heading", { level: 1 });
const status = (page: Page): Locator => page.getByTestId("file-status");
const hintLine = (page: Page): Locator => page.getByTestId("hint-line");
const panel = (page: Page): Locator => page.getByRole("complementary", { name: "Regelwerk" });
const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);
const undo = (page: Page): Locator => page.getByRole("button", { name: "Rückgängig", exact: true });
const settings = (page: Page): Locator => page.getByRole("dialog", { name: "Regelwerkseinstellungen" });
const sources = (page: Page): Locator => page.getByRole("dialog", { name: "Kalenderquellen" });
/** The day detail, a popover beside the day or a sheet. */
const detail = (page: Page): Locator => page.locator("[popover]:popover-open, dialog[open]").filter({ hasText: /\d{4}/ }).first();

/** The open dialog on `file` (through the page's file input) and "Regelwerk bearbeiten"; waits for the rule set. */
async function editThroughInput(page: Page, file: ReturnType<typeof jsonFile> = RULE_SET): Promise<void> {
  await openThroughInput(page, file);
  await button(openDialog(page), "Regelwerk bearbeiten").click();
  await expect(page.getByText(/^Regelwerk, Revision \d+$/)).toBeVisible();
}

/** The app with the example rule set on screen, opened through the file input. */
async function openRuleSet(page: Page, file: ReturnType<typeof jsonFile> = RULE_SET): Promise<void> {
  await useFileInput(page);
  await openApp(page);
  await editThroughInput(page, file);
}

/** "Regelwerk" → `entry` on the wide toolbar. */
async function ruleSetMenu(page: Page, entry: string): Promise<void> {
  await button(page.getByRole("toolbar"), "Regelwerk").click();
  await button(page.getByRole("dialog", { name: "Regelwerksbefehle" }), entry).click();
}

/** "Regelwerk" → "Regelwerkseinstellungen…", with the focus on the dialog's title. */
async function openSettings(page: Page): Promise<void> {
  await ruleSetMenu(page, "Regelwerkseinstellungen…");
  await expect(settings(page).getByRole("heading", { level: 2, name: "Regelwerkseinstellungen" })).toBeFocused();
  await expect(settings(page).getByRole("combobox", { name: "Bundesland" })).toBeVisible();
}

/** Records each text of the hint line's live region from now on, raw, each once in a row. */
async function recordHints(page: Page): Promise<void> {
  await hintLive(page).evaluate((element) => {
    const texts: string[] = [];
    Object.assign(window, { hints: texts });
    new MutationObserver(() => {
      if (texts.at(-1) !== element.textContent) texts.push(element.textContent);
    }).observe(element, { childList: true, characterData: true, subtree: true });
  });
}

/**
 * How often the live region said that a rule set has no leave since `recordHints`. A repeated report is told apart
 * by the no-break space the hint line adds to every second one, so a screen reader hears it again.
 */
async function noLeaveCount(page: Page): Promise<number> {
  const texts = await page.evaluate(() => (window as unknown as { hints: string[] }).hints);
  return texts.filter((text) => text.trim() === NO_LEAVE).length;
}

async function centre(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("The element has no box");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Expects that no day from 14 to 18 June 2027 shows leave, the undo is off and nothing is unsaved. */
async function expectNoLeave(page: Page): Promise<void> {
  for (const day of [14, 15, 16, 17, 18]) await expect(cell(page, 6, day)).toHaveAttribute("aria-label", /, kein Urlaub$/);
  await expect(undo(page)).toBeDisabled();
  await expect(status(page)).toHaveText("beispiel-gmbh.regeln.json");
}

test.describe("Flow B", () => {
  test("open, a day's detail, an iCal source, the smallest leave unit, Save through the handle; the example updated from it", async ({ page }) => {
    await stubFilePicker(page, { name: "beispiel-gmbh.regeln.json", text: RULE_SET_TEXT });
    // Save writes through the open's handle: the save picker is in place, and Save never asks it.
    await stubSavePicker(page, { name: "elsewhere.regeln.json" });
    await openApp(page);
    await button(page, "Datei öffnen").click();
    await button(openDialog(page), "Regelwerk bearbeiten").click();
    await expect(title(page)).toHaveText(EXAMPLE_NAME);
    await expect(page.getByText("Regelwerk, Revision 1", { exact: true })).toBeVisible();
    await expect(panel(page)).toContainText(
      "Ein Regelwerk hat keinen Zeitraum, kein Kontingent und keinen Urlaub. Der Kalender zeigt, wie viel an jedem Tag des Jahres 2027 zu arbeiten ist.",
    );
    await expect(page).toHaveTitle("beispiel-gmbh.regeln.json (Regelwerk) – restlos");

    // A day's detail: the required work and its reasons, nothing of leave.
    await cell(page, 12, 28).click();
    await expect(detail(page)).toContainText("Dienstag, 28. Dezember 2027");
    await expect(detail(page)).toContainText("Soll");
    await expect(detail(page)).toContainText("Betriebsruhe 27. bis 30. Dezember (Pflichturlaub): 1 Tag");
    for (const absent of ["Kostet", "Restarbeitszeit", "Probleme", "Kein Urlaub", "Außerhalb des Planzeitraums"]) {
      await expect(detail(page)).not.toContainText(absent);
    }
    await expect(detail(page).getByRole("group", { name: "Urlaub an diesem Tag" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(detail(page)).toHaveCount(0);

    // Kalenderquellen in the rule set mode: no other plan's leave, no "Freizeit nötig".
    await afterDoublePress(page);
    await ruleSetMenu(page, "Kalenderquellen…");
    await expect(sources(page).getByRole("heading", { level: 2, name: "Kalenderquellen" })).toBeFocused();
    await expect(button(sources(page), "Urlaub aus anderem Plan…")).toHaveCount(0);
    const chooser = page.waitForEvent("filechooser");
    await button(sources(page), "Aus iCal-Datei…").click();
    await (await chooser).setFiles("e2e/fixtures/kmk.ics");
    await expect(sources(page).getByRole("heading", { level: 3, name: "Termine aus „kmk.ics“" })).toBeFocused();
    const meanings = sources(page).getByRole("group", { name: "Was bedeuten diese Termine?" }).getByRole("radio");
    await expect(meanings).toHaveCount(4);
    await expect(sources(page).getByRole("radio", { name: /^Freizeit nötig/ })).toHaveCount(0);
    await sources(page).getByRole("radio", { name: /^Nur anzeigen/ }).check();
    await button(sources(page), "Hinzufügen").click();
    await expect(sources(page).getByRole("checkbox", { name: "Ferien Bayern 2026/2027", exact: true })).toBeFocused();
    await button(sources(page), "Schließen").click();
    await expect(sources(page)).toBeHidden();
    await expect(page.getByRole("list", { name: "Legende" })).toContainText("Ferien Bayern 2026/2027");

    // Regelwerkseinstellungen: whole days only.
    await openSettings(page);
    await settings(page).getByRole("radio", { name: /^Nur ganze Tage/ }).check();
    await button(settings(page), "Übernehmen").click();
    await expect(settings(page)).toBeHidden();
    await expect(hintLine(page)).toContainText("Regelwerkseinstellungen geändert.");
    await expect(status(page)).toHaveText("beispiel-gmbh.regeln.json – ungespeicherte Änderungen");
    await expect(page).toHaveTitle("• beispiel-gmbh.regeln.json (Regelwerk) – restlos");

    // Save through the handle the open kept.
    await button(page, "Speichern").click();
    await expect.poll(() => writes(page)).toHaveLength(1);
    const [entry] = await writes(page);
    expect(entry?.name).toBe("beispiel-gmbh.regeln.json");
    const saved = JSON.parse(entry?.text ?? "") as Written;
    expect(saved.kind).toBe("ruleSet");
    expect(saved.id).toBe(beispiel.id);
    expect(saved.revision).toBe(2);
    expect(saved.plan).toBeUndefined();
    expect(saved.contract.minUnit).toBe("1");
    expect(saved.sources.map((source) => source.name)).toEqual(["Ferien Bayern 2026/2027"]);
    expect(saved.contract.rules).toHaveLength(beispiel.contract.rules.length);
    await expect(hintLive(page)).toHaveText("Als Revision 2 gespeichert.");
    await expect(page.getByText("Regelwerk, Revision 2", { exact: true })).toBeVisible();
    await expect(page).toHaveTitle("beispiel-gmbh.regeln.json (Regelwerk) – restlos");
    expect(await page.evaluate(() => window.__savePickerCalls)).toEqual([]);
    await expectNoPageProblems(page);

    // Flow C: the example plan, made from revision 1, takes the written text.
    const plan = await page.context().newPage();
    await useFileInput(plan);
    await openApp(plan);
    await openExampleFromStart(plan);
    await button(plan, "Plan").click();
    const picker = plan.waitForEvent("filechooser");
    await button(plan.getByRole("dialog", { name: "Planbefehle" }), "Regeln aus Regelwerk aktualisieren…").click();
    await (await picker).setFiles(jsonFile("beispiel-gmbh.regeln.json", entry?.text ?? ""));
    const update = plan.getByRole("dialog", { name: "Regeln aktualisieren", exact: true });
    await expect(update.getByRole("heading", { level: 2, name: "Regeln aktualisieren" })).toBeFocused();
    await expect(update).toHaveAccessibleDescription(`„${EXAMPLE_NAME}“, Revision 2. Dein Plan stammt aus Revision 1.`);
    await expect(update.getByRole("checkbox", { name: "Ferien Bayern 2026/2027 – nicht in deinem Plan", exact: true })).toBeChecked();
    await expect(update.getByRole("checkbox", { name: "Kleinste Urlaubseinheit – anders als in deinem Plan", exact: true })).toBeChecked();
    await button(update, "Aktualisieren").click();
    await expect(update).toBeHidden();
    await expect(hintLive(plan)).toContainText("Regeln aktualisiert: 2 Änderungen übernommen.");
    await expect(plan.getByRole("list", { name: "Legende" })).toContainText("Ferien Bayern 2026/2027");
    await expectNoPageProblems(plan);
  });
});

test.describe("the state", () => {
  test("a rule set without a state: the nationwide sentence, and Kein Bundesland in the settings", async ({ page }) => {
    await openRuleSet(page, NO_STATE);
    await expect(panel(page)).toContainText(NO_STATE_NOTE);
    await openSettings(page);
    const state = settings(page).getByRole("combobox", { name: "Bundesland" });
    await expect(state.locator("option:checked")).toHaveText("Kein Bundesland");
    await expect(state).toHaveAccessibleDescription(/Ohne Bundesland gelten nur die bundesweiten Feiertage\./);
    await expect(settings(page).getByRole("group", { name: "Zeitraum", exact: true })).toHaveCount(0);
    await expect(settings(page).getByRole("textbox", { name: "Kontingent in Tagen" })).toHaveCount(0);
    // The "?" opens Planeinstellungen at its section on a rule set.
    await button(settings(page), "Hilfe zu „Regelwerkseinstellungen“").click();
    const help = page.getByRole("dialog", { name: "Hilfe", exact: true });
    await expect(help.getByRole("heading", { name: "Ein Regelwerk", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(help).toBeHidden();
    await expect(settings(page)).toBeVisible();
    await expectNoPageProblems(page);
  });

  test("Kein Bundesland over a stored state, then Save: the written rule set has no state", async ({ page }) => {
    await stubFilePicker(page, { name: "beispiel-gmbh.regeln.json", text: RULE_SET_TEXT });
    await openApp(page);
    await button(page, "Datei öffnen").click();
    await button(openDialog(page), "Regelwerk bearbeiten").click();
    await expect(panel(page)).not.toContainText(NO_STATE_NOTE);
    await openSettings(page);
    await settings(page).getByRole("combobox", { name: "Bundesland" }).selectOption({ label: "Kein Bundesland" });
    await button(settings(page), "Übernehmen").click();
    await expect(settings(page)).toBeHidden();
    await expect(panel(page)).toContainText(NO_STATE_NOTE);
    await button(page, "Speichern").click();
    await expect.poll(() => writes(page)).toHaveLength(1);
    const saved = JSON.parse((await writes(page))[0]?.text ?? "") as Written;
    expect(saved.contract.region).toEqual({ country: "DE" });
    expect(saved.revision).toBe(beispiel.revision + 1);
    await expectNoPageProblems(page);
  });
});

test.describe("no leave reaches a rule set", () => {
  test("a click opens the detail; a drag, a Shift-click and a week button say there is no leave", async ({ page }) => {
    await openRuleSet(page);
    await expect(hintLine(page)).toHaveText(IDLE);
    await expect(button(page, "Auswählen")).toHaveCount(0);
    await recordHints(page);

    await cell(page, 6, 14).click();
    await expect(detail(page)).toContainText("Montag, 14. Juni 2027");
    await page.keyboard.press("Escape");
    await expect(detail(page)).toHaveCount(0);
    await afterDoublePress(page);

    // A drag from Monday 14 to Friday 18 June draws no preview and books nothing.
    await cell(page, 6, 14).scrollIntoViewIfNeeded();
    const start = await centre(cell(page, 6, 14));
    const end = await centre(cell(page, 6, 18));
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 12 });
    await expect(hintLine(page)).not.toContainText("Arbeitstage");
    await page.mouse.up();
    await expect.poll(() => noLeaveCount(page)).toBe(1);
    await expect(detail(page)).toHaveCount(0);
    await afterDoublePress(page);

    await cell(page, 6, 21).click({ modifiers: ["Shift"] });
    await expect.poll(() => noLeaveCount(page)).toBe(2);
    await expect(detail(page)).toHaveCount(0);
    await afterDoublePress(page);

    await button(page, "Kalenderwoche 24").click();
    await expect.poll(() => noLeaveCount(page)).toBe(3);
    await expectNoLeave(page);
    for (const day of [21, 22]) await expect(cell(page, 6, day)).toHaveAttribute("aria-label", /, kein Urlaub$/);
    await expectNoPageProblems(page);
  });

  test("Enter and Space open the detail; H, Delete and Backspace say there is no leave; Shift+arrows move without a range", async ({ page }) => {
    await openRuleSet(page);
    await recordHints(page);
    const day = cell(page, 6, 14);
    await day.focus();
    for (const key of ["Enter", " "]) {
      await page.keyboard.press(key);
      await expect(detail(page)).toContainText("Montag, 14. Juni 2027");
      await page.keyboard.press("Escape");
      await expect(detail(page)).toHaveCount(0);
      await expect(day).toBeFocused();
    }
    expect(await noLeaveCount(page)).toBe(0);
    let count = 0;
    for (const key of ["h", "Delete", "Backspace"]) {
      await page.keyboard.press(key);
      await expect.poll(() => noLeaveCount(page), key).toBe(++count);
    }
    await page.keyboard.press("Shift+ArrowRight");
    await expect(cell(page, 6, 15)).toBeFocused();
    await expect.poll(() => noLeaveCount(page)).toBe(++count);
    await page.keyboard.press("Shift+ArrowRight");
    await expect(cell(page, 6, 16)).toBeFocused();
    await expect.poll(() => noLeaveCount(page)).toBe(count + 1);
    await expect(page.locator('[role=gridcell][aria-selected="true"]')).toHaveCount(0);
    await expect(detail(page)).toHaveCount(0);
    await expectNoLeave(page);
    await expectNoPageProblems(page);
  });

  test.describe("on a touch screen", () => {
    test.skip(({ browserName }) => browserName !== "chromium", "Touch is emulated in Chromium only.");
    test.use({ viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true });

    test("a tap opens the detail as a sheet, and Auswählen, which starts the selection bar, doesn't show", async ({ page }) => {
      await openRuleSet(page);
      await expect(button(page, "Auswählen")).toHaveCount(0);
      const day = cell(page, 6, 14);
      await day.evaluate((element) => element.scrollIntoView({ block: "center", inline: "center" }));
      const point = await centre(day);
      await page.touchscreen.tap(point.x, point.y);
      const sheet = page.getByRole("dialog", { name: /14\. Juni 2027/ });
      await expect(sheet).toBeVisible();
      await expect(sheet).not.toContainText("Kostet");
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(button(page, "Auswählen")).toHaveCount(0);
      await expectNoLeave(page);
      await expectNoPageProblems(page);
    });
  });
});

test.describe("the preview year", () => {
  test("a change adds no undo step and no change mark, also after a change of the rule set", async ({ page }) => {
    await openRuleSet(page);
    const year = page.getByRole("combobox", { name: "Vorschaujahr" });
    await year.selectOption("2029");
    await expect(panel(page)).toContainText("an jedem Tag des Jahres 2029");
    await expect(cell(page, 6, 14)).toHaveCount(0);
    await expect(page.locator(`[data-day="${String(dayFromYmd(2029, 6, 14))}"]`)).toHaveCount(1);
    // The calendar keeps its Tab stop: Tab from the select reaches a day of 2029.
    await year.focus();
    const focusedCell = page.locator('[role="gridcell"]:focus');
    for (let presses = 0; presses < 30 && (await focusedCell.count()) === 0; presses++) await page.keyboard.press("Tab");
    const focused = Number(await focusedCell.getAttribute("data-day"));
    expect(focused).toBeGreaterThanOrEqual(dayFromYmd(2029, 1, 1));
    expect(focused).toBeLessThanOrEqual(dayFromYmd(2029, 12, 31));
    await expect(undo(page)).toBeDisabled();
    await expect(status(page)).toHaveText("beispiel-gmbh.regeln.json");
    await expect(page).toHaveTitle("beispiel-gmbh.regeln.json (Regelwerk) – restlos");

    await openSettings(page);
    await settings(page).getByRole("radio", { name: /^Nur ganze Tage/ }).check();
    await button(settings(page), "Übernehmen").click();
    await expect(settings(page)).toBeHidden();
    // A second choice: the select shows it too, not the year it showed before.
    await year.selectOption("2026");
    await expect(panel(page)).toContainText("an jedem Tag des Jahres 2026");
    await expect(year).toHaveValue("2026");
    // Undo takes back the settings, not the year.
    await undo(page).click();
    await expect(hintLine(page)).toContainText("Rückgängig: Regelwerkseinstellungen");
    await expect(year).toHaveValue("2026");
    await expect(undo(page)).toBeDisabled();
    await expect(page).toHaveTitle("beispiel-gmbh.regeln.json (Regelwerk) – restlos");
    await expectNoPageProblems(page);
  });
});

test.describe("Ctrl+P", () => {
  test("the sheet of the view is headed with the rule set's name and the preview year", async ({ page }) => {
    await openRuleSet(page);
    await page.getByRole("combobox", { name: "Vorschaujahr" }).selectOption("2029");
    await expect(panel(page)).toContainText("an jedem Tag des Jahres 2029");
    await page.evaluate(() => void window.dispatchEvent(new Event("beforeprint")));
    const heading = `Regelwerk „${EXAMPLE_NAME}“ – 2029`;
    await expect(page.locator("body > section.print-root [data-sheet] h1")).toHaveText(heading);
    await expect(page).toHaveTitle(`${heading} – beispiel-gmbh.regeln.json (Regelwerk) – restlos`);
    await page.evaluate(() => void window.dispatchEvent(new Event("afterprint")));
    await expect(page.locator("body > section.print-root [data-sheet]")).toHaveCount(0);
  });
});

test.describe("unsaved changes", () => {
  /** The rule set on screen with a changed smallest leave unit. */
  async function changedRuleSet(page: Page): Promise<void> {
    await openRuleSet(page);
    await openSettings(page);
    await settings(page).getByRole("radio", { name: /^Nur ganze Tage/ }).check();
    await button(settings(page), "Übernehmen").click();
    await expect(status(page)).toHaveText("beispiel-gmbh.regeln.json – ungespeicherte Änderungen");
  }

  const prompt = (page: Page): Locator => page.getByRole("dialog", { name: "Ungespeicherte Änderungen" });

  test("Close asks first with the rule set's text; Abbrechen keeps it, Nicht speichern closes", async ({ page }) => {
    await changedRuleSet(page);
    const file = button(page, "Datei");
    await file.click();
    await button(page.getByRole("dialog", { name: "Dateibefehle und Einstellungen" }), "Datei schließen").click();
    await expect(prompt(page)).toContainText("Dieses Regelwerk hat ungespeicherte Änderungen. Wenn du es schließt, gehen sie verloren.");
    await button(prompt(page), "Abbrechen").click();
    await expect(prompt(page)).toBeHidden();
    await expect(title(page)).toHaveText(EXAMPLE_NAME);
    await expect(file).toBeFocused();

    await file.click();
    await button(page.getByRole("dialog", { name: "Dateibefehle und Einstellungen" }), "Datei schließen").click();
    await button(prompt(page), "Nicht speichern").click();
    await expect(title(page)).toHaveText("restlos");
    await expectNoPageProblems(page);
  });

  test("New asks first, and its ways-in page names the rule set's unsaved changes, without Plan für den nächsten Zeitraum", async ({ page }) => {
    await changedRuleSet(page);
    await button(page, "Datei").click();
    await button(page.getByRole("dialog", { name: "Dateibefehle und Einstellungen" }), "Neuer Plan…").click();
    await expect(prompt(page)).toContainText("Dieses Regelwerk hat ungespeicherte Änderungen. Wenn du einen neuen Plan anlegst, gehen sie verloren.");
    await button(prompt(page), "Nicht speichern").click();
    const ways = page.getByRole("dialog", { name: "Neuer Plan" });
    await expect(ways.getByRole("heading", { name: "Wie willst du anfangen?" })).toBeVisible();
    await expect(ways.getByRole("note")).toContainText(
      "Dieses Regelwerk hat ungespeicherte Änderungen. Speichere es zuerst, wenn du sie behalten willst; der neue Plan ersetzt es auf dem Bildschirm.",
    );
    await expect(ways.getByRole("button", { name: /Plan für den nächsten Zeitraum/ })).toHaveCount(0);
    await expect(ways.getByRole("button", { name: /Aus Regelwerk-Datei…/ })).toBeVisible();
    await expectNoPageProblems(page);
  });
});

test.describe("Ohne diese Teile bearbeiten", () => {
  test("a broken rule set keeps no handle: it counts as changed, and Save asks the save picker", async ({ page }) => {
    await stubFilePicker(page, { name: "kaputt.regeln.json", text: BROKEN_TEXT });
    await stubSavePicker(page, { name: "kaputt.rev2.regeln.json" });
    await openApp(page);
    await button(page, "Datei öffnen").click();
    await expect(openDialog(page).getByRole("heading", { name: "Fehler (1)" })).toBeVisible();
    await button(openDialog(page), "Ohne diese Teile bearbeiten").click();
    await expect(page.getByText("Regelwerk, Revision 1", { exact: true })).toBeVisible();
    await expect(status(page)).toHaveText("kaputt.regeln.json – ungespeicherte Änderungen");
    await button(page, "Speichern").click();
    await expect.poll(() => writes(page)).toHaveLength(1);
    expect(await page.evaluate(() => window.__savePickerCalls)).toMatchObject([{ suggestedName: "kaputt.rev2.regeln.json" }]);
    const [entry] = await writes(page);
    expect(entry?.name).toBe("kaputt.rev2.regeln.json");
    const saved = JSON.parse(entry?.text ?? "") as Written;
    expect(saved.kind).toBe("ruleSet");
    expect(saved.revision).toBe(2);
    // The part with the Error is the reference the first rule cites, which the reader drops.
    expect(saved.contract.rules).toHaveLength(beispiel.contract.rules.length);
    expect(saved.contract.rules[0]).toMatchObject({ id: "christmas-eve", references: [] });
    await expect(hintLive(page)).toHaveText("Als Revision 2 gespeichert.");
    await expectNoPageProblems(page);
  });
});

test.describe("the keyboard", () => {
  test("Tab reaches the open dialog's Regelwerk bearbeiten, and the menu Regelwerk opens its dialogs by keys", async ({ page }) => {
    await useFileInput(page);
    await openApp(page);
    await openThroughInput(page, RULE_SET);
    const edit = button(openDialog(page), "Regelwerk bearbeiten");
    await expect(button(openDialog(page), "Plan damit anlegen")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(edit).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(openDialog(page)).toBeHidden();
    await expect(title(page)).toHaveText(EXAMPLE_NAME);

    const menuButton = button(page.getByRole("toolbar"), "Regelwerk");
    for (const entry of ["Regelwerkseinstellungen…", "Kalenderquellen…", "Vorlagen…"]) {
      await menuButton.focus();
      await page.keyboard.press("Enter");
      const menu = page.getByRole("dialog", { name: "Regelwerksbefehle" });
      await expect(menu).toBeVisible();
      const item = button(menu, entry);
      let presses = 0;
      while (!(await item.evaluate((element) => element === document.activeElement))) {
        expect(presses++, `Tab presses to ${entry}`).toBeLessThan(6);
        await page.keyboard.press("Tab");
      }
      await page.keyboard.press("Enter");
      const opened = page.getByRole("dialog", { name: entry.replace("…", ""), exact: true });
      await expect(opened.getByRole("heading", { level: 2 })).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(opened).toBeHidden();
      await expect(menuButton).toBeFocused();
    }
    await expectNoPageProblems(page);
  });
});

test.describe("at 375 px", () => {
  test.use({ viewport: { width: 375, height: 700 } });

  test("the compact bar's one line opens the sheet with the panel, and Mehr holds the rule set's entries", async ({ page }) => {
    await openRuleSet(page);
    await expect(page.getByText("Regelwerk – ohne Urlaub und Kontingent", { exact: true })).toBeVisible();
    await expect(page.getByRole("meter")).toHaveCount(0);
    await button(page, "Details").click();
    const sheet = page.getByRole("dialog", { name: "Regelwerk" });
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("Der Kalender zeigt, wie viel an jedem Tag des Jahres 2027 zu arbeiten ist.");
    await expect(sheet.getByRole("button", { name: /Kalenderquelle/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();

    const more = button(page, "Mehr");
    await more.click();
    const menu = page.getByRole("dialog", { name: "Weitere Optionen" });
    const entries = await menu.getByRole("button").allInnerTexts();
    for (const name of ["Neuer Plan…", "Öffnen", "Speichern unter", "Datei schließen", "Regelwerkseinstellungen…", "Kalenderquellen…", "Vorlagen…", "Hilfe", "Einstellungen…"]) {
      expect(entries.map((text) => text.trim()), name).toContain(name);
    }
    for (const name of ["Planeinstellungen…", "Drucken…", "Als Regelwerk speichern…", "Regeln aus Regelwerk aktualisieren…", "Als Kalenderdatei exportieren…"]) {
      await expect(button(menu, name)).toHaveCount(0);
    }
    await button(menu, "Regelwerkseinstellungen…").click();
    await expect(settings(page).getByRole("heading", { level: 2, name: "Regelwerkseinstellungen" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(more).toBeFocused();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expectNoPageProblems(page);
  });
});

/** The built-in overview's text, which loads as an own template. */
const TEMPLATE = readFileSync("templates/typst/overview.typ");

test.describe("axe", () => {
  test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");

  for (const width of [320, 1280]) {
    for (const colorScheme of ["light", "dark"] as const) {
      test.describe(`${String(width)} px, ${colorScheme}`, () => {
        // axe is injected as a script, which the app's CSP would block.
        test.use({ bypassCSP: true, colorScheme, viewport: { width, height: 800 } });

        /** `entry` from the menu Regelwerk, or from Mehr below 400 px. */
        const menuEntry = async (page: Page, entry: string): Promise<void> => {
          if (width >= 400) {
            await ruleSetMenu(page, entry);
            return;
          }
          await button(page, "Mehr").click();
          await button(page.getByRole("dialog", { name: "Weitere Optionen" }), entry).click();
        };

        test("the rule set screen, Regelwerkseinstellungen and Vorlagen find nothing", async ({ page }) => {
          await openRuleSet(page);
          await expect(hintLine(page)).toHaveText(IDLE);
          expect(await axeViolations(page)).toEqual([]);

          await menuEntry(page, "Regelwerkseinstellungen…");
          await expect(settings(page).getByRole("heading", { level: 2, name: "Regelwerkseinstellungen" })).toBeFocused();
          expect(await axeViolations(page)).toEqual([]);
          await button(settings(page), "Abbrechen").click();
          await expect(settings(page)).toBeHidden();

          await afterDoublePress(page);
          await menuEntry(page, "Vorlagen…");
          const templates = page.getByRole("dialog", { name: "Vorlagen", exact: true });
          await expect(templates.getByRole("heading", { level: 2, name: "Vorlagen" })).toBeFocused();
          expect(await axeViolations(page)).toEqual([]);
          // A click within half a second near the menu's entry would be the second press of a double one.
          await afterDoublePress(page);
          const chooser = page.waitForEvent("filechooser");
          await button(templates, "Vorlage laden…").click();
          await (await chooser).setFiles({ name: "my-overview.typ", mimeType: "text/plain", buffer: TEMPLATE });
          await expect(templates.getByRole("status")).toHaveText(/^„Leave overview“ geladen\./);
          expect(await axeViolations(page)).toEqual([]);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          expect(overflow).toBeLessThanOrEqual(0);
          await expectNoPageProblems(page);
        });
      });
    }
  }
});
