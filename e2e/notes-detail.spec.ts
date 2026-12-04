// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// A day's note and its required work changed by hand in the day detail (docs/dev/en/reference/day-detail.md,
// "Note and required work by hand"): the note under the heading, "(von Hand)" on the Soll line, the buttons at the
// end and the two dialogs: over the sheet, which stays open behind them, or in place of the popover, which shows again
// on the same day when the dialog closes. The day cell's mark and label (docs/dev/en/reference/day-cell.md, "Marks").
import { expect, test, type Locator, type Page } from "@playwright/test";
import beispiel from "../examples/rules/beispiel-gmbh.regeln.json" with { type: "json" };
import { dayFromYmd } from "../src/engine/days.ts";
import { axeViolations, editedPlan, exampleText, expectNoPageProblems, hintLive, jsonFile, openApp, openEditedExample, openExampleFromStart, openGallery, openThroughInput } from "./helpers.ts";

const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);
const detail = (page: Page): Locator => page.getByRole("dialog", { name: /^Details für / });
const noteDialog = (page: Page): Locator => page.getByRole("dialog", { name: /^Notiz für / });
const requiredDialog = (page: Page): Locator => page.getByRole("dialog", { name: /^Soll für .* ändern$/ });

/**
 * Records each text the live region `live` gets from now on, with the number of open modal dialogs at that moment, as
 * the page's `liveTexts`: a text that came while a dialog over the detail was open would not be heard.
 */
async function recordLive(live: Locator): Promise<void> {
  await live.evaluate((element) => {
    const texts: { text: string; dialogs: number }[] = [];
    Object.assign(window, { liveTexts: texts });
    new MutationObserver(() => texts.push({ text: element.textContent.replace(/\s+/g, " ").trim(), dialogs: document.querySelectorAll("dialog[open]").length })).observe(element, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
}

async function liveTexts(page: Page): Promise<{ text: string; dialogs: number }[]> {
  return page.evaluate(() => (window as unknown as { liveTexts: { text: string; dialogs: number }[] }).liveTexts);
}

/** Expects that `text` came into the recorded live region last while `dialogs` modal dialogs were open (0, or 1 for the sheet). */
async function expectSaidAfterClose(page: Page, text: string, dialogs: number): Promise<void> {
  await expect.poll(async () => (await liveTexts(page)).filter((entry) => entry.text.includes(text)).at(-1)?.dialogs).toBe(dialogs);
}

test.describe("in German at 1280 px", () => {
  test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width: 1280, height: 800 } });

  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await expect(page.getByRole("grid", { name: "Kalender" })).toBeVisible();
  });

  test("Flow A: a note is added, edited and deleted; the detail shows it and the hint line says it after the dialog closed", async ({ page }) => {
    await recordLive(hintLive(page));
    await cell(page, 5, 3).click({ button: "right" });
    const popover = detail(page);
    // The buttons come after the leave bar, which keeps the first focus.
    await expect(popover.getByRole("checkbox", { name: "Ganzer Tag" })).toBeFocused();
    const add = popover.getByRole("button", { name: "Notiz hinzufügen…" });
    await add.click();
    const dialog = noteDialog(page);
    await expect(dialog).toHaveAccessibleName("Notiz für Montag, 3. Mai 2027");
    const field = dialog.getByRole("textbox", { name: "Notiz" });
    await expect(field).toBeFocused();
    await expect(field).toHaveAccessibleDescription(/Wird mit dem Plan gespeichert\./);
    // The popover hides while the dialog is open.
    await expect(popover).toBeHidden();
    await field.fill("  Zahnarzt\num 9 Uhr  ");
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden();
    await expect(popover).toBeVisible();
    // The opener keeps its element, with its new text, and takes the focus back.
    const edit = popover.getByRole("button", { name: "Notiz bearbeiten…" });
    await expect(edit).toBeFocused();
    await expect(popover.locator(".note")).toHaveText("Notiz: Zahnarzt\num 9 Uhr", { useInnerText: true });
    await expect(hintLive(page)).toHaveText("Notiz am 3. Mai gespeichert.");
    await expectSaidAfterClose(page, "Notiz am 3. Mai gespeichert.", 0);

    await edit.click();
    await expect(field).toHaveValue("Zahnarzt\num 9 Uhr");
    await field.fill("Arzt");
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden();
    await expect(popover.locator(".note")).toHaveText("Notiz: Arzt");

    await edit.click();
    await dialog.getByRole("button", { name: "Notiz löschen" }).click();
    await expect(dialog).toBeHidden();
    await expect(popover.locator(".note")).toHaveCount(0);
    await expect(add).toBeFocused();
    await expect(hintLive(page)).toHaveText("Notiz am 3. Mai gelöscht.");
    await expectSaidAfterClose(page, "Notiz am 3. Mai gelöscht.", 0);

    // An empty text deletes the note too.
    await add.click();
    await field.fill("Kurz");
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(popover.locator(".note")).toHaveText("Notiz: Kurz");
    await edit.click();
    await field.fill("   ");
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden();
    await expect(popover.locator(".note")).toHaveCount(0);
    await expect(hintLive(page)).toHaveText("Notiz am 3. Mai gelöscht.");

    // The undo names the note's step.
    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();
    await expect(cell(page, 5, 3)).toBeFocused();
    await page.keyboard.press("Control+z");
    await expect(hintLive(page)).toHaveText(/^Rückgängig:\sNotiz\sam\s3\.\sMai\.\s/);
    await expectNoPageProblems(page);
  });

  test("a note in Hebrew is written right to left in the field and shown right to left in the detail", async ({ page }) => {
    await cell(page, 5, 3).click({ button: "right" });
    const popover = detail(page);
    await popover.getByRole("button", { name: "Notiz hinzufügen…" }).click();
    const dialog = noteDialog(page);
    const field = dialog.getByRole("textbox", { name: "Notiz" });
    // Empty, the field follows the page.
    expect(await field.evaluate((element) => element.matches(":dir(ltr)"))).toBe(true);
    await field.pressSequentially("רופא שיניים, 9:00");
    await expect(field).toHaveAttribute("dir", "auto");
    expect(await field.evaluate((element) => element.matches(":dir(rtl)"))).toBe(true);
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden();
    const shown = popover.locator(".note bdi");
    await expect(shown).toHaveText("רופא שיניים, 9:00");
    expect(await shown.evaluate((element) => element.matches(":dir(rtl)"))).toBe(true);
    await expectNoPageProblems(page);
  });

  test("Flow A: Escape keeps a changed text as a draft, which the dialog offers again and can discard", async ({ page }) => {
    await cell(page, 5, 3).click({ button: "right" });
    const popover = detail(page);
    const add = popover.getByRole("button", { name: "Notiz hinzufügen…" });
    await add.click();
    const dialog = noteDialog(page);
    const field = dialog.getByRole("textbox", { name: "Notiz" });
    await field.fill("Entwurf");
    await page.keyboard.press("Escape");
    // Escape closes only the dialog and changes nothing.
    await expect(dialog).toBeHidden();
    await expect(popover).toBeVisible();
    await expect(add).toBeFocused();
    await expect(popover.locator(".note")).toHaveCount(0);

    await add.click();
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("Entwurf");
    await expect(dialog).toContainText("Nicht gespeicherter Entwurf wiederhergestellt.");
    // The focus lands on the field, so its description says that it holds a draft.
    await expect(field).toHaveAccessibleDescription(/^Nicht gespeicherter Entwurf wiederhergestellt\./);
    await dialog.getByRole("button", { name: "Entwurf verwerfen" }).click();
    await expect(field).toHaveValue("");
    await expect(field).toBeFocused();
    await expect(dialog).not.toContainText("Nicht gespeicherter Entwurf wiederhergestellt.");
    await dialog.getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog).toBeHidden();
    await expect(add).toBeFocused();
    await add.click();
    await expect(field).toHaveValue("");
    await expectNoPageProblems(page);
  });

  test("Flow B: a public holiday is raised to a full day, which then costs leave", async ({ page }) => {
    await recordLive(hintLive(page));
    await cell(page, 5, 6).click({ button: "right" });
    const popover = detail(page);
    await expect(popover).toContainText("Kein Urlaub nötig");
    // Without a leave bar the popover takes the first focus: the buttons at the end don't.
    await expect(popover).toBeFocused();
    const change = popover.getByRole("button", { name: "Soll ändern…" });
    await change.click();
    const dialog = requiredDialog(page);
    await expect(dialog).toHaveAccessibleName("Soll für Donnerstag, 6. Mai 2027 ändern");
    const computed = dialog.getByRole("radio", { name: "Wie berechnet (frei)" });
    await expect(computed).toBeChecked();
    await expect(computed).toBeFocused();
    for (const name of ["Kein Soll (frei)", "½ Tag", "1 Tag"]) await expect(dialog.getByRole("radio", { name, exact: true })).not.toBeChecked();
    await expect(dialog.getByRole("button", { name: "Änderung entfernen" })).toHaveCount(0);
    await dialog.getByRole("radio", { name: "1 Tag", exact: true }).check();
    await expect(dialog.getByRole("group", { name: "Freie Zeit" })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden();
    await expect(change).toBeFocused();
    await expect(popover.locator(".part p").first()).toHaveText(/^Soll\s*1\sTag\s*\(von\sHand\)$/);
    await expect(popover.getByRole("list", { name: "Gründe" })).toContainText("Von Hand geändert: 1 Tag");
    await expect(hintLive(page)).toHaveText(/^Soll\sam\s6\.\sMai\sauf\s1\sTag\sgeändert\.\s\d+\sTage?\sübrig\.\s*$/);
    await expectSaidAfterClose(page, "Soll am 6. Mai auf 1 Tag geändert.", 0);
    // The day now has work, so leave on it costs.
    const fullDay = popover.getByRole("checkbox", { name: "Ganzer Tag" });
    await fullDay.click();
    await expect(popover).toContainText(/Kostet\s*1\s*Tag/);
    await expectNoPageProblems(page);
  });

  test("Flow B: a day is lowered to half a day with its free part; the cost follows, and the change can go again", async ({ page }) => {
    await cell(page, 5, 3).click({ button: "right" });
    const popover = detail(page);
    await popover.getByRole("checkbox", { name: "Ganzer Tag" }).click();
    await expect(popover).toContainText(/Kostet\s*1\s*Tag/);
    const change = popover.getByRole("button", { name: "Soll ändern…" });
    await change.click();
    const dialog = requiredDialog(page);
    await expect(dialog.getByRole("radio", { name: "Wie berechnet (1 Tag)" })).toBeChecked();
    await dialog.getByRole("radio", { name: "½ Tag", exact: true }).check();
    const part = dialog.getByRole("group", { name: "Freie Zeit" });
    await expect(part.getByRole("radio", { name: "Frei ist der Nachmittag" })).toBeChecked();
    await part.getByRole("radio", { name: "Frei ist der Vormittag", exact: true }).check();
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden();
    await expect(change).toBeFocused();
    await expect(popover.locator(".part p").first()).toHaveText(/^Soll\s*½\sTag\s*nachmittags\s*\(von\sHand\)$/);
    await expect(popover).toContainText(/Kostet\s*½\s*Tag/);
    await expect(hintLive(page)).toHaveText(/^Soll\sam\s3\.\sMai\sauf\s½\sTag\sgeändert\.\s/);

    // The dialog opens on the change; "Wie berechnet" and Speichern take it away.
    await change.click();
    await expect(dialog.getByRole("radio", { name: "½ Tag" })).toBeChecked();
    await expect(dialog.getByRole("radio", { name: "½ Tag" })).toBeFocused();
    await expect(dialog.getByRole("radio", { name: "Frei ist der Vormittag" })).toBeChecked();
    await expect(dialog.getByRole("button", { name: "Änderung entfernen" })).toBeVisible();
    await dialog.getByRole("radio", { name: "Wie berechnet (1 Tag)", exact: true }).check();
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden();
    await expect(popover.locator(".part p").first()).toHaveText(/^Soll\s*1\sTag\s*$/);
    await expect(popover).toContainText(/Kostet\s*1\s*Tag/);
    await expect(hintLive(page)).toHaveText(/^Änderung\sam\s3\.\sMai\sentfernt\.\s/);
    await page.keyboard.press("Control+z");
    await expect(hintLive(page)).toHaveText(/^Rückgängig:\sSoll\sam\s3\.\sMai\.\s/);
    await expect(popover.locator(".part p").first()).toHaveText(/\(von Hand\)$/);
    await expectNoPageProblems(page);
  });

  test("Flow B: no required work under own leave counts the plan's problems in the hint line", async ({ page }) => {
    await cell(page, 5, 3).click({ button: "right" });
    const popover = detail(page);
    await popover.getByRole("checkbox", { name: "Ganzer Tag" }).click();
    await popover.getByRole("button", { name: "Soll ändern…" }).click();
    const dialog = requiredDialog(page);
    await dialog.getByRole("radio", { name: "Kein Soll (frei)", exact: true }).check();
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden();
    await expect(hintLive(page)).toHaveText(/^Soll\sam\s3\.\sMai\sgeändert:\sfrei\.\sDer\sPlan\shat\sjetzt\s\d+\sProbleme?\.\s/);
    await expect(popover.getByRole("list", { name: "Probleme" })).toContainText("Dieser Urlaub liegt auf einem freien Tag.");
    await expectNoPageProblems(page);
  });

  test("the cell marks a day after a note and after a change by hand, names both, and loses the mark when both go", async ({ page }) => {
    const day = cell(page, 5, 3);
    const mark = day.locator(".by-hand");
    // The example's notes on 7 and 28 May have the mark from the start; 3 May has none.
    await expect(cell(page, 5, 7).locator(".by-hand")).toHaveCount(1);
    await expect(cell(page, 5, 7)).toHaveAccessibleName(/^Freitag, 7\. Mai 2027, Arbeitstag, mit Notiz, /);
    await expect(mark).toHaveCount(0);
    await expect(day).toHaveAccessibleName("Montag, 3. Mai 2027, Arbeitstag, kein Urlaub");

    await day.click({ button: "right" });
    const popover = detail(page);
    await popover.getByRole("button", { name: "Notiz hinzufügen…" }).click();
    await noteDialog(page).getByRole("textbox", { name: "Notiz" }).fill("Zahnarzt");
    await noteDialog(page).getByRole("button", { name: "Speichern" }).click();
    await expect(mark).toHaveCount(1);
    // Only that there is a note, never its text.
    await expect(day).toHaveAccessibleName("Montag, 3. Mai 2027, Arbeitstag, mit Notiz, kein Urlaub");
    await expect(day).toHaveAttribute("title", "Montag, 3. Mai 2027, Arbeitstag, mit Notiz, kein Urlaub");

    await popover.getByRole("button", { name: "Soll ändern…" }).click();
    await requiredDialog(page).getByRole("radio", { name: "½ Tag", exact: true }).check();
    await requiredDialog(page).getByRole("button", { name: "Speichern" }).click();
    await expect(requiredDialog(page)).toBeHidden();
    await expect(mark).toHaveCount(1);
    await expect(day).toHaveAccessibleName("Montag, 3. Mai 2027, halber Arbeitstag, Soll von Hand geändert, mit Notiz, kein Urlaub");

    await popover.getByRole("button", { name: "Notiz bearbeiten…" }).click();
    await noteDialog(page).getByRole("button", { name: "Notiz löschen" }).click();
    await expect(noteDialog(page)).toBeHidden();
    // The change keeps the mark.
    await expect(mark).toHaveCount(1);
    await expect(day).toHaveAccessibleName("Montag, 3. Mai 2027, halber Arbeitstag, Soll von Hand geändert, kein Urlaub");

    await popover.getByRole("button", { name: "Soll ändern…" }).click();
    await requiredDialog(page).getByRole("button", { name: "Änderung entfernen" }).click();
    await expect(requiredDialog(page)).toBeHidden();
    await expect(mark).toHaveCount(0);
    await expect(day).toHaveAccessibleName("Montag, 3. Mai 2027, Arbeitstag, kein Urlaub");
    await expectNoPageProblems(page);
  });

  test("an undo and a redo with the detail open show the note before and after", async ({ page }) => {
    await cell(page, 5, 3).click({ button: "right" });
    const popover = detail(page);
    await popover.getByRole("button", { name: "Notiz hinzufügen…" }).click();
    await noteDialog(page).getByRole("textbox", { name: "Notiz" }).fill("Zahnarzt");
    await noteDialog(page).getByRole("button", { name: "Speichern" }).click();
    const edit = popover.getByRole("button", { name: "Notiz bearbeiten…" });
    await expect(edit).toBeFocused();
    await page.keyboard.press("Control+z");
    await expect(hintLive(page)).toHaveText(/^Rückgängig:\sNotiz\sam\s3\.\sMai\.\s/);
    await expect(popover).toBeVisible();
    await expect(popover.locator(".note")).toHaveCount(0);
    // The same button, with its text back.
    await expect(popover.getByRole("button", { name: "Notiz hinzufügen…" })).toBeFocused();
    await page.keyboard.press("Control+y");
    await expect(hintLive(page)).toHaveText(/^Wiederholt:\sNotiz\sam\s3\.\sMai\.\s/);
    await expect(popover.locator(".note")).toHaveText("Notiz: Zahnarzt");
    await expectNoPageProblems(page);
  });

  test("Escape closes only the dialog, gives the focus back to its button, and a second Escape closes the detail", async ({ page }) => {
    await cell(page, 5, 3).click({ button: "right" });
    const popover = detail(page);
    const change = popover.getByRole("button", { name: "Soll ändern…" });
    await change.focus();
    await page.keyboard.press("Enter");
    const dialog = requiredDialog(page);
    await expect(dialog.getByRole("radio", { name: "Wie berechnet (1 Tag)" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(popover).toBeVisible();
    await expect(change).toBeFocused();
    const add = popover.getByRole("button", { name: "Notiz hinzufügen…" });
    await add.focus();
    await page.keyboard.press("Enter");
    await expect(noteDialog(page).getByRole("textbox", { name: "Notiz" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(noteDialog(page)).toBeHidden();
    await expect(popover).toBeVisible();
    await expect(add).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();
    await expect(cell(page, 5, 3)).toBeFocused();
    await expectNoPageProblems(page);
  });

  for (const kind of ["note", "required"] as const) {
    test(`the help from the ${kind === "note" ? "note" : "required work"} dialog's "?" opens over the dialog and gives the focus back to its "?"`, async ({ page }) => {
      await cell(page, 5, 3).click({ button: "right" });
      const popover = detail(page);
      await popover.getByRole("button", { name: kind === "note" ? "Notiz hinzufügen…" : "Soll ändern…" }).click();
      const dialog = kind === "note" ? noteDialog(page) : requiredDialog(page);
      if (kind === "note") await dialog.getByRole("textbox", { name: "Notiz" }).fill("Entwurf");
      else await dialog.getByRole("radio", { name: "½ Tag", exact: true }).check();
      const help = dialog.getByRole("button", { name: /^Hilfe zu / });
      await help.click();
      const helpDialog = page.getByRole("dialog", { name: "Hilfe", exact: true });
      await expect(helpDialog).toBeVisible();
      await expect(page.locator("dialog[open]")).toHaveCount(2);
      await page.keyboard.press("Escape");
      await expect(helpDialog).toBeHidden();
      await expect(dialog).toBeVisible();
      await expect(help).toBeFocused();
      // The dialog kept what was entered, and the detail comes back when it closes.
      if (kind === "note") await expect(dialog.getByRole("textbox", { name: "Notiz" })).toHaveValue("Entwurf");
      else await expect(dialog.getByRole("radio", { name: "½ Tag", exact: true })).toBeChecked();
      await dialog.getByRole("button", { name: "Abbrechen" }).click();
      await expect(dialog).toBeHidden();
      await expect(popover).toBeVisible();
      await expect(popover.getByRole("button", { name: kind === "note" ? "Notiz hinzufügen…" : "Soll ändern…" })).toBeFocused();
      await expectNoPageProblems(page);
    });
  }

  test("the detail closes when another plan opens, so it never shows the note of the plan before", async ({ page }) => {
    const other = editedPlan(await exampleText(page), (file) => {
      file.plan.notes = [{ date: "2027-05-07", text: "Andere Notiz" }];
    });
    await cell(page, 5, 7).click({ button: "right" });
    const popover = detail(page);
    await expect(popover.locator(".note")).toHaveText("Notiz: Brückentag");
    await openThroughInput(page, jsonFile("anderer.urlaub.json", other));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/anderer|Beispiel/);
    await expect(popover).toBeHidden();
    await expect(page.getByText("Brückentag")).toHaveCount(0);
    await expectNoPageProblems(page);
  });
});

test.describe("in a plan with quarter days", () => {
  test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width: 1280, height: 800 } });

  test("the required work dialog offers a select, which takes the first focus", async ({ page }) => {
    await openEditedExample(page, { contract: { minUnit: "1/4" } });
    await cell(page, 5, 3).click({ button: "right" });
    await detail(page).getByRole("button", { name: "Soll ändern…" }).click();
    const dialog = requiredDialog(page);
    const select = dialog.getByRole("combobox", { name: "Soll" });
    await expect(select).toBeFocused();
    await expect(dialog.getByRole("radio")).toHaveCount(0);
    await expect(select.locator("option")).toHaveCount(6);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(detail(page).getByRole("button", { name: "Soll ändern…" })).toBeFocused();
    await expectNoPageProblems(page);
  });
});

/**
 * Opens the example with three more Info sources, so 16 September 2027 shows a "+", and with a note on that day, a
 * note on Saturday 18 September with leave on it (a problem box on its number) and a change by hand on 20 September.
 */
async function openWithMarks(page: Page): Promise<void> {
  await openApp(page);
  await page.evaluate(() => {
    const block = document.getElementById("example-plan");
    if (!block?.textContent) throw new Error("The page has no example data block");
    type Dated = { date: string };
    const file = JSON.parse(block.textContent) as { sources: object[]; plan: { days: Dated[]; notes: Dated[]; overrides?: Dated[] } };
    const info = (id: string, slot: string, dates: readonly string[]): object => ({ id, name: { de: id, en: id }, type: "info", color: { slot }, visible: true, entries: dates.map((date) => ({ date })) });
    file.sources.push(
      info("lane-two", "accent-4", ["2027-09-13", "2027-09-14", "2027-09-15", "2027-09-16", "2027-09-17"]),
      info("lane-three", "accent-5", ["2027-09-15", "2027-09-16"]),
      info("lane-more", "accent-6", ["2027-09-16"]),
    );
    const byDate = (a: Dated, b: Dated): number => a.date.localeCompare(b.date);
    file.plan.days = [...file.plan.days, { date: "2027-09-18", take: "1" }].sort(byDate);
    file.plan.notes = [...file.plan.notes, { date: "2027-09-16", text: "Messe" }, { date: "2027-09-18", text: "Umzug" }].sort(byDate);
    file.plan.overrides = [...(file.plan.overrides ?? []), { date: "2027-09-20", required: "1/2", part: "end" }].sort(byDate);
    block.textContent = JSON.stringify(file);
  });
  await openExampleFromStart(page);
}

/**
 * The marks that overlap their cell's day number (with the problem box's ring), weekday or "+", one line each, and
 * the marks whose colours aren't `colors` (the triangle's, then its edge's). The triangle with its edge is tested, not
 * its box, against each rectangle with its rounded corner: the problem box's 3 px radius and 1 px ring round the
 * corner nearest to the mark by 4 px, which keeps it clear of the mark in the narrowest month tiles. A ring that
 * would paint over the mark is a fault too.
 */
async function markFaults(page: Page, colors: { mark: string; edge: string }): Promise<string[]> {
  return page.locator("[role=gridcell]:has(.by-hand)").evaluateAll((cells, wanted) => {
    const faults: string[] = [];
    const probe = (value: string): string => {
      const element = document.createElement("span");
      element.style.cssText = `forced-color-adjust: none; background: ${value}`;
      document.body.append(element);
      const color = getComputedStyle(element).backgroundColor;
      element.remove();
      return color;
    };
    const markColor = probe(wanted.mark);
    const edgeColor = probe(wanted.edge);
    for (const cell of cells) {
      const name = cell.getAttribute("aria-label") ?? "?";
      const mark = cell.querySelector(".by-hand");
      if (!mark) continue;
      const box = mark.getBoundingClientRect();
      if (box.width < 6 || box.height < 6) faults.push(`${name}: the mark is ${String(box.width)} × ${String(box.height)}`);
      const rtl = getComputedStyle(cell).direction === "rtl";
      const legs = box.width;
      const others: [string, DOMRect, number][] = [];
      // The radius of an element's corner nearest to the mark.
      const radius = (element: Element): number => parseFloat(getComputedStyle(element).borderStartStartRadius) || 0;
      const digits = cell.querySelector(".digits");
      if (digits) {
        const rect = digits.getBoundingClientRect();
        // The problem box's ring is 1 px wide.
        const ring = digits.classList.contains("problem") ? 1 : 0;
        others.push(["the day number", new DOMRect(rect.x - ring, rect.y - ring, rect.width + 2 * ring, rect.height + 2 * ring), radius(digits) + ring]);
      }
      const weekday = cell.querySelector(".weekday");
      if (weekday) others.push(["the weekday", weekday.getBoundingClientRect(), 0]);
      const more = cell.querySelector(".more");
      if (more) others.push(["the +", more.getBoundingClientRect(), radius(more)]);
      for (const [what, rect, round] of others) {
        // The rectangle's nearest point to the mark's long side, measured along the top and the inline-start edge; a
        // rounded corner lies farther in by (2 − √2) times its radius.
        const across = rtl ? box.right - rect.right : rect.left - box.left;
        const down = rect.top - box.top;
        const far = rtl ? box.right - rect.left : rect.right - box.left;
        const inward = across >= 0 && down >= 0 ? round * (2 - Math.SQRT2) : 0;
        const overlaps = far > 0 && rect.bottom > box.top && Math.max(across, 0) + Math.max(down, 0) + inward < legs;
        if (overlaps) faults.push(`${name}: the mark [${String(box.left)}, ${String(box.top)}, ${String(legs)}] overlaps ${what} [${[rect.left, rect.top, rect.right, rect.bottom].map(String).join(", ")}]`);
      }
      // The rings of today, the selection and the preview paint below the mark: it comes after the ring at its level.
      const ring = cell.querySelector(".ring");
      const level = (element: Element): number => Number.parseInt(getComputedStyle(element).zIndex, 10) || 0;
      if (ring && (!(ring.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING) || level(mark) < level(ring))) {
        faults.push(`${name}: the ring paints over the mark`);
      }
      const edge = getComputedStyle(mark).backgroundColor;
      const triangle = getComputedStyle(mark, "::before").backgroundColor;
      if (triangle !== markColor || edge !== edgeColor) faults.push(`${name}: the mark is ${triangle} on ${edge}, not ${markColor} on ${edgeColor}`);
    }
    return faults;
  }, colors);
}

test.describe("the mark in the calendar", () => {
  test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width: 1280, height: 800 } });

  for (const mode of ["light", "dark", "forced colours"] as const) {
    test(`touches neither the day number, the problem box nor the "+", and stays above today's and the selection's ring, in both views at 1280, 552 and 375 px, ${mode}`, async ({ page }) => {
      // Today is the day changed by hand, 20 September 2027.
      await page.clock.setFixedTime(new Date("2027-09-20T12:00:00"));
      if (mode === "dark") await page.emulateMedia({ colorScheme: "dark" });
      if (mode === "forced colours") await page.emulateMedia({ forcedColors: "active" });
      await openWithMarks(page);
      if (mode === "forced colours") expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
      const colors = mode === "forced colours" ? { mark: "CanvasText", edge: "Canvas" } : { mark: "var(--r-text)", edge: "var(--r-surface)" };
      for (const view of ["Kacheln", "Spalten"] as const) {
        // The view is chosen on the wide toolbar and kept on the narrow window.
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.getByRole("button", { name: view, exact: true }).click();
        // 552 px has the narrowest month tiles (issue 0064, the "+" overlaps the day number in narrow month tiles).
        for (const width of [1280, 552, 375]) {
          await page.setViewportSize({ width, height: 800 });
          await expect(page.locator(".by-hand")).toHaveCount(5);
          await expect(cell(page, 9, 16).locator(".more")).toHaveCount(1);
          await expect(cell(page, 9, 18).locator(".digits.problem")).toHaveCount(1);
          await expect(cell(page, 9, 20)).toHaveAccessibleName(/, halber Arbeitstag, Soll von Hand geändert, /);
          await expect(cell(page, 9, 20)).toHaveClass(/\btoday\b/);
          // The day with the "+" is selected too, from the keyboard: a click would plan leave on it.
          await page.keyboard.press("Escape");
          await cell(page, 9, 16).focus();
          await page.keyboard.press("Shift+ArrowLeft");
          await expect(cell(page, 9, 16)).toHaveAttribute("aria-selected", "true");
          expect(await markFaults(page, colors), `${view} at ${String(width)} px`).toEqual([]);
        }
      }
      await expectNoPageProblems(page);
    });
  }
});

for (const width of [1280, 375] as const) {
  for (const mode of ["light", "dark"] as const) {
    test.describe(`axe on the dialogs at ${String(width)} px, ${mode}`, () => {
      test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width, height: 800 }, colorScheme: mode, bypassCSP: true });

      test("the note dialog and the required work dialog over the detail have no violations", async ({ page }) => {
        await openApp(page);
        await openExampleFromStart(page);
        const day = cell(page, 5, 3);
        await day.scrollIntoViewIfNeeded();
        await day.click({ button: "right" });
        // A popover at 1280 px, a sheet at 375 px.
        const shown = detail(page);
        const add = shown.getByRole("button", { name: "Notiz hinzufügen…" });
        await add.scrollIntoViewIfNeeded();
        await add.click();
        await expect(noteDialog(page).getByRole("textbox", { name: "Notiz" })).toBeFocused();
        expect(await axeViolations(page)).toEqual([]);
        await page.keyboard.press("Escape");
        await expect(noteDialog(page)).toBeHidden();
        await shown.getByRole("button", { name: "Soll ändern…" }).click();
        await requiredDialog(page).getByRole("radio", { name: "½ Tag", exact: true }).check();
        await expect(requiredDialog(page).getByRole("group", { name: "Freie Zeit" })).toBeVisible();
        expect(await axeViolations(page)).toEqual([]);
      });
    });
  }
}

test.describe("in the component gallery", () => {
  test.skip(({ browserName }) => browserName === "webkit", "The gallery is checked in Chromium and Firefox.");
  test.use({ viewport: { width: 1280, height: 800 } });

  test("a detail shows the note saved in it, though its session keeps the same day result", async ({ page }) => {
    await openGallery(page, { section: "day-detail", locale: "de", mode: "light" });
    const sample = page.locator("figure").first();
    await sample.getByRole("button", { name: "Notiz hinzufügen…" }).click();
    const dialog = noteDialog(page);
    await dialog.getByRole("textbox", { name: "Notiz" }).fill("Zahnarzt");
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden();
    await expect(sample.locator(".note")).toHaveText("Notiz: Zahnarzt");
    await expect(sample.getByRole("button", { name: "Notiz bearbeiten…" })).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("a rule set", () => {
  test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width: 1280, height: 800 } });

  test("its detail has no note and no buttons for notes or required work", async ({ page }) => {
    await openApp(page);
    await openThroughInput(page, jsonFile("beispiel-gmbh.regeln.json", JSON.stringify(beispiel)));
    const open = page.getByRole("dialog").filter({ has: page.getByRole("button", { name: "Regelwerk bearbeiten" }) });
    await open.getByRole("button", { name: "Regelwerk bearbeiten" }).click();
    await expect(page.getByRole("grid", { name: "Kalender" })).toBeVisible();
    await cell(page, 5, 7).click({ button: "right" });
    const popover = detail(page);
    await expect(popover).toContainText("Soll");
    await expect(popover.getByRole("button", { name: "Notiz hinzufügen…" })).toHaveCount(0);
    await expect(popover.getByRole("button", { name: "Soll ändern…" })).toHaveCount(0);
    await expect(popover.locator(".note")).toHaveCount(0);
    await expectNoPageProblems(page);
  });
});

/** Expects that `dialog` lies inside a window of 375 × 700 px. */
async function expectFits(dialog: Locator): Promise<void> {
  const box = await dialog.boundingBox();
  expect(box).not.toBeNull();
  if (box) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(700);
  }
}

for (const text of ["100 %", "200 %"] as const) {
  test.describe(`on a phone at 375 px with ${text} text`, () => {
    test.use({ locale: "de-DE", timezoneId: "Europe/Berlin", viewport: { width: 375, height: 700 } });

    test("the note dialog opens over the sheet, fits the window, and the sheet's line says the result", async ({ page }) => {
      await openApp(page);
      if (text === "200 %") await page.evaluate(() => void (document.documentElement.style.fontSize = "32px"));
      await openExampleFromStart(page);
      const day = cell(page, 5, 3);
      await day.scrollIntoViewIfNeeded();
      await day.click({ button: "right" });
      const sheet = detail(page);
      await expect(sheet).toBeVisible();
      const live = sheet.locator(".status[aria-live]");
      await recordLive(live);
      const add = sheet.getByRole("button", { name: "Notiz hinzufügen…" });
      await add.scrollIntoViewIfNeeded();
      await add.click();
      const dialog = noteDialog(page);
      const field = dialog.getByRole("textbox", { name: "Notiz" });
      await expect(field).toBeFocused();
      await expect(page.locator("dialog[open]")).toHaveCount(2);
      await expectFits(dialog);
      await field.fill("Zahnarzt");
      const save = dialog.getByRole("button", { name: "Speichern" });
      await expect(save).toBeInViewport();
      await save.click();
      await expect(dialog).toBeHidden();
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole("button", { name: "Notiz bearbeiten…" })).toBeFocused();
      await expect(live).toHaveText("Notiz am 3. Mai gespeichert.");
      await expectSaidAfterClose(page, "Notiz am 3. Mai gespeichert.", 1);
      await expect(sheet.locator(".note")).toHaveText("Notiz: Zahnarzt");

      // The required work dialog fits too, with its free part shown, the tallest it gets; Escape closes only it.
      await sheet.getByRole("button", { name: "Soll ändern…" }).click();
      const required = requiredDialog(page);
      await expect(required.getByRole("radio", { name: "Wie berechnet (1 Tag)" })).toBeFocused();
      await required.getByRole("radio", { name: "½ Tag", exact: true }).check();
      await expect(required.getByRole("group", { name: "Freie Zeit" })).toBeVisible();
      await expectFits(required);
      const saveRequired = required.getByRole("button", { name: "Speichern" });
      await saveRequired.scrollIntoViewIfNeeded();
      await expect(saveRequired).toBeInViewport();
      await page.keyboard.press("Escape");
      await expect(requiredDialog(page)).toBeHidden();
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole("button", { name: "Soll ändern…" })).toBeFocused();
      await expectNoPageProblems(page);
    });
  });
}
