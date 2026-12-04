// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// "An diesem Tag nicht nötig" on a time-off need's problem (docs/dev/en/reference/problems.md): in the problems list
// beside the calendar, in the compact sheet and in the day's detail. A weekly need gets the day as an exception, a
// single-date need loses its entry; the problem goes, the hint line says it, undo brings it back, the saved file
// holds the change and reads back without the problem, and a full entry refuses with its source's name.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { editedPlan, exampleText, expectNoPageProblems, hintLive, jsonFile, openApp, openExampleFromStart, openThroughInput, stubFilePicker, writes } from "./helpers.ts";

const button = (scope: Page | Locator, name: string | RegExp): Locator => scope.getByRole("button", { name, exact: typeof name === "string" });
const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);
const hint = (page: Page): Locator => page.getByTestId("hint-line");

/** A source as the file writes it. */
interface Source {
  readonly id: string;
  readonly entries: readonly { readonly date?: string; readonly except?: readonly string[] }[];
}

/**
 * The needs: "Kita" on the Tuesdays of September 2027 (7, 14, 21 and 28) and on Friday 12 November alone, and "Hort"
 * on the Wednesdays of October 2027, whose entry already has its 400 exceptions (every day from 1 January 2025 on).
 */
function needSources(): object[] {
  const except = Array.from({ length: 400 }, (_, index) => new Date(Date.UTC(2025, 0, 1 + index)).toISOString().slice(0, 10));
  return [
    {
      id: "kita",
      name: { de: "Kita", en: "Daycare" },
      type: "needed",
      color: { slot: "accent-4" },
      visible: true,
      entries: [
        { date: "2027-11-12", name: { de: "Pädagogischer Tag", en: "Staff training day" }, take: "1" },
        {
          match: { type: "range", from: { type: "once", date: "2027-09-01" }, to: { type: "once", date: "2027-09-30" }, weekdays: ["tue"] },
          name: { de: "Abholen dienstags", en: "Tuesday pickup" },
          take: "1",
        },
      ],
    },
    {
      id: "hort",
      name: { de: "Hort", en: "After-school club" },
      type: "needed",
      color: { slot: "accent-5" },
      visible: true,
      entries: [
        {
          match: { type: "range", from: { type: "once", date: "2027-10-01" }, to: { type: "once", date: "2027-10-31" }, weekdays: ["wed"] },
          except,
          name: { de: "Mittwochs", en: "Wednesdays" },
          take: "1",
        },
      ],
    },
  ];
}

function addNeeds(file: Record<string, unknown>): void {
  (file.sources as object[]).push(...needSources());
}

/** Opens the app and the example with the needs of `addNeeds`. */
async function openNeeds(page: Page): Promise<void> {
  await openApp(page);
  await page.evaluate((sources) => {
    const block = document.getElementById("example-plan");
    if (!block?.textContent) throw new Error("The page has no example data block");
    const file = JSON.parse(block.textContent) as { sources: object[] };
    file.sources.push(...sources);
    block.textContent = JSON.stringify(file);
  }, needSources());
  await openExampleFromStart(page);
}

test.describe("in German at 1280 px", () => {
  test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width: 1280, height: 800 } });

  const problems = (page: Page): Locator => page.getByRole("list", { name: /^Probleme \(\d+\)$/ });
  const detail = (page: Page): Locator => page.getByRole("dialog", { name: /^Details für / });

  test("the list: a weekly need's row jumps and dismisses; the next row's button takes the focus, and undo brings the problem back", async ({ page }) => {
    await openNeeds(page);
    const list = problems(page);
    // Four Tuesdays, four Wednesdays and 12 November.
    await expect(list).toHaveAccessibleName("Probleme (9)");
    const row = list.getByRole("listitem").first();
    await expect(row.getByRole("button")).toHaveText([/^7\.\sSept?\.: An diesem Tag brauchst du noch frei\.$/, "An diesem Tag nicht nötig"]);
    await expect(row.getByRole("button").nth(1)).toHaveAccessibleName(/^An diesem Tag nicht nötig, 7\.\sSept?\.$/);
    await row.getByRole("button", { name: /^An diesem Tag nicht nötig/ }).click();
    await expect(list).toHaveAccessibleName("Probleme (8)");
    await expect(hint(page)).toHaveText(/^Freizeit am 7\.\sSept?\. für „Kita“ nicht mehr nötig\.\s*$/);
    await expect(cell(page, 9, 7)).not.toHaveAttribute("aria-label", /Problem/);
    // The row now in its place, 14 September, offers the same: its button has the focus.
    await expect(list.getByRole("listitem").first().getByRole("button", { name: /^An diesem Tag nicht nötig, 14\.\sSept?\.$/ })).toBeFocused();
    await button(page.getByRole("toolbar"), "Rückgängig").click();
    await expect(list).toHaveAccessibleName("Probleme (9)");
    await expect(hintLive(page)).toHaveText(/^Rückgängig: Freizeit am 7\.\sSept?\. nicht mehr nötig\. 8\sTage übrig\.$/);
    await expect(cell(page, 9, 7)).toHaveAttribute("aria-label", /Problem: An diesem Tag brauchst du noch frei\./);
    await expectNoPageProblems(page);
  });

  test("other problems keep their one button", async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => {
      const block = document.getElementById("example-plan");
      if (!block?.textContent) throw new Error("The page has no example data block");
      const file = JSON.parse(block.textContent) as { plan: { days: object[] } };
      file.plan.days.push({ date: "2027-02-13", take: "1" });
      block.textContent = JSON.stringify(file);
    });
    await openExampleFromStart(page);
    await expect(problems(page).getByRole("button")).toHaveCount(1);
    await expect(button(page, "An diesem Tag nicht nötig")).toHaveCount(0);
  });

  test("the detail: a single-date need's entry goes; the focus goes to the detail, and the cell loses its problem", async ({ page }) => {
    await openNeeds(page);
    await cell(page, 11, 12).click({ button: "right" });
    await expect(detail(page)).toContainText("An diesem Tag brauchst du noch frei.");
    // The popover's first focus is not the problem's button.
    await expect(button(detail(page), /^An diesem Tag nicht nötig/)).not.toBeFocused();
    const dismiss = button(detail(page), /^An diesem Tag nicht nötig, 12\.\sNov\.$/);
    await dismiss.click();
    await expect(hint(page)).toHaveText(/^Freizeit am 12\.\sNov\. für „Kita“ nicht mehr nötig\.\s*$/);
    await expect(detail(page)).toBeVisible();
    await expect(detail(page)).not.toContainText("An diesem Tag brauchst du noch frei.");
    await expect(dismiss).toHaveCount(0);
    await expect(detail(page).locator(".detail")).toBeFocused();
    await expect(cell(page, 11, 12)).not.toHaveAttribute("aria-label", /Problem/);
    await expect(problems(page)).toHaveAccessibleName("Probleme (8)");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    await expect(problems(page)).toHaveAccessibleName("Probleme (9)");
    await expect(cell(page, 11, 12)).toHaveAttribute("aria-label", /Problem: An diesem Tag brauchst du noch frei\./);
    await expectNoPageProblems(page);
  });

  test("an entry with 400 exceptions refuses, and the hint line names its source", async ({ page }) => {
    await openNeeds(page);
    const list = problems(page);
    const dismiss = button(list, /^An diesem Tag nicht nötig, 6\.\sOkt\.$/);
    await dismiss.click();
    await expect(hint(page)).toHaveText("Der Eintrag von „Hort“, der diesen Tag betrifft, hat schon 400 Ausnahmen. Entferne eine Ausnahme dieses Eintrags in „Notizen und von Hand geänderte Tage“.");
    await expect(list).toHaveAccessibleName("Probleme (9)");
    await expect(dismiss).toBeFocused();
    await expect(button(page.getByRole("toolbar"), "Rückgängig")).toBeDisabled();
    // The same from the detail: the button stays, with the focus.
    await cell(page, 10, 13).click({ button: "right" });
    const inDetail = button(detail(page), /^An diesem Tag nicht nötig, 13\.\sOkt\.$/);
    await inDetail.click();
    await expect(hint(page)).toHaveText("Der Eintrag von „Hort“, der diesen Tag betrifft, hat schon 400 Ausnahmen. Entferne eine Ausnahme dieses Eintrags in „Notizen und von Hand geänderte Tage“.");
    await expect(inDetail).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("the list shows the full entry's exceptions outside the plan period; removing one makes room for the dismissal", async ({ page }) => {
    await openNeeds(page);
    const dismiss = button(problems(page), /^An diesem Tag nicht nötig, 6\.\sOkt\.$/);
    await dismiss.click();
    await expect(hint(page)).toHaveText("Der Eintrag von „Hort“, der diesen Tag betrifft, hat schon 400 Ausnahmen. Entferne eine Ausnahme dieses Eintrags in „Notizen und von Hand geänderte Tage“.");
    await button(page.getByRole("toolbar"), "Plan").click();
    await button(page.getByRole("dialog", { name: "Planbefehle" }), "Notizen und von Hand geänderte Tage…").click();
    const list = page.getByRole("dialog", { name: "Notizen und von Hand geänderte Tage" });
    // Hort's 400 exceptions, all in 2025 and 2026, show under their own heading, the earliest first, dates as text.
    const outside = list.getByRole("list", { name: "Außerhalb des Planzeitraums" });
    const hort = outside.getByRole("listitem").filter({ hasText: "Hort" });
    await expect(hort).toHaveCount(400);
    const first = hort.first();
    await expect(first).toContainText("1. Januar 2025");
    await expect(first.getByRole("button")).toHaveCount(1);
    // The same day and month in 2026 has a remove button of its own name, with the year.
    await expect(outside.getByRole("button", { name: /^Ausnahme am 1\.\sJan\.\s2026 in „\u2068?Hort\u2069?“ entfernen$/ })).toHaveCount(1);
    await first.getByRole("button", { name: /^Ausnahme am 1\.\sJan\.\s2025 in „\u2068?Hort\u2069?“ entfernen$/ }).click();
    await expect(list.getByRole("status")).toHaveText(/^Ausnahme am 1\.\sJan\.\s2025 in „Hort“ entfernt\.\s*$/);
    await expect(hort).toHaveCount(399);
    await expect(hort.first()).toContainText("2. Januar 2025");
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await dismiss.click();
    await expect(hint(page)).toHaveText(/^Freizeit am 6\.\sOkt\. für „Hort“ nicht mehr nötig\.\s*$/);
    await expect(problems(page)).toHaveAccessibleName("Probleme (8)");
    await expectNoPageProblems(page);
  });
});

test.describe("in English at 1280 px", () => {
  test.use({ locale: "en-GB", viewport: { width: 1280, height: 800 } });

  const problems = (page: Page): Locator => page.getByRole("list", { name: /^Problems \(\d+\)$/ });
  const detail = (page: Page): Locator => page.getByRole("dialog", { name: /^Details for / });

  test("both dismissals are saved through the handle, and the file reads back without their problems", async ({ page }) => {
    await openApp(page);
    const text = editedPlan(await exampleText(page), (file) => {
      file.revision = 1;
      addNeeds(file);
    });
    await stubFilePicker(page, { name: "Plan.rev1.urlaub.json", text });
    await openApp(page);
    await button(page, "Open file").click();
    await expect(problems(page)).toHaveAccessibleName("Problems (9)");
    await button(problems(page), /^Not needed on this day, 7\sSept?$/).click();
    await expect(hint(page)).toHaveText(/^Time off on 7\sSept? no longer needed for “Daycare”\.\s*$/);
    await cell(page, 11, 12).click({ button: "right" });
    await button(detail(page), /^Not needed on this day, 12\sNov$/).click();
    await expect(hint(page)).toHaveText(/^Time off on 12\sNov no longer needed for “Daycare”\.\s*$/);
    await page.keyboard.press("Escape");
    await expect(problems(page)).toHaveAccessibleName("Problems (7)");
    await button(page, "Save").click();
    await expect.poll(() => writes(page)).toHaveLength(1);
    const [written] = await writes(page);
    const file = JSON.parse(written?.text ?? "") as { sources: Source[] };
    const kita = file.sources.find((source) => source.id === "kita");
    // The single-date entry is gone; the weekly one has the exception.
    expect(kita?.entries).toHaveLength(1);
    expect(kita?.entries[0]?.date).toBeUndefined();
    expect(kita?.entries[0]?.except).toEqual(["2027-09-07"]);
    // Read back: neither day has its problem.
    await openApp(page);
    await openThroughInput(page, jsonFile("Plan.rev2.urlaub.json", written?.text ?? ""));
    await expect(problems(page)).toHaveAccessibleName("Problems (7)");
    await expect(cell(page, 9, 7)).not.toHaveAttribute("aria-label", /problem/);
    await expect(cell(page, 11, 12)).not.toHaveAttribute("aria-label", /problem/);
    await expect(cell(page, 9, 14)).toHaveAttribute("aria-label", /problem: You still need time off on this day\./);
    await expectNoPageProblems(page);
  });
});

test.describe("in German at 375 px", () => {
  test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width: 375, height: 800 } });

  test("the details sheet stays open, says the result in its own line and gives the focus to the next row", async ({ page }) => {
    await openNeeds(page);
    await button(page, "Details").click();
    const sheet = page.getByRole("dialog", { name: "Kontingent" });
    await button(sheet, /^An diesem Tag nicht nötig, 7\.\sSept?\.$/).click();
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('[aria-live="polite"]')).toHaveText(/^Freizeit am 7\.\sSept?\. für „Kita“ nicht mehr nötig\.\s*$/);
    await expect(button(sheet, /^An diesem Tag nicht nötig, 14\.\sSept?\.$/)).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("the day's sheet says the result in its own line, and the focus goes to the detail", async ({ page }) => {
    await openNeeds(page);
    await cell(page, 11, 12).click({ button: "right" });
    const sheet = page.getByRole("dialog", { name: /^Details für / });
    await button(sheet, /^An diesem Tag nicht nötig, 12\.\sNov\.$/).click();
    await expect(sheet.locator('[aria-live="polite"]')).toHaveText(/^Freizeit am 12\.\sNov\. für „Kita“ nicht mehr nötig\.\s*$/);
    await expect(sheet).not.toContainText("An diesem Tag brauchst du noch frei.");
    await expect(sheet.locator(".detail")).toBeFocused();
    await expectNoPageProblems(page);
  });
});
