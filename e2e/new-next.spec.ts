// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// New → "Plan für den nächsten Zeitraum" (docs/dev/en/reference/new-plan.md, "Next period"): the page with its focus,
// the period a year later, the allowance hint with the allowance panel's numbers, the include box that follows the
// overlap of the periods, Create with and without the plan's leave, a held text when the leave is left out, a
// failure, the kept answers, Cancel while busy, a plan never saved, and a plan whose period can't move a year later.
// The clock is fixed at 21 November 2026; the example plan runs through 2027.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { axeViolations, editedPlan, exampleText, expectNoPageProblems, jsonFile, openApp, openThroughInput, useFileInput } from "./helpers.ts";

// The CSP is bypassed for axe, whose script the page would block.
test.use({ locale: "de-DE", bypassCSP: true });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-21T12:00:00"));
  await useFileInput(page);
});

const NAME = "Beispiel GmbH (ohne Tarifvertrag, Stand 2026)";
const NO_OVERLAP = "Die Zeiträume überschneiden sich nicht, der neue Plan zeigt damit keine Tage.";
const OVERLAP = "So siehst du im neuen Plan die Tage, die dieser Plan schon verbucht, zum Beispiel im Januar.";
const LEFT_SOURCE_DAYS = `Der Urlaub aus „${NAME}“ kann nicht gezeigt werden: Für diesen Zeitraum wären es zu viele Tage in den Kalenderquellen. Mit einem kürzeren Zeitraum geht es.`;

const dialog = (page: Page): Locator => page.getByRole("dialog", { name: /^(Neuer Plan|New plan)$/ });
const waysHeading = (page: Page): Locator => dialog(page).getByRole("heading", { name: "Wie willst du anfangen?", exact: true });
const nextWay = (page: Page): Locator => dialog(page).getByRole("button", { name: "Plan für den nächsten Zeitraum", exact: true });
const nextHeading = (page: Page): Locator => dialog(page).getByRole("heading", { name: "Plan für den nächsten Zeitraum", exact: true });
const allowance = (page: Page): Locator => dialog(page).getByRole("textbox", { name: "Kontingent in Tagen", exact: true });
const yearSelect = (page: Page): Locator => dialog(page).getByRole("combobox", { name: "Jahr", exact: true });
const include = (page: Page): Locator => dialog(page).getByRole("checkbox", { name: "Urlaub aus diesem Plan im neuen Plan zeigen", exact: true });
/** A period preset, named by its label and then its range. */
const radio = (page: Page, name: string): Locator => dialog(page).getByRole("radio", { name: new RegExp(`^${name} Januar`) });
const button = (page: Page, name: string): Locator => dialog(page).getByRole("button", { name, exact: true });
const title = (page: Page): Locator => page.getByRole("heading", { level: 1 });
const status = (page: Page): Locator => page.getByTestId("file-status");
/** The days with leave of the plan's own: their names say "ganzer Tag Urlaub" or "halber Tag Urlaub". */
const ownLeave = (page: Page): Locator => page.locator('[data-day][aria-label*="Tag Urlaub"]');
const cell = (page: Page, year: number, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(year, month, day))}"]`);

/** Opens the example, saved as the plan file `beispiel.urlaub.json` after `edit`, through the file input. */
async function openPlan(page: Page, edit?: Parameters<typeof editedPlan>[1]): Promise<void> {
  await openApp(page);
  const text = edit === undefined ? await exampleText(page) : editedPlan(await exampleText(page), edit);
  await openThroughInput(page, jsonFile("beispiel.urlaub.json", text));
  await expect(status(page)).toHaveText("beispiel.urlaub.json");
}

/** "Neuer Plan…" from the File menu, then way 1, and the page with the focus on its heading and its fields. */
async function toNextPage(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Datei", exact: true }).click();
  await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
  await expect(waysHeading(page)).toBeFocused();
  await nextWay(page).click();
  await expect(nextHeading(page)).toBeFocused();
  await expect(allowance(page)).toBeVisible();
}

/**
 * Changes the worker's answers to `next` from now on: with `left`, the real file with that reason added; with
 * `failed`, a refusal with that reason; with `hold`, the request waits until `release` is called.
 */
async function stubNext(page: Page, stub: { left: string } | { failed: string } | "hold"): Promise<void> {
  await page.addInitScript((how: { left: string } | { failed: string } | "hold") => {
    // Kept unbound on purpose: it is called with each worker as `this` below.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const send = Worker.prototype.postMessage;
    const state = window as unknown as { release?: () => void; nextSent: number };
    state.nextSent = 0;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: unknown[]) {
      const request = message as { type?: string; id?: number } | null;
      if (request?.type === "next") {
        state.nextSent += 1;
        if (how === "hold") {
          state.release = () => send.call(this, message, ...(rest as [StructuredSerializeOptions]));
          return;
        }
        // The page's handler is in place by now: wrap it for this request's answer.
        const handler = this.onmessage;
        this.onmessage = function (this: Worker, event: MessageEvent) {
          const data = event.data as { id?: number; type?: string };
          if (data.id !== request.id || handler === null) {
            handler?.call(this, event);
            return;
          }
          this.onmessage = handler;
          const changed = "left" in how ? { ...data, left: how.left } : { id: data.id, type: "failed", message: "stubbed", reason: how.failed };
          handler.call(this, { data: changed } as MessageEvent);
        };
      }
      send.call(this, message, ...(rest as [StructuredSerializeOptions]));
    };
  }, stub);
}

test("the page has the focus on its heading, the period a year later and an empty allowance", async ({ page }) => {
  await openPlan(page);
  const remaining = await page.getByTestId("remaining").textContent();
  await toNextPage(page);
  // No step line.
  await expect(nextHeading(page)).toHaveText("Plan für den nächsten Zeitraum");
  expect(await nextHeading(page).evaluate((element) => element.closest("legend")?.closest("fieldset")?.closest("form") !== null)).toBe(true);
  await expect(radio(page, "Kalenderjahr")).toBeChecked();
  await expect(yearSelect(page)).toHaveValue("2028");
  await expect(allowance(page)).toHaveValue("");
  await expect(allowance(page)).toHaveAccessibleDescription(
    `Im Plan Jan – Dez 2027 hattest du 30 Tage, davon sind ${remaining ?? ""} übrig. Gib dein Kontingent für den neuen Zeitraum ein: deinen Jahresurlaub, plus Resturlaub, wenn er übertragen wird.`,
  );
  // The first button is the title row's "?", an icon button without text.
  await expect(dialog(page).getByRole("button")).toHaveText(["", "Abbrechen", "Zurück", "Plan anlegen"]);
  // Without a shared month the box is unchecked and disabled.
  await expect(include(page)).not.toBeChecked();
  await expect(include(page)).toBeDisabled();
  await expect(include(page)).toHaveAccessibleDescription(NO_OVERLAP);
  expect(await axeViolations(page)).toEqual([]);
  // Calendar year 2027 and January 2028 to January 2029 share no month.
  await radio(page, "Kalenderjahr mit Januar danach").check();
  await expect(include(page)).not.toBeChecked();
  await expect(include(page)).toHaveAccessibleDescription(NO_OVERLAP);
  // The English texts.
  await button(page, "Zurück").click();
  await expect(nextWay(page)).toBeFocused();
  await dialog(page).getByRole("button", { name: "EN", exact: true }).click();
  await dialog(page).getByRole("button", { name: "Plan for the next period", exact: true }).click();
  await expect(dialog(page).getByRole("heading", { name: "Plan for the next period", exact: true })).toBeFocused();
  const field = dialog(page).getByRole("textbox", { name: "Allowance in days", exact: true });
  await expect(field).toHaveAccessibleDescription(
    `In the plan Jan – Dec 2027 you had 30 days, ${remaining ?? ""} of them left. Enter your allowance for the new period: your yearly leave, plus remaining leave if it carries over.`,
  );
  await expect(dialog(page).getByRole("checkbox", { name: "Show this plan's leave in the new plan", exact: true })).toHaveAccessibleDescription(
    "The periods don't overlap; the new plan shows no days from it.",
  );
  await expectNoPageProblems(page);
});

test("an overdrawn plan's hint says how many days more were planned", async ({ page }) => {
  await openPlan(page, (file) => (file.plan.allowance = "1"));
  const over = (await page.getByTestId("remaining").textContent())?.replace("−", "");
  await toNextPage(page);
  await expect(allowance(page)).toHaveAccessibleDescription(
    `Im Plan Jan – Dez 2027 hattest du 1 Tag und hast ${over ?? ""} Tage mehr verplant. Gib dein Kontingent für den neuen Zeitraum ein.`,
  );
  await expectNoPageProblems(page);
});

test("Create without the box lands on the new plan with the contract and no days", async ({ page }) => {
  await openPlan(page);
  await expect(ownLeave(page)).not.toHaveCount(0);
  await toNextPage(page);
  await allowance(page).fill("28");
  await button(page, "Plan anlegen").click();
  await expect(dialog(page)).toBeHidden();
  await expect(page).toHaveTitle("• Neuer Plan – restlos");
  await expect(status(page)).toHaveText("Noch nicht gespeichert");
  await expect(title(page)).toHaveText(NAME);
  await expect(title(page)).toBeFocused();
  await expect(page.getByRole("banner")).toContainText("Jan – Dez 2028");
  await expect(page.getByTestId("allowance")).toHaveText("28");
  await expect(ownLeave(page)).toHaveCount(0);
  await expectNoPageProblems(page);
});

test("a plan with the next January checks the box, and the new plan shows that January's leave", async ({ page }) => {
  await openPlan(page, (file) => {
    file.plan.range = { from: "2027-01", to: "2028-01" };
    (file.plan.days as unknown[]).push({ date: "2028-01-03", take: "1" });
  });
  await toNextPage(page);
  await expect(radio(page, "Kalenderjahr mit Januar danach")).toBeChecked();
  await expect(yearSelect(page)).toHaveValue("2028");
  await expect(include(page)).toBeChecked();
  await expect(include(page)).toBeEnabled();
  await expect(include(page)).toHaveAccessibleDescription(OVERLAP);
  // The box follows the period until it is changed; without a shared month it is disabled.
  await radio(page, "Kalenderjahr").check();
  await yearSelect(page).selectOption("2029");
  await expect(include(page)).not.toBeChecked();
  await expect(include(page)).toBeDisabled();
  await expect(include(page)).toHaveAccessibleDescription(NO_OVERLAP);
  await yearSelect(page).selectOption("2028");
  await expect(include(page)).toBeChecked();
  await expect(include(page)).toBeEnabled();
  await include(page).uncheck();
  await radio(page, "Kalenderjahr mit Januar danach").check();
  await expect(include(page)).not.toBeChecked();
  // Once set, the box keeps its value through a period without a shared month.
  await include(page).check();
  await radio(page, "Kalenderjahr").check();
  await yearSelect(page).selectOption("2029");
  await expect(include(page)).toBeDisabled();
  await expect(include(page)).not.toBeChecked();
  await radio(page, "Kalenderjahr mit Januar danach").check();
  await yearSelect(page).selectOption("2028");
  await expect(include(page)).toBeChecked();
  await allowance(page).fill("30");
  await button(page, "Plan anlegen").click();
  await expect(dialog(page)).toBeHidden();
  // The source is named after the old plan's period, not after the contract the new plan keeps.
  await expect(cell(page, 2028, 1, 3)).toHaveAttribute("aria-label", /Urlaub aus anderem Plan, Kalender Urlaub Jan\. 2027 – Jan\. 2028/);
  await expect(ownLeave(page)).toHaveCount(0);
  await expectNoPageProblems(page);
});

test("a left-out leave holds the plan back with a warning until Ohne diesen Urlaub anlegen", async ({ page }) => {
  await stubNext(page, { left: "sourceDays" });
  // A plan with the next January, so the periods share a month and the box is checked.
  await openPlan(page, (file) => (file.plan.range = { from: "2027-01", to: "2028-01" }));
  await toNextPage(page);
  await expect(include(page)).toBeChecked();
  await allowance(page).fill("30");
  await button(page, "Plan anlegen").click();
  const warning = dialog(page).getByRole("alert");
  await expect(warning).toHaveText(LEFT_SOURCE_DAYS);
  await expect(warning).toBeFocused();
  await expect(dialog(page).getByRole("button")).toHaveText(["", "Abbrechen", "Zurück", "Ohne diesen Urlaub anlegen"]);
  // The warning sits above the actions, after the fields.
  const [box, alertBox] = await Promise.all([include(page).boundingBox(), warning.boundingBox()]);
  expect(alertBox!.y).toBeGreaterThan(box!.y);
  expect(await axeViolations(page)).toEqual([]);
  // A change of the period drops the held plan.
  await radio(page, "Kalenderjahr").check();
  await expect(warning).toHaveCount(0);
  await expect(dialog(page).getByRole("button")).toHaveText(["", "Abbrechen", "Zurück", "Plan anlegen"]);
  await radio(page, "Kalenderjahr mit Januar danach").check();
  await button(page, "Plan anlegen").click();
  await expect(warning).toBeFocused();
  // So does a change of the box.
  await include(page).uncheck();
  await expect(warning).toHaveCount(0);
  await include(page).check();
  await button(page, "Plan anlegen").click();
  await expect(warning).toBeFocused();
  // And a change of the allowance: the held file was built with the old one, so Create sends next again.
  const sent = (): Promise<number> => page.evaluate(() => (window as unknown as { nextSent: number }).nextSent);
  expect(await sent()).toBe(3);
  await allowance(page).fill("25");
  await expect(warning).toHaveCount(0);
  await expect(dialog(page).getByRole("button")).toHaveText(["", "Abbrechen", "Zurück", "Plan anlegen"]);
  await button(page, "Plan anlegen").click();
  await expect(warning).toBeFocused();
  expect(await sent()).toBe(4);
  await button(page, "Ohne diesen Urlaub anlegen").click();
  await expect(dialog(page)).toBeHidden();
  await expect(page).toHaveTitle("• Neuer Plan – restlos");
  await expect(title(page)).toHaveText(NAME);
  await expect(page.getByRole("banner")).toContainText("Jan. 2028 – Jan. 2029");
  await expect(page.getByTestId("allowance")).toHaveText("25");
  await expectNoPageProblems(page);
});

const sourcesBox = (page: Page): Locator =>
  dialog(page).getByRole("checkbox", { name: "Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien", exact: true });
const SOURCES_HINT =
  "Eine Kalenderquelle aus einer iCal-Datei hat nur die Termine der Monate, die beim Import gelesen wurden; regelmäßige Wiederholungen gehen weiter. Für den neuen Zeitraum fügst du die Datei, zum Beispiel die Schulferien, noch einmal hinzu.";

test("the next period's page has the box with its hint", async ({ page }) => {
  await openPlan(page);
  await toNextPage(page);
  await expect(sourcesBox(page)).not.toBeChecked();
  await expect(sourcesBox(page)).toHaveAccessibleDescription(SOURCES_HINT);
  // In the page's form, after its fieldset, so it is the last control before the actions.
  const place = await sourcesBox(page).evaluate((box) => ({ form: box.closest("form") !== null, fieldset: box.closest("fieldset") !== null }));
  expect(place).toEqual({ form: true, fieldset: false });
  const [includeBox, box] = await Promise.all([include(page).boundingBox(), sourcesBox(page).boundingBox()]);
  expect(box!.y).toBeGreaterThan(includeBox!.y);
  await sourcesBox(page).check();
  expect(await axeViolations(page)).toEqual([]);
  // The English texts.
  await button(page, "Zurück").click();
  await dialog(page).getByRole("button", { name: "EN", exact: true }).click();
  await dialog(page).getByRole("button", { name: "Plan for the next period", exact: true }).click();
  const english = dialog(page).getByRole("checkbox", { name: "Then add calendar sources, for example school holidays", exact: true });
  await expect(english).toBeChecked();
  await expect(english).toHaveAccessibleDescription(
    "A calendar source from an iCal file holds only the events of the months read at the import; regular repeats go on. For the new period, add the file again, for example the school holidays.",
  );
  await expectNoPageProblems(page);
});

test("the box acts on Ohne diesen Urlaub anlegen", async ({ page }) => {
  await stubNext(page, { left: "sourceDays" });
  await openPlan(page, (file) => (file.plan.range = { from: "2027-01", to: "2028-01" }));
  await toNextPage(page);
  await allowance(page).fill("30");
  await sourcesBox(page).check();
  await button(page, "Plan anlegen").click();
  await expect(dialog(page).getByRole("alert")).toBeFocused();
  await expect(sourcesBox(page)).toBeChecked();
  await button(page, "Ohne diesen Urlaub anlegen").click();
  await expect(dialog(page)).toBeHidden();
  const sources = page.getByRole("dialog", { name: "Kalenderquellen" });
  await expect(sources.getByRole("button", { name: "Aus iCal-Datei…", exact: true })).toBeFocused();
  // After the next period the paragraph has its short form: the box's hint said what to do with the copied sources.
  await expect(sources.locator('[role="status"] + p')).toHaveText("Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist.");
  await page.keyboard.press("Escape");
  await expect(sources).toBeHidden();
  await expect(title(page)).toHaveText(NAME);
  await expect(title(page)).toBeFocused();
  await expectNoPageProblems(page);
});

test("a failed Create shows its alert at the top with the focus, and the answers stay", async ({ page }) => {
  await stubNext(page, { failed: "sourceDays" });
  await openPlan(page);
  await toNextPage(page);
  await allowance(page).fill("30");
  await button(page, "Plan anlegen").click();
  const alert = dialog(page).getByRole("alert");
  await expect(alert).toHaveText("Der Zeitraum ist zu lang für die Kalenderquellen dieses Plans. Wähle einen kürzeren Zeitraum.");
  await expect(alert).toBeFocused();
  // At the top of the page: below the heading, above the period.
  const [top, heading, first] = await Promise.all([alert.boundingBox(), nextHeading(page).boundingBox(), radio(page, "Kalenderjahr").boundingBox()]);
  expect(top!.y).toBeGreaterThan(heading!.y);
  expect(top!.y).toBeLessThan(first!.y);
  await expect(allowance(page)).toHaveValue("30");
  await expect(button(page, "Plan anlegen")).toBeEnabled();
  await expectNoPageProblems(page);
});

test("a wrong allowance shows its error on the field", async ({ page }) => {
  await openPlan(page);
  await toNextPage(page);
  await button(page, "Plan anlegen").click();
  await expect(allowance(page)).toBeFocused();
  await expect(allowance(page)).toHaveAttribute("aria-invalid", "true");
  await expect(allowance(page)).toHaveAccessibleDescription(/Gib eine Zahl ein, zum Beispiel 30 oder 27,5\./);
  await allowance(page).fill("30");
  await expect(allowance(page)).not.toHaveAttribute("aria-invalid", "true");
  await expectNoPageProblems(page);
});

test("Zurück and the way again keep the typed allowance; Cancel drops it", async ({ page }) => {
  await openPlan(page);
  await toNextPage(page);
  await allowance(page).fill("27");
  await radio(page, "Kalenderjahr mit Januar danach").check();
  await button(page, "Zurück").click();
  await expect(nextWay(page)).toBeFocused();
  await nextWay(page).click();
  await expect(nextHeading(page)).toBeFocused();
  await expect(allowance(page)).toHaveValue("27");
  await expect(radio(page, "Kalenderjahr mit Januar danach")).toBeChecked();
  await button(page, "Abbrechen").click();
  await expect(dialog(page)).toBeHidden();
  await toNextPage(page);
  await expect(allowance(page)).toHaveValue("");
  await expect(radio(page, "Kalenderjahr")).toBeChecked();
  // Escape closes as Cancel does.
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await expectNoPageProblems(page);
});

test("Cancel while Create runs keeps the plan on screen", async ({ page }) => {
  await stubNext(page, "hold");
  await openPlan(page);
  await toNextPage(page);
  await allowance(page).fill("30");
  await button(page, "Plan anlegen").click();
  const busy = button(page, "Wird angelegt …");
  await expect(busy).toBeDisabled();
  await expect(button(page, "Zurück")).toBeDisabled();
  await expect(button(page, "Abbrechen")).toBeEnabled();
  await button(page, "Abbrechen").click();
  await expect(dialog(page)).toBeHidden();
  // The answer comes late and is dropped: for a second the title stays the old plan's, so a late open would show.
  await page.evaluate(() => (window as unknown as { release: () => void }).release());
  const opened = await page
    .waitForFunction(() => document.title !== "beispiel.urlaub.json – restlos", undefined, { timeout: 1000 })
    .then(
      () => true,
      () => false,
    );
  expect(opened).toBe(false);
  await expect(page).toHaveTitle("beispiel.urlaub.json – restlos");
  // A booking after it shows the plan on screen still answers.
  await cell(page, 2027, 6, 14).click();
  await expect(status(page)).toHaveText("beispiel.urlaub.json – ungespeicherte Änderungen");
  await expect(dialog(page)).toHaveCount(0);
  await expect(title(page)).toHaveText(NAME);
  await expect(page.getByTestId("allowance")).toHaveText("30");
  await expect(page.getByRole("banner")).toContainText("Jan – Dez 2027");
  await expectNoPageProblems(page);
});

test("a plan never saved and without a contract name is named Neuer Plan", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Neuer Plan" }).click();
  await button(page, "Leerer Plan").click();
  await dialog(page).getByRole("combobox", { name: "Bundesland", exact: true }).selectOption("BE");
  await button(page, "Weiter").click();
  await expect(dialog(page).getByRole("heading", { name: /^Schritt 2 von 3/ })).toBeFocused();
  await button(page, "Weiter").click();
  await expect(dialog(page).getByRole("heading", { name: /^Schritt 3 von 3/ })).toBeFocused();
  await allowance(page).fill("30");
  await button(page, "Plan anlegen").click();
  await expect(dialog(page)).toBeHidden();
  await expect(title(page)).toHaveText("Urlaubsplan");
  await page.getByRole("button", { name: "Datei", exact: true }).click();
  await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Neuer Plan…", exact: true }).click();
  // The new plan counts as changed until its first save, so the prompt comes first.
  await page.getByRole("dialog", { name: "Ungespeicherte Änderungen" }).getByRole("button", { name: "Nicht speichern" }).click();
  await expect(waysHeading(page)).toBeFocused();
  await expect(nextWay(page)).toHaveAccessibleDescription(
    "Übernimmt Arbeitswoche, Tagesregeln und Kalenderquellen aus „Neuer Plan“. Zeitraum und Kontingent gibst du neu an; die verplanten Tage bleiben im alten Plan.",
  );
  await expectNoPageProblems(page);
});

test("a plan in 9998 shows the period error and starts at its own period", async ({ page }) => {
  await openPlan(page, (file) => {
    file.plan.range = { from: "9998-01", to: "9998-12" };
    file.plan.days = [];
    file.plan.notes = [];
    file.plan.overrides = [];
  });
  await toNextPage(page);
  await expect(radio(page, "Kalenderjahr")).toBeChecked();
  await expect(yearSelect(page)).toHaveValue("9998");
  await expect(yearSelect(page)).toHaveAttribute("aria-invalid", "true");
  await expect(yearSelect(page)).toHaveAccessibleDescription(/Wähle ein Jahr von 1583 bis 9998\./);
  // Create doesn't send the plan's own period again.
  await allowance(page).fill("30");
  await button(page, "Plan anlegen").click();
  await expect(yearSelect(page)).toBeFocused();
  await expect(dialog(page)).toBeVisible();
  // Another period clears the error.
  await yearSelect(page).selectOption("2028");
  await expect(yearSelect(page)).not.toHaveAttribute("aria-invalid", "true");
  await expectNoPageProblems(page);
});
