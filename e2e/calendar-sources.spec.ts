// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The Kalenderquellen dialog's list (docs/dev/en/reference/calendar-sources.md): opening it from the Plan menu, the
// More menu and the legend's button, showing and hiding a source, renaming, the colour radios, the move buttons and
// their focus, removing with the confirmation and its undo after the close, the hint line's text after the close, a
// keyboard walk on a phone, and axe. The iCal import page: the KMK and Google files of the reader's tests
// (e2e/fixtures/), the refusals of a first read, Abbrechen and Escape, the undo of an add after the close, and the
// re-reads for other months, half-day times or a time zone with a file of six school years and an Outlook file. The
// page for another plan's leave: an add, "Ersetzen" with a newer revision and its undo, and the refusals of the plan
// itself and of a rule set. The example plan has two sources, "Projektphase" and "Urlaub 2026".
import { expect, test, type Locator, type Page } from "@playwright/test";
import { axeViolations, expectNoPageProblems, openApp, openExampleFromStart } from "./helpers.ts";

test.use({ locale: "de-DE", timezoneId: "Europe/Berlin" });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-21T12:00:00"));
});

const dialog = (page: Page): Locator => page.getByRole("dialog", { name: "Kalenderquellen" });
const title = (page: Page): Locator => dialog(page).getByRole("heading", { level: 2, name: "Kalenderquellen" });
const live = (page: Page): Locator => dialog(page).getByRole("status");
const box = (page: Page, name: string): Locator => dialog(page).getByRole("checkbox", { name, exact: true });
const edit = (page: Page, name: string): Locator => dialog(page).getByRole("button", { name: `„${name}“ bearbeiten`, exact: true });
const button = (page: Page, name: string): Locator => dialog(page).getByRole("button", { name, exact: true });
const nameField = (page: Page): Locator => dialog(page).getByRole("textbox", { name: "Name" });
const hintLine = (page: Page): Locator => page.getByTestId("hint-line");
const legend = (page: Page): Locator => page.getByRole("list", { name: "Legende" });
const legendButton = (page: Page): Locator => page.getByRole("button", { name: "Kalenderquellen bearbeiten…", exact: true });

/** The example with more Info sources after its own, and a source's own colour where `rgb` names one. */
async function openExampleWithSources(page: Page, extra: readonly string[], rgb?: { id: string; color: string }): Promise<void> {
  await openApp(page);
  await page.evaluate(
    ({ names, own }) => {
      const block = document.getElementById("example-plan");
      if (!block?.textContent) throw new Error("The page has no example data block");
      const file = JSON.parse(block.textContent) as { sources: { id: string; color: object }[] };
      for (const name of names) {
        file.sources.push({ id: name.toLowerCase(), name, type: "info", color: { slot: "accent-5" }, visible: true, entries: [{ date: "2027-03-01" }] } as never);
      }
      const source = file.sources.find((item) => item.id === own?.id);
      if (source !== undefined && own !== undefined) source.color = { rgb: own.color };
      block.textContent = JSON.stringify(file);
    },
    { names: extra, own: rgb },
  );
  await openExampleFromStart(page);
}

/** "Plan" → "Kalenderquellen…", with the focus on the dialog's title. */
async function openSources(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("dialog", { name: "Planbefehle" }).getByRole("button", { name: "Kalenderquellen…" }).click();
  await expect(title(page)).toBeFocused();
}

test.describe("on a wide screen", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("Plan → Kalenderquellen… opens the list with an empty live line; Schließen gives the focus back to Plan", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await expect(live(page)).toHaveText("");
    await expect(dialog(page).getByRole("group", { name: "Im Kalender zeigen" }).getByRole("checkbox")).toHaveCount(2);
    await expect(box(page, "Projektphase")).toBeChecked();
    await expect(box(page, "Projektphase")).toHaveAccessibleDescription("Nur anzeigen");
    await expect(box(page, "Urlaub 2026")).toHaveAccessibleDescription(
      "Urlaub aus anderem Plan Auch ausgeblendet zählt sie weiter: Soll, Kosten und Probleme bleiben.",
    );
    await expect(edit(page, "Projektphase")).toHaveText("Bearbeiten");
    await expect(edit(page, "Projektphase")).toHaveAttribute("aria-expanded", "false");
    await button(page, "Schließen").click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Plan", exact: true })).toBeFocused();
    // No action, no result.
    await expect(hintLine(page)).not.toContainText("Projektphase");
    await expectNoPageProblems(page);
  });

  test("the legend's button opens the dialog and gets the focus back", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await expect(legendButton(page)).toBeVisible();
    await legendButton(page).click();
    await expect(title(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(legendButton(page)).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("hides and shows a source; after the close the hint line shows the last result unannounced", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await expect(legend(page).getByText("Projektphase")).toHaveCount(1);
    await openSources(page);
    await box(page, "Projektphase").click();
    await expect(live(page)).toHaveText("„Projektphase“ ist im Kalender ausgeblendet. 8 Tage übrig.");
    await expect(box(page, "Projektphase")).not.toBeChecked();
    await expect(legend(page).getByText("Projektphase")).toHaveCount(0);
    await box(page, "Projektphase").click();
    await expect(live(page)).toHaveText("„Projektphase“ wird im Kalender gezeigt. 8 Tage übrig.");
    await box(page, "Projektphase").click();
    await expect(live(page)).toHaveText("„Projektphase“ ist im Kalender ausgeblendet. 8 Tage übrig.");
    await button(page, "Schließen").click();
    await expect(hintLine(page)).toHaveText("„Projektphase“ ist im Kalender ausgeblendet. 8 Tage übrig.");
    await expect(hintLine(page).locator("[aria-live]")).not.toContainText("Projektphase");
    await page.getByRole("button", { name: "Rückgängig", exact: true }).click();
    await expect(hintLine(page)).toContainText("Rückgängig: Anzeige von „Projektphase“.");
    await expect(legend(page).getByText("Projektphase")).toHaveCount(1);
    await expectNoPageProblems(page);
  });

  test("renames a source on Enter and on leaving the field; Escape and an empty name keep the name", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await edit(page, "Projektphase").click();
    await expect(edit(page, "Projektphase")).toHaveAttribute("aria-expanded", "true");
    await expect(nameField(page)).toHaveValue("Projektphase");
    // The example's name has a German and an English text.
    await expect(nameField(page)).toHaveAccessibleDescription("Ersetzt den Namen in allen Sprachen.");
    // Escape restores the text and keeps the dialog open.
    await nameField(page).fill("Hort");
    await nameField(page).press("Escape");
    await expect(nameField(page)).toHaveValue("Projektphase");
    await expect(dialog(page)).toBeVisible();
    // Enter while an input method composes is the input method's: no rename.
    await nameField(page).fill("Hort");
    await nameField(page).dispatchEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true });
    await nameField(page).press("Escape");
    await expect(nameField(page)).toHaveValue("Projektphase");
    await expect(dialog(page)).toBeVisible();
    await expect(live(page)).toHaveText("");
    // An empty name sends nothing.
    await nameField(page).fill("");
    await nameField(page).press("Enter");
    await expect(dialog(page).getByText("Gib einen Namen ein.")).toBeVisible();
    await expect(nameField(page)).toHaveAttribute("aria-invalid", "true");
    await expect(live(page)).toHaveText("");
    await nameField(page).fill("Projekt");
    await nameField(page).press("Enter");
    await expect(live(page)).toHaveText("„Projektphase“ heißt jetzt „Projekt“. 8 Tage übrig.");
    await expect(box(page, "Projekt")).toBeVisible();
    await expect(nameField(page)).toBeFocused();
    // Leaving the field commits too.
    await nameField(page).fill("Projekt 3");
    await page.keyboard.press("Tab");
    await expect(live(page)).toHaveText("„Projekt“ heißt jetzt „Projekt 3“. 8 Tage übrig.");
    // Only one row is open at a time.
    await edit(page, "Urlaub 2026").click();
    await expect(edit(page, "Projekt 3")).toHaveAttribute("aria-expanded", "false");
    await expect(nameField(page)).toHaveValue("Urlaub 2026");
    await button(page, "Schließen").click();
    await expect(page.getByRole("heading", { level: 3, name: "Legende" })).toBeVisible();
    await expect(legend(page).getByText("Projekt 3")).toHaveCount(1);
    await expect(hintLine(page)).toHaveText("„Projekt“ heißt jetzt „Projekt 3“. 8 Tage übrig.");
    await expectNoPageProblems(page);
  });

  test("chooses a colour without a result; the own colour's radio stays until the dialog closes", async ({ page }) => {
    await openExampleWithSources(page, [], { id: "project", color: "#1a7f37" });
    await openSources(page);
    await edit(page, "Projektphase").click();
    const colors = dialog(page).getByRole("group", { name: "Farbe" });
    await expect(colors.getByRole("radio")).toHaveCount(9);
    const own = colors.getByRole("radio", { name: "Farbe aus der Datei, gezeigt wie Farbe 1" });
    await expect(own).toBeChecked();
    // The arrow keys choose on each key; the ninth radio stays, so the key back returns to it.
    await own.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(colors.getByRole("radio", { name: "Farbe 8", exact: true })).toBeChecked();
    await expect(colors.getByRole("radio")).toHaveCount(9);
    await page.keyboard.press("ArrowRight");
    await expect(own).toBeChecked();
    // The radios show the plan's colour, which the worker's answer brings: click, then wait for it.
    await colors.getByRole("radio", { name: "Farbe 5", exact: true }).click();
    await expect(colors.getByRole("radio", { name: "Farbe 5", exact: true })).toBeChecked();
    // The swatches are 1.5rem.
    const size = await colors.locator(".swatch").first().boundingBox();
    expect(size?.width).toBe(24);
    expect(size?.height).toBe(24);
    await expect(live(page)).toHaveText("");
    await button(page, "Schließen").click();
    await expect(dialog(page)).toBeHidden();
    // No result to show: the colour names itself.
    await expect(hintLine(page)).not.toContainText("Projektphase");
    const line = legend(page).getByRole("listitem").filter({ hasText: "Projektphase" }).locator(".line");
    await expect(line).toHaveAttribute("style", /--r-accent-5/);
    // A new opening has only the eight slots.
    await openSources(page);
    await edit(page, "Projektphase").click();
    await expect(dialog(page).getByRole("group", { name: "Farbe" }).getByRole("radio")).toHaveCount(8);
    await expectNoPageProblems(page);
  });

  test("moves a source; the focus stays on the pressed button, or the other one at the end", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await edit(page, "Urlaub 2026").click();
    await expect(button(page, "Nach unten")).toBeDisabled();
    await expect(button(page, "Nach oben")).toHaveAccessibleDescription("Die Reihenfolge bestimmt, welche Quelle im Tag oben liegt, und ihre Linienart.");
    await button(page, "Nach oben").click();
    await expect(live(page)).toHaveText("„Urlaub 2026“ steht jetzt an Stelle 1 von 2. 8 Tage übrig.");
    await expect(dialog(page).getByRole("listitem").locator(".head label")).toHaveText(["Urlaub 2026", "Projektphase"]);
    await expect(button(page, "Nach oben")).toBeDisabled();
    await expect(button(page, "Nach unten")).toBeFocused();
    await button(page, "Schließen").click();
    await expect(legend(page).getByRole("listitem").filter({ hasText: /^\s*(Urlaub 2026|Projektphase)\s*$/ })).toHaveText(["Urlaub 2026", "Projektphase"]);
    await expect(hintLine(page)).toHaveText("„Urlaub 2026“ steht jetzt an Stelle 1 von 2. 8 Tage übrig.");
    await expectNoPageProblems(page);
  });

  test("removes a source after the confirmation, and the removal is undone after the close", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await edit(page, "Projektphase").click();
    await button(page, "Entfernen").click();
    await expect(dialog(page).getByText("„Projektphase“ entfernen? Du kannst es danach im Plan rückgängig machen.")).toBeVisible();
    await expect(button(page, "Abbrechen")).toBeFocused();
    await button(page, "Abbrechen").click();
    await expect(edit(page, "Projektphase")).toBeFocused();
    await button(page, "Entfernen").click();
    await button(page, "Entfernen").click();
    await expect(live(page)).toHaveText("„Projektphase“ entfernt. 8 Tage übrig.");
    await expect(box(page, "Projektphase")).toHaveCount(0);
    // The next row's checkbox takes the focus.
    await expect(box(page, "Urlaub 2026")).toBeFocused();
    await button(page, "Schließen").click();
    await expect(hintLine(page)).toHaveText("„Projektphase“ entfernt. 8 Tage übrig.");
    await expect(hintLine(page).locator("[aria-live]")).not.toContainText("Projektphase");
    await expect(legend(page).getByText("Projektphase")).toHaveCount(0);
    await page.getByRole("button", { name: "Rückgängig", exact: true }).click();
    await expect(hintLine(page)).toHaveText("Rückgängig: Entfernen von „Projektphase“. 8 Tage übrig.");
    await expect(legend(page).getByText("Projektphase")).toHaveCount(1);
    await expectNoPageProblems(page);
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test("Mehr has Kalenderquellen… after Planeinstellungen…, and Mehr gets the focus back", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    const more = page.getByRole("button", { name: "Mehr", exact: true });
    await more.click();
    const menu = page.getByRole("dialog", { name: "Weitere Optionen" });
    await menu.getByRole("button", { name: "Kalenderquellen…" }).click();
    await expect(menu).toBeHidden();
    await expect(title(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(more).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("the legend's button in the details sheet closes the sheet; Details gets the focus back", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    const details = page.getByRole("button", { name: "Details", exact: true });
    await details.click();
    const sheet = page.getByRole("dialog", { name: "Kontingent" });
    await sheet.getByRole("button", { name: "Kalenderquellen bearbeiten…" }).click();
    await expect(sheet).toBeHidden();
    await expect(title(page)).toBeFocused();
    await button(page, "Schließen").click();
    await expect(dialog(page)).toBeHidden();
    await expect(details).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("by keyboard: a collapsed row is two Tab stops, a rename, two moves and Escape in the confirmation", async ({ page }) => {
    await openExampleWithSources(page, ["Kita"]);
    const more = page.getByRole("button", { name: "Mehr", exact: true });
    await more.click();
    await page.getByRole("dialog", { name: "Weitere Optionen" }).getByRole("button", { name: "Kalenderquellen…" }).click();
    await expect(title(page)).toBeFocused();
    // The add buttons come first, then each collapsed row: its checkbox, then "Bearbeiten".
    await page.keyboard.press("Tab");
    await expect(button(page, "Aus iCal-Datei…")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(button(page, "Urlaub aus anderem Plan…")).toBeFocused();
    for (const name of ["Projektphase", "Urlaub 2026"]) {
      await page.keyboard.press("Tab");
      await expect(box(page, name)).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(edit(page, name)).toBeFocused();
    }
    await page.keyboard.press("Enter");
    await expect(edit(page, "Urlaub 2026")).toHaveAttribute("aria-expanded", "true");
    // The open panel stacks: the move buttons lie one under the other.
    const up = await button(page, "Nach oben").boundingBox();
    const down = await button(page, "Nach unten").boundingBox();
    expect(down!.y).toBeGreaterThan(up!.y + up!.height - 1);
    await page.keyboard.press("Tab");
    await expect(nameField(page)).toBeFocused();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Urlaub 2026 alt");
    await page.keyboard.press("Enter");
    await expect(live(page)).toHaveText("„Urlaub 2026“ heißt jetzt „Urlaub 2026 alt“. 8 Tage übrig.");
    // Tab: the colour radios are one stop, then "Nach oben".
    await page.keyboard.press("Tab");
    await expect(dialog(page).getByRole("group", { name: "Farbe" }).getByRole("radio", { checked: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(button(page, "Nach oben")).toBeFocused();
    // From the second row up: the first place disables "Nach oben", so the focus goes to "Nach unten".
    await page.keyboard.press("Enter");
    await expect(live(page)).toHaveText("„Urlaub 2026 alt“ steht jetzt an Stelle 1 von 3. 8 Tage übrig.");
    await expect(button(page, "Nach unten")).toBeFocused();
    // Down again, the focus stays on "Nach unten"; then up once more from the second row.
    await page.keyboard.press("Enter");
    await expect(live(page)).toHaveText("„Urlaub 2026 alt“ steht jetzt an Stelle 2 von 3. 8 Tage übrig.");
    await expect(button(page, "Nach unten")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(button(page, "Nach oben")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(live(page)).toHaveText("„Urlaub 2026 alt“ steht jetzt an Stelle 1 von 3. 8 Tage übrig.");
    await expect(button(page, "Nach unten")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(button(page, "Entfernen")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(button(page, "Abbrechen")).toBeFocused();
    // Escape in the confirmation is its Abbrechen; a second Escape closes the dialog.
    await page.keyboard.press("Escape");
    await expect(button(page, "Abbrechen")).toHaveCount(0);
    await expect(edit(page, "Urlaub 2026 alt")).toBeFocused();
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(more).toBeFocused();
    await expect(hintLine(page)).toHaveText("„Urlaub 2026 alt“ steht jetzt an Stelle 1 von 3. 8 Tage übrig.");
    // No horizontal scroll.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    await expectNoPageProblems(page);
  });
});

test.describe("axe", () => {
  test.use({ bypassCSP: true, viewport: { width: 1280, height: 800 } });

  test("finds nothing in the open dialog, with a row open and with the remove confirmation", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    expect(await axeViolations(page)).toEqual([]);
    await edit(page, "Urlaub 2026").click();
    await box(page, "Projektphase").click();
    await expect(live(page)).not.toHaveText("");
    expect(await axeViolations(page)).toEqual([]);
    await button(page, "Entfernen").click();
    expect(await axeViolations(page)).toEqual([]);
  });
});

// The specs run in Node; the project has no @types/node. Playwright reads a relative path from the project's root.
declare const Buffer: { from(text: string): unknown; alloc(size: number, fill: string): unknown };

/** A fixture of e2e/fixtures/. */
const fixture = (name: string): string => `e2e/fixtures/${name}`;
const icsButton = (page: Page): Locator => button(page, "Aus iCal-Datei…");
const otherButton = (page: Page): Locator => button(page, "Urlaub aus anderem Plan…");
const icsHeading = (page: Page, file: string): Locator => dialog(page).getByRole("heading", { level: 3, name: `Termine aus „${file}“` });
const refusal = (page: Page): Locator => dialog(page).getByRole("alert");
const meaning = (page: Page, type: string): Locator => dialog(page).getByRole("group", { name: "Was bedeuten diese Termine?" }).getByRole("radio", { name: new RegExp(`^${type}`) });

/** "Aus iCal-Datei…" and the picker it opens, inside its click. */
async function pickIcs(page: Page, files: string | { name: string; mimeType: string; buffer: unknown }, opener: Locator = icsButton(page)): Promise<void> {
  const chooser = page.waitForEvent("filechooser");
  await opener.click();
  await (await chooser).setFiles(files);
}

/** The example without its calendar sources. */
async function openExampleWithoutSources(page: Page): Promise<void> {
  await openApp(page);
  await page.evaluate(() => {
    const block = document.getElementById("example-plan");
    if (!block?.textContent) throw new Error("The page has no example data block");
    const file = JSON.parse(block.textContent) as { sources: unknown[] };
    file.sources = [];
    block.textContent = JSON.stringify(file);
  });
  await openExampleFromStart(page);
}

test.describe("the iCal import", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("a KMK file as Nur anzeigen needs only the type and Hinzufügen; the add is undone and redone after the close", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await pickIcs(page, fixture("kmk.ics"));
    await expect(icsHeading(page, "kmk.ics")).toBeFocused();
    // All-day groups start checked; the name comes from X-WR-CALNAME.
    await expect(dialog(page).getByRole("checkbox", { checked: true })).toHaveCount(7);
    await expect(box(page, "Herbstferien Bayern")).toHaveAccessibleDescription("Ein Termin · 2. Nov. 2026 – 6. Nov. 2026");
    await expect(nameField(page)).toHaveValue("Ferien Bayern 2026/2027");
    // One list has no heading, so it is no group: a group without a name would say nothing.
    await expect(dialog(page).locator('[role="group"]:not([aria-labelledby]):not([aria-label])')).toHaveCount(0);
    await meaning(page, "Nur anzeigen").check();
    await button(page, "Hinzufügen").click();
    await expect(live(page)).toHaveText("„Ferien Bayern 2026/2027“ hinzugefügt. 8 Tage übrig.");
    await expect(box(page, "Ferien Bayern 2026/2027")).toBeFocused();
    await expect(box(page, "Ferien Bayern 2026/2027")).toHaveAccessibleDescription("Nur anzeigen");
    // Every group went into the source: no second pass is offered.
    await expect(button(page, "Weitere Quelle aus „kmk.ics“…")).toHaveCount(0);
    await button(page, "Schließen").click();
    await expect(hintLine(page)).toHaveText("„Ferien Bayern 2026/2027“ hinzugefügt. 8 Tage übrig.");
    await expect(legend(page).getByText("Ferien Bayern 2026/2027")).toHaveCount(1);
    await page.getByRole("button", { name: "Rückgängig", exact: true }).click();
    await expect(hintLine(page)).toHaveText("Rückgängig: Hinzufügen von „Ferien Bayern 2026/2027“. 8 Tage übrig.");
    await expect(legend(page).getByText("Ferien Bayern 2026/2027")).toHaveCount(0);
    await page.getByRole("button", { name: "Wiederholen", exact: true }).click();
    await expect(hintLine(page)).toHaveText("Wiederholt: Hinzufügen von „Ferien Bayern 2026/2027“. 8 Tage übrig.");
    await expect(legend(page).getByText("Ferien Bayern 2026/2027")).toHaveCount(1);
    await expectNoPageProblems(page);
  });

  test("a Google file as Freizeit nötig names the days without time off; a second pass shows what went where", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await pickIcs(page, fixture("google.ics"));
    await expect(icsHeading(page, "google.ics")).toBeFocused();
    await expect(dialog(page).getByRole("heading", { level: 4 })).toHaveText(["Ganztägige Termine", "Termine mit Uhrzeit"]);
    await expect(box(page, "Kita geschlossen")).toBeChecked();
    await expect(box(page, "Zahnarzt")).not.toBeChecked();
    await expect(box(page, "Zahnarzt")).toHaveAccessibleDescription(/Termine mit Uhrzeit, zum Beispiel 08:00–11:30, darum nicht ausgewählt\.$/);
    // The summer holiday of 2015 lies outside the read window and isn't listed.
    await expect(box(page, "Sommerurlaub")).toHaveCount(0);
    // Without a type, Hinzufügen asks for one.
    await button(page, "Hinzufügen").click();
    await expect(dialog(page).getByText("Wähle aus, was die Termine bedeuten.")).toBeVisible();
    await expect(meaning(page, "Nur anzeigen")).toBeFocused();
    await meaning(page, "Freizeit nötig").check();
    await box(page, "Zahnarzt").check();
    // The extent follows the suggestion: the dentist's morning.
    const zahnarzt = dialog(page).getByRole("listitem").filter({ has: page.getByRole("checkbox", { name: "Zahnarzt", exact: true }) });
    await expect(zahnarzt.getByRole("combobox", { name: "Umfang" })).toHaveValue("start");
    await button(page, "Hinzufügen").click();
    // The dentist's 10 March and the closing day of 24 May lack time off; the leave of 7 May covers the other one.
    await expect(live(page)).toHaveText("„Familie“ hinzugefügt. 2 Tage brauchen noch Freizeit. 8 Tage übrig.");
    await expect(box(page, "Familie")).toBeFocused();
    // The second pass: the added groups start unchecked and name their source; the name follows the type.
    const again = button(page, "Weitere Quelle aus „google.ics“…");
    await again.click();
    await expect(icsHeading(page, "google.ics")).toBeFocused();
    await expect(box(page, "Kita geschlossen")).not.toBeChecked();
    await expect(box(page, "Kita geschlossen")).toHaveAccessibleDescription(/Schon in „Familie“$/);
    await meaning(page, "Nur anzeigen").check();
    await expect(nameField(page)).toHaveValue("Familie – Nur anzeigen");
    // Nothing checked: Hinzufügen says so and focuses the first group.
    await button(page, "Hinzufügen").click();
    await expect(dialog(page).getByText("Wähle mindestens eine Gruppe.")).toBeVisible();
    await expect(box(page, "Kita geschlossen")).toBeFocused();
    await button(page, "Abbrechen").click();
    await expect(again).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("refuses a file over 5 MB, a file that isn't iCal, a plan file and a file without events, at the top of the list", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await pickIcs(page, { name: "gross.ics", mimeType: "text/calendar", buffer: Buffer.alloc(5_242_881, "a") });
    await expect(refusal(page)).toHaveText("Die Datei ist größer als 5 MB.");
    await expect(refusal(page)).toBeFocused();
    await pickIcs(page, { name: "notizen.ics", mimeType: "text/calendar", buffer: Buffer.from("Einkaufsliste") });
    await expect(refusal(page)).toHaveText("Das ist keine iCal-Datei (.ics).");
    await expect(refusal(page)).toBeFocused();
    await pickIcs(page, { name: "Partner.urlaub.json", mimeType: "application/json", buffer: Buffer.from('{"kind":"plan"}') });
    await expect(refusal(page)).toHaveText("Das ist keine iCal-Datei (.ics). Einen Plan fügst du mit „Urlaub aus anderem Plan…“ hinzu.");
    const todos = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//restlos//e2e//DE", "BEGIN:VTODO", "UID:todo-1", "DTSTAMP:20261101T000000Z", "SUMMARY:Einkaufen", "END:VTODO", "END:VCALENDAR", ""].join("\r\n");
    await pickIcs(page, { name: "aufgaben.ics", mimeType: "text/calendar", buffer: Buffer.from(todos) });
    await expect(refusal(page).locator("p")).toHaveText("In „aufgaben.ics“ gibt es keine Termine, die die App übernehmen kann.");
    await expect(refusal(page).getByRole("listitem")).toHaveText(["Eine Aufgabe"]);
    await expect(refusal(page)).toBeFocused();
    await expect(title(page)).toBeVisible();
    await expect(icsButton(page)).toBeVisible();
    await expectNoPageProblems(page);
  });

  test("Escape and Abbrechen go back to the list with the focus on Aus iCal-Datei…", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await pickIcs(page, fixture("kmk.ics"));
    await expect(icsHeading(page, "kmk.ics")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(icsHeading(page, "kmk.ics")).toHaveCount(0);
    await expect(dialog(page)).toBeVisible();
    await expect(icsButton(page)).toBeFocused();
    await pickIcs(page, fixture("kmk.ics"));
    await button(page, "Abbrechen").click();
    await expect(icsButton(page)).toBeFocused();
    await expect(live(page)).toHaveText("");
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expectNoPageProblems(page);
  });

  test("Hinzufügen tells a screen reader what is missing: other months for a file without events in them, before the meaning", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    const old = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//restlos//e2e//DE", "BEGIN:VEVENT", "UID:alt-1", "DTSTAMP:20261101T000000Z", "DTSTART;VALUE=DATE:20100301", "SUMMARY:Alt", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
    await pickIcs(page, { name: "alt.ics", mimeType: "text/calendar", buffer: Buffer.from(old) });
    await expect(icsHeading(page, "alt.ics")).toBeFocused();
    const firstMonth = dialog(page).getByRole("group", { name: "Erster Monat" }).getByRole("combobox", { name: "Monat", exact: true });
    const none = dialog(page).locator("p", { hasText: "In diesen Monaten gibt es keine Termine. Wähle andere Monate." });
    await expect(firstMonth).not.toHaveAttribute("aria-invalid", "true");
    await expect(none).not.toHaveClass(/field-error/);
    // No meaning is chosen: the months come first, since only other months can bring groups.
    await button(page, "Hinzufügen").click();
    await expect(firstMonth).toBeFocused();
    await expect(firstMonth).toHaveAttribute("aria-invalid", "true");
    await expect(firstMonth).toHaveAccessibleDescription("In diesen Monaten gibt es keine Termine. Wähle andere Monate.");
    await expect(none).toHaveClass(/field-error/);
    await expect(dialog(page).getByText("Wähle aus, was die Termine bedeuten.")).toHaveCount(0);
    await expect(meaning(page, "Nur anzeigen")).not.toHaveAccessibleDescription("Wähle aus, was die Termine bedeuten.");
    await expect(dialog(page).getByText("Wähle mindestens eine Gruppe.")).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  test("a focused add button keeps the focus while its file is read, and a press on it opens no second picker", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    // The read of the picked file waits until the test releases it, and the file inputs count their clicks.
    await page.evaluate(() => {
      const scope = window as unknown as { releaseRead: () => void; inputClicks: number };
      const gate = new Promise<void>((resolve) => (scope.releaseRead = resolve));
      File.prototype.text = async function (this: File): Promise<string> {
        await gate;
        return new Response(this).text();
      };
      scope.inputClicks = 0;
      document.addEventListener(
        "click",
        (event) => {
          if (event.target instanceof HTMLInputElement && event.target.type === "file") scope.inputClicks++;
        },
        true,
      );
    });
    // The wait starts before the focus moves: Chromium turns on catching the chooser only after Playwright's
    // request has reached the page, which an Enter right after the wait began can overtake. The picker then opens
    // uncaught and the headless browser closes it at once. A round trip to the page in between, here the focus and
    // its check, comes after that request.
    const chooser = page.waitForEvent("filechooser");
    await icsButton(page).focus();
    await expect(icsButton(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await (await chooser).setFiles(fixture("kmk.ics"));
    await expect(icsButton(page)).toHaveAttribute("aria-disabled", "true");
    await expect(icsButton(page)).toBeFocused();
    await expect(icsButton(page)).not.toHaveAttribute("disabled");
    await expect(otherButton(page)).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Enter");
    await icsButton(page).click({ force: true });
    expect(await page.evaluate(() => (window as unknown as { inputClicks: number }).inputClicks)).toBe(1);
    await page.evaluate(() => {
      (window as unknown as { releaseRead: () => void }).releaseRead();
    });
    await expect(icsHeading(page, "kmk.ics")).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("a picker closed without a file keeps the dialog open, with the focus on its add button", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    for (const [adder, accept] of [[icsButton(page), ".ics,text/calendar"], [otherButton(page), ".json,application/json"]] as const) {
      const chooser = page.waitForEvent("filechooser");
      await adder.click();
      await chooser;
      // The browser's cancel event of a file input bubbles, up to the dialog: it is no Escape.
      await dialog(page).locator(`input[type=file][accept="${accept}"]`).dispatchEvent("cancel");
      await expect(dialog(page)).toBeVisible();
      await expect(adder).toBeFocused();
      await expect(adder).not.toHaveAttribute("aria-disabled");
    }
    await expectNoPageProblems(page);
  });

  test("at 50 sources the add buttons are disabled, not only unavailable for a moment", async ({ page }) => {
    await openExampleWithSources(
      page,
      Array.from({ length: 48 }, (_, index) => `Quelle${String(index + 1)}`),
    );
    await openSources(page);
    for (const adder of [icsButton(page), otherButton(page)]) {
      await expect(adder).toHaveAttribute("disabled");
      await expect(adder).not.toHaveAttribute("aria-disabled");
    }
    await expect(dialog(page).getByText("Ein Plan hat höchstens 50 Kalenderquellen. Entferne eine, um eine neue hinzuzufügen.")).toBeVisible();
  });

  test("without sources the legend offers Kalenderquelle hinzufügen…, and the list says where school holidays come from", async ({ page }) => {
    await openExampleWithoutSources(page);
    const add = page.getByRole("button", { name: "Kalenderquelle hinzufügen…", exact: true });
    await expect(add).toBeVisible();
    await add.click();
    await expect(title(page)).toBeFocused();
    await expect(icsButton(page)).toHaveAccessibleDescription(/^Noch keine Kalenderquellen\. Schulferien gibt es als iCal-Datei/);
    await pickIcs(page, fixture("kmk.ics"));
    await meaning(page, "Nur anzeigen").check();
    // Enter in the name field adds.
    await nameField(page).press("Enter");
    await expect(live(page)).toHaveText("„Ferien Bayern 2026/2027“ hinzugefügt. 8 Tage übrig.");
    await button(page, "Schließen").click();
    await expect(add).toHaveCount(0);
    await expect(legendButton(page)).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("re-reads of the iCal import", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  const months = (page: Page): Locator => dialog(page).getByRole("group", { name: "Termine aus diesen Monaten" });
  const end = (page: Page, which: "Erster Monat" | "Letzter Monat", part: "Monat" | "Jahr"): Locator =>
    months(page).getByRole("group", { name: which }).getByRole("combobox", { name: part, exact: true });
  const time = (page: Page, label: string): Locator => dialog(page).getByLabel(label, { exact: true });
  const extent = (page: Page, name: string): Locator =>
    dialog(page).getByRole("listitem").filter({ has: page.getByRole("checkbox", { name, exact: true }) }).getByRole("combobox", { name: "Umfang" });

  test("a file of six school years shows the months with the events outside them; widening them reads the file again", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await pickIcs(page, fixture("ferien-2025-2030.ics"));
    await expect(icsHeading(page, "ferien-2025-2030.ics")).toBeFocused();
    // The plan period 2027 with 60 days on either side, in whole months.
    await expect(end(page, "Erster Monat", "Monat")).toHaveValue("11");
    await expect(end(page, "Erster Monat", "Jahr")).toHaveValue("2026");
    await expect(end(page, "Letzter Monat", "Monat")).toHaveValue("2");
    await expect(end(page, "Letzter Monat", "Jahr")).toHaveValue("2028");
    await expect(months(page)).toHaveAccessibleDescription(
      "18 Termine liegen außerhalb dieser Monate. Termine außerhalb dieser Monate werden nicht übernommen. Regelmäßige Wiederholungen gelten auch darüber hinaus. Verlängerst du den Plan später, importiere die Datei noch einmal.",
    );
    await expect(box(page, "Herbstferien Bayern")).toHaveAccessibleDescription("2 Termine · 2. Nov. 2026 – 5. Nov. 2027");
    // All-day events only: no zone and no half-day times.
    await meaning(page, "Freizeit nötig").check();
    await expect(dialog(page).getByRole("combobox", { name: "Zeitzone für Termine mit Uhrzeit" })).toHaveCount(0);
    await expect(dialog(page).getByRole("group", { name: "Halbtagszeiten" })).toHaveCount(0);
    await end(page, "Letzter Monat", "Jahr").focus();
    await end(page, "Letzter Monat", "Jahr").selectOption("2030");
    await expect(live(page)).toHaveText("Keine Gruppe hat sich geändert.");
    await expect(months(page)).toHaveAccessibleDescription(/^10 Termine liegen außerhalb dieser Monate\./);
    await expect(box(page, "Herbstferien Bayern")).toHaveAccessibleDescription("4 Termine · 2. Nov. 2026 – 2. Nov. 2029");
    await expect(end(page, "Letzter Monat", "Jahr")).toBeFocused();
    // The first month after the last: an error, no read, and Hinzufügen goes to it.
    await end(page, "Erster Monat", "Jahr").selectOption("2031");
    await expect(end(page, "Letzter Monat", "Monat")).toHaveAccessibleDescription("Der letzte Monat liegt vor dem ersten.");
    await button(page, "Hinzufügen").click();
    await expect(end(page, "Letzter Monat", "Monat")).toBeFocused();
    await end(page, "Erster Monat", "Jahr").selectOption("2026");
    await expect(end(page, "Letzter Monat", "Monat")).not.toHaveAttribute("aria-invalid", "true");
    await button(page, "Hinzufügen").click();
    await expect(live(page)).toHaveText(/^„Ferien Bayern 2025–2030“ hinzugefügt\./);
    await expectNoPageProblems(page);
  });

  test("an Outlook file as Freizeit nötig: the half-day times and the zone change an extent, and the live line says so", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await pickIcs(page, fixture("outlook.ics"));
    await expect(icsHeading(page, "outlook.ics")).toBeFocused();
    const halves = dialog(page).getByRole("group", { name: "Halbtagszeiten" });
    // Not for a type without an extent.
    await meaning(page, "Nur anzeigen").check();
    await expect(halves).toHaveCount(0);
    await meaning(page, "Freizeit nötig").check();
    await expect(halves).toHaveAccessibleDescription(
      "Ganzer Tag: 08:00–16:30 Termine mit Uhrzeit werden danach als ganzer oder halber Tag vorgeschlagen. Die App merkt sich die Zeiten, bis du die Seite neu lädst.",
    );
    await expect(button(page, "Standardzeiten")).toHaveCount(0);
    // Hours and minutes, without seconds, in every engine.
    await expect(time(page, "Vormittag von")).toHaveValue("08:00");
    await expect(time(page, "Nachmittag bis")).toHaveValue("16:30");
    await box(page, "Teamtag").check();
    await expect(extent(page, "Teamtag")).toHaveValue("full");
    // Each group's extent is named after its group.
    await expect(extent(page, "Teamtag")).toHaveAccessibleName("Teamtag Umfang");
    // Invalid times show their error and read nothing.
    await time(page, "Vormittag bis").fill("16:30");
    await expect(time(page, "Vormittag bis")).toHaveAccessibleDescription("Der Vormittag muss vor dem Nachmittag enden.");
    await time(page, "Nachmittag von").fill("16:30");
    await expect(time(page, "Vormittag bis")).not.toHaveAttribute("aria-invalid", "true");
    await expect(time(page, "Nachmittag bis")).toHaveAccessibleDescription("Das Ende muss nach dem Beginn liegen.");
    await expect(live(page)).toHaveText("");
    // Four valid times: the day before 16:30 is the morning, so Teamtag 08:00–16:30 is half a day.
    await time(page, "Nachmittag bis").fill("17:00");
    await expect(live(page)).toHaveText("Ein Umfang folgt den neuen Zeiten.");
    await expect(extent(page, "Teamtag")).toHaveValue("start");
    await expect(halves).toHaveAccessibleDescription(/^Ganzer Tag: 08:00–17:00 /);
    await button(page, "Standardzeiten").click();
    await expect(time(page, "Vormittag von")).toBeFocused();
    await expect(extent(page, "Teamtag")).toHaveValue("full");
    await expect(button(page, "Standardzeiten")).toHaveCount(0);
    // The zone: in New York the 08:00 in Berlin is 02:00, which ends in the morning.
    const zone = dialog(page).getByRole("combobox", { name: "Zeitzone für Termine mit Uhrzeit" });
    await expect(zone).toHaveValue("Europe/Berlin");
    await zone.focus();
    await zone.selectOption("America/New_York");
    // Teamtag is checked, so its line no longer says why it started unchecked.
    await expect(box(page, "Teamtag")).toHaveAccessibleDescription(/Termine mit Uhrzeit, zum Beispiel 02:00–10:30\.$/);
    await expect(extent(page, "Teamtag")).toHaveValue("start");
    await expect(live(page)).toHaveText("Ein Umfang folgt den neuen Zeiten.");
    await expect(zone).toBeFocused();
    await button(page, "Hinzufügen").click();
    await expect(live(page)).toHaveText(/^„outlook“ hinzugefügt\./);
    await expectNoPageProblems(page);
  });
});

test.describe("axe on the import page", () => {
  test.use({ bypassCSP: true, viewport: { width: 1280, height: 800 } });

  test("finds nothing with two lists, an extent and the errors", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await pickIcs(page, fixture("google.ics"));
    await expect(icsHeading(page, "google.ics")).toBeFocused();
    expect(await axeViolations(page)).toEqual([]);
    await button(page, "Hinzufügen").click();
    await meaning(page, "Freizeit nötig").check();
    await box(page, "Zahnarzt").check();
    expect(await axeViolations(page)).toEqual([]);
    // The half-day times with an error, the months and the zone.
    await dialog(page).getByLabel("Vormittag bis", { exact: true }).fill("");
    await expect(dialog(page).getByText("Gib eine Uhrzeit ein.")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
});

/** The name the page gives the plan of 2028, as New writes its period. */
const LEAVE_2028 = "Urlaub Jan – Dez 2028";
const otherHeading = (page: Page, file: string): Locator => dialog(page).getByRole("heading", { level: 3, name: `Urlaub aus „${file}“` });

/** "Urlaub aus anderem Plan…" and the picker it opens, inside its click. */
async function pickPlan(page: Page, files: string | { name: string; mimeType: string; buffer: unknown }): Promise<void> {
  const chooser = page.waitForEvent("filechooser");
  await otherButton(page).click();
  await (await chooser).setFiles(files);
}

test.describe("leave from another plan", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("adds a plan as a new source, replaces it with a newer revision, and the replacement is undone after the close", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await expect(otherButton(page)).toHaveAccessibleDescription(
      "Für deinen eigenen Urlaub, den ein anderer Plan schon zählt, zum Beispiel der Plan des Vorjahres. Diese Tage kosten hier nichts.",
    );
    await pickPlan(page, fixture("urlaub-2028-alt.urlaub.json"));
    await expect(otherHeading(page, "urlaub-2028-alt.urlaub.json")).toBeFocused();
    await expect(dialog(page).getByText("Den Urlaub einer anderen Person zeigst du mit einer iCal-Datei und „Nur anzeigen“.", { exact: false })).toBeVisible();
    // 3 and 4 January 2028 lie only in the computation window, not in the period 2027, and 5 May 2028 lies in neither.
    await expect(dialog(page).getByText("Kein Tag davon liegt im Zeitraum dieses Plans.")).toBeVisible();
    await expect(nameField(page)).toHaveValue(LEAVE_2028);
    // The example's sources take slots 2 and 3.
    await expect(dialog(page).getByRole("group", { name: "Farbe" }).getByRole("radio", { name: "Farbe 1", exact: true })).toBeChecked();
    await button(page, "Hinzufügen").click();
    await expect(live(page)).toHaveText(`„${LEAVE_2028}“ hinzugefügt. 8 Tage übrig.`);
    await expect(box(page, LEAVE_2028)).toBeFocused();
    await expect(box(page, LEAVE_2028)).toHaveAccessibleDescription(
      "Urlaub aus anderem Plan Auch ausgeblendet zählt sie weiter: Soll, Kosten und Probleme bleiben.",
    );
    // The newer revision of the same plan: Ersetzen, without the name and the colour.
    await pickPlan(page, fixture("urlaub-2028.urlaub.json"));
    await expect(otherHeading(page, "urlaub-2028.urlaub.json")).toBeFocused();
    // 3, 4 and 5 January 2028 lie only in the computation window, not in the period 2027.
    await expect(dialog(page).getByText("Kein Tag davon liegt im Zeitraum dieses Plans.")).toBeVisible();
    await expect(nameField(page)).toHaveCount(0);
    await expect(dialog(page).getByRole("group", { name: "Farbe" })).toHaveCount(0);
    await expect(button(page, "Ersetzen")).toHaveAccessibleDescription(
      `Diesen Plan zeigt schon „${LEAVE_2028}“. „Ersetzen“ übernimmt den Urlaub aus dieser Datei in „${LEAVE_2028}“; Name, Farbe und Platz bleiben.`,
    );
    await button(page, "Ersetzen").click();
    await expect(live(page)).toHaveText(`„${LEAVE_2028}“ ersetzt. 8 Tage übrig.`);
    await expect(box(page, LEAVE_2028)).toBeFocused();
    await expect(dialog(page).getByRole("group", { name: "Im Kalender zeigen" }).getByRole("checkbox")).toHaveCount(3);
    await button(page, "Schließen").click();
    await expect(hintLine(page)).toHaveText(`„${LEAVE_2028}“ ersetzt. 8 Tage übrig.`);
    await page.getByRole("button", { name: "Rückgängig", exact: true }).click();
    await expect(hintLine(page)).toHaveText(`Rückgängig: Ersetzen von „${LEAVE_2028}“. 8 Tage übrig.`);
    await expectNoPageProblems(page);
  });

  test("Abbrechen and Escape go back to the list with the focus on Urlaub aus anderem Plan…", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await pickPlan(page, fixture("urlaub-2028.urlaub.json"));
    await expect(otherHeading(page, "urlaub-2028.urlaub.json")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(otherButton(page)).toBeFocused();
    await expect(dialog(page)).toBeVisible();
    await pickPlan(page, fixture("urlaub-2028.urlaub.json"));
    await button(page, "Abbrechen").click();
    await expect(otherButton(page)).toBeFocused();
    await expect(box(page, LEAVE_2028)).toHaveCount(0);
  });

  test("refuses the plan's own file and a rule set, at the top of the list", async ({ page }) => {
    await openApp(page);
    const own = await page.evaluate(() => document.getElementById("example-plan")?.textContent ?? "");
    await openExampleFromStart(page);
    await openSources(page);
    await pickPlan(page, { name: "beispiel.urlaub.json", mimeType: "application/json", buffer: Buffer.from(own) });
    await expect(refusal(page)).toHaveText("Das ist dieser Plan selbst.");
    await expect(refusal(page)).toBeFocused();
    await pickPlan(page, "examples/rules/beispiel-gmbh.regeln.json");
    await expect(refusal(page)).toHaveText("Das ist ein Regelwerk, kein Plan. Wähle eine Plandatei (.urlaub.json).");
    await expect(refusal(page)).toBeFocused();
    await expect(otherButton(page)).toBeVisible();
    await expectNoPageProblems(page);
  });
});

test.describe("axe on the other plan's page", () => {
  test.use({ bypassCSP: true, viewport: { width: 1280, height: 800 } });

  test("finds nothing on the page for a new plan and on the Ersetzen page", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openSources(page);
    await pickPlan(page, fixture("urlaub-2028-alt.urlaub.json"));
    await expect(otherHeading(page, "urlaub-2028-alt.urlaub.json")).toBeFocused();
    expect(await axeViolations(page)).toEqual([]);
    await button(page, "Hinzufügen").click();
    await expect(box(page, LEAVE_2028)).toBeFocused();
    await pickPlan(page, fixture("urlaub-2028.urlaub.json"));
    await expect(button(page, "Ersetzen")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
});
