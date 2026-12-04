// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The dialog "Notizen und von Hand geänderte Tage" from the Plan menu and the compact More menu: notes, a change by
// hand and the exception of a time-off need under their months, a row's date that jumps to the day,
// a row's "Entfernen" with the focus after it and the dialog's own live line, the empty list, and no entry for a
// rule set on screen.
import { expect, test, type Locator, type Page } from "@playwright/test";
import beispiel from "../examples/rules/beispiel-gmbh.regeln.json" with { type: "json" };
import { dayFromYmd } from "../src/engine/days.ts";
import { axeViolations, expectNoPageProblems, hintLive, jsonFile, openApp, openEditedExample, openExampleFromStart, openThroughInput, useFileInput } from "./helpers.ts";

const TITLE = "Notizen und von Hand geänderte Tage";
const ENTRY = `${TITLE}…`;

const button = (scope: Page | Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });
/** The remove button of Kita's exception on 28 December; the source's name in it is isolated. */
const KITA_EXCEPTION = /^Ausnahme am 28\.\sDez\. in „\u2068?Kita\u2069?“ entfernen$/;
const list = (page: Page): Locator => page.getByRole("dialog", { name: TITLE });
const heading = (page: Page): Locator => list(page).getByRole("heading", { level: 2, name: TITLE });
const live = (page: Page): Locator => list(page).getByRole("status");
const cell = (page: Page, year: number, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(year, month, day))}"]`);
const detail = (page: Page): Locator => page.getByRole("dialog", { name: /^Details für / });

/** "Plan" → the list's entry on the wide toolbar; the dialog's title takes the focus. */
async function openList(page: Page): Promise<void> {
  await button(page.getByRole("toolbar"), "Plan").click();
  await button(page.getByRole("dialog", { name: "Planbefehle" }), ENTRY).click();
  await expect(heading(page)).toBeFocused();
}

/**
 * Opens the app and the example with the rows of the list: its own two notes of 7 and 28 May, three more notes, a
 * change by hand on 11 November and a time-off need "Kita" on Tuesdays with an exception on 28 December.
 */
async function openListExample(page: Page): Promise<void> {
  await openApp(page);
  await page.evaluate(() => {
    const block = document.getElementById("example-plan");
    if (!block?.textContent) throw new Error("The page has no example data block");
    const file = JSON.parse(block.textContent) as { sources: object[]; plan: { notes: object[]; overrides: object[] } };
    file.plan.notes = [
      ...file.plan.notes,
      { date: "2027-07-02", text: "Betriebsfeier ab Mittag" },
      { date: "2027-11-11", text: "Martinsumzug der Kita" },
      { date: "2027-12-24", text: "Der ganze Tag ist frei" },
    ];
    file.plan.overrides = [{ date: "2027-11-11", required: "1/2", part: "end" }];
    file.sources.push({
      id: "kita",
      name: { de: "Kita", en: "Daycare" },
      type: "needed",
      color: { slot: "accent-4" },
      visible: true,
      entries: [
        {
          match: { type: "range", from: { type: "once", date: "2027-09-01" }, to: { type: "once", date: "2027-12-31" }, weekdays: ["tue"] },
          except: ["2027-12-28"],
          name: { de: "Abholen dienstags", en: "Tuesday pickup" },
          take: "1/2",
          part: "end",
        },
      ],
    });
    block.textContent = JSON.stringify(file);
  });
  await openExampleFromStart(page);
}

/** The rows' contents, without the isolating marks around the free text and with white space as toHaveText has it. */
async function rowTexts(page: Page): Promise<string[]> {
  const texts = await list(page).locator("li .text").allTextContents();
  return texts.map((text) => text.replace(/[⁨⁩]/g, "").replace(/\s+/g, " ").trim());
}

test.describe("in German at 1280 px", () => {
  test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width: 1280, height: 800 } });

  test("the Plan menu opens the example's rows under their months; Escape gives the focus back to Plan", async ({ page }) => {
    await openListExample(page);
    await openList(page);
    await expect(list(page).getByRole("heading", { level: 3 })).toHaveText(["Mai 2027", "Juli 2027", "November 2027", "Dezember 2027"]);
    expect(await rowTexts(page)).toEqual([
      "Notiz: Brückentag",
      "Notiz: Brückentag",
      "Notiz: Betriebsfeier ab Mittag",
      "Notiz: Martinsumzug der Kita",
      "Soll: ½ Tag (wie berechnet: 1 Tag)",
      "Notiz: Der ganze Tag ist frei",
      "Ausnahme: „Kita“ braucht an diesem Tag keine Freizeit",
    ]);
    // Each row's date is a button inside the period; each row has its "Entfernen", named by its kind and date, an
    // exception's by its source too.
    await expect(list(page).locator("li .jump")).toHaveCount(7);
    await expect(button(list(page), "Freitag, 2. Juli 2027")).toBeVisible();
    await expect(list(page).getByRole("button", { name: /entfernen$/ })).toHaveText(Array<string>(7).fill("Entfernen"));
    await expect(button(list(page), "Änderung am 11. Nov. entfernen")).toBeVisible();
    await expect(list(page).getByRole("button", { name: KITA_EXCEPTION })).toBeVisible();
    await expect(live(page)).toHaveText("");
    await page.keyboard.press("Escape");
    await expect(list(page)).toBeHidden();
    await expect(button(page.getByRole("toolbar"), "Plan")).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("a row's date in another month closes the dialog, scrolls to the day and opens its detail with the focus in it", async ({ page }) => {
    await openListExample(page);
    await expect(cell(page, 2027, 12, 24)).not.toBeInViewport();
    await openList(page);
    await button(list(page), "Freitag, 24. Dezember 2027").click();
    await expect(list(page)).toBeHidden();
    await expect(detail(page)).toBeVisible();
    await expect(detail(page)).toContainText("24. Dezember 2027");
    await expect(cell(page, 2027, 12, 24)).toBeInViewport();
    // The focus is in the detail, not back on the menu's button.
    await expect.poll(() => detail(page).evaluate((element) => element.contains(document.activeElement))).toBe(true);
    await expect(button(page.getByRole("toolbar"), "Plan")).not.toBeFocused();
    await expectNoPageProblems(page);
  });

  test("removing a note, a change and the last exception: the row in its place takes the focus, and the live line says it once", async ({ page }) => {
    await openListExample(page);
    await openList(page);
    // The only row of July: the next row, the note of 11 November, takes its place.
    await button(list(page), "Notiz am 2. Juli entfernen").click();
    await expect(live(page)).toHaveText("Notiz am 2. Juli entfernt.");
    await expect(button(list(page), "Notiz am 11. Nov. entfernen")).toBeFocused();
    await expect(list(page).getByRole("heading", { level: 3 })).toHaveText(["Mai 2027", "November 2027", "Dezember 2027"]);
    // The change, the last row of November: the next month's first row, the note of 24 December.
    await button(list(page), "Änderung am 11. Nov. entfernen").click();
    await expect(live(page)).toContainText("Änderung am 11. Nov. entfernt.");
    await expect(button(list(page), "Notiz am 24. Dez. entfernen")).toBeFocused();
    // The exception, the last row of the list: the row before it.
    await list(page).getByRole("button", { name: KITA_EXCEPTION }).click();
    await expect(live(page)).toHaveText("Ausnahme am 28. Dez. in „Kita“ entfernt.");
    await expect(button(list(page), "Notiz am 24. Dez. entfernen")).toBeFocused();
    expect(await rowTexts(page)).toHaveLength(4);
    // The hint line behind the dialog shows the last result without announcing it.
    await expect(hintLive(page)).not.toContainText("entfernt");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("hint-line")).toContainText("Ausnahme am 28. Dez. in „Kita“ entfernt.");
    await expect(hintLive(page)).not.toContainText("entfernt");
    // Three undo steps bring the rows back.
    for (let step = 0; step < 3; step++) await button(page.getByRole("toolbar"), "Rückgängig").click();
    await openList(page);
    expect(await rowTexts(page)).toHaveLength(7);
    await expectNoPageProblems(page);
  });

  test("a row outside the plan period shows its date as text; removing the only row leaves the empty text and the focus on the title", async ({ page }) => {
    await openEditedExample(page, {
      plan: {
        notes: [
          { date: "2027-05-03", text: "Arzt" },
          { date: "2026-12-15", text: "Vorher" },
        ],
        overrides: [],
      },
      root: { sources: [] },
    });
    await openList(page);
    await expect(list(page).getByRole("heading", { level: 3 })).toHaveText(["Mai 2027", "Außerhalb des Planzeitraums"]);
    await expect(button(list(page), "Montag, 3. Mai 2027")).toBeVisible();
    await expect(list(page).getByText("Dienstag, 15. Dezember 2026", { exact: true })).toBeVisible();
    await expect(list(page).getByRole("button", { name: "Dienstag, 15. Dezember 2026" })).toHaveCount(0);
    // The last row of the period: the row outside it takes its place. Its name gives the year.
    await button(list(page), "Notiz am 3. Mai entfernen").click();
    await expect(button(list(page), "Notiz am 15. Dez. 2026 entfernen")).toBeFocused();
    await button(list(page), "Notiz am 15. Dez. 2026 entfernen").click();
    await expect(live(page)).toHaveText("Notiz am 15. Dez. 2026 entfernt.");
    await expect(heading(page)).toBeFocused();
    await expect(list(page)).toContainText("Keine Notizen und keine von Hand geänderten Tage. Beides legst du in den Details eines Tages an.");
    await expect(list(page).getByRole("heading", { level: 3 })).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  test("a rule set on screen has no entry for the list", async ({ page }) => {
    await useFileInput(page);
    await openApp(page);
    await openThroughInput(page, jsonFile("beispiel-gmbh.regeln.json", JSON.stringify(beispiel)));
    await button(page.getByRole("dialog", { name: /öffnen$/ }), "Regelwerk bearbeiten").click();
    await expect(page.getByText(/^Regelwerk, Revision \d+$/)).toBeVisible();
    await button(page.getByRole("toolbar"), "Regelwerk").click();
    const menu = page.getByRole("dialog", { name: "Regelwerksbefehle" });
    await expect(menu.getByRole("button")).toHaveText(["Regelwerkseinstellungen…", "Kalenderquellen…", "Vorlagen…"]);
    await expect(button(menu, ENTRY)).toHaveCount(0);
  });
});

test.describe("in German at 375 px", () => {
  test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width: 375, height: 800 } });

  test("Mehr holds the entry; the rows fit without horizontal scrolling, and a jump opens the day's sheet", async ({ page }) => {
    await openListExample(page);
    const more = button(page, "Mehr");
    await more.click();
    await button(page.getByRole("dialog", { name: "Weitere Optionen" }), ENTRY).click();
    await expect(heading(page)).toBeFocused();
    expect(await rowTexts(page)).toHaveLength(7);
    const overflow = await list(page).evaluate((element) => {
      const content = element.querySelector(".content");
      return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, content ? content.scrollWidth - content.clientWidth : 0);
    });
    expect(overflow).toBeLessThanOrEqual(0);
    // The note and the change of 11 November each have the date; either jumps to the day.
    await button(list(page), "Donnerstag, 11. November 2027").first().click();
    await expect(list(page)).toBeHidden();
    await expect(detail(page)).toBeVisible();
    await expect(detail(page)).toContainText("11. November 2027");
    await expect.poll(() => detail(page).evaluate((element) => element.contains(document.activeElement))).toBe(true);
    await expectNoPageProblems(page);
  });
});

for (const width of [1280, 375] as const) {
  for (const mode of ["light", "dark"] as const) {
    test.describe(`axe on the list at ${String(width)} px, ${mode}`, () => {
      test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width, height: 800 }, colorScheme: mode, bypassCSP: true });

      test("the list with its rows and its live line has no violations", async ({ page }) => {
        await openListExample(page);
        if (width === 1280) await openList(page);
        else {
          await button(page, "Mehr").click();
          await button(page.getByRole("dialog", { name: "Weitere Optionen" }), ENTRY).click();
          await expect(heading(page)).toBeFocused();
        }
        await button(list(page), "Notiz am 2. Juli entfernen").click();
        await expect(live(page)).toHaveText("Notiz am 2. Juli entfernt.");
        expect(await axeViolations(page)).toEqual([]);
      });
    });
  }
}
