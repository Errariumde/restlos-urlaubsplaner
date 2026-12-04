// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The ways into the help (docs/dev/en/reference/help.md, "Entry points" and "The key `?`"): the "Hilfe" buttons on
// the start screen, in the wide toolbar and in the More menu, the key `?` and where it does nothing, and the keys
// the toolbar's controls name.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { expectNoPageProblems, openApp, openExampleFromStart } from "./helpers.ts";

test.use({ locale: "de-DE", viewport: { width: 1280, height: 800 } });

const helpDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Hilfe", exact: true });
const contents = (page: Page): Locator => helpDialog(page).getByRole("heading", { level: 2, name: "Inhalt", exact: true });
const button = (scope: Page | Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });
const day = (page: Page, month: number, date: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, date))}"]`);

/** The help shows its Contents page with the focus on its heading; Escape gives the focus back to `back`. */
async function expectContentsThenBack(page: Page, back: Locator): Promise<void> {
  await expect(helpDialog(page)).toBeVisible();
  await expect(contents(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(helpDialog(page)).toBeHidden();
  await expect(back).toBeFocused();
}

/** Turns the single-key shortcuts off in the settings dialog of the start screen. */
async function switchOff(page: Page): Promise<void> {
  await button(page, "Einstellungen…").click();
  const settings = page.getByRole("dialog", { name: "Einstellungen" });
  await settings.getByRole("checkbox", { name: "Tastenkürzel mit einer Taste", exact: true }).uncheck();
  await page.keyboard.press("Escape");
  await expect(settings).toBeHidden();
}

test("Hilfe on the start screen opens the contents", async ({ page }) => {
  await openApp(page);
  const help = button(page, "Hilfe");
  await help.click();
  await expectContentsThenBack(page, help);
  await expectNoPageProblems(page);
});

test("Hilfe in the wide toolbar and in More", async ({ page }) => {
  await openApp(page);
  await openExampleFromStart(page);
  const toolbar = page.getByRole("toolbar", { name: "Werkzeugleiste" });
  const help = button(toolbar, "Hilfe");
  await help.click();
  await expectContentsThenBack(page, help);

  await page.setViewportSize({ width: 375, height: 800 });
  const more = button(toolbar, "Mehr");
  await more.click();
  const menuHelp = button(page.getByRole("dialog", { name: "Weitere Optionen" }), "Hilfe");
  // The key does nothing while the menu is open, so the entry names none.
  await expect(menuHelp).not.toHaveAttribute("aria-keyshortcuts");
  await expect(menuHelp).not.toHaveAttribute("title");
  await menuHelp.click();
  await expectContentsThenBack(page, more);
  await expectNoPageProblems(page);
});

test("? opens the contents and gives the focus back", async ({ page }) => {
  await openApp(page);
  const example = button(page, "Beispiel ansehen");
  await example.focus();
  await page.keyboard.press("?");
  await expectContentsThenBack(page, example);

  await openExampleFromStart(page);
  const focused = day(page, 6, 15);
  await focused.focus();
  await page.keyboard.press("?");
  await expectContentsThenBack(page, focused);
  await expectNoPageProblems(page);
});

test.describe("? does nothing where it must not", () => {
  test("with the switch off, while the Hilfe button still opens", async ({ page }) => {
    await openApp(page);
    await switchOff(page);
    await page.keyboard.press("?");
    // The key would have opened it within a frame.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(helpDialog(page)).toBeHidden();
    const help = button(page, "Hilfe");
    await help.click();
    await expectContentsThenBack(page, help);
    await expectNoPageProblems(page);
  });

  test("in the name field of Plan settings", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await button(page, "Plan").click();
    await button(page.getByRole("dialog", { name: "Planbefehle" }), "Planeinstellungen…").click();
    const settings = page.getByRole("dialog", { name: "Planeinstellungen" });
    const name = settings.getByRole("textbox", { name: "Name des Plans" });
    await name.fill("Plan");
    await name.press("?");
    await expect(name).toHaveValue("Plan?");
    await expect(page.locator("dialog[open]")).toHaveCount(1);
    await expect(helpDialog(page)).toBeHidden();
    await expectNoPageProblems(page);
  });

  test("with the File menu open", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await button(page, "Datei").click();
    const menu = page.getByRole("dialog", { name: "Dateibefehle und Einstellungen" });
    await expect(menu).toBeVisible();
    await page.keyboard.press("?");
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(helpDialog(page)).toBeHidden();
    await expect(menu).toBeVisible();
    await expectNoPageProblems(page);
  });

  test("while the help is open", async ({ page }) => {
    await openApp(page);
    await page.keyboard.press("?");
    await expect(contents(page)).toBeFocused();
    await page.keyboard.press("?");
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(page.locator("dialog[open]")).toHaveCount(1);
    await expect(contents(page)).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test("? with AltGr", async ({ page }) => {
  await openApp(page);
  const reads = await page.evaluate(() => new KeyboardEvent("keydown", { key: "?", modifierAltGraph: true }).getModifierState("AltGraph"));
  test.skip(!reads, "this browser's getModifierState doesn't read modifierAltGraph from the init");
  await page.evaluate(() => {
    const init = { key: "?", ctrlKey: true, altKey: true, modifierAltGraph: true, bubbles: true, cancelable: true };
    document.body.dispatchEvent(new KeyboardEvent("keydown", init));
  });
  await expect(contents(page)).toBeFocused();
  await expectNoPageProblems(page);
});

test("aria-keyshortcuts follows the switch", async ({ page }) => {
  await openApp(page);
  const help = button(page, "Hilfe");
  await expect(help).toHaveAttribute("aria-keyshortcuts", "?");
  await switchOff(page);
  await expect(help).not.toHaveAttribute("aria-keyshortcuts");

  await openExampleFromStart(page);
  const toolbar = page.getByRole("toolbar", { name: "Werkzeugleiste" });
  await expect(button(toolbar, "Hilfe")).not.toHaveAttribute("aria-keyshortcuts");
  await expect(toolbar.getByRole("checkbox", { name: "Kalenderwochen" })).not.toHaveAttribute("aria-keyshortcuts");
  await expect(toolbar.getByRole("group", { name: "Ansicht" })).not.toHaveAttribute("aria-keyshortcuts");
  // The keys with Ctrl stay, with the key as the title of a text button.
  await expect(button(toolbar, "Rückgängig")).toHaveAttribute("aria-keyshortcuts", "Control+Z Meta+Z");
  await expect(button(toolbar, "Rückgängig")).toHaveAttribute("title", "Rückgängig");
  const save = button(toolbar, "Als eigene Datei speichern");
  await expect(save).toHaveAttribute("aria-keyshortcuts", "Control+S Meta+S");
  await expect(save).toHaveAttribute("title", /^(Strg|Cmd)\+S$/);
  await expectNoPageProblems(page);
});

test("the toolbar names the single keys while the switch is on", async ({ page }) => {
  await openApp(page);
  await openExampleFromStart(page);
  const toolbar = page.getByRole("toolbar", { name: "Werkzeugleiste" });
  await expect(button(toolbar, "Hilfe")).toHaveAttribute("aria-keyshortcuts", "?");
  await expect(button(toolbar, "Hilfe")).toHaveAttribute("title", "?");
  await expect(toolbar.getByRole("group", { name: "Ansicht" })).toHaveAttribute("aria-keyshortcuts", "V");
  const weeks = toolbar.getByRole("checkbox", { name: "Kalenderwochen" });
  await expect(weeks).toHaveAttribute("aria-keyshortcuts", "K");
  await expect(toolbar.locator("label", { has: page.getByRole("checkbox", { name: "Kalenderwochen" }) })).toHaveAttribute("title", "K");
  await button(toolbar, "Spalten").click();
  await expect(toolbar.getByRole("checkbox", { name: "Nach Wochentag ausrichten" })).toHaveAttribute("aria-keyshortcuts", "W");
  await expect(button(toolbar, "Wiederholen")).toHaveAttribute("aria-keyshortcuts", "Control+Y Meta+Y Control+Shift+Z Meta+Shift+Z");
  await expectNoPageProblems(page);
});

/** The help dialog's scrolling content. */
const scroller = (page: Page): Locator => helpDialog(page).locator(".content");
const topicLink = (page: Page, name: string): Locator => helpDialog(page).getByRole("link", { name, exact: true });
const title = (page: Page, name: string): Locator => helpDialog(page).getByRole("heading", { level: 2, name, exact: true });

/** Whether the focus is on an element inside the help's scrolling content and in view there, not on `body`. */
const focusInView = (page: Page): Promise<boolean> =>
  scroller(page).evaluate((box) => {
    const active = document.activeElement;
    if (!active || active === document.body || !box.contains(active)) return false;
    const outer = box.getBoundingClientRect();
    const inner = active.getBoundingClientRect();
    return inner.bottom > outer.top && inner.top < outer.bottom;
  });

test.describe("Back and Contents", () => {
  // Low enough that the Contents page scrolls.
  test.use({ viewport: { width: 1280, height: 260 } });

  test("Back restores the scroll and the followed link", async ({ page }) => {
    await openApp(page);
    await button(page, "Hilfe").click();
    await expect(contents(page)).toBeFocused();
    const box = scroller(page);
    // The last topic link, before the About section, scrolled into the middle of the box, so the click doesn't
    // scroll: at the box's edge, WebKit would move it by a pixel first.
    const last = helpDialog(page).locator('a[data-help-link]:not([href="#about"])').last();
    await last.evaluate((element) => element.scrollIntoView({ block: "center" }));
    const scrolled = await box.evaluate((element) => element.scrollTop);
    expect(scrolled).toBeGreaterThan(0);
    const name = (await last.textContent())!.trim();
    expect(name).not.toBe("");
    await last.click();
    await expect(title(page, name)).toBeFocused();
    expect(await box.evaluate((element) => element.scrollTop)).toBe(0);
    await button(helpDialog(page), "Zurück").click();
    // The Contents page is mounted afresh, and the way back finds its link again.
    await expect(topicLink(page, name)).toBeFocused();
    expect(await box.evaluate((element) => element.scrollTop)).toBe(scrolled);
    expect(await focusInView(page)).toBe(true);
    await expect(button(helpDialog(page), "Zurück")).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  test("Inhalt and Weiterlesen", async ({ page }) => {
    await openApp(page);
    await button(page, "Hilfe").click();
    await expect(contents(page)).toBeFocused();
    await expect(helpDialog(page).getByRole("link", { name: /^Weiterlesen/ })).toHaveCount(0);
    await topicLink(page, "Tastenkürzel").click();
    await expect(title(page, "Tastenkürzel")).toBeFocused();
    const box = scroller(page);
    await box.evaluate((element) => (element.scrollTop = element.scrollHeight));
    const scrolled = await box.evaluate((element) => element.scrollTop);
    expect(scrolled).toBeGreaterThan(0);

    await button(helpDialog(page), "Inhalt").click();
    await expect(contents(page)).toBeFocused();
    await expect(button(helpDialog(page), "Inhalt")).toHaveCount(0);
    await expect(button(helpDialog(page), "Zurück")).toBeVisible();
    await expect(topicLink(page, "Weiterlesen: Tastenkürzel")).toBeVisible();

    // Back to the topic that "Inhalt" left: its scroll, and the focus on "Inhalt", in view, where the title is not.
    await button(helpDialog(page), "Zurück").click();
    await expect(button(helpDialog(page), "Inhalt")).toBeFocused();
    await expect(button(helpDialog(page), "Inhalt")).toBeInViewport({ ratio: 1 });
    await expect(title(page, "Tastenkürzel")).not.toBeInViewport();
    expect(await box.evaluate((element) => element.scrollTop)).toBe(scrolled);

    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await button(page, "Hilfe").click();
    await expect(contents(page)).toBeFocused();
    await expect(topicLink(page, "Weiterlesen: Tastenkürzel")).toBeVisible();
    await expect(button(helpDialog(page), "Zurück")).toHaveCount(0);

    await page.reload();
    await expect(page.locator("#app > *").first()).toBeAttached();
    await button(page, "Hilfe").click();
    await expect(contents(page)).toBeFocused();
    await expect(helpDialog(page).getByRole("link", { name: /^Weiterlesen/ })).toHaveCount(0);
    await expectNoPageProblems(page);
  });
});

test("without its data, the help says so and can only be closed", async ({ page }) => {
  await openApp(page);
  const logged: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") logged.push(message.text());
  });
  // The block is read on the first opening, so removing it now stands for a page built without it.
  await page.evaluate(() => document.getElementById("help-de")?.remove());
  const help = button(page, "Hilfe");
  await help.click();
  await expect(helpDialog(page)).toBeVisible();
  // The content's paragraphs but the dialog's name, which is a paragraph too ("nameAs" label).
  const paragraphs = scroller(page).locator("p:not(.label)");
  await expect(paragraphs).toHaveCount(1);
  await expect(paragraphs).toHaveText("Die Hilfe konnte nicht geladen werden. Lade die Seite neu.");
  await expect(button(helpDialog(page), "Schließen")).toBeFocused();
  await expect(button(helpDialog(page), "Zurück")).toHaveCount(0);
  await expect(button(helpDialog(page), "Inhalt")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(helpDialog(page)).toBeHidden();
  await expect(help).toBeFocused();
  // The one error the missing block logs, and nothing else.
  expect(logged).toHaveLength(1);
  expect(logged[0]).toContain("#help-de");
  await expectNoPageProblems(page);
});

test("Ctrl+P prints the view's sheet while the help is open", async ({ page }) => {
  await openApp(page);
  await openExampleFromStart(page);
  const pageTitle = await page.title();
  await button(page.getByRole("toolbar", { name: "Werkzeugleiste" }), "Hilfe").click();
  await expect(contents(page)).toBeFocused();
  const sheet = page.locator("body > section.print-root [data-sheet]");
  // Headless browsers show no print dialog: the test sends the print events itself, as print.spec.ts does.
  const beforePrint = (): Promise<void> => page.evaluate(() => void window.dispatchEvent(new Event("beforeprint")));
  const afterPrint = (): Promise<void> => page.evaluate(() => void window.dispatchEvent(new Event("afterprint")));
  await beforePrint();
  await expect(sheet).toHaveAttribute("data-sheet", "tiles");
  await expect(page).not.toHaveTitle(pageTitle);
  // The help stays as it was, with the focus.
  await expect(contents(page)).toBeFocused();
  await afterPrint();
  await expect(sheet).toHaveCount(0);
  await expect(page).toHaveTitle(pageTitle);
  await expect(contents(page)).toBeFocused();

  // Print media shows the sheet alone. Emulated, it hides the help in the live page, which takes the focus from it.
  await beforePrint();
  await page.emulateMedia({ media: "print" });
  await expect(sheet).toBeVisible();
  await expect(helpDialog(page)).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await afterPrint();
  await expect(sheet).toHaveCount(0);
  await expect(helpDialog(page)).toBeVisible();
  await expectNoPageProblems(page);
});

test.describe("on a phone with large text", () => {
  test.use({ viewport: { width: 375, height: 700 } });

  test("fits a phone and 200 % text", async ({ page }) => {
    await openApp(page);
    // A text size of 200 %.
    await page.evaluate(() => void (document.documentElement.style.fontSize = "32px"));
    await button(page, "Hilfe").click();
    await topicLink(page, "Tastenkürzel").click();
    await expect(title(page, "Tastenkürzel")).toBeFocused();

    const close = button(helpDialog(page), "Schließen");
    await expect(close).toBeInViewport({ ratio: 1 });
    await expect(button(helpDialog(page), "Inhalt")).toBeInViewport({ ratio: 1 });
    const pageWidth = (): Promise<{ scroll: number; window: number }> =>
      page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, window: window.innerWidth }));
    const widths = await pageWidth();
    expect(widths.scroll).toBeLessThanOrEqual(widths.window);

    // The calendar's table is wider than the dialog: its group scrolls sideways and is a Tab stop.
    const group = helpDialog(page).getByRole("group", { name: "Tabelle" }).first();
    await expect(group).toHaveAttribute("tabindex", "0");
    expect(await group.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    // Tab goes from the title to the link to the calendar topic before the table, then to the table.
    await page.keyboard.press("Tab");
    await expect(topicLink(page, "Kalender")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(group).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => group.evaluate((element) => element.scrollLeft)).not.toBe(0);
    // Scrolled to its end, the bar is still in view.
    await scroller(page).evaluate((element) => (element.scrollTop = element.scrollHeight));
    await expect(close).toBeInViewport({ ratio: 1 });
    const after = await pageWidth();
    expect(after.scroll).toBeLessThanOrEqual(after.window);
    await expectNoPageProblems(page);
  });
});
