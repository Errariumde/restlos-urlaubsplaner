// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The Plan settings dialog (docs/dev/en/reference/plan-settings.md) and the toolbar's Plan menu
// (docs/dev/en/reference/controls.md, "Plan menu"): opening it from the wide and the compact toolbar, each field
// changed and applied as one edit, its undo, Cancel and Escape, "Übernehmen" without a change, the warnings before
// "Übernehmen" and where they show, a plan whose work week changes within its period, Save as after an edit, the loading and the failed
// setup data, and axe. The clock is fixed at 21 November 2026.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import {
  axeViolations,
  editedPlan,
  exampleText,
  expectNoPageProblems,
  jsonFile,
  openApp,
  openEditedExample,
  openExampleFromStart,
  openThroughInput,
  stubSavePicker,
  writes,
} from "./helpers.ts";

test.use({ locale: "de-DE" });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-21T12:00:00"));
});

const EXAMPLE_NAME = "Beispiel GmbH (ohne Tarifvertrag, Stand 2026)";
const FULL_WEEK = { mon: "1", tue: "1", wed: "1", thu: "1", fri: "1", sat: "0", sun: "0" };

/** The example as a plan file whose work week changes on 1 September 2027, as a rule set's can: Tuesday becomes a half day. */
async function twoWeeks(page: Page): Promise<string> {
  return editedPlan(await exampleText(page), (file) => {
    file.contract["week"] = [
      { from: "2026-01-01", required: FULL_WEEK },
      { from: "2027-09-01", required: { ...FULL_WEEK, tue: "1/2" } },
    ];
  });
}

const dialog = (page: Page): Locator => page.getByRole("dialog", { name: "Planeinstellungen" });
const title = (page: Page): Locator => dialog(page).getByRole("heading", { level: 2, name: "Planeinstellungen" });
const apply = (page: Page): Locator => dialog(page).getByRole("button", { name: "Übernehmen" });
const cancel = (page: Page): Locator => dialog(page).getByRole("button", { name: "Abbrechen" });
const nameField = (page: Page): Locator => dialog(page).getByRole("textbox", { name: "Name des Plans" });
const stateSelect = (page: Page): Locator => dialog(page).getByRole("combobox", { name: "Bundesland" });
const allowance = (page: Page): Locator => dialog(page).getByRole("textbox", { name: "Kontingent in Tagen" });
const weekday = (page: Page, name: string): Locator => dialog(page).getByRole("group", { name, exact: true });
const period = (page: Page): Locator => dialog(page).getByRole("group", { name: "Zeitraum", exact: true });
const lastMonth = (page: Page): Locator => dialog(page).getByRole("group", { name: "Letzter Monat" });
const warnings = (page: Page): Locator => dialog(page).getByRole("status");
const planButton = (page: Page): Locator => page.getByRole("button", { name: "Plan", exact: true });
const heading = (page: Page): Locator => page.getByRole("heading", { level: 1 });
const hintLine = (page: Page): Locator => page.getByTestId("hint-line");
const undoButton = (page: Page): Locator => page.getByRole("button", { name: "Rückgängig", exact: true });
const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);

/** "Plan" → "Planeinstellungen…", then the form, with the focus on the dialog's title. */
async function openSettings(page: Page): Promise<void> {
  await planButton(page).click();
  await page.getByRole("dialog", { name: "Planbefehle" }).getByRole("button", { name: "Planeinstellungen…" }).click();
  await expect(title(page)).toBeFocused();
  await expect(stateSelect(page)).toBeVisible();
}

/** Scrolls the dialog's content back to its top. */
async function scrollToTop(page: Page): Promise<void> {
  await dialog(page).evaluate((element) => {
    for (const box of element.querySelectorAll("*")) if (box.scrollHeight > box.clientHeight) box.scrollTop = 0;
  });
}

/** Opens the dialog from the wide toolbar's Plan menu, or from Mehr on the compact toolbar below 400 px. */
async function openAnySettings(page: Page, width: number): Promise<void> {
  if (width >= 400) {
    await openSettings(page);
    return;
  }
  await page.getByRole("button", { name: "Mehr", exact: true }).click();
  await page.getByRole("dialog", { name: "Weitere Optionen" }).getByRole("button", { name: "Planeinstellungen…" }).click();
  await expect(title(page)).toBeFocused();
  await expect(stateSelect(page)).toBeVisible();
}

/** Opens the app and the example, then the dialog. */
async function openExampleSettings(page: Page): Promise<void> {
  await openApp(page);
  await openExampleFromStart(page);
  await openSettings(page);
}

/** Opens `text` as the file `Plan.urlaub.json` through the page's file input and waits for its plan. */
async function openFile(page: Page, text: string): Promise<void> {
  await openApp(page);
  await openThroughInput(page, jsonFile("Plan.urlaub.json", text));
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("restlos");
}

test.describe("the Plan menu", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("Plan sits after Datei and opens Planbefehle, whose Planeinstellungen… opens the dialog", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    const group = page.getByRole("toolbar").locator(".group").first();
    await expect(group.getByRole("button")).toHaveText(["Öffnen", "Als eigene Datei speichern", "Datei", "Plan"]);
    await expect(planButton(page)).toHaveAttribute("aria-pressed", "false");
    await planButton(page).click();
    const menu = page.getByRole("dialog", { name: "Planbefehle" });
    await expect(menu.getByRole("button")).toHaveText(["Planeinstellungen…", "Kalenderquellen…", "Notizen und von Hand geänderte Tage…", "Regeln aus Regelwerk aktualisieren…"]);
    await expect(planButton(page)).toHaveAttribute("aria-pressed", "true");
    await menu.getByRole("button", { name: "Planeinstellungen…" }).click();
    await expect(menu).toBeHidden();
    await expect(dialog(page)).toBeVisible();
    await expect(title(page)).toBeFocused();
    await expect(planButton(page)).toHaveAttribute("aria-pressed", "false");
    // The four fieldsets in the order of the form, and the plan's values.
    await expect(dialog(page).getByRole("heading", { level: 3 })).toHaveText(["Name", "Arbeitsort", "Arbeitszeit", "Zeitraum und Kontingent"]);
    await expect(nameField(page)).toHaveValue(EXAMPLE_NAME);
    // The example's name differs in German and English, which a new name replaces.
    await expect(dialog(page).getByText(/Ersetzt den Namen in allen Sprachen\.$/)).toBeVisible();
    await expect(dialog(page).getByText("Land: Deutschland")).toBeVisible();
    await expect(stateSelect(page)).toHaveValue("BY");
    await expect(dialog(page).getByRole("checkbox", { name: /^Mariä Himmelfahrt/ })).toBeChecked();
    await expect(dialog(page).getByRole("checkbox", { name: /^Am 24\. und 31\. Dezember/ })).toHaveCount(0);
    await expect(dialog(page).getByRole("radio", { name: /^Halbe Tage/ })).toBeChecked();
    await expect(period(page).getByRole("radio", { name: /^Kalenderjahr/ }).first()).toBeChecked();
    await expect(allowance(page)).toHaveValue("30");
    await expect(apply(page)).toHaveAttribute("aria-describedby", /.+/);
    await cancel(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(planButton(page)).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("on the compact toolbar", () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test("Planeinstellungen… is in Mehr after the file entries, and Mehr gets the focus back", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await expect(planButton(page)).toHaveCount(0);
    const more = page.getByRole("button", { name: "Mehr", exact: true });
    await more.click();
    const menu = page.getByRole("dialog", { name: "Weitere Optionen" });
    await expect(menu.getByRole("button", { name: /…$|^(Öffnen|Speichern unter|Datei schließen)$/ })).toHaveText([
      "Neuer Plan…",
      "Öffnen",
      "Speichern unter",
      "Als Regelwerk speichern…",
      "Als Kalenderdatei exportieren…",
      "Drucken…",
      "Datei schließen",
      "Planeinstellungen…",
      "Kalenderquellen…",
      "Notizen und von Hand geänderte Tage…",
      "Regeln aus Regelwerk aktualisieren…",
      "Einstellungen…",
    ]);
    // The plan's command is set apart from the file commands by a gap wider than theirs.
    const box = async (name: string) => (await menu.getByRole("button", { name, exact: true }).boundingBox()) ?? { y: 0, height: 0 };
    const [print, close, settings] = [await box("Drucken…"), await box("Datei schließen"), await box("Planeinstellungen…")];
    expect(settings.y - (close.y + close.height)).toBeGreaterThan(close.y - (print.y + print.height));
    await menu.getByRole("button", { name: "Planeinstellungen…" }).click();
    await expect(title(page)).toBeFocused();
    await expect(stateSelect(page)).toBeVisible();
    // No horizontal scroll, neither of the page nor of the dialog.
    const overflow = await page.evaluate(() => {
      const box = document.querySelector("dialog[open]");
      return {
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        dialog: box === null ? -1 : box.scrollWidth - box.clientWidth,
      };
    });
    expect(overflow).toEqual({ page: 0, dialog: 0 });
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(more).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("each field", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("a new name shows in the toolbar; the hint line says so, and Ctrl+Z restores it", async ({ page }) => {
    await openExampleSettings(page);
    await nameField(page).fill("Mein Plan");
    await apply(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(planButton(page)).toBeFocused();
    await expect(heading(page)).toHaveText("Mein Plan");
    await expect(hintLine(page)).toHaveText(/^Planeinstellungen geändert\. \d+\s+Tage übrig\.\s*$/);
    await page.keyboard.press("Control+z");
    await expect(heading(page)).toHaveText(EXAMPLE_NAME);
    await expect(hintLine(page)).toHaveText(/^Rückgängig: Planeinstellungen\. \d+\s+Tage übrig\.\s*$/);
    await expectNoPageProblems(page);
  });

  test("an empty name removes it: the toolbar shows Urlaubsplan", async ({ page }) => {
    await openExampleSettings(page);
    await nameField(page).fill("");
    await apply(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(heading(page)).toHaveText("Urlaubsplan");
    await expectNoPageProblems(page);
  });

  test("a name over 200 characters is refused below the field, which has the focus", async ({ page }) => {
    await openExampleSettings(page);
    await nameField(page).fill("a".repeat(201));
    await apply(page).click();
    await expect(nameField(page)).toBeFocused();
    await expect(nameField(page)).toHaveAttribute("aria-invalid", "true");
    await expect(dialog(page)).toContainText("Der Name darf höchstens 200 Zeichen haben.");
    await expectNoPageProblems(page);
  });

  test("a state change in a plan file brings the new state's holidays, and Ctrl+Z takes them back", async ({ page }) => {
    await openApp(page);
    const text = editedPlan(await exampleText(page), (file) => {
      file.contract["region"] = { country: "DE", state: "BE" };
    });
    await openFile(page, text);
    await expect(cell(page, 8, 15)).not.toHaveAttribute("aria-label", /Feiertag/);
    await openSettings(page);
    await expect(stateSelect(page)).toHaveValue("BE");
    await stateSelect(page).selectOption("BY");
    await dialog(page).getByRole("checkbox", { name: /^Mariä Himmelfahrt/ }).check();
    await apply(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(cell(page, 8, 15)).toHaveAttribute("aria-label", /Feiertag Mariä Himmelfahrt/);
    await expect(hintLine(page)).toHaveText(/^Planeinstellungen geändert\. /);
    await page.keyboard.press("Control+z");
    await expect(cell(page, 8, 15)).not.toHaveAttribute("aria-label", /Feiertag/);
    await expectNoPageProblems(page);
  });

  test("a free Friday changes the required work, and Ctrl+Z restores it", async ({ page }) => {
    await openExampleSettings(page);
    await weekday(page, "Freitag").getByRole("radio", { name: "frei" }).check();
    // The example has leave on six Fridays: 8 January, 2 April, 7 and 28 May, 6 and 13 August.
    await expect(warnings(page)).toHaveText(
      "6 Tage mit Urlaub liegen dann auf freien Tagen und kosten kein Kontingent mehr. Sie stehen unter „Probleme“.",
    );
    await apply(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByRole("list", { name: "Probleme (6)" })).toBeVisible();
    // Friday 18 June 2027 had leave nowhere; it was a working day.
    await expect(cell(page, 6, 18)).toHaveAttribute("aria-label", /arbeitsfrei|Wochenende/);
    await page.keyboard.press("Control+z");
    await expect(cell(page, 6, 18)).toHaveAttribute("aria-label", /Arbeitstag/);
    await expectNoPageProblems(page);
  });

  test("a shorter period warns of the leave outside it, which the problems list then shows", async ({ page }) => {
    await openExampleSettings(page);
    await expect(warnings(page)).toHaveText("");
    await period(page).getByRole("radio", { name: /^Eigener Zeitraum/ }).check();
    await lastMonth(page).getByRole("combobox", { name: "Monat" }).selectOption("6");
    // The example's leave from 2 to 13 August lies after June.
    await expect(warnings(page)).toHaveText(
      "10 Tage mit Urlaub liegen dann außerhalb des Zeitraums. Sie bleiben im Plan und stehen unter „Probleme“, wo du sie entfernen kannst.",
    );
    const described = await apply(page).getAttribute("aria-describedby");
    expect(await warnings(page).getAttribute("id")).toBe(described);
    await apply(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByRole("banner")).toContainText("Jan – Jun 2027");
    const problems = page.getByRole("list", { name: "Probleme (10)" });
    await expect(problems.getByRole("button", { name: /^Urlaub entfernen/ })).toHaveCount(10);
    // Undo restores the period and with it every leave day.
    await page.keyboard.press("Control+z");
    await expect(page.getByRole("banner")).toContainText("Jan – Dez 2027");
    await expect(hintLine(page)).toHaveText(/^Rückgängig: Planeinstellungen\. /);
    await expectNoPageProblems(page);
  });

  test("a period in the next year moves the calendar's Tab stop to a day of the new period", async ({ page }) => {
    await openExampleSettings(page);
    await dialog(page).getByRole("combobox", { name: "Jahr", exact: true }).selectOption("2028");
    await apply(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByRole("banner")).toContainText("Jan – Dez 2028");
    const focusedCell = page.locator('[role="gridcell"]:focus');
    for (let presses = 0; presses < 40 && (await focusedCell.count()) === 0; presses++) await page.keyboard.press("Tab");
    const focused = Number(await focusedCell.getAttribute("data-day"));
    expect(focused).toBeGreaterThanOrEqual(dayFromYmd(2028, 1, 1));
    expect(focused).toBeLessThanOrEqual(dayFromYmd(2028, 12, 31));
    await expectNoPageProblems(page);
  });

  test("a new allowance shows in the allowance panel", async ({ page }) => {
    await openExampleSettings(page);
    await allowance(page).fill("28,5");
    await allowance(page).press("Enter");
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByTestId("allowance")).toHaveText("28½");
    await expectNoPageProblems(page);
  });

  test("an empty allowance and a period of 37 months show their errors, the first one focused", async ({ page }) => {
    await openExampleSettings(page);
    await allowance(page).fill("");
    await period(page).getByRole("radio", { name: /^Eigener Zeitraum/ }).check();
    await lastMonth(page).getByRole("combobox", { name: "Jahr" }).selectOption("2030");
    await lastMonth(page).getByRole("combobox", { name: "Monat" }).selectOption("1");
    await apply(page).click();
    const month = lastMonth(page).getByRole("combobox", { name: "Monat" });
    await expect(month).toBeFocused();
    await expect(month).toHaveAttribute("aria-invalid", "true");
    await expect(dialog(page)).toContainText("Der Zeitraum darf höchstens 36 Monate lang sein.");
    await month.selectOption("12");
    await lastMonth(page).getByRole("combobox", { name: "Jahr" }).selectOption("2027");
    await apply(page).click();
    await expect(allowance(page)).toBeFocused();
    await expect(allowance(page)).toHaveAttribute("aria-invalid", "true");
    await expect(dialog(page)).toContainText("Gib eine Zahl ein, zum Beispiel 30 oder 27,5.");
    await expectNoPageProblems(page);
  });
});

test.describe("leaving the dialog", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("Cancel and Escape change nothing", async ({ page }) => {
    await openExampleSettings(page);
    await nameField(page).fill("Anders");
    await cancel(page).click();
    await expect(dialog(page)).toBeHidden();
    await openSettings(page);
    // Each opening starts from the plan.
    await expect(nameField(page)).toHaveValue(EXAMPLE_NAME);
    await allowance(page).fill("12");
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(heading(page)).toHaveText(EXAMPLE_NAME);
    await expect(page.getByTestId("allowance")).toHaveText("30");
    await expect(undoButton(page)).toBeDisabled();
    await expectNoPageProblems(page);
  });

  test("Übernehmen with nothing changed closes the dialog without an undo step", async ({ page }) => {
    await openExampleSettings(page);
    const before = await hintLine(page).textContent();
    await apply(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(planButton(page)).toBeFocused();
    await expect(undoButton(page)).toBeDisabled();
    await expect(hintLine(page)).toHaveText(before ?? "");
    await expectNoPageProblems(page);
  });
});

test.describe("the warnings and the week", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("a coarser unit names the half days that don't fit it", async ({ page }) => {
    const half = (date: string) => ({ date, take: "1/2" });
    await openEditedExample(page, {
      plan: { days: ["2027-06-14", "2027-06-15", "2027-06-16", "2027-06-17", "2027-06-18"].map(half) },
    });
    await openSettings(page);
    await dialog(page).getByRole("radio", { name: /^Nur ganze Tage/ }).check();
    await expect(warnings(page)).toHaveText(
      /^\s*5 Tage haben Urlaub, der nicht in die neue Einheit passt: 14\. Juni 2027, 15\. Juni 2027, 16\. Juni 2027 und 2 weitere\. Er bleibt, bis du ihn änderst\.$/,
    );
    await dialog(page).getByRole("radio", { name: /^Halbe Tage/ }).check();
    await expect(warnings(page)).toHaveText("");
    await expectNoPageProblems(page);
  });

  test("a plan whose week changes within its period says so, keeps both entries, and Save as writes the edit", async ({ page }) => {
    await stubSavePicker(page, { name: "Copy.urlaub.json" });
    await openApp(page);
    await openFile(page, await twoWeeks(page));
    await openSettings(page);
    await expect(dialog(page)).toContainText(
      "Die Arbeitswoche ändert sich am Mittwoch, 1. September 2027. Änderst du hier einen Tag, gilt deine Woche für den ganzen Zeitraum.",
    );
    // The week of the entry valid on 1 January 2027: Tuesday is a full day.
    await expect(weekday(page, "Dienstag").getByRole("radio", { name: "ganz" })).toBeChecked();
    await nameField(page).fill("Neuer Name");
    await allowance(page).fill("20");
    await apply(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(heading(page)).toHaveText("Neuer Name");
    await page.getByRole("button", { name: "Datei", exact: true }).click();
    await page.getByRole("dialog", { name: "Dateibefehle" }).getByRole("button", { name: "Speichern unter" }).click();
    await expect.poll(() => writes(page)).toHaveLength(1);
    const [written] = await writes(page);
    const file = JSON.parse(written?.text ?? "{}") as { contract: { name: unknown; week: unknown[] }; plan: { allowance: string } };
    expect(file.plan.allowance).toBe("20");
    expect(file.contract.name).toEqual({ de: "Neuer Name", en: "Neuer Name" });
    expect(file.contract.week).toHaveLength(2);
    await expectNoPageProblems(page);
  });
});

for (const size of [
  { width: 1280, height: 800 },
  { width: 375, height: 740 },
]) {
  test.describe(`at ${String(size.width)} × ${String(size.height)}`, () => {
    test.use({ viewport: size });

    test("the unit's warning is in view right after Nur ganze Tage is chosen", async ({ page }) => {
      await openEditedExample(page, { plan: { days: [{ date: "2027-06-14", take: "1/2" }] } });
      await openAnySettings(page, size.width);
      const whole = dialog(page).getByRole("radio", { name: /^Nur ganze Tage/ });
      await whole.scrollIntoViewIfNeeded();
      await whole.check();
      await expect(warnings(page)).toHaveText(/^\s*Ein Tag hat Urlaub, der nicht in die neue Einheit passt/);
      await expect(warnings(page)).toBeInViewport({ ratio: 1 });
      await expect(whole).toBeInViewport();
      await expectNoPageProblems(page);
    });

    test("an invalid allowance keeps the period's warning, and its error shows in view below the field", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      await openAnySettings(page, size.width);
      await period(page).getByRole("radio", { name: /^Eigener Zeitraum/ }).check();
      await lastMonth(page).getByRole("combobox", { name: "Monat" }).selectOption("6");
      const outside = /^\s*10 Tage mit Urlaub liegen dann außerhalb des Zeitraums\./;
      await expect(warnings(page)).toHaveText(outside);
      await allowance(page).fill("abc");
      await expect(warnings(page)).toHaveText(outside);
      await scrollToTop(page);
      await apply(page).click();
      await expect(allowance(page)).toBeFocused();
      await expect(dialog(page).getByText("Gib eine Zahl ein, zum Beispiel 30 oder 27,5.")).toBeInViewport({ ratio: 1 });
      await expect(warnings(page)).toHaveText(outside);
      await expectNoPageProblems(page);
    });

    test("a period of 37 months shows its error in view below the last month", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      await openAnySettings(page, size.width);
      await period(page).getByRole("radio", { name: /^Eigener Zeitraum/ }).check();
      await lastMonth(page).getByRole("combobox", { name: "Jahr" }).selectOption("2030");
      await lastMonth(page).getByRole("combobox", { name: "Monat" }).selectOption("1");
      await scrollToTop(page);
      await apply(page).click();
      await expect(lastMonth(page).getByRole("combobox", { name: "Monat" })).toBeFocused();
      await expect(dialog(page).getByText("Der Zeitraum darf höchstens 36 Monate lang sein.")).toBeInViewport({ ratio: 1 });
      await expectNoPageProblems(page);
    });
  });
}

test.describe("the setup data", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("while it loads, the dialog says so after 300 ms, and Übernehmen waits", async ({ page }) => {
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
    await openExampleFromStart(page);
    await planButton(page).click();
    await page.getByRole("dialog", { name: "Planbefehle" }).getByRole("button", { name: "Planeinstellungen…" }).click();
    await expect(title(page)).toBeFocused();
    await expect(dialog(page).getByRole("status")).toHaveText("Wird geladen …");
    await expect(apply(page)).toBeDisabled();
    await page.evaluate(() => (window as unknown as { release: () => void }).release());
    await expect(stateSelect(page)).toBeVisible();
    await expect(apply(page)).toBeEnabled();
    await expect(title(page)).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("a failed setupData shows its alert with Cancel only", async ({ page }) => {
    await page.addInitScript(() => {
      // Kept unbound on purpose: it is called with each worker as `this` below.
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const send = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: unknown[]) {
        const request = message as { type?: string } | null;
        // An edit of a source the plan doesn't have is refused, which answers "failed" to the setupData request's id.
        const sent =
          request?.type === "setupData" ? { ...request, type: "edit", edit: { kind: "sourceRemove", id: "missing" }, names: { de: "", en: "" } } : message;
        send.call(this, sent, ...(rest as [StructuredSerializeOptions]));
      };
    });
    await openApp(page);
    await openExampleFromStart(page);
    await planButton(page).click();
    await page.getByRole("dialog", { name: "Planbefehle" }).getByRole("button", { name: "Planeinstellungen…" }).click();
    await expect(dialog(page).getByRole("alert")).toHaveText(
      "„Planeinstellungen“ konnte nicht starten. Lade die Seite neu und versuche es noch einmal.",
    );
    await expect(dialog(page).getByRole("button")).toHaveText(["", "Abbrechen"]);
    await cancel(page).click();
    await expect(dialog(page)).toBeHidden();
    await expect(planButton(page)).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("accessibility", () => {
  test.use({ bypassCSP: true, viewport: { width: 1280, height: 800 } });

  test("axe finds no violation in the dialog, with its warning shown", async ({ page }) => {
    await openExampleSettings(page);
    await period(page).getByRole("radio", { name: /^Eigener Zeitraum/ }).check();
    await lastMonth(page).getByRole("combobox", { name: "Monat" }).selectOption("6");
    await expect(warnings(page)).not.toHaveText("");
    expect(await axeViolations(page)).toEqual([]);
  });
});
