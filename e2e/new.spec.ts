// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The New dialog (docs/dev/en/reference/new-plan.md): its frame, its ways-in page with the note over unsaved changes,
// and Empty's three steps, "Wo arbeitest du?", "Deine Arbeitszeit" and "Zeitraum und Kontingent"; the focus on the
// step heading, Enter as Next, the checks of each step, the kept answers, the language switch, drops on the allowance
// field (docs/dev/en/reference/file-operations.md, "Drop"), a failed start, and Create with its busy state and its
// failure. The clock is fixed at 21 November 2026, so
// the period starts in 2027.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import {
  axeViolations,
  editedPlan,
  exampleText,
  expectNoPageProblems,
  jsonFile,
  openApp,
  openExampleFromStart,
  openThroughInput,
  recorded,
  recordTexts,
  stubFilePicker,
  stubSavePicker,
  useDownload,
  useFileInput,
  writes,
} from "./helpers.ts";

test.use({ locale: "de-DE" });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-21T12:00:00"));
});

const dialog = (page: Page): Locator => page.getByRole("dialog", { name: /^(Neuer Plan|New plan)$/ });
const stateSelect = (page: Page): Locator => dialog(page).getByRole("combobox", { name: /^(Bundesland|State)$/ });

/**
 * Opens the app and the New dialog from the start screen's button, chooses "Leerer Plan" on the ways-in page and
 * waits for the fields of step 1.
 */
async function openNew(page: Page): Promise<void> {
  await openApp(page);
  await page.getByRole("button", { name: "Neuer Plan" }).click();
  await chooseEmpty(page);
}

/** On the ways-in page: "Leerer Plan", then the fields of step 1, with the focus on its heading. */
async function chooseEmpty(page: Page): Promise<void> {
  await expect(waysHeading(page)).toBeFocused();
  await emptyWay(page).click();
  await expect(heading(page, 1)).toBeFocused();
  await expect(stateSelect(page)).toBeVisible();
}

const heading = (page: Page, number: number): Locator =>
  dialog(page).getByRole("heading", { name: new RegExp(`^(Schritt ${String(number)} von 3|Step ${String(number)} of 3): `) });
const next = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Weiter|Continue)$/ });
const create = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Plan anlegen|Create plan)$/ });
const back = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Zurück|Back)$/ });
const weekday = (page: Page, name: string): Locator => dialog(page).getByRole("group", { name, exact: true });
const allowance = (page: Page): Locator => dialog(page).getByRole("textbox", { name: /^(Kontingent in Tagen|Allowance in days)$/ });
const eves = (page: Page): Locator => dialog(page).getByRole("checkbox", { name: /^(Am 24\. und 31\. Dezember|On 24 and 31 December)/ });
const period = (page: Page): Locator => dialog(page).getByRole("group", { name: /^(Zeitraum|Period)$/ });
const yearSelect = (page: Page): Locator => dialog(page).getByRole("combobox", { name: /^(Jahr|Year)$/ });
const firstMonth = (page: Page): Locator => dialog(page).getByRole("group", { name: /^(Erster Monat|First month)$/ });
const lastMonth = (page: Page): Locator => dialog(page).getByRole("group", { name: /^(Letzter Monat|Last month)$/ });
const summary = (page: Page): Locator => dialog(page).getByRole("region", { name: /^(Deine Angaben|Your answers)$/ });
const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);

/** Step 1 with Bavaria and its Assumption Day, then on to step 2. */
async function placeInBavaria(page: Page): Promise<void> {
  await stateSelect(page).selectOption("BY");
  await dialog(page).getByRole("checkbox", { name: /^Mariä Himmelfahrt/ }).check();
  await next(page).click();
  await expect(heading(page, 2)).toBeFocused();
}

/** Opens New and goes to step 3 with Berlin and the presets of step 2. */
async function toPeriodStep(page: Page): Promise<void> {
  await openNew(page);
  await stateSelect(page).selectOption("BE");
  await next(page).click();
  await expect(heading(page, 2)).toBeFocused();
  await next(page).click();
  await expect(heading(page, 3)).toBeFocused();
}

/** Fails the worker's `create` request (sent as an `undo`, which fails without a plan) once `release` is called; until then it waits. */
async function holdCreate(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // Kept unbound on purpose: it is called with each worker as `this` below.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const send = Worker.prototype.postMessage;
    const state = window as unknown as { holdCreate: boolean; release?: () => void };
    state.holdCreate = true;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: unknown[]) {
      const request = message as { type?: string } | null;
      if (request?.type === "create" && state.holdCreate) {
        state.release = () => send.call(this, { ...request, type: "undo" }, ...(rest as [StructuredSerializeOptions]));
        return;
      }
      send.call(this, message, ...(rest as [StructuredSerializeOptions]));
    };
  });
}

/** Creates a plan for Berlin with an allowance of 30 days, by clicks, and waits for the main screen. */
async function createBerlin(page: Page): Promise<void> {
  await toPeriodStep(page);
  await allowance(page).fill("30");
  await create(page).click();
  await expect(dialog(page)).toBeHidden();
}

const firstSaveNote = (page: Page): Locator => page.getByRole("note").filter({ hasText: "Dieser Plan ist noch nicht gespeichert." });
const saveFromNote = (page: Page): Locator => firstSaveNote(page).getByRole("button", { name: "Speichern…", exact: true });
const hintLine = (page: Page): Locator => page.getByTestId("hint-line");
const RESTING = {
  pointer: "Klicke auf einen Tag, um Urlaub einzutragen. Mit Shift-Klick oder Ziehen trägst du mehrere Tage ein.",
  keyboard: "Mit Tab kommst du in den Kalender. Dort trägst du mit der Leertaste am markierten Tag Urlaub ein, mit Shift und den Pfeiltasten wählst du mehrere Tage aus.",
  touch: "Tippe auf einen Tag, um Urlaub einzutragen. Für mehrere Tage schalte „Auswählen“ ein.",
};

/** The box on the last step that opens Kalenderquellen after Create. */
const sourcesBox = (page: Page): Locator =>
  dialog(page).getByRole("checkbox", { name: /^(Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien|Then add calendar sources, for example school holidays)$/ });
const SOURCES_BOX_HINT =
  "Kalenderquellen zeigen Termine aus einer Datei im Kalender, etwa aus einer iCal-Datei (.ics). Das geht auch später über „Plan“ → „Kalenderquellen…“.";
const sourcesDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Kalenderquellen" });
const fromIcs = (page: Page): Locator => sourcesDialog(page).getByRole("button", { name: "Aus iCal-Datei…", exact: true });
/** The paragraph of the opening after a Create, right after the dialog's live line. */
const createdParagraph = (page: Page): Locator => sourcesDialog(page).locator('[role="status"] + p');
const CREATED = "Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist.";
const NO_SOURCES =
  "Noch keine Kalenderquellen. Schulferien gibt es als iCal-Datei (.ics), zum Beispiel bei der Kultusministerkonferenz für jedes Bundesland. Speichere die Datei und wähle sie hier. Du kannst das auch später über „Plan“ → „Kalenderquellen…“ tun.";

/** The ids in `locator`'s `aria-describedby`, in their order. */
async function describedIds(locator: Locator): Promise<string[]> {
  return ((await locator.getAttribute("aria-describedby")) ?? "").split(" ").filter((id) => id !== "");
}

/** Each element of `locator` has the accessible name at the same place in `names`, and there are as many. */
async function expectNames(locator: Locator, names: readonly (string | RegExp)[]): Promise<void> {
  await expect(locator).toHaveCount(names.length);
  for (const [index, name] of names.entries()) await expect(locator.nth(index)).toHaveAccessibleName(name);
}

/** The texts of a select's options but the placeholder. */
async function optionTexts(select: Locator): Promise<string[]> {
  return select.locator("option:not([disabled])").allTextContents();
}

const waysHeading = (page: Page): Locator => dialog(page).getByRole("heading", { name: /^(Wie willst du anfangen\?|How do you want to start\?)$/ });
const emptyWay = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Leerer Plan|Empty plan)$/ });
const ruleSetWay = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Aus Regelwerk-Datei…|From rule set file…)$/ });
const bundledWay = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Regelwerk von restlos|Rule set from restlos)$/ });
const nextWay = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Plan für den nächsten Zeitraum|Plan for the next period)$/ });
const ways = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Plan für den nächsten Zeitraum|Leerer Plan|Regelwerk von restlos|Aus Regelwerk-Datei…)$/ });
const unsavedNote = (page: Page): Locator => dialog(page).getByRole("note");
const EMPTY_HINT = "Du gibst Arbeitsort, Arbeitszeit, Zeitraum und Kontingent selbst an.";
const BUNDLED_HINT = "Regeln für einige Tarifverträge und Branchen, etwa den öffentlichen Dienst, Banken und das Baugewerbe, mit ihren Quellen.";
const RULE_SET_HINT = "Hat dein Arbeitgeber ein Regelwerk (.regeln.json), übernimmt der Plan dessen Regeln.";
const UNSAVED =
  "Dieser Plan hat ungespeicherte Änderungen. Speichere ihn zuerst, wenn du sie behalten willst; der neue Plan ersetzt ihn auf dem Bildschirm.";

/** Opens a plan file "Test AG", without changes. */
async function testPlan(page: Page): Promise<void> {
  await openApp(page);
  const text = editedPlan(await exampleText(page), (file) => (file.contract.name = "Test AG"));
  await openThroughInput(page, jsonFile("test.urlaub.json", text));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test AG");
}

/** "Neuer Plan…" from the File menu, and the ways-in page with the focus on its heading. */
async function newFromFileMenu(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Datei", exact: true }).click();
  await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
}

test.describe("the ways-in page", () => {
  test("New opens on it, with the focus on its heading, and without a plan it offers three ways", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await expect(waysHeading(page)).toBeFocused();
    // No step line above the question.
    await expect(waysHeading(page)).toHaveText("Wie willst du anfangen?");
    await expect(ways(page)).toHaveText([/^Leerer Plan/, /^Regelwerk von restlos/, /^Aus Regelwerk-Datei…/]);
    await expect(emptyWay(page)).toHaveAccessibleDescription(EMPTY_HINT);
    await expect(bundledWay(page)).toHaveAccessibleDescription(BUNDLED_HINT);
    await expect(ruleSetWay(page)).toHaveAccessibleDescription(RULE_SET_HINT);
    // The language switch above the heading; Cancel is the only action.
    // The first button is the title row's "?", an icon button without text.
    await expect(dialog(page).getByRole("button")).toHaveText(["", "DE", "EN", /^Leerer Plan/, /^Regelwerk von restlos/, /^Aus Regelwerk-Datei…/, "Abbrechen"]);
    const [language, title] = await Promise.all([
      dialog(page).getByRole("group", { name: "Sprache / Language", exact: true }).boundingBox(),
      waysHeading(page).boundingBox(),
    ]);
    expect(language!.y + language!.height).toBeLessThanOrEqual(title!.y + 1);
    // The heading is inside the legend of the page's form.
    expect(await waysHeading(page).evaluate((element) => element.closest("legend")?.closest("fieldset")?.closest("form") !== null)).toBe(true);
    await expect(unsavedNote(page)).toHaveCount(0);
    await dialog(page).getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Neuer Plan" })).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("with the example open, there is no next period", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await newFromFileMenu(page);
    await expect(waysHeading(page)).toBeFocused();
    await expect(ways(page)).toHaveText([/^Leerer Plan/, /^Regelwerk von restlos/, /^Aus Regelwerk-Datei…/]);
    await expect(nextWay(page)).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  test("with a plan file open, the next period comes first and names its contract", async ({ page }) => {
    await testPlan(page);
    await newFromFileMenu(page);
    await expect(waysHeading(page)).toBeFocused();
    await expect(ways(page)).toHaveText([/^Plan für den nächsten Zeitraum/, /^Leerer Plan/, /^Regelwerk von restlos/, /^Aus Regelwerk-Datei…/]);
    await expect(nextWay(page)).toHaveAccessibleDescription(
      "Übernimmt Arbeitswoche, Tagesregeln und Kalenderquellen aus „Test AG“. Zeitraum und Kontingent gibst du neu an; die verplanten Tage bleiben im alten Plan.",
    );
    await dialog(page).getByRole("button", { name: "EN", exact: true }).click();
    await expect(waysHeading(page)).toHaveText("How do you want to start?");
    await expect(nextWay(page)).toHaveAccessibleDescription(
      "Keeps the work week, day rules and calendar sources of “Test AG”. You enter the period and allowance anew; the planned days stay in the old plan.",
    );
    await expect(emptyWay(page)).toHaveAccessibleDescription("You enter your place of work, working time, period and allowance.");
    await expect(bundledWay(page)).toHaveAccessibleDescription(
      "Rules for some collective agreements and trades, such as the public sector, banks and construction, with their sources.",
    );
    await expect(ruleSetWay(page)).toHaveAccessibleDescription("If your employer has a rule set (.regeln.json), the plan takes its rules.");
    await expectNoPageProblems(page);
  });

  test("Leerer Plan goes to step 1, whose Zurück returns with the focus on Leerer Plan", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await expect(waysHeading(page)).toBeFocused();
    await emptyWay(page).click();
    await expect(heading(page, 1)).toBeFocused();
    await expect(stateSelect(page)).toBeVisible();
    // The language switch stays on step 1.
    await expect(dialog(page).getByRole("group", { name: "Sprache / Language", exact: true })).toBeVisible();
    await expect(dialog(page).getByRole("button", { name: /^(Abbrechen|Zurück|Weiter)$/ })).toHaveText(["Abbrechen", "Zurück", "Weiter"]);
    await stateSelect(page).selectOption("BY");
    await back(page).click();
    await expect(emptyWay(page)).toBeFocused();
    await expect(waysHeading(page)).toBeVisible();
    // The answers stay while the dialog is open.
    await emptyWay(page).click();
    await expect(heading(page, 1)).toBeFocused();
    await expect(stateSelect(page)).toHaveValue("BY");
    await expectNoPageProblems(page);
  });

  test("Cancel at step 2, then New again: the hint says the answers are still there", async ({ page }) => {
    await openNew(page);
    await placeInBavaria(page);
    await dialog(page).getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog(page)).toBeHidden();
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await expect(waysHeading(page)).toBeFocused();
    await expect(emptyWay(page)).toHaveAccessibleDescription("Deine Angaben vom letzten Mal sind noch da.");
    await emptyWay(page).click();
    await expect(heading(page, 1)).toBeFocused();
    await expect(stateSelect(page)).toHaveValue("BY");
    await expect(dialog(page).getByRole("checkbox", { name: /^Mariä Himmelfahrt/ })).toBeChecked();
    await expectNoPageProblems(page);
  });

  test("a Cancel on the page without Empty keeps no answers", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await expect(waysHeading(page)).toBeFocused();
    await dialog(page).getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog(page)).toBeHidden();
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await expect(emptyWay(page)).toHaveAccessibleDescription(EMPTY_HINT);
    await expectNoPageProblems(page);
  });

  test("Aus Regelwerk-Datei… opens the picker; its cancel returns with the focus on Aus Regelwerk-Datei…", async ({ page }) => {
    await useFileInput(page);
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await expect(waysHeading(page)).toBeFocused();
    const chooser = page.waitForEvent("filechooser");
    await ruleSetWay(page).click();
    await chooser;
    await expect(dialog(page)).toBeHidden();
    await page.locator("input[type=file]").dispatchEvent("cancel");
    await expect(waysHeading(page)).toBeVisible();
    await expect(ruleSetWay(page)).toBeFocused();
    await expect(ruleSetWay(page)).toHaveAccessibleDescription(RULE_SET_HINT);
    await expectNoPageProblems(page);
  });

  test.describe("in Chromium", () => {
    test.skip(({ browserName }) => browserName !== "chromium", "Only Chromium has File System Access.");

    test("a cancelled open picker returns with the focus on Aus Regelwerk-Datei…, and the answers stay", async ({ page }) => {
      await stubFilePicker(page, "cancel");
      await openNew(page);
      await stateSelect(page).selectOption("BY");
      await back(page).click();
      await expect(emptyWay(page)).toBeFocused();
      await ruleSetWay(page).click();
      await expect.poll(() => page.evaluate(() => window.__pickerCalls?.length ?? 0)).toBe(1);
      await expect(ruleSetWay(page)).toBeFocused();
      await expect(emptyWay(page)).toHaveAccessibleDescription("Deine Angaben vom letzten Mal sind noch da.");
      await emptyWay(page).click();
      await expect(stateSelect(page)).toHaveValue("BY");
      await expectNoPageProblems(page);
    });
  });
});

test.describe("the ways-in page with unsaved changes", () => {
  /** Opens "Test AG", books 14 June 2027, and goes to New through "Nicht speichern". */
  async function changedNew(page: Page): Promise<void> {
    await testPlan(page);
    await cell(page, 6, 14).click();
    await expect(page.getByTestId("file-status")).toHaveText("test.urlaub.json – ungespeicherte Änderungen");
    await newFromFileMenu(page);
    await page.getByRole("dialog", { name: "Ungespeicherte Änderungen" }).getByRole("button", { name: "Nicht speichern" }).click();
    await expect(waysHeading(page)).toBeFocused();
  }

  const saveInNote = (page: Page): Locator => unsavedNote(page).getByRole("button", { name: "Speichern", exact: true });
  const savedRegion = (page: Page): Locator => dialog(page).locator('[role="status"]');

  test("the note sits above way 1, and its Speichern saves and gives the focus to way 1", async ({ page }) => {
    await useDownload(page);
    await changedNew(page);
    await expect(unsavedNote(page)).toHaveText(new RegExp(`^${UNSAVED.replace(/[.]/g, "\\.")}`));
    const [note, first] = await Promise.all([unsavedNote(page).boundingBox(), nextWay(page).boundingBox()]);
    expect(note!.y + note!.height).toBeLessThanOrEqual(first!.y + 1);
    await expect(savedRegion(page)).toHaveText("");
    const download = page.waitForEvent("download");
    await saveInNote(page).click();
    expect((await download).suggestedFilename()).toBe("test.rev2.urlaub.json");
    await expect(unsavedNote(page)).toHaveCount(0);
    await expect(nextWay(page)).toBeFocused();
    await expect(savedRegion(page)).toHaveText("Gespeichert.");
    await expect(page.getByTestId("file-status")).toHaveText(/ – heruntergeladen um \d\d:\d\d$/);
    await expectNoPageProblems(page);
  });

  test("while the note's save runs, the ways are disabled and keep their hints", async ({ page }) => {
    await useDownload(page);
    await page.addInitScript(() => {
      // Kept unbound on purpose: it is called with each worker as `this` below.
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const send = Worker.prototype.postMessage;
      const state = window as unknown as { releaseSave?: () => void };
      Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: unknown[]) {
        const request = message as { type?: string } | null;
        if (request?.type === "save") {
          state.releaseSave = () => send.call(this, message, ...(rest as [StructuredSerializeOptions]));
          return;
        }
        send.call(this, message, ...(rest as [StructuredSerializeOptions]));
      };
    });
    await changedNew(page);
    const hint = await nextWay(page).evaluate((way) => document.getElementById(way.getAttribute("aria-describedby") ?? "")?.textContent);
    await saveInNote(page).click();
    await expect.poll(() => page.evaluate(() => typeof (window as unknown as { releaseSave?: () => void }).releaseSave)).toBe("function");
    for (const way of [nextWay(page), emptyWay(page), bundledWay(page), ruleSetWay(page)]) await expect(way).toBeDisabled();
    await expect(nextWay(page)).toHaveAccessibleDescription(hint ?? "");
    await expect(emptyWay(page)).toHaveAccessibleDescription(EMPTY_HINT);
    await expect(bundledWay(page)).toHaveAccessibleDescription(BUNDLED_HINT);
    await expect(ruleSetWay(page)).toHaveAccessibleDescription(RULE_SET_HINT);
    await expect(dialog(page)).toBeVisible();
    const download = page.waitForEvent("download");
    await page.evaluate(() => (window as unknown as { releaseSave: () => void }).releaseSave());
    await download;
    await expect(nextWay(page)).toBeFocused();
    for (const way of [nextWay(page), emptyWay(page), ruleSetWay(page)]) await expect(way).toBeEnabled();
    await emptyWay(page).click();
    await expect(next(page)).toBeEnabled();
    await back(page).click();
    await nextWay(page).click();
    await expect(create(page)).toBeEnabled();
    await expectNoPageProblems(page);
  });

  test("a failed save shows its alert inside the note, and the button stays", async ({ page }) => {
    await useDownload(page);
    await page.addInitScript(() => {
      // Kept unbound on purpose: it is called with each worker as `this` below.
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const send = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: unknown[]) {
        const request = message as { type?: string } | null;
        // A negative take is out of range: the engine throws and the worker answers "failed" to the save's id.
        const sent = request?.type === "save" ? { ...request, type: "apply", changes: [{ day: 0, take: -1 }] } : message;
        send.call(this, sent, ...(rest as [StructuredSerializeOptions]));
      };
    });
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await changedNew(page);
    await saveInNote(page).click();
    const alert = unsavedNote(page).getByRole("alert");
    await expect(alert).toHaveText("Das hat wegen eines Fehlers in restlos nicht geklappt.");
    await expect(saveInNote(page)).toBeVisible();
    await expect(savedRegion(page)).toHaveText("");
    expect(errors).toHaveLength(1);
    await expectNoPageProblems(page);
  });

  test.describe("in Chromium", () => {
    test.skip(({ browserName }) => browserName !== "chromium", "Only Chromium has File System Access.");

    test("a cancelled save picker keeps the note and the focus", async ({ page }) => {
      await stubSavePicker(page, "cancel");
      await changedNew(page);
      await saveInNote(page).click();
      await expect.poll(() => page.evaluate(() => window.__savePickerCalls?.length ?? 0)).toBe(1);
      await expect(unsavedNote(page)).toBeVisible();
      await expect(saveInNote(page)).toBeFocused();
      await expect(savedRegion(page)).toHaveText("");
      await expect(page.getByTestId("file-status")).toHaveText("test.urlaub.json – ungespeicherte Änderungen");
      await expectNoPageProblems(page);
    });
  });
});

test("after a Create and after a Cancel the main screen has the hint line's live region and the empty one of the revision notes", async ({ page }) => {
  await createBerlin(page);
  await expect(page.locator("[aria-live]")).toHaveCount(2);
  await expect(hintLine(page).locator("[aria-live]")).toHaveCount(1);
  await expect(page.getByTestId("revision-note").locator("[aria-live]")).toHaveText("");
  await page.getByRole("button", { name: "Datei", exact: true }).click();
  await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
  await page.getByRole("dialog", { name: "Ungespeicherte Änderungen" }).getByRole("button", { name: "Nicht speichern" }).click();
  await expect(waysHeading(page)).toBeFocused();
  await dialog(page).getByRole("button", { name: "Abbrechen", exact: true }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator("[aria-live]")).toHaveCount(2);
  await expect(hintLine(page).locator("[aria-live]")).toHaveCount(1);
  await expect(page.getByTestId("revision-note").locator("[aria-live]")).toHaveText("");
  await expectNoPageProblems(page);
});

test("Leerer Plan opens step 1 with the focus on the step heading", async ({ page }) => {
  await openNew(page);
  const heading = dialog(page).getByRole("heading", { name: "Schritt 1 von 3: Wo arbeitest du?" });
  await expect(heading).toBeFocused();
  await expect(heading).toContainText("Schritt 1 von 3");
  await expect(heading).toContainText("Wo arbeitest du?");
  // The actions: Cancel, Back to the ways-in page, and Next.
  await expect(dialog(page).getByRole("button", { name: /^(Abbrechen|Zurück|Weiter)$/ })).toHaveText(["Abbrechen", "Zurück", "Weiter"]);
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => {
    const element = document.activeElement;
    if (element instanceof HTMLSelectElement) return element.labels?.[0]?.textContent ?? "";
    const group = element?.closest('[role="group"]');
    const labelledBy = group?.getAttribute("aria-labelledby");
    return (labelledBy ? document.getElementById(labelledBy)?.textContent?.trim() : group?.getAttribute("aria-label")) ?? "";
  });
  expect(["Land", "Sprache / Language"]).toContain(focused);
  await expectNoPageProblems(page);
});

test("Enter in the state select's form moves on, and an empty state shows its error", async ({ page }) => {
  await openNew(page);
  const select = stateSelect(page);
  await select.focus();
  await page.keyboard.press("Enter");
  const error = dialog(page).getByText("Wähle das Bundesland, in dem du arbeitest.");
  await expect(error).toBeVisible();
  await expect(select).toHaveAttribute("aria-invalid", "true");
  await expect(select).toHaveAccessibleDescription("Wähle das Bundesland, in dem du arbeitest.");
  await expect(select).toBeFocused();
  const [field, below] = await Promise.all([select.boundingBox(), error.boundingBox()]);
  expect(below!.y).toBeGreaterThan(field!.y + field!.height - 1);

  // Choosing a state clears the error; Enter then moves on to step 2, with the focus on its heading.
  await select.selectOption("BE");
  await expect(error).toHaveCount(0);
  await expect(select).not.toHaveAttribute("aria-invalid");
  await select.focus();
  await page.keyboard.press("Enter");
  const second = dialog(page).getByRole("heading", { name: "Schritt 2 von 3: Deine Arbeitszeit" });
  await expect(second).toBeFocused();
  await expect(dialog(page).getByRole("button", { name: /^(Abbrechen|Zurück|Weiter)$/ })).toHaveText(["Abbrechen", "Zurück", "Weiter"]);

  // Back keeps the answer; Next goes on to the last step, whose primary button is "Plan anlegen".
  await dialog(page).getByRole("button", { name: "Zurück" }).click();
  await expect(dialog(page).getByRole("heading", { name: "Schritt 1 von 3: Wo arbeitest du?" })).toBeFocused();
  await expect(stateSelect(page)).toHaveValue("BE");
  await dialog(page).getByRole("button", { name: "Weiter" }).click();
  await expect(second).toBeFocused();
  await dialog(page).getByRole("button", { name: "Weiter" }).click();
  await expect(dialog(page).getByRole("heading", { name: "Schritt 3 von 3: Zeitraum und Kontingent" })).toBeFocused();
  await expect(dialog(page).getByRole("button", { name: "Plan anlegen" })).toBeVisible();
  await expectNoPageProblems(page);
});

test("a state with local rules lists them below the state", async ({ page }) => {
  await openNew(page);
  await expect(dialog(page).getByRole("checkbox")).toHaveCount(0);
  await stateSelect(page).selectOption("BY");
  const group = dialog(page).getByRole("group", { name: "Für Bayern gibt es zwei örtliche Feiertage." });
  await expect(group).toBeVisible();
  const boxes = group.getByRole("checkbox");
  await expect(boxes).toHaveCount(2);
  const augsburg = group.getByRole("checkbox", { name: "Stadt Augsburg (Augsburger Friedensfest)", exact: true });
  const assumption = group.getByRole("checkbox", { name: "Mariä Himmelfahrt (Gemeinde mit überwiegend katholischer Bevölkerung)", exact: true });
  await expect(augsburg).toHaveAccessibleDescription(/^Das Augsburger Hohe Friedensfest am 8\. August/);
  await expect(assumption).toHaveAccessibleDescription(/^Mariä Himmelfahrt am 15\. August/);

  // The links follow the explanation, outside the label, and open a new tab without a referrer.
  const links = group.getByRole("link");
  await expect(links).toHaveCount(3);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noreferrer");
    await expect(link).toHaveText(/\(Webseite, öffnet einen neuen Tab\)$/);
    expect(await link.evaluate((element) => element.closest("label"))).toBeNull();
  }
  const order = await group.evaluate((element) =>
    [...element.querySelectorAll("label, p, a")].map((node) => (node.tagName === "A" ? "link" : node.tagName === "P" ? "explanation" : "box")),
  );
  expect(order).toEqual(["box", "explanation", "link", "box", "explanation", "link", "link"]);

  // A box switches by its label; another state without local rules shows none.
  await augsburg.check();
  await expect(augsburg).toBeChecked();
  await stateSelect(page).selectOption("SN");
  await expect(dialog(page).getByRole("group", { name: "Für Sachsen gibt es einen örtlichen Feiertag." })).toBeVisible();
  await stateSelect(page).selectOption("HE");
  await expect(dialog(page).getByRole("checkbox")).toHaveCount(0);
  await expectNoPageProblems(page);
});

test("the states are sorted per language and keep the choice when the language changes", async ({ page }) => {
  await openNew(page);
  await expect(dialog(page).getByRole("group", { name: "Sprache / Language", exact: true })).toBeVisible();
  await expect(dialog(page).getByText("Sprache / Language", { exact: true })).toBeVisible();
  const select = stateSelect(page);
  const german = await optionTexts(select);
  expect(german).toHaveLength(16);
  expect(german).toEqual([...german].sort((a, b) => a.localeCompare(b, "de")));
  expect(german.indexOf("Niedersachsen")).toBeGreaterThan(german.indexOf("Mecklenburg-Vorpommern"));
  await select.selectOption("BY");

  await dialog(page).getByRole("button", { name: "EN", exact: true }).click();
  await expect(dialog(page).getByRole("heading", { name: "Step 1 of 3: Where do you work?" })).toBeVisible();
  await expect(select).toHaveValue("BY");
  await expect(select.locator("option:checked")).toHaveText("Bavaria");
  const english = await optionTexts(select);
  expect(english).toEqual([...english].sort((a, b) => a.localeCompare(b, "en")));
  expect(english.indexOf("Lower Saxony")).toBeLessThan(english.indexOf("Mecklenburg-Western Pomerania"));
  await expect(dialog(page).getByRole("group", { name: "Bavaria has two local holidays." })).toBeVisible();
  await expect(dialog(page).getByRole("button", { name: /^(Cancel|Continue)$/ })).toHaveText(["Cancel", "Continue"]);
  await expectNoPageProblems(page);
});

test("Escape and Cancel close it; the next New starts from the kept answers", async ({ page }) => {
  await openNew(page);
  const opener = page.getByRole("button", { name: "Neuer Plan" });
  await stateSelect(page).selectOption("BY");
  const augsburg = dialog(page).getByRole("checkbox", { name: "Stadt Augsburg (Augsburger Friedensfest)" });
  await augsburg.check();
  // On to step 2, so the next New is seen to start on step 1 again.
  await dialog(page).getByRole("button", { name: "Weiter" }).click();
  await expect(dialog(page).getByRole("heading", { name: "Schritt 2 von 3: Deine Arbeitszeit" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await expect(opener).toBeFocused();

  await opener.click();
  await chooseEmpty(page);
  await expect(dialog(page).getByRole("heading", { name: "Schritt 1 von 3: Wo arbeitest du?" })).toBeFocused();
  await expect(stateSelect(page)).toHaveValue("BY");
  await expect(augsburg).toBeChecked();
  await dialog(page).getByRole("button", { name: "Abbrechen" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(opener).toBeFocused();

  await opener.click();
  await chooseEmpty(page);
  await expect(stateSelect(page)).toHaveValue("BY");
  await expect(augsburg).toBeChecked();
  // Nothing was created: the start screen stays behind the dialog.
  await dialog(page).getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("restlos");
  await expectNoPageProblems(page);
});

test("a failed setupData keeps the ways, and Leerer Plan shows its alert with Back and Cancel", async ({ page }) => {
  await page.addInitScript(() => {
    // Kept unbound on purpose: it is called with each worker as `this` below.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: unknown[]) {
      const request = message as { type?: string } | null;
      // An undo without a plan throws in the worker, which answers "failed" to the setupData request's id.
      const sent = request?.type === "setupData" ? { ...request, type: "undo" } : message;
      send.call(this, sent, ...(rest as [StructuredSerializeOptions]));
    };
  });
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await openApp(page);
  await page.getByRole("button", { name: "Neuer Plan" }).click();
  // The ways-in page needs nothing from the setup data: it shows as always, without an alert.
  await expect(waysHeading(page)).toBeFocused();
  await expect(ways(page)).toHaveText([/^Leerer Plan/, /^Regelwerk von restlos/, /^Aus Regelwerk-Datei…/]);
  await expect.poll(() => errors.length).toBe(1);
  await expect(dialog(page).getByRole("alert")).toHaveCount(0);
  await emptyWay(page).click();
  const alert = dialog(page).getByRole("alert");
  await expect(alert).toHaveText("„Neuer Plan“ konnte nicht starten. Lade die Seite neu und versuche es noch einmal.");
  // No step follows, so the heading has no step line.
  const question = dialog(page).getByRole("heading", { name: "Wo arbeitest du?", exact: true });
  await expect(question).toBeFocused();
  await expect(question).toHaveText("Wo arbeitest du?");
  await expect(dialog(page).getByRole("button")).toHaveText(["", "DE", "EN", "Abbrechen", "Zurück"]);
  await expect(dialog(page).getByRole("combobox")).toHaveCount(0);
  // Back returns to the ways with the focus on Leerer Plan; Cancel closes.
  await back(page).click();
  await expect(emptyWay(page)).toBeFocused();
  await emptyWay(page).click();
  await expect(alert).toBeVisible();
  await dialog(page).getByRole("button", { name: "Abbrechen" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Neuer Plan" })).toBeFocused();
  // The failure is logged once, for whoever looks into it.
  expect(errors).toHaveLength(1);
  await expectNoPageProblems(page);
});

test("while the setup data loads, Weiter is there and disabled, so Cancel doesn't move sideways", async ({ page }) => {
  await page.addInitScript(() => {
    // Kept unbound on purpose: it is called with each worker as `this` below.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const send = Worker.prototype.postMessage;
    const state = window as unknown as { release?: () => void };
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: unknown[]) {
      const request = message as { type?: string } | null;
      if (request?.type === "setupData") {
        state.release = () => send.call(this, message, ...(rest as [StructuredSerializeOptions]));
        return;
      }
      send.call(this, message, ...(rest as [StructuredSerializeOptions]));
    };
  });
  await openApp(page);
  await page.getByRole("button", { name: "Neuer Plan" }).click();
  await expect(waysHeading(page)).toBeFocused();
  await emptyWay(page).click();
  await expect(heading(page, 1)).toBeFocused();
  await expect(dialog(page).getByText("Wird geladen …")).toBeVisible();
  await expect(dialog(page).getByRole("status")).toHaveText("Wird geladen …");
  await expect(next(page)).toBeDisabled();
  const cancel = dialog(page).getByRole("button", { name: "Abbrechen" });
  const before = await cancel.boundingBox();
  await page.evaluate(() => (window as unknown as { release: () => void }).release());
  await expect(stateSelect(page)).toBeVisible();
  await expect(next(page)).toBeEnabled();
  await expect(heading(page, 1)).toBeFocused();
  const after = await cancel.boundingBox();
  expect(after!.x).toBe(before!.x);
  await expectNoPageProblems(page);
});

test("Empty creates a plan", async ({ page }) => {
  await openNew(page);
  await placeInBavaria(page);
  await eves(page).check();
  await next(page).click();
  await expect(heading(page, 3)).toBeFocused();
  await allowance(page).fill("30");
  await create(page).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole("banner")).toContainText("Jan – Dez 2027");
  await expect(page.getByTestId("allowance")).toHaveText("30");
  await expect(cell(page, 8, 15)).toHaveAttribute("aria-label", /Feiertag Mariä Himmelfahrt/);
  await expect(cell(page, 12, 24)).toHaveAttribute("aria-label", /halber Arbeitstag/);
  await expect(cell(page, 12, 23)).toHaveAttribute("aria-label", /Arbeitstag, kein Urlaub/);
  await expectNoPageProblems(page);
});

test("the week is seven Tab stops, the arrow keys choose", async ({ page }) => {
  await openNew(page);
  await placeInBavaria(page);
  const days = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
  for (const day of days) {
    const group = weekday(page, day);
    await expect(group.getByRole("radio")).toHaveCount(3);
    await expectNames(group.getByRole("radio"), ["frei", "halb", "ganz"]);
  }
  await expect(weekday(page, "Montag").getByRole("radio", { name: "ganz" })).toBeChecked();
  await expect(weekday(page, "Samstag").getByRole("radio", { name: "frei" })).toBeChecked();
  // One Tab stop per weekday, on its chosen radio, then the 24 and 31 December box.
  for (const day of days) {
    await page.keyboard.press("Tab");
    await expect(weekday(page, day).getByRole("radio", { checked: true })).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(eves(page)).toBeFocused();
  // On Friday the arrow keys choose half, then free.
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  const friday = weekday(page, "Freitag");
  await expect(friday.getByRole("radio", { name: "ganz" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(friday.getByRole("radio", { name: "halb" })).toBeChecked();
  await expect(friday.getByRole("radio", { name: "halb" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(friday.getByRole("radio", { name: "frei" })).toBeChecked();
  await expect(weekday(page, "Donnerstag").getByRole("radio", { name: "ganz" })).toBeChecked();
  // The smallest leave unit: half days first and chosen, and the hint names the contract.
  const unit = dialog(page).getByRole("group", { name: "Kleinste Urlaubseinheit" });
  await expectNames(unit.getByRole("radio"), [/^Halbe Tage/, /^Nur ganze Tage/]);
  await expect(unit.getByRole("radio", { name: /^Halbe Tage/ })).toBeChecked();
  await expect(unit).toHaveAccessibleDescription("Steht meist im Arbeitsvertrag oder Tarifvertrag.");
  await expectNoPageProblems(page);
});

test("the period presets show their range and follow the year select", async ({ page }) => {
  await toPeriodStep(page);
  const presets = period(page).getByRole("radio");
  await expectNames(presets, [
    "Kalenderjahr Januar bis Dezember 2027",
    "Kalenderjahr mit Januar danach Januar 2027 bis Januar 2028 – so siehst du die Brückentage um Neujahr",
    "Eigener Zeitraum",
  ]);
  await expect(presets.first()).toBeChecked();
  const year = yearSelect(page);
  await expect(year).toHaveValue("2027");
  expect(await optionTexts(year)).toEqual(["2025", "2026", "2027", "2028", "2029"]);
  // From October the hint names the default.
  await expect(year).toHaveAccessibleDescription("Ab Oktober schlägt restlos das nächste Jahr vor.");
  await year.selectOption("2028");
  await expectNames(presets, [
    "Kalenderjahr Januar bis Dezember 2028",
    "Kalenderjahr mit Januar danach Januar 2028 bis Januar 2029 – so siehst du die Brückentage um Neujahr",
    "Eigener Zeitraum",
  ]);
  // The custom period starts from the chosen year, with month and year selects for both ends.
  await period(page).getByRole("radio", { name: "Eigener Zeitraum" }).check();
  // The preset's year select gives way to the two of the custom period.
  await expect(yearSelect(page)).toHaveCount(2);
  await expect(firstMonth(page).getByRole("combobox", { name: "Monat" })).toHaveValue("1");
  await expect(firstMonth(page).getByRole("combobox", { name: "Jahr" })).toHaveValue("2028");
  await expect(lastMonth(page).getByRole("combobox", { name: "Monat" })).toHaveValue("12");
  await expect(lastMonth(page).getByRole("combobox", { name: "Jahr" })).toHaveValue("2028");
  expect(await optionTexts(firstMonth(page).getByRole("combobox", { name: "Jahr" }))).toEqual(["2025", "2026", "2027", "2028", "2029"]);
  expect(await optionTexts(lastMonth(page).getByRole("combobox", { name: "Jahr" }))).toEqual(["2025", "2026", "2027", "2028", "2029", "2030", "2031", "2032"]);
  expect(await optionTexts(firstMonth(page).getByRole("combobox", { name: "Monat" }))).toHaveLength(12);
  await expect(firstMonth(page).getByRole("combobox", { name: "Monat" }).locator("option:checked")).toHaveText("Januar");
  // Back to a preset: it takes the custom period's first year.
  await firstMonth(page).getByRole("combobox", { name: "Jahr" }).selectOption("2026");
  await period(page).getByRole("radio", { name: /^Kalenderjahr Januar/ }).check();
  await expect(yearSelect(page)).toHaveValue("2026");
  await expectNoPageProblems(page);
});

test("Next stays on a step with an error and focuses the field", async ({ page }) => {
  await toPeriodStep(page);
  const field = allowance(page);
  const expectError = async (target: Locator, text: string): Promise<void> => {
    await expect(dialog(page).getByText(text)).toBeVisible();
    await expect(target).toHaveAttribute("aria-invalid", "true");
    await expect(target).toHaveAccessibleDescription(new RegExp(`${text.replace(/[.]/g, "\\.")}$`));
    await expect(target).toBeFocused();
    await expect(heading(page, 3)).toBeVisible();
  };
  // Empty and "abc" aren't numbers; 401 is out of range.
  await create(page).click();
  await expectError(field, "Gib eine Zahl ein, zum Beispiel 30 oder 27,5.");
  await field.fill("abc");
  await expect(field).not.toHaveAttribute("aria-invalid");
  await create(page).click();
  await expectError(field, "Gib eine Zahl ein, zum Beispiel 30 oder 27,5.");
  await field.fill("401");
  await create(page).click();
  await expectError(field, "Gib eine Zahl von 0 bis 400 ein.");
  // A number below 0 is out of range too; a third decimal place has its own text.
  await field.fill("-1");
  await create(page).click();
  await expectError(field, "Gib eine Zahl von 0 bis 400 ein.");
  await field.fill("27,555");
  await create(page).click();
  await expectError(field, "Gib höchstens zwei Nachkommastellen ein, zum Beispiel 27,5.");
  await field.fill("30");

  // A custom period whose last month is before its first, then one of 37 months.
  await period(page).getByRole("radio", { name: "Eigener Zeitraum" }).check();
  await firstMonth(page).getByRole("combobox", { name: "Monat" }).selectOption("5");
  await lastMonth(page).getByRole("combobox", { name: "Monat" }).selectOption("4");
  const end = lastMonth(page).getByRole("combobox", { name: "Monat" });
  await create(page).click();
  await expectError(end, "Der letzte Monat liegt vor dem ersten.");
  await end.selectOption("5");
  await expect(end).not.toHaveAttribute("aria-invalid");
  await firstMonth(page).getByRole("combobox", { name: "Monat" }).selectOption("1");
  await end.selectOption("1");
  await lastMonth(page).getByRole("combobox", { name: "Jahr" }).selectOption("2030");
  await create(page).click();
  await expectError(end, "Der Zeitraum darf höchstens 36 Monate lang sein.");
  // 36 months are fine.
  await end.selectOption("12");
  await lastMonth(page).getByRole("combobox", { name: "Jahr" }).selectOption("2029");
  await create(page).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole("banner")).toContainText(/2027 – \S+ 2029/);
  await expectNoPageProblems(page);
});

test("Enter on a step's heading submits the step", async ({ page }) => {
  await openNew(page);
  await stateSelect(page).selectOption("BE");
  await heading(page, 1).focus();
  await page.keyboard.press("Enter");
  await expect(heading(page, 2)).toBeFocused();
  // Step 2 is all presets: one Enter on its heading goes on.
  await page.keyboard.press("Enter");
  await expect(heading(page, 3)).toBeFocused();
  // On the last step it is Create, which checks first.
  await page.keyboard.press("Enter");
  await expect(allowance(page)).toBeFocused();
  await expect(allowance(page)).toHaveAttribute("aria-invalid", "true");
  await expectNoPageProblems(page);
});

test("Back keeps the answers", async ({ page }) => {
  await openNew(page);
  await placeInBavaria(page);
  await weekday(page, "Freitag").getByRole("radio", { name: "halb" }).check();
  await eves(page).check();
  await dialog(page).getByRole("radio", { name: /^Nur ganze Tage/ }).check();
  await next(page).click();
  await expect(heading(page, 3)).toBeFocused();
  await period(page).getByRole("radio", { name: /^Kalenderjahr mit Januar danach/ }).check();
  await yearSelect(page).selectOption("2028");
  await allowance(page).fill("27,5");
  await back(page).click();
  await expect(heading(page, 2)).toBeFocused();
  await expect(weekday(page, "Freitag").getByRole("radio", { name: "halb" })).toBeChecked();
  await expect(eves(page)).toBeChecked();
  await expect(dialog(page).getByRole("radio", { name: /^Nur ganze Tage/ })).toBeChecked();
  await back(page).click();
  await expect(heading(page, 1)).toBeFocused();
  await expect(stateSelect(page)).toHaveValue("BY");
  await expect(dialog(page).getByRole("checkbox", { name: /^Mariä Himmelfahrt/ })).toBeChecked();
  await next(page).click();
  await next(page).click();
  await expect(heading(page, 3)).toBeFocused();
  await expect(period(page).getByRole("radio", { name: /^Kalenderjahr mit Januar danach/ })).toBeChecked();
  await expect(yearSelect(page)).toHaveValue("2028");
  await expect(allowance(page)).toHaveValue("27,5");
  // The summary repeats the earlier answers, with the decimal comma.
  const answers = summary(page);
  await expect(answers).toContainText("Bayern, Deutschland");
  await expect(answers).toContainText("Mariä Himmelfahrt");
  await expect(answers).toContainText("4,5 Arbeitstage");
  await expect(answers).toContainText("Nur ganze Tage");
  await expect(answers).toContainText("Januar 2028 bis Januar 2029");
  await expect(answers).toContainText("27,5 Tage");
  // The summary is the end of the step, just above the actions.
  expect(await answers.evaluate((element) => element.nextElementSibling === null && element.parentElement?.closest("form") !== null)).toBe(true);
  await expectNoPageProblems(page);
});

test("keys typed in the allowance field stay in the field", async ({ page }) => {
  await toPeriodStep(page);
  const field = allowance(page);
  await field.focus();
  const prevented = await page.evaluateHandle(() => {
    const seen: boolean[] = [];
    window.addEventListener("keydown", (event) => seen.push(event.defaultPrevented));
    return seen;
  });
  await page.keyboard.type("30");
  await page.keyboard.press("v");
  await expect(field).toHaveValue("30v");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(field).not.toHaveValue("30v");
  expect(await prevented.evaluate((seen) => seen.includes(true))).toBe(false);
  await expect(dialog(page)).toBeVisible();
  await expectNoPageProblems(page);
});

/**
 * Sends a synthetic drag of `text` (and of `files`) to the element: dragenter, dragover and drop, and says for each
 * whether the page prevented it. A synthetic drop runs no default action, so the browser puts no text into a field.
 */
async function dropOn(target: Locator, text: string, files: { name: string; text: string }[] = []): Promise<Record<string, boolean>> {
  return target.evaluate(
    (element, { plain, dropped }) => {
      const transfer = new DataTransfer();
      for (const file of dropped) transfer.items.add(new File([file.text], file.name, { type: "application/json" }));
      transfer.items.add(plain, "text/plain");
      const prevented: Record<string, boolean> = {};
      for (const type of ["dragenter", "dragover", "drop"]) {
        prevented[type] = !element.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }));
      }
      return prevented;
    },
    { plain: text, dropped: files },
  );
}

// A real drag of selected text from the summary: the browser puts it into the field.
test("text dragged into the allowance field lands there", async ({ page }) => {
  await toPeriodStep(page);
  const field = allowance(page);
  const source = summary(page).locator("dd").first();
  const text = (await source.textContent()) ?? "";
  await source.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  });
  const url = page.url();
  // From the start of the text: the value's box fills its column, and a drag from beyond the text's end selects anew.
  await source.dragTo(field, { sourcePosition: { x: 4, y: 4 } });
  await expect(field).toHaveValue(text);
  // This can't fail while the dialog is open: New counts as busy, so a drop gives no refusal then. It guards
  // against a change that lets one through.
  await expect(page.getByText("Öffne immer nur eine Datei auf einmal.")).toHaveCount(0);
  await expect(page.locator("dialog[open]")).toHaveCount(1);
  expect(page.url()).toBe(url);
  await expectNoPageProblems(page);
});

test("a text drop on the allowance field is left to the browser", async ({ page }) => {
  await toPeriodStep(page);
  const url = page.url();
  expect(await dropOn(allowance(page), "30")).toEqual({ dragenter: false, dragover: false, drop: false });
  // Elsewhere in the dialog the drop stays caught.
  expect(await dropOn(create(page), "30")).toEqual({ dragenter: true, dragover: true, drop: true });
  // This can't fail while the dialog is open: New counts as busy, so a drop gives no refusal then. It guards
  // against a change that lets one through.
  await expect(page.getByText("Öffne immer nur eine Datei auf einmal.")).toHaveCount(0);
  await expect(page.locator("dialog[open]")).toHaveCount(1);
  await expect(heading(page, 3)).toBeVisible();
  expect(page.url()).toBe(url);
  await expectNoPageProblems(page);
});

test("a file dropped on the allowance field is ignored during the dialog", async ({ page }) => {
  await toPeriodStep(page);
  const url = page.url();
  await allowance(page).fill("28");
  const file = { name: "a.urlaub.json", text: await exampleText(page) };
  expect(await dropOn(allowance(page), "a.urlaub.json", [file])).toEqual({ dragenter: true, dragover: true, drop: true });
  await expect(page.getByText("Öffne immer nur eine Datei auf einmal.")).toHaveCount(0);
  await expect(page.locator("dialog[open]")).toHaveCount(1);
  await expect(heading(page, 3)).toBeVisible();
  await expect(allowance(page)).toHaveValue("28");
  expect(page.url()).toBe(url);
  await expectNoPageProblems(page);
});

test("Create shows its busy state, and a failed Create its alert", async ({ page }) => {
  await holdCreate(page);
  await openNew(page);
  await placeInBavaria(page);
  await next(page).click();
  await allowance(page).fill("28");
  await sourcesBox(page).check();
  await create(page).click();
  const busy = dialog(page).getByRole("button", { name: /^Wird angelegt/ });
  await expect(busy).toHaveText("Wird angelegt …");
  await expect(busy).toBeDisabled();
  await expect(back(page)).toBeDisabled();
  await expect(dialog(page).getByRole("button", { name: "Abbrechen" })).toBeEnabled();
  await page.evaluate(() => (window as unknown as { release: () => void }).release());
  const alert = dialog(page).getByRole("alert");
  await expect(alert).toHaveText("Etwas ist schiefgegangen. Versuche es noch einmal.");
  await expect(alert).toBeFocused();
  // The answers and the box are kept, nothing else opens, and Create works again.
  await expect(sourcesDialog(page)).toHaveCount(0);
  await expect(sourcesBox(page)).toBeChecked();
  await expect(allowance(page)).toHaveValue("28");
  await expect(create(page)).toBeEnabled();
  await expect(back(page)).toBeEnabled();
  await back(page).click();
  await back(page).click();
  await expect(stateSelect(page)).toHaveValue("BY");
  await next(page).click();
  await next(page).click();
  await page.evaluate(() => ((window as unknown as { holdCreate: boolean }).holdCreate = false));
  await expect(sourcesBox(page)).toBeChecked();
  await create(page).click();
  await expect(dialog(page)).toBeHidden();
  // The successful Create opens Kalenderquellen.
  await expect(fromIcs(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sourcesDialog(page)).toBeHidden();
  await expect(page.getByTestId("allowance")).toHaveText("28");
  await expectNoPageProblems(page);
});

test("every step by keyboard alone, Enter submits each step", async ({ page }) => {
  await openNew(page);
  await expect(heading(page, 1)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog(page).getByRole("combobox", { name: "Land", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(stateSelect(page)).toBeFocused();
  // Enter without a state stays, then a state chosen by typing its first letters.
  await page.keyboard.press("Enter");
  await expect(stateSelect(page)).toHaveAttribute("aria-invalid", "true");
  await page.keyboard.type("Ber");
  await expect(stateSelect(page)).toHaveValue("BE");
  await page.keyboard.press("Enter");
  await expect(heading(page, 2)).toBeFocused();
  for (let tab = 0; tab < 5; tab++) await page.keyboard.press("Tab");
  await expect(weekday(page, "Freitag").getByRole("radio", { name: "ganz" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(weekday(page, "Freitag").getByRole("radio", { name: "halb" })).toBeChecked();
  for (let tab = 0; tab < 3; tab++) await page.keyboard.press("Tab");
  await expect(eves(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(eves(page)).toBeChecked();
  await page.keyboard.press("Enter");
  await expect(heading(page, 3)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(period(page).getByRole("radio", { checked: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(yearSelect(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(allowance(page)).toBeFocused();
  await page.keyboard.type("25");
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByTestId("allowance")).toHaveText("25");
  await expect(cell(page, 1, 8)).toHaveAttribute("aria-label", /halber Arbeitstag/);
  await expectNoPageProblems(page);
});

test("a new plan lands unsaved, with the first-save note and the resting text", async ({ page }) => {
  await createBerlin(page);
  await expect(page).toHaveTitle("• Neuer Plan – restlos");
  await expect(page.getByTestId("file-status")).toHaveText("Noch nicht gespeichert");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Urlaubsplan");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(firstSaveNote(page)).toHaveText(/Speichere ihn als Datei; der Browser behält nur eine Kopie, die er jederzeit löschen kann\./);
  await expect(saveFromNote(page)).toBeVisible();
  // No close button: the note holds until the first save. "Mehr dazu" comes before "Speichern…".
  await expect(firstSaveNote(page).getByRole("button")).toHaveText(["Mehr dazu", "Speichern…"]);
  // The click on Create was the last input, so the pointer variant; it is in the live region, so it is announced.
  await expect(hintLine(page)).toHaveText(RESTING.pointer);
  await expect(hintLine(page).locator("[aria-live]")).toHaveText(RESTING.pointer);
  await expectNoPageProblems(page);
});

test("without storage the first-save note names no copy", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { configurable: true, value: undefined }));
  await openApp(page);
  await createBerlin(page);
  await expect(firstSaveNote(page)).toHaveText(/Speichere ihn als Datei, damit er nicht verloren geht\./);
  await expect(saveFromNote(page)).toBeVisible();
  await expectNoPageProblems(page);
});

test("the first booking replaces the resting text, and the note stays", async ({ page }) => {
  await createBerlin(page);
  await expect(hintLine(page)).toHaveText(RESTING.pointer);
  await cell(page, 6, 14).click();
  await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /ganzer Tag Urlaub/);
  await expect(hintLine(page)).toContainText("ganzer Tag Urlaub");
  await expect(hintLine(page)).not.toContainText(RESTING.pointer);
  // Undo takes the booking back; the result stays instead of the resting text.
  await page.keyboard.press("Control+z");
  await expect(hintLine(page)).toContainText("Rückgängig.");
  await expect(firstSaveNote(page)).toBeVisible();
  await expect(page).toHaveTitle("• Neuer Plan – restlos");
  await expectNoPageProblems(page);
});

test.describe("calendar sources on a new plan", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  const sources = (page: Page): Locator => page.getByRole("dialog", { name: "Kalenderquellen" });

  /** "Plan" → "Kalenderquellen…". */
  async function openSources(page: Page): Promise<void> {
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await page.getByRole("dialog", { name: "Planbefehle" }).getByRole("button", { name: "Kalenderquellen…" }).click();
    await expect(sources(page).getByRole("heading", { level: 2, name: "Kalenderquellen" })).toBeFocused();
  }

  test("source edits on a new plan keep the resting text", async ({ page }) => {
    await createBerlin(page);
    const live = hintLine(page).locator("[aria-live]");
    await expect(live).toHaveText(RESTING.pointer);
    await openSources(page);
    const chooser = page.waitForEvent("filechooser");
    await sources(page).getByRole("button", { name: "Aus iCal-Datei…", exact: true }).click();
    await (await chooser).setFiles("e2e/fixtures/kmk.ics");
    await sources(page).getByRole("group", { name: "Was bedeuten diese Termine?" }).getByRole("radio", { name: /^Nur anzeigen/ }).check();
    await sources(page).getByRole("button", { name: "Hinzufügen", exact: true }).click();
    await expect(sources(page).getByRole("status")).toContainText("„Ferien Bayern 2026/2027“ hinzugefügt.");
    await sources(page).getByRole("button", { name: "Schließen", exact: true }).click();
    await expect(sources(page)).toBeHidden();
    // The source's result doesn't replace the resting text, in the live region or beside it.
    await expect(hintLine(page)).toHaveText(RESTING.pointer);
    await expect(live).not.toContainText("hinzugefügt");
    // Undo and redo of the source are announced in its place.
    await page.keyboard.press("Control+z");
    await expect(live).toContainText("Rückgängig: Hinzufügen von „Ferien Bayern 2026/2027“.");
    await page.keyboard.press("Control+y");
    await expect(live).toContainText("Wiederholt: Hinzufügen von „Ferien Bayern 2026/2027“.");
    // The first booking ends the resting text, and its undo doesn't bring it back.
    await cell(page, 6, 14).click();
    await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /ganzer Tag Urlaub/);
    await expect(hintLine(page)).not.toContainText(RESTING.pointer);
    await page.keyboard.press("Control+z");
    await expect(hintLine(page)).toContainText("Rückgängig.");
    await expect(hintLine(page)).not.toContainText(RESTING.pointer);
    await expectNoPageProblems(page);
  });

  test("opening and closing Kalenderquellen doesn't announce the resting text again", async ({ page }) => {
    await createBerlin(page);
    const live = hintLine(page).locator("[aria-live]");
    await expect(live).toHaveText(RESTING.pointer);
    await recordTexts(live);
    await openSources(page);
    await sources(page).getByRole("button", { name: "Schließen", exact: true }).click();
    await expect(sources(page)).toBeHidden();
    await expect(hintLine(page)).toHaveText(RESTING.pointer);
    // Two frames for an effect that would put the text in again.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await recorded(page)).toEqual([]);
    await expect(live).toHaveText(RESTING.pointer);
    await expectNoPageProblems(page);
  });
});

test.describe("the box for calendar sources", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  /** From the open dialog's ways-in page: Leerer Plan, Berlin, the presets and 30 days, the box checked, and Create by click. */
  async function createWithBox(page: Page): Promise<void> {
    await chooseEmpty(page);
    await stateSelect(page).selectOption("BE");
    await next(page).click();
    await expect(heading(page, 2)).toBeFocused();
    await next(page).click();
    await expect(heading(page, 3)).toBeFocused();
    await allowance(page).fill("30");
    await sourcesBox(page).check();
    await create(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(fromIcs(page)).toBeFocused();
  }

  /** "Plan" → "Kalenderquellen…", with the focus on the dialog's title. */
  async function openSourcesFromPlan(page: Page): Promise<void> {
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await page.getByRole("dialog", { name: "Planbefehle" }).getByRole("button", { name: "Kalenderquellen…" }).click();
    await expect(sourcesDialog(page).getByRole("heading", { level: 2, name: "Kalenderquellen" })).toBeFocused();
  }

  test("the box on the last step opens Kalenderquellen after Create", async ({ page }) => {
    await toPeriodStep(page);
    await expect(sourcesBox(page)).not.toBeChecked();
    await expect(sourcesBox(page)).toHaveAccessibleDescription(SOURCES_BOX_HINT);
    // In the step's form, after its fieldset with the summary, and before the actions.
    const place = await sourcesBox(page).evaluate((box) => ({ form: box.closest("form") !== null, fieldset: box.closest("fieldset") !== null }));
    expect(place).toEqual({ form: true, fieldset: false });
    await allowance(page).fill("30");
    const [summaryBox, box] = await Promise.all([summary(page).boundingBox(), sourcesBox(page).boundingBox()]);
    expect(box!.y).toBeGreaterThanOrEqual(summaryBox!.y + summaryBox!.height);
    // The dialog's content scrolls above its actions: the box is the form's last control.
    expect(await sourcesBox(page).evaluate((element) => [...element.closest("form")!.querySelectorAll("input, select, textarea, button")].at(-1) === element)).toBe(true);
    await sourcesBox(page).focus();
    await page.keyboard.press("Space");
    await expect(sourcesBox(page)).toBeChecked();
    // Enter in the box creates the plan.
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toBeHidden();
    await expect(sourcesDialog(page)).toBeVisible();
    await expect(fromIcs(page)).toBeFocused();
    // The paragraph after the live line, which is no live region, named first in the button's description.
    await expect(createdParagraph(page)).toHaveText(CREATED);
    expect(await createdParagraph(page).evaluate((element) => [element.getAttribute("role"), element.getAttribute("aria-live")])).toEqual([null, null]);
    const paragraphId = await createdParagraph(page).getAttribute("id");
    const emptyId = await sourcesDialog(page).getByText(NO_SOURCES, { exact: true }).getAttribute("id");
    expect(await describedIds(fromIcs(page))).toEqual([paragraphId, emptyId]);
    // An iCal file added as Nur anzeigen. The wait starts before the last check: Chromium turns on catching the
    // chooser only after Playwright's request has reached the page, which an Enter right after the wait began can
    // overtake. The picker then opens uncaught and the headless browser closes it at once. A round trip to the
    // page in between comes after that request.
    const chooser = page.waitForEvent("filechooser");
    await expect(fromIcs(page)).toHaveAccessibleDescription(new RegExp(`^${CREATED.replace(/[.;]/g, "\\$&")}`));
    await expect(fromIcs(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await (await chooser).setFiles("e2e/fixtures/kmk.ics");
    await sourcesDialog(page).getByRole("group", { name: "Was bedeuten diese Termine?" }).getByRole("radio", { name: /^Nur anzeigen/ }).check();
    await sourcesDialog(page).getByRole("button", { name: "Hinzufügen", exact: true }).click();
    await expect(sourcesDialog(page).getByRole("status")).toContainText("„Ferien Bayern 2026/2027“ hinzugefügt.");
    await page.keyboard.press("Escape");
    await expect(sourcesDialog(page)).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(hintLine(page).locator("[aria-live]")).toHaveText(RESTING.keyboard);
    await expectNoPageProblems(page);
  });

  test("with the box and nothing added, Escape announces the resting text once", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await createWithBox(page);
    const live = hintLine(page).locator("[aria-live]");
    await recordTexts(live);
    // Two frames for the effect that would announce it: while Kalenderquellen is open, the live region stays empty.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(live).toHaveText("");
    expect(await recorded(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(sourcesDialog(page)).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(live).toHaveText(RESTING.keyboard);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await recorded(page)).toEqual([RESTING.keyboard]);
    await expectNoPageProblems(page);
  });

  test("the box lasts through Back and Next and goes with Cancel", async ({ page }) => {
    await toPeriodStep(page);
    await sourcesBox(page).check();
    await back(page).click();
    await expect(heading(page, 2)).toBeFocused();
    await next(page).click();
    await expect(heading(page, 3)).toBeFocused();
    await expect(sourcesBox(page)).toBeChecked();
    await dialog(page).getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog(page)).toBeHidden();
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await chooseEmpty(page);
    await next(page).click();
    await expect(heading(page, 2)).toBeFocused();
    await next(page).click();
    await expect(heading(page, 3)).toBeFocused();
    await expect(sourcesBox(page)).not.toBeChecked();
    await expectNoPageProblems(page);
  });

  test("an earlier opener doesn't take the focus back", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSourcesFromPlan(page);
    await page.keyboard.press("Escape");
    await expect(sourcesDialog(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Plan", exact: true })).toBeFocused();
    await newFromFileMenu(page);
    await createWithBox(page);
    await page.keyboard.press("Escape");
    await expect(sourcesDialog(page)).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(page.getByRole("button", { name: "Plan", exact: true })).not.toBeFocused();
    await expectNoPageProblems(page);
  });

  test("the paragraph is for the opening after Create only", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await createWithBox(page);
    await expect(createdParagraph(page)).toHaveText(CREATED);
    const paragraphId = await createdParagraph(page).getAttribute("id");
    // The import page and its Abbrechen end it.
    const chooser = page.waitForEvent("filechooser");
    await fromIcs(page).click();
    await (await chooser).setFiles("e2e/fixtures/kmk.ics");
    await expect(sourcesDialog(page).getByRole("group", { name: "Was bedeuten diese Termine?" })).toBeVisible();
    await sourcesDialog(page).getByRole("button", { name: "Abbrechen", exact: true }).click();
    await expect(fromIcs(page)).toBeVisible();
    await expect(sourcesDialog(page).getByText(CREATED, { exact: true })).toHaveCount(0);
    expect(await describedIds(fromIcs(page))).not.toContain(paragraphId);
    // No later opening shows it.
    await sourcesDialog(page).getByRole("button", { name: "Schließen", exact: true }).click();
    await expect(sourcesDialog(page)).toBeHidden();
    await openSourcesFromPlan(page);
    await expect(sourcesDialog(page).getByText(CREATED, { exact: true })).toHaveCount(0);
    await expectNoPageProblems(page);
  });
});

test("a key press before the landing gives the keyboard variant", async ({ page }) => {
  await toPeriodStep(page);
  await allowance(page).fill("30");
  await allowance(page).press("Enter");
  await expect(dialog(page)).toBeHidden();
  await expect(hintLine(page)).toHaveText(RESTING.keyboard);
  await expect(hintLine(page).locator("[aria-live]")).toHaveText(RESTING.keyboard);
  await expectNoPageProblems(page);
});

/** Creates a plan for Berlin with Enter, so the keyboard variant is announced. */
async function createBerlinByKey(page: Page): Promise<void> {
  await toPeriodStep(page);
  await allowance(page).fill("30");
  await allowance(page).press("Enter");
  await expect(dialog(page)).toBeHidden();
  await expect(hintLine(page).locator("[aria-live]")).toHaveText(RESTING.keyboard);
}

test("a preview that ends without a change doesn't announce the resting text again", async ({ page }) => {
  await createBerlinByKey(page);
  await cell(page, 6, 14).focus();
  await page.keyboard.press("Shift+ArrowRight");
  await expect(hintLine(page).locator("[aria-live]")).toContainText("Arbeitstag");
  await page.keyboard.press("Escape");
  await expect(hintLine(page).locator("[aria-live]")).toHaveText("");
  await expect(hintLine(page)).toHaveText(RESTING.keyboard);
  await expectNoPageProblems(page);
});

test("a variant that changes back isn't announced again", async ({ page }) => {
  await createBerlinByKey(page);
  // A click on the heading is mouse input and books nothing.
  await page.getByRole("heading", { level: 1 }).click();
  await expect(hintLine(page)).toHaveText(RESTING.pointer);
  await expect(hintLine(page).locator("[aria-live]")).toHaveText("");
  await page.keyboard.press("Tab");
  await expect(hintLine(page)).toHaveText(RESTING.keyboard);
  await expect(hintLine(page).locator("[aria-live]")).toHaveText("");
  await expectNoPageProblems(page);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("a tap on Create gives the touch variant", async ({ page }) => {
    await toPeriodStep(page);
    await allowance(page).fill("30");
    await create(page).tap();
    await expect(dialog(page)).toBeHidden();
    await expect(hintLine(page)).toHaveText(RESTING.touch);
  });
});

test.describe("Speichern… in the first-save note", () => {
  test.describe("in Chromium", () => {
    test.skip(({ browserName }) => browserName !== "chromium", "Only Chromium has File System Access.");

    test("saves through the save picker, and the note doesn't come back", async ({ page }) => {
      await stubSavePicker(page, { name: "Mein Plan.urlaub.json" });
      await createBerlin(page);
      await saveFromNote(page).click();
      await expect.poll(() => writes(page)).toHaveLength(1);
      expect(await page.evaluate(() => window.__savePickerCalls)).toMatchObject([{ suggestedName: "restlos_2027.urlaub.json" }]);
      await expect(firstSaveNote(page)).toBeHidden();
      await expect(page.getByRole("button", { name: "Speichern", exact: true })).toBeFocused();
      await expect(page).toHaveTitle("Mein Plan.urlaub.json – restlos");
      await expect(page.getByTestId("file-status")).toHaveText(/^Mein Plan\.urlaub\.json – gespeichert um \d\d:\d\d$/);
      await cell(page, 6, 14).click();
      await expect(page.getByTestId("file-status")).toHaveText("Mein Plan.urlaub.json – ungespeicherte Änderungen");
      await expect(firstSaveNote(page)).toBeHidden();
      await expectNoPageProblems(page);
    });

    test("a cancelled save picker keeps the note", async ({ page }) => {
      await stubSavePicker(page, "cancel");
      await createBerlin(page);
      await saveFromNote(page).click();
      await expect.poll(() => page.evaluate(() => window.__savePickerCalls?.length ?? 0)).toBe(1);
      await expect(firstSaveNote(page)).toBeVisible();
      await expect(page.getByTestId("file-status")).toHaveText("Noch nicht gespeichert");
      await expect(page).toHaveTitle("• Neuer Plan – restlos");
      await expectNoPageProblems(page);
    });
  });

  test.describe("as a download", () => {
    test.skip(({ browserName }) => browserName === "chromium", "Firefox and WebKit have no File System Access.");

    test("downloads, and the download note takes the note's place for good", async ({ page }) => {
      await createBerlin(page);
      await expect(page.getByRole("note")).toHaveCount(1);
      const download = page.waitForEvent("download");
      await saveFromNote(page).click();
      expect((await download).suggestedFilename()).toBe("restlos_2027.urlaub.json");
      await expect(firstSaveNote(page)).toBeHidden();
      await expect(page.getByRole("note")).toHaveCount(1);
      await expect(page.getByRole("note")).toContainText("Download-Ordner");
      await expect(page.getByTestId("file-status")).toHaveText(/^restlos_2027\.urlaub\.json – heruntergeladen um \d\d:\d\d$/);
      await cell(page, 6, 14).click();
      await expect(page.getByTestId("file-status")).toHaveText("restlos_2027.urlaub.json – ungespeicherte Änderungen");
      await expect(firstSaveNote(page)).toBeHidden();
      await expectNoPageProblems(page);
    });
  });
});

test.describe("with downloads in every browser", () => {
  test.beforeEach(async ({ page }) => {
    await useDownload(page);
  });

  test("the download note and the first-save note never show together", async ({ page }) => {
    // A download before New: its note shows on the example.
    await openApp(page);
    await openExampleFromStart(page);
    let download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Als eigene Datei speichern", exact: true }).click();
    await download;
    await expect(page.getByRole("note")).toHaveCount(1);
    await expect(page.getByRole("note")).toContainText("Download-Ordner");
    // Close, then New: the new plan shows only its first-save note.
    await page.getByRole("button", { name: "Datei", exact: true }).click();
    await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Datei schließen", exact: true }).click();
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await chooseEmpty(page);
    await stateSelect(page).selectOption("BE");
    await next(page).click();
    await expect(heading(page, 2)).toBeFocused();
    await next(page).click();
    await expect(heading(page, 3)).toBeFocused();
    await allowance(page).fill("30");
    await create(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByRole("note")).toHaveCount(1);
    await expect(firstSaveNote(page)).toBeVisible();
    // The first save brings the download note back in its place.
    download = page.waitForEvent("download");
    await saveFromNote(page).click();
    await download;
    await expect(firstSaveNote(page)).toBeHidden();
    await expect(page.getByRole("note")).toHaveCount(1);
    await expect(page.getByRole("note")).toContainText("Download-Ordner");
    await expectNoPageProblems(page);
  });
});

test.describe("with unsaved changes", () => {
  test.beforeEach(async ({ page }) => {
    await useDownload(page);
  });

  const prompt = (page: Page): Locator => page.getByRole("dialog", { name: "Ungespeicherte Änderungen" });
  const status = (page: Page): Locator => page.getByTestId("file-status");
  const fileButton = (page: Page): Locator => page.getByRole("button", { name: "Datei", exact: true });

  /** Opens a plan file "Test AG" and books 14 June 2027, so it has unsaved changes. */
  async function changedPlan(page: Page): Promise<void> {
    await openApp(page);
    const text = editedPlan(await exampleText(page), (file) => (file.contract.name = "Test AG"));
    await openThroughInput(page, jsonFile("test.urlaub.json", text));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test AG");
    await cell(page, 6, 14).click();
    await expect(status(page)).toHaveText("test.urlaub.json – ungespeicherte Änderungen");
  }

  /** "Neuer Plan…" from the File menu. */
  async function newFromMenu(page: Page): Promise<void> {
    await fileButton(page).click();
    await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
  }

  /** The plan "Test AG" is still on screen, with its booked day and its unsaved changes. */
  async function expectChangedPlan(page: Page): Promise<void> {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test AG");
    await expect(status(page)).toHaveText("test.urlaub.json – ungespeicherte Änderungen");
    await expect(page).toHaveTitle("• test.urlaub.json – restlos");
    await expect(page.getByRole("button", { name: "Rückgängig", exact: true })).toBeEnabled();
  }

  test("New asks first, and Cancel keeps everything", async ({ page }) => {
    await changedPlan(page);
    await newFromMenu(page);
    await expect(prompt(page)).toBeVisible();
    await expect(prompt(page)).toContainText("Wenn du einen neuen Plan anlegst, gehen sie verloren.");
    await expect(dialog(page)).toHaveCount(0);
    await prompt(page).getByRole("button", { name: "Abbrechen" }).click();
    await expect(prompt(page)).toBeHidden();
    await expect(dialog(page)).toHaveCount(0);
    await expect(fileButton(page)).toBeFocused();
    await expectChangedPlan(page);
    await expectNoPageProblems(page);
  });

  test("Nicht speichern opens New, Cancel there keeps the plan with its changes, and only Create replaces it", async ({ page }) => {
    await changedPlan(page);
    await newFromMenu(page);
    await prompt(page).getByRole("button", { name: "Nicht speichern" }).click();
    await expect(prompt(page)).toBeHidden();
    await expect(waysHeading(page)).toBeFocused();
    await dialog(page).getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(fileButton(page)).toBeFocused();
    await expectChangedPlan(page);

    // The changes are still there, so New asks again; only Create replaces the plan.
    await newFromMenu(page);
    await prompt(page).getByRole("button", { name: "Nicht speichern" }).click();
    await chooseEmpty(page);
    await stateSelect(page).selectOption("BE");
    await next(page).click();
    await expect(heading(page, 2)).toBeFocused();
    await next(page).click();
    await expect(heading(page, 3)).toBeFocused();
    await allowance(page).fill("30");
    await create(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Urlaubsplan");
    await expect(status(page)).toHaveText("Noch nicht gespeichert");
    await expectNoPageProblems(page);
  });

  test("Speichern saves, then opens New", async ({ page }) => {
    await changedPlan(page);
    await newFromMenu(page);
    const download = page.waitForEvent("download");
    await prompt(page).getByRole("button", { name: "Speichern", exact: true }).click();
    expect((await download).suggestedFilename()).toBe("test.rev2.urlaub.json");
    await expect(waysHeading(page)).toBeFocused();
    await expect(status(page)).toHaveText(/ – heruntergeladen um \d\d:\d\d$/);
    // Saved before New: the ways-in page has no note.
    await expect(unsavedNote(page)).toHaveCount(0);
    await dialog(page).getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test AG");
    await expectNoPageProblems(page);
  });
});

/** In the open New dialog: Leerer Plan, Berlin, the presets and 30 days, then Create by click; waits for the main screen. */
async function fillAndCreate(page: Page): Promise<void> {
  await chooseEmpty(page);
  await stateSelect(page).selectOption("BE");
  await next(page).click();
  await expect(heading(page, 2)).toBeFocused();
  await next(page).click();
  await expect(heading(page, 3)).toBeFocused();
  await allowance(page).fill("30");
  await create(page).click();
  await expect(dialog(page)).toBeHidden();
}

test.describe("after Create the toolbar's heading has the focus", () => {
  test("from the File menu", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "Datei", exact: true }).click();
    await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
    await fillAndCreate(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Urlaubsplan");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expectNoPageProblems(page);
  });

  test.describe("at 375 px", () => {
    test.use({ viewport: { width: 375, height: 740 } });

    test("from the More menu", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      await page.getByRole("button", { name: "Mehr", exact: true }).click();
      await page.getByRole("dialog", { name: "Weitere Optionen" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
      await fillAndCreate(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Urlaubsplan");
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
      await expectNoPageProblems(page);
    });
  });
});

test("a second new plan announces the resting text again", async ({ page }) => {
  await createBerlin(page);
  const live = hintLine(page).locator("[aria-live]");
  await expect(live).toHaveText(RESTING.pointer);
  // Record what the live region holds from here on.
  await live.evaluate((region) => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    new MutationObserver(() => seen.push(region.textContent)).observe(region, { childList: true, characterData: true, subtree: true });
  });
  // New again without a change, by mouse, in the same language; the plan was never saved, so the prompt asks first.
  await page.getByRole("button", { name: "Datei", exact: true }).click();
  await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
  await page.getByRole("dialog", { name: "Ungespeicherte Änderungen" }).getByRole("button", { name: "Nicht speichern" }).click();
  await fillAndCreate(page);
  await expect(live).toHaveText(RESTING.pointer);
  // The region was emptied and filled again, which screen readers announce.
  await expect
    .poll(async () => {
      const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
      return { emptied: seen.includes(""), last: seen.at(-1) };
    })
    .toEqual({ emptied: true, last: RESTING.pointer });
  await expectNoPageProblems(page);
});

test("a plan file without a contract name is headed Urlaubsplan", async ({ page }) => {
  await openApp(page);
  const text = editedPlan(await exampleText(page), (file) => {
    delete file.contract.name;
  });
  await openThroughInput(page, jsonFile("Ohne Namen.urlaub.json", text));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Urlaubsplan");
  await expect(page).toHaveTitle("Ohne Namen.urlaub.json – restlos");
  // Not new: no first-save note and no resting text.
  await expect(firstSaveNote(page)).toHaveCount(0);
  await expect(hintLine(page)).toHaveText("");
  await expectNoPageProblems(page);
});

test.describe("at 375 px", () => {
  test.use({ viewport: { width: 375, height: 740 } });

  test("the dialog at 375 px", async ({ page }) => {
    await openNew(page);
    const fits = async (): Promise<void> => {
      const widths = await page.evaluate(() => {
        const box = document.querySelector("dialog[open]");
        const inside = box ? [...box.querySelectorAll("*")].filter((element) => ["auto", "scroll"].includes(getComputedStyle(element).overflowX)) : [];
        const scrollers = [document.documentElement, ...(box ? [box] : []), ...inside];
        return scrollers.map((element) => element.scrollWidth - element.clientWidth);
      });
      expect(Math.max(...widths)).toBeLessThanOrEqual(0);
      const button = await dialog(page).getByRole("button", { name: /^(Weiter|Plan anlegen)$/ }).boundingBox();
      expect(button!.x).toBeGreaterThanOrEqual(0);
      expect(button!.x + button!.width).toBeLessThanOrEqual(375);
      expect(button!.y + button!.height).toBeLessThanOrEqual(740);
    };
    await stateSelect(page).selectOption("BY");
    await fits();
    await next(page).click();
    await expect(heading(page, 2)).toBeFocused();
    await fits();
    await next(page).click();
    await expect(heading(page, 3)).toBeFocused();
    await fits();
    // The box's label wraps inside the dialog.
    const label = await sourcesBox(page).evaluate((box) => {
      const text = box.nextElementSibling!.getBoundingClientRect();
      return { lines: text.height / parseFloat(getComputedStyle(box.nextElementSibling!).lineHeight), end: text.right };
    });
    expect(label.lines).toBeGreaterThanOrEqual(2);
    expect(label.end).toBeLessThanOrEqual(375);
    await sourcesBox(page).check();
    await fits();
    await period(page).getByRole("radio", { name: "Eigener Zeitraum" }).check();
    await fits();
    await expectNoPageProblems(page);
  });

  test.describe("on a coarse pointer", () => {
    test.use({ hasTouch: true, isMobile: true });
    test.skip(({ browserName }) => browserName !== "chromium", "isMobile is Chromium only.");

    test("the rows are at least 2.5rem high", async ({ page }) => {
      await openNew(page);
      expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
      const heights = async (): Promise<number[]> =>
        dialog(page)
          .locator("label:has(input[type=radio]), label:has(input[type=checkbox])")
          .evaluateAll((labels) => labels.map((label) => label.getBoundingClientRect().height));
      await stateSelect(page).selectOption("BY");
      expect(Math.min(...(await heights()))).toBeGreaterThanOrEqual(40);
      await next(page).click();
      expect(Math.min(...(await heights()))).toBeGreaterThanOrEqual(40);
      await next(page).click();
      await expect(heading(page, 3)).toBeFocused();
      expect(Math.min(...(await heights()))).toBeGreaterThanOrEqual(40);
      await expectNoPageProblems(page);
    });
  });
});

test("the language switch changes every text and keeps the answers", async ({ page }) => {
  await openNew(page);
  await placeInBavaria(page);
  await weekday(page, "Freitag").getByRole("radio", { name: "halb" }).check();
  await eves(page).check();
  await next(page).click();
  await allowance(page).fill("27,5");
  await back(page).click();
  await back(page).click();
  await dialog(page).getByRole("button", { name: "EN", exact: true }).click();
  await expect(heading(page, 1)).toHaveAccessibleName("Step 1 of 3: Where do you work?");
  await expect(dialog(page).getByRole("checkbox", { name: /^Assumption Day/ })).toBeChecked();
  await next(page).click();
  await expect(heading(page, 2)).toHaveAccessibleName("Step 2 of 3: Your working time");
  await expect(dialog(page).getByRole("group", { name: "Work week" })).toBeVisible();
  await expectNames(weekday(page, "Friday").getByRole("radio"), ["free", "half", "full"]);
  await expect(weekday(page, "Friday").getByRole("radio", { name: "half" })).toBeChecked();
  await expect(eves(page)).toBeChecked();
  const unit = dialog(page).getByRole("group", { name: "Smallest leave unit" });
  await expectNames(unit.getByRole("radio"), [/^Half days/, /^Whole days only/]);
  await expect(dialog(page).getByRole("button")).toHaveText(["", "Cancel", "Back", "Continue"]);
  await next(page).click();
  await expect(heading(page, 3)).toHaveAccessibleName("Step 3 of 3: Period and allowance");
  await expectNames(period(page).getByRole("radio"), [
    "Calendar year January to December 2027",
    "Calendar year and the next January January 2027 to January 2028 – so you see the bridge days around New Year",
    "Custom period",
  ]);
  await expect(yearSelect(page)).toHaveAccessibleDescription("From October restlos suggests the next year.");
  await expect(allowance(page)).toHaveValue("27,5");
  const answers = summary(page);
  await expect(answers).toContainText("Bavaria, Germany");
  await expect(answers).toContainText("4.5 working days");
  await expect(answers).toContainText("27.5 days");
  await expect(create(page)).toHaveText("Create plan");
  // A text in the dialog that is still German would show here.
  const german = /Schritt|Zeitraum|Kontingent|Tage\b|Arbeitswoche|Abbrechen|Zurück|Weiter|Januar\b/;
  expect(await dialog(page).innerText()).not.toMatch(german);
  await expectNoPageProblems(page);
});

test.describe("axe", () => {
  test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
  test.use({ bypassCSP: true });

  test("axe on the ways-in page", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Neuer Plan" }).click();
    await expect(waysHeading(page)).toBeFocused();
    expect(await axeViolations(page)).toEqual([]);
    await dialog(page).getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog(page)).toBeHidden();
    // With a plan file whose changes are unsaved: the next period and the note.
    const text = editedPlan(await exampleText(page), (file) => (file.contract.name = "Test AG"));
    await openThroughInput(page, jsonFile("test.urlaub.json", text));
    await cell(page, 6, 14).click();
    await expect(page.getByTestId("file-status")).toHaveText("test.urlaub.json – ungespeicherte Änderungen");
    await newFromFileMenu(page);
    await page.getByRole("dialog", { name: "Ungespeicherte Änderungen" }).getByRole("button", { name: "Nicht speichern" }).click();
    await expect(waysHeading(page)).toBeFocused();
    await expect(unsavedNote(page)).toBeVisible();
    await expect(nextWay(page)).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });

  test("axe on step 1", async ({ page }) => {
    await openNew(page);
    expect(await axeViolations(page)).toEqual([]);
    // With the error below the state.
    await stateSelect(page).focus();
    await page.keyboard.press("Enter");
    await expect(stateSelect(page)).toHaveAttribute("aria-invalid", "true");
    expect(await axeViolations(page)).toEqual([]);
    // With the local rules of Bavaria.
    await stateSelect(page).selectOption("BY");
    await expect(dialog(page).getByRole("checkbox")).toHaveCount(2);
    expect(await axeViolations(page)).toEqual([]);
  });

  test("axe on the landing of a new plan", async ({ page }) => {
    await createBerlin(page);
    await expect(firstSaveNote(page)).toBeVisible();
    await expect(hintLine(page)).toHaveText(RESTING.pointer);
    expect(await axeViolations(page)).toEqual([]);
  });

  test("axe on steps 2 and 3", async ({ page }) => {
    await openNew(page);
    await placeInBavaria(page);
    expect(await axeViolations(page)).toEqual([]);
    await next(page).click();
    await expect(heading(page, 3)).toBeFocused();
    expect(await axeViolations(page)).toEqual([]);
    // With the box for calendar sources checked.
    await sourcesBox(page).check();
    expect(await axeViolations(page)).toEqual([]);
    // With the error below the allowance, and a custom period with its error.
    await create(page).click();
    await expect(allowance(page)).toHaveAttribute("aria-invalid", "true");
    expect(await axeViolations(page)).toEqual([]);
    await allowance(page).fill("30");
    await period(page).getByRole("radio", { name: "Eigener Zeitraum" }).check();
    await lastMonth(page).getByRole("combobox", { name: "Jahr" }).selectOption("2026");
    await create(page).click();
    await expect(lastMonth(page).getByRole("combobox", { name: "Monat" })).toHaveAttribute("aria-invalid", "true");
    expect(await axeViolations(page)).toEqual([]);
  });
});
