// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { expect, test, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { editedPlan, exampleText, expectNoPageProblems, jsonFile, openApp, openExampleFromStart, useFileInput } from "./helpers.ts";

test.describe("in English", () => {
  test.use({ locale: "en-US", viewport: { width: 1100, height: 800 } });

  test("the language switch changes texts without reload", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await expect(page.getByRole("banner")).toContainText("Example – changes are not saved");

    const navigations: string[] = [];
    page.on("framenavigated", (frame) => navigations.push(frame.url()));
    await page.getByRole("button", { name: "DE", exact: true }).click();
    await expect(page.getByRole("banner")).toContainText("Beispiel – Änderungen werden nicht gespeichert");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page.getByRole("banner")).toContainText("Example – changes are not saved");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect(navigations).toEqual([]);
    await expectNoPageProblems(page);
  });

  // The mode is color-scheme on <html> (docs/dev/en/reference/colors.md, "Mode"): light, dark or "light dark",
  // with which the light-dark() tokens follow prefers-color-scheme without a script.
  const surface = (page: Page): Promise<string> => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  test("the mode switch sets color-scheme, and the tokens follow it", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openApp(page);
    await openExampleFromStart(page);
    const html = page.locator("html");
    const body = page.locator("body");
    const lightSurface = await surface(page);
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await expect(page.getByRole("button", { name: "Dark", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(html).toHaveCSS("color-scheme", "dark");
    await expect(body).not.toHaveCSS("background-color", lightSurface);
    await page.getByRole("button", { name: "Light", exact: true }).click();
    await expect(html).toHaveCSS("color-scheme", "light");
    await expect(body).toHaveCSS("background-color", lightSurface);
    await page.getByRole("button", { name: "Auto", exact: true }).click();
    await expect(html).toHaveCSS("color-scheme", "light dark");
    await expect(body).toHaveCSS("background-color", lightSurface);
    await expectNoPageProblems(page);
  });

  test("with reduced motion the mode switch starts no transitions", async ({ page }) => {
    // Issue 0032 (light/dark switch not instant in Firefox ESR): a reduced-motion reset with a duration above 0
    // made every changed colour of every element a transition.
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await openApp(page);
    await openExampleFromStart(page);
    await expect(page.locator("html")).toHaveCSS("color-scheme", "light dark");
    // Switch and count in one task: transitions of 0.01ms would be over before a second evaluate.
    const started = await page.evaluate(() => {
      document.documentElement.style.colorScheme = "dark";
      void document.body.offsetHeight;
      return document.getAnimations().length;
    });
    expect(started).toBe(0);
  });

  test("auto follows prefers-color-scheme, also when it changes", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openApp(page);
    const html = page.locator("html");
    const body = page.locator("body");
    const auto = page.getByRole("button", { name: "Auto", exact: true });
    const lightSurface = await surface(page);
    // The start screen already follows the system.
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html).toHaveCSS("color-scheme", "light dark");
    await expect(body).not.toHaveCSS("background-color", lightSurface);
    const darkSurface = await surface(page);
    await openExampleFromStart(page);
    await expect(auto).toHaveAttribute("aria-pressed", "true");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(body).toHaveCSS("background-color", lightSurface);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(body).toHaveCSS("background-color", darkSurface);

    // A fixed mode ignores the system until the mode is auto again.
    await page.getByRole("button", { name: "Light", exact: true }).click();
    await expect(html).toHaveCSS("color-scheme", "light");
    await expect(body).toHaveCSS("background-color", lightSurface);
    await page.emulateMedia({ colorScheme: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(body).toHaveCSS("background-color", lightSurface);
    await auto.click();
    await expect(html).toHaveCSS("color-scheme", "light dark");
    await expect(body).toHaveCSS("background-color", darkSurface);
    await expectNoPageProblems(page);
  });

  test("the plan name, the period and the focus", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toHaveText("Beispiel GmbH (no collective agreement, as of 2026)");
    await expect(heading).toBeFocused();
    await expect(page.getByRole("toolbar", { name: "Plan toolbar" })).toBeVisible();
    await expect(page.getByRole("banner")).toContainText(/Jan – Dec 2027/);
    await expectNoPageProblems(page);
  });

  test("V switches the view, W aligns in the columns view, K switches the weeks", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    const tiles = page.getByRole("button", { name: "Tiles", exact: true });
    const columns = page.getByRole("button", { name: "Columns", exact: true });
    const align = page.getByRole("checkbox", { name: "Align by weekday" });
    const weeks = page.getByRole("checkbox", { name: "Calendar weeks" });

    await expect(tiles).toHaveAttribute("aria-pressed", "true");
    await expect(align).toHaveCount(0);
    await page.keyboard.press("w"); // does nothing in the tiles view
    await page.keyboard.press("v");
    await expect(columns).toHaveAttribute("aria-pressed", "true");
    await expect(align).not.toBeChecked();
    await page.keyboard.press("w");
    await expect(align).toBeChecked();
    await page.keyboard.press("v");
    await expect(tiles).toHaveAttribute("aria-pressed", "true");

    await expect(weeks).toBeChecked();
    await page.keyboard.press("k");
    await expect(weeks).not.toBeChecked();
    // A click on the checkbox itself still works, and the letter shortcuts work while it has the focus.
    await weeks.focus();
    await page.keyboard.press("k");
    await expect(weeks).toBeChecked();
    await expectNoPageProblems(page);
  });

  test("undo and redo are disabled without history and Ctrl+Z is swallowed", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Redo", exact: true })).toBeDisabled();
    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+Shift+z");
    await expectNoPageProblems(page);
  });

  test("the Open button opens a file, and asks first over unsaved changes", async ({ page }) => {
    await useFileInput(page);
    await openApp(page);
    const text = editedPlan(await exampleText(page), (file) => (file.contract.name = "Test AG"));
    await openExampleFromStart(page);
    const open = page.getByRole("button", { name: "Open", exact: true });
    const heading = page.getByRole("heading", { level: 1 });

    let chooser = page.waitForEvent("filechooser");
    await open.click();
    await (await chooser).setFiles(jsonFile("test.urlaub.json", text));
    await expect(heading).toHaveText("Test AG");
    await expect(open).toBeFocused();

    // A full day on 14 June 2027, so the plan has unsaved changes.
    const day = page.locator(`[data-day="${String(dayFromYmd(2027, 6, 14))}"]`);
    await day.focus();
    await page.keyboard.press(" ");
    await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeEnabled();
    // By key: a second click within 500 ms would be that of a double one (docs/dev/en/reference/calendar-interaction.md,
    // "Double press").
    await open.press("Enter");
    const prompt = page.getByRole("dialog", { name: "Unsaved changes" });
    await expect(prompt).toBeVisible();
    // "Don't save" goes on to the picker inside its own click, which still counts as the user's action.
    chooser = page.waitForEvent("filechooser");
    await prompt.getByRole("button", { name: "Don't save" }).click();
    await chooser;
    await expect(prompt).toBeHidden();
    await expectNoPageProblems(page);
  });
});

test.describe("on a narrow app", () => {
  test.use({ locale: "en-US", viewport: { width: 420, height: 800 } });

  test("mode, language and the checkboxes move into the More menu", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    const more = page.getByRole("button", { name: "More", exact: true });
    await expect(more).toBeVisible();
    await expect(page.getByRole("button", { name: "Dark", exact: true })).toBeHidden();
    await expect(page.getByRole("checkbox", { name: "Calendar weeks" })).toBeHidden();
    // The view switch and undo/redo stay on the bar.
    await expect(page.getByRole("button", { name: "Tiles", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeVisible();

    await more.click();
    const menu = page.getByRole("dialog", { name: "More options" });
    await expect(menu).toBeVisible();
    await menu.getByRole("button", { name: "Dark", exact: true }).click();
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
    await menu.getByRole("checkbox", { name: "Calendar weeks" }).click();
    await expect(menu.getByRole("checkbox", { name: "Calendar weeks" })).not.toBeChecked();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(more).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("More is gone again when the app gets wide", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await expect(page.getByRole("button", { name: "More", exact: true })).toBeVisible();
    await page.setViewportSize({ width: 900, height: 800 });
    await expect(page.getByRole("button", { name: "More", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Dark", exact: true })).toBeVisible();
  });

  test("a menu left open while the app gets wide is closed when it gets narrow again", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "More", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "More options" })).toBeVisible();
    await page.setViewportSize({ width: 900, height: 800 });
    await expect(page.getByRole("button", { name: "More", exact: true })).toHaveCount(0);
    await page.setViewportSize({ width: 420, height: 800 });
    await expect(page.getByRole("button", { name: "More", exact: true })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "More options" })).toBeHidden();
  });
});

test.describe("German at 375 px", () => {
  test.use({ locale: "de-DE", viewport: { width: 375, height: 700 } });

  test("Save, view switch, Select, undo, redo and More share one line", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    // In the example, Save reads "Als eigene Datei speichern" ("Save as own file").
    const names = ["Als eigene Datei speichern", "Kacheln", "Spalten", "Auswählen", "Rückgängig", "Wiederholen", "Mehr"];
    const tops: number[] = [];
    for (const name of names) {
      const box = await page.getByRole("button", { name, exact: true }).boundingBox();
      expect(box, name).not.toBeNull();
      tops.push(Math.round(box!.y));
    }
    expect(new Set(tops).size, `tops ${tops.join(", ")}`).toBe(1);
  });
});

test.describe("compact at 375 px", () => {
  test.use({ locale: "en-US", viewport: { width: 375, height: 700 } });

  test("the compact toolbar has Open in the More menu", async ({ page }) => {
    await useFileInput(page);
    await openApp(page);
    await openExampleFromStart(page);
    // The bar has no room for another button: Open waits at the top of the More menu.
    await expect(page.getByRole("button", { name: "Open", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "More", exact: true }).click();
    const menu = page.getByRole("dialog", { name: "More options" });
    await expect(menu).toBeVisible();
    const chooser = page.waitForEvent("filechooser");
    await menu.getByRole("button", { name: "Open", exact: true }).click();
    await chooser;
    await expect(menu).toBeHidden();
    await expectNoPageProblems(page);
  });
});

test.describe("New in the menus, in German", () => {
  test.use({ locale: "de-DE" });

  test.describe("on the wide toolbar", () => {
    test.use({ viewport: { width: 1100, height: 800 } });

    test("the File menu has Neuer Plan… first; it closes the menu and gives the focus to Datei", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      const file = page.getByRole("button", { name: "Datei", exact: true });
      await file.click();
      const menu = page.getByRole("dialog", { name: "Dateibefehle und Einstellungen", exact: true });
      await expect(menu.getByRole("button")).toHaveText(["Neuer Plan…", "Speichern unter", "Als Regelwerk speichern…", "Als Kalenderdatei exportieren…", "Drucken…", "Datei schließen", "Einstellungen…"]);
      const [last, settings] = await Promise.all(
        ["Datei schließen", "Einstellungen…"].map((name) => menu.getByRole("button", { name, exact: true }).boundingBox()),
      );
      const [above, below] = await Promise.all(["Drucken…", "Datei schließen"].map((name) => menu.getByRole("button", { name, exact: true }).boundingBox()));
      // Set apart: twice the gap of the file commands.
      expect(settings!.y - last!.y).toBeGreaterThan(below!.y - above!.y);
      await menu.getByRole("button", { name: "Neuer Plan…", exact: true }).click();
      await expect(menu).toBeHidden();
      const dialog = page.getByRole("dialog", { name: "Neuer Plan" });
      await expect(dialog.getByRole("heading", { name: "Wie willst du anfangen?" })).toBeFocused();
      await dialog.getByRole("button", { name: "Leerer Plan" }).click();
      await expect(dialog.getByRole("heading", { name: "Schritt 1 von 3: Wo arbeitest du?" })).toBeFocused();
      // The step's fields first: Cancel is clicked once the dialog has its final size.
      await expect(dialog.getByRole("combobox", { name: "Bundesland" })).toBeVisible();
      await dialog.getByRole("button", { name: "Abbrechen" }).click();
      await expect(dialog).toBeHidden();
      await expect(file).toBeFocused();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Beispiel GmbH (ohne Tarifvertrag, Stand 2026)");
      await expectNoPageProblems(page);
    });
  });

  test.describe("on the compact toolbar at 375 px", () => {
    test.use({ viewport: { width: 375, height: 700 } });

    test("the More menu has Neuer Plan… before Öffnen, and More takes the focus", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      const more = page.getByRole("button", { name: "Mehr", exact: true });
      await more.click();
      const menu = page.getByRole("dialog", { name: "Weitere Optionen" });
      await expect(menu.getByRole("button", { name: /^(Neuer Plan…|Öffnen|Speichern unter|Als Regelwerk speichern…|Als Kalenderdatei exportieren…|Drucken…|Datei schließen)$/ })).toHaveText([
        "Neuer Plan…",
        "Öffnen",
        "Speichern unter",
        "Als Regelwerk speichern…",
        "Als Kalenderdatei exportieren…",
        "Drucken…",
        "Datei schließen",
      ]);
      await menu.getByRole("button", { name: "Neuer Plan…", exact: true }).click();
      await expect(menu).toBeHidden();
      const dialog = page.getByRole("dialog", { name: "Neuer Plan" });
      await expect(dialog.getByRole("heading", { name: "Wie willst du anfangen?" })).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(more).toBeFocused();
      await expectNoPageProblems(page);
    });
  });
});

test.describe("shortcuts", () => {
  test.use({ locale: "en-US", viewport: { width: 1100, height: 800 } });

  test("a held key toggles once", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    const columns = page.getByRole("button", { name: "Columns", exact: true });
    await page.keyboard.down("v");
    await page.keyboard.down("v"); // auto-repeat: down again without up
    await page.keyboard.up("v");
    await expect(columns).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("v");
    await expect(columns).toHaveAttribute("aria-pressed", "false");

  });
});

test.describe("on a touch device", () => {
  test.use({ locale: "en-US", viewport: { width: 420, height: 800 }, hasTouch: true, isMobile: true });
  test.skip(({ browserName }) => browserName !== "chromium", "isMobile is Chromium only.");

  test("the More menu opens as a sheet", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    await page.getByRole("button", { name: "More", exact: true }).tap();
    await expect(page.locator("dialog[open]")).toBeVisible();
    // Shortcuts wait while the modal sheet is open.
    await page.keyboard.press("v");
    await expect(page.getByRole("button", { name: "Columns", exact: true })).toHaveAttribute("aria-pressed", "false");
    // Tap targets are at least 40 px on touch.
    await page.keyboard.press("Escape");
    const undo = await page.getByRole("button", { name: "Undo", exact: true }).boundingBox();
    expect(undo!.width).toBeGreaterThanOrEqual(40);
    expect(undo!.height).toBeGreaterThanOrEqual(40);
    await page.getByRole("button", { name: "More", exact: true }).tap();
    const weeks = await page.getByRole("checkbox", { name: "Calendar weeks" }).locator("xpath=..").boundingBox();
    expect(weeks!.height).toBeGreaterThanOrEqual(40);
    await expect(page.locator("[popover]:popover-open")).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  test("Enter on Open in the sheet opens the file chooser, and More has the focus", async ({ page }) => {
    // The sheet closes before the file input's click, because Chromium ignores a click on an inert file input.
    // Whether the sheet's later focus return drops a real chooser is check (e) of issue 0067 (manual checks of
    // opening and saving files).
    await useFileInput(page);
    await openApp(page);
    await openExampleFromStart(page);
    const more = page.getByRole("button", { name: "More", exact: true });
    // Waiting starts before the steps that lead to the chooser: Playwright turns on catching the chooser
    // asynchronously, and a key press right after the wait began could open it before that.
    const chooser = page.waitForEvent("filechooser");
    await more.tap();
    const sheet = page.locator("dialog[open]");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Open", exact: true }).focus();
    await page.keyboard.press("Enter");
    await chooser;
    await expect(sheet).toHaveCount(0);
    await expect(more).toBeFocused();
    await expectNoPageProblems(page);
  });
});
