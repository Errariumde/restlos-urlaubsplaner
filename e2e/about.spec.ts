// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The About page in the help dialog (docs/dev/en/reference/about.md): the way there from the Contents page and back,
// its licence texts, its links to websites, the wordmark's colour with the system's and the app's mode and the colour scheme, axe, and a phone with large text.
import { expect, test, type Locator, type Page } from "@playwright/test";
import packageJson from "../package.json" with { type: "json" };
import { axeViolations, expectNoPageProblems, openApp, openExampleFromStart } from "./helpers.ts";

test.use({ locale: "de-DE", viewport: { width: 1280, height: 800 } });

const helpDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Hilfe", exact: true });
const scroller = (page: Page): Locator => helpDialog(page).locator(".content");
const button = (scope: Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });
const aboutLink = (page: Page): Locator => helpDialog(page).getByRole("link", { name: "Version, Feiertagsdaten und Lizenzen", exact: true });
const aboutTitle = (page: Page): Locator => helpDialog(page).getByRole("heading", { level: 2, name: "Über restlos", exact: true });
const aboutPage = (page: Page): Locator => helpDialog(page).locator(".about-page");

/** Opens the app, the help and from its Contents page the About page. */
async function openAbout(page: Page): Promise<void> {
  await openApp(page);
  await button(page.locator("body"), "Hilfe").click();
  await aboutLink(page).click();
  await expect(aboutTitle(page)).toBeFocused();
}

/** The SVG text of the logo's `data:` URL. */
async function logoSvg(page: Page): Promise<string> {
  const src = (await aboutPage(page).locator("img").getAttribute("src")) ?? "";
  return decodeURIComponent(src.replace(/^data:image\/svg\+xml,/, ""));
}

const textColour = (page: Page): Promise<string> => aboutPage(page).evaluate((element) => getComputedStyle(element).color);

test("the Contents page leads to the About page and back", async ({ page }) => {
  await openApp(page);
  await button(page.locator("body"), "Hilfe").click();
  const box = scroller(page);
  // Scrolled down to the end, where the link is in view, so following it scrolls nothing first.
  await box.evaluate((element) => (element.scrollTop = element.scrollHeight));
  const scrolled = await box.evaluate((element) => element.scrollTop);
  expect(scrolled).toBeGreaterThan(0);
  await aboutLink(page).click();
  await expect(aboutTitle(page)).toBeFocused();
  expect(await box.evaluate((element) => element.scrollTop)).toBe(0);

  await expect(helpDialog(page).getByText(`Version ${packageJson.version}`, { exact: true })).toBeVisible();
  await expect(helpDialog(page).getByText(/^Feiertage in Deutschland: Quellen geprüft /)).toBeVisible();
  await expect(button(helpDialog(page), "Inhalt")).toBeVisible();

  await button(helpDialog(page), "Zurück").click();
  await expect(aboutLink(page)).toBeFocused();
  expect(await box.evaluate((element) => element.scrollTop)).toBe(scrolled);
  await expect(aboutTitle(page)).toHaveCount(0);
  await expectNoPageProblems(page);
});

test("a licence text opens with the keyboard", async ({ page }) => {
  await openAbout(page);
  const summary = helpDialog(page).locator("summary", { hasText: "Lizenztext von ical.js (Englisch)" });
  const details = helpDialog(page).locator("details", { has: page.locator("summary", { hasText: "Lizenztext von ical.js (Englisch)" }) });
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(details).toHaveAttribute("open", "");
  await expect(details.locator("pre")).toContainText("Mozilla Public License");
  await page.keyboard.press(" ");
  await expect(details).not.toHaveAttribute("open");
  await expectNoPageProblems(page);
});

test("the links open a new tab and say so", async ({ page }) => {
  await openAbout(page);
  const repository = aboutPage(page).locator('a[href^="https://github.com/"][href$="/restlos-urlaubsplaner"]');
  const issues = aboutPage(page).locator('a[href^="https://github.com/"][href$="/restlos-urlaubsplaner/issues/new/choose"]');
  for (const link of [repository, issues]) {
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /\bnoopener\b/);
    await expect(link).toHaveAttribute("rel", /\bnoreferrer\b/);
    await expect(link).toHaveText(/\(Webseite, öffnet einen neuen Tab\)$/);
  }
  await expectNoPageProblems(page);
});

test("the wordmark follows the text colour", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openAbout(page);
  await expect(aboutPage(page).locator("img")).toBeAttached();
  const light = await textColour(page);
  expect(await logoSvg(page)).toContain(`fill="${light}"`);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => textColour(page)).not.toBe(light);
  const dark = await textColour(page);
  await expect.poll(() => logoSvg(page)).toContain(`fill="${dark}"`);
  await expectNoPageProblems(page);
});

test("the wordmark follows the app's mode on opening", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openApp(page);
  const light = await page.locator("body").evaluate((element) => getComputedStyle(element).color);
  await openExampleFromStart(page);
  await button(page.getByRole("group", { name: "Darstellung", exact: true }), "Dunkel").click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await button(page.locator("body"), "Hilfe").click();
  await aboutLink(page).click();
  await expect(aboutTitle(page)).toBeFocused();
  await expect(aboutPage(page).locator("img")).toBeAttached();
  const colour = await textColour(page);
  expect(colour).not.toBe(light);
  expect(await logoSvg(page)).toContain(`fill="${colour}"`);
  await expectNoPageProblems(page);
});

test("the wordmark follows a colour scheme chosen in another tab", async ({ page, context, browserName }) => {
  test.skip(browserName === "webkit", "WebKit's BroadcastChannel delivers nothing on file:, not even within one page (2026-11-23).");
  await page.emulateMedia({ colorScheme: "light" });
  await openAbout(page);
  await expect(aboutPage(page).locator("img")).toBeAttached();
  const standard = await textColour(page);
  const other = await context.newPage();
  await other.emulateMedia({ colorScheme: "light" });
  await openApp(other);
  await button(other.locator("body"), "Einstellungen…").click();
  await other.getByRole("group", { name: "Farbschema", exact: true }).getByRole("radio", { name: "Hoher Kontrast", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "contrast");
  await expect.poll(() => textColour(page)).not.toBe(standard);
  const contrast = await textColour(page);
  await expect.poll(() => logoSvg(page)).toContain(`fill="${contrast}"`);
  for (const opened of [page, other]) await expectNoPageProblems(opened);
});

test.describe("axe", () => {
  test.use({ bypassCSP: true });

  test("passes axe", async ({ page }) => {
    await openAbout(page);
    for (const width of [320, 1280]) {
      for (const colorScheme of ["light", "dark"] as const) {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ colorScheme, forcedColors: "none" });
        expect(await axeViolations(page), `${String(width)} px, ${colorScheme}`).toEqual([]);
      }
    }
    await page.emulateMedia({ colorScheme: "light", forcedColors: "active" });
    expect(await axeViolations(page), "forced colours").toEqual([]);
  });
});

test.describe("on a phone with large text", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test("fits 320 px with 200 % text", async ({ page }) => {
    await openApp(page);
    // A text size of 200 %.
    await page.evaluate(() => void (document.documentElement.style.fontSize = "32px"));
    await button(page.locator("body"), "Hilfe").click();
    await aboutLink(page).click();
    await expect(aboutTitle(page)).toBeFocused();
    await aboutPage(page).evaluate((element) => {
      for (const details of element.querySelectorAll("details")) details.open = true;
    });
    const widths = await scroller(page).evaluate((element) => ({ scroll: element.scrollWidth, client: element.clientWidth }));
    expect(widths.scroll).toBeLessThanOrEqual(widths.client);
    const pageWidths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, window: window.innerWidth }));
    expect(pageWidths.scroll).toBeLessThanOrEqual(pageWidths.window);
    await expectNoPageProblems(page);
  });
});
