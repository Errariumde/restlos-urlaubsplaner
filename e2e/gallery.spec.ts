// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The component gallery (dist-gallery/gallery.html, npm run build:gallery): axe on every section in every
// locale and mode, and in the colour schemes "contrast" and "cvd" in de, screenshots, and the behaviour of the popover,
// the sheet, the dialog and the form fields. Chromium and Firefox only.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { allCombinations, MODES, SECTIONS, type Combination } from "../src/gallery/params.ts";
import type { Scheme } from "../src/ui/state/schemes.ts";
import { axeViolations, expectNoPageProblems, forceClose, openGallery } from "./helpers.ts";

test.skip(({ browserName }) => browserName === "webkit", "The gallery is checked in Chromium and Firefox.");

/** Opens one combination and waits until its section has rendered (and its popover or sheet is open). */
async function show(page: Page, combination: Combination): Promise<void> {
  const { section, locale, mode, scheme } = combination;
  // "standard" stays out of the URL, as in the gallery's own links.
  await openGallery(page, scheme === "standard" ? { section, locale, mode } : { section, locale, mode, scheme });
  await expect(page.locator("[data-section]")).toHaveAttribute("data-section", combination.section);
  if (combination.section === "main-tiles" || combination.section === "main-columns") await expect(page.getByRole("gridcell").first()).toBeVisible();
  if (combination.section === "selection-bar") await expect(page.locator('[aria-live="polite"]')).not.toHaveText("");
  if (combination.section === "day-detail") await expect(page.getByRole("region")).toHaveCount(40);
  if (combination.section === "popover") await expect(page.locator("[popover]")).toBeVisible();
  if (combination.section === "sheet") await expect(page.getByRole("dialog")).toBeVisible();
  if (combination.section === "dialog" || combination.section === "dialog-scroll" || combination.section === "help" || combination.section === "about") await expect(page.getByRole("dialog")).toBeVisible();
  // The content box becomes a Tab stop once its ResizeObserver has seen that it scrolls.
  if (combination.section === "dialog-scroll") await expect(page.getByRole("dialog").getByRole("group")).toHaveAttribute("tabindex", "0");
  // The help's sample topic and the About page are taller than the window too.
  if (combination.section === "help" || combination.section === "about") await expect(page.getByRole("dialog").locator(".content")).toHaveAttribute("tabindex", "0");
  // The About page's logo is an image of a data: URL; it must be decoded before a screenshot.
  if (combination.section === "about") await expect.poll(() => page.locator(".about-page img").evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
}

test.describe("every gallery section passes axe", () => {
  // axe is injected as a script, which the gallery's CSP (the app's) would block. Only here: every other
  // test runs the gallery under the real policy, so expectNoPageProblems catches CSP violations.
  test.use({ bypassCSP: true });

  for (const combination of allCombinations()) {
    const { section, locale, mode, scheme } = combination;
    // The names of the tests in "standard" stay as they were before the schemes.
    test(scheme === "standard" ? `${section}, ${locale}, ${mode}` : `${section}, ${scheme}, ${locale}, ${mode}`, async ({ page }) => {
      // axe checks every one of the main screen's 365 day cells.
      test.slow(section === "main-tiles" || section === "main-columns");
      await show(page, combination);
      // The day details' group in sixteenths is left out as a whole (src/gallery/sections/detail-situations.ts says why).
      expect(await axeViolations(page, ["[data-axe-skip]"])).toEqual([]);
      await expectNoPageProblems(page);
    });
  }
});

test("axe leaves out only the day details' group in sixteenths", async ({ page }) => {
  await show(page, { section: "day-detail", locale: "en", mode: "light", scheme: "standard" });
  const skipped = page.locator("[data-axe-skip]");
  await expect(skipped).toHaveCount(1);
  await expect(skipped.getByRole("heading", { name: "Leave in sixteenths", exact: true })).toBeVisible();
  await expect(skipped.getByRole("region")).toHaveCount(3);
  // The bars in quarters are as big as the target size asks, so axe checks them.
  const quarters = page.getByRole("heading", { name: "Leave in quarters", exact: true });
  await expect(quarters).toBeVisible();
  expect(await quarters.evaluate((heading) => heading.closest("[data-axe-skip]") === null)).toBe(true);
  await expectNoPageProblems(page);
});

test("a leave bar's segment shows its text whole or not at all", async ({ page }) => {
  // In English the quarters' names ("3rd quarter") are wider than a quarter of the detail.
  await show(page, { section: "day-detail", locale: "en", mode: "light", scheme: "standard" });
  /** Of each text: hidden, shown whole, or cut (with the text). */
  const states = (texts: Locator): Promise<string[]> =>
    texts.evaluateAll((elements) =>
      elements.map((element) => {
        const style = getComputedStyle(element);
        if (style.visibility === "hidden" || style.display === "none") return "hidden";
        return element.scrollWidth <= element.clientWidth ? "whole" : `cut: ${element.textContent}`;
      }),
    );
  const bars = page.getByRole("group", { name: "Leave on this day" });
  // Polled: a text that doesn't fit is hidden once the bar's ResizeObserver has measured it.
  await expect.poll(async () => (await states(bars.locator(".text"))).filter((state) => state.startsWith("cut"))).toEqual([]);
  // The quarters' names show none; "Morning" fits its half of the day.
  const quarters = page.getByRole("heading", { name: "Leave in quarters", exact: true }).locator("xpath=..").getByRole("group", { name: "Leave on this day" });
  await expect.poll(() => states(quarters.getByRole("button").locator(".text"))).toContain("hidden");
  await expect.poll(() => states(bars.getByRole("button", { name: "Morning", exact: true }).locator(".text"))).toContain("whole");
  await expectNoPageProblems(page);
});

test.describe("the gallery screenshots", () => {
  for (const section of SECTIONS) {
    for (const mode of MODES) {
      test(`${section}, ${mode}`, async ({ page }) => {
        await show(page, { section, locale: "de", mode, scheme: "standard" });
        await expect(page).toHaveScreenshot(`${section}-${mode}.png`, { fullPage: true });
      });
    }
  }

  // The help dialog shows the top of its sample topic; its code block and shortcut table lie at the end.
  for (const mode of MODES) {
    test(`help scrolled to its end, ${mode}`, async ({ page }) => {
      await show(page, { section: "help", locale: "de", mode, scheme: "standard" });
      const content = page.getByRole("dialog").locator(".content");
      await content.evaluate((element) => (element.scrollTop = element.scrollHeight));
      await expect.poll(() => content.evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop)).toBeLessThanOrEqual(1);
      await expect(page).toHaveScreenshot(`help-end-${mode}.png`, { fullPage: true });
    });
  }

  // The About page shows its top; the components' part, with a source link and Lucide's licence, lies at the end.
  for (const mode of MODES) {
    test(`about scrolled to its end, ${mode}`, async ({ page }) => {
      await show(page, { section: "about", locale: "de", mode, scheme: "standard" });
      const content = page.getByRole("dialog").locator(".content");
      await content.evaluate((element) => (element.scrollTop = element.scrollHeight));
      await expect.poll(() => content.evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop)).toBeLessThanOrEqual(1);
      await expect(page).toHaveScreenshot(`about-end-${mode}.png`, { fullPage: true });
    });
  }
});

// The colour schemes other than "standard", in de: the day types, the controls and the main screen.
test.describe("the gallery screenshots in the other colour schemes", () => {
  const schemes: readonly Scheme[] = ["contrast", "cvd"];
  for (const scheme of schemes) {
    for (const section of ["day-cell", "controls", "main-tiles"] as const) {
      for (const mode of MODES) {
        test(`${section}, ${scheme}, ${mode}`, async ({ page }) => {
          await show(page, { section, locale: "de", mode, scheme });
          await expect(page.locator("html")).toHaveAttribute("data-scheme", scheme);
          await expect(page).toHaveScreenshot(`${section}-${scheme}-${mode}.png`, { fullPage: true });
        });
      }
    }
  }

  test("\"standard\" sets no data-scheme", async ({ page }) => {
    await show(page, { section: "controls", locale: "de", mode: "light", scheme: "standard" });
    await expect(page.locator("html")).not.toHaveAttribute("data-scheme");
  });
});

test.describe("the main screen at the four screen sizes", () => {
  for (const width of [375, 768, 1100, 1920]) {
    test.describe(`${String(width)} px`, () => {
      test.use({ viewport: { width, height: 800 } });

      for (const section of ["main-tiles", "main-columns"] as const) {
        for (const mode of MODES) {
          test(`${section}, ${mode}`, async ({ page }) => {
            await show(page, { section, locale: "de", mode, scheme: "standard" });
            // The section keeps its app at 900 px so the 1280 px screenshot scrolls six columns. Wider
            // windows show the app at their full width: all columns fit from about 1100 px of calendar.
            if (section === "main-columns" && width > 900) {
              await page.addStyleTag({ content: '[data-section="main-columns"] > div { inline-size: auto !important; }' });
              // The style must still reach the section's app, or the screenshot would show the 900 px app.
              const app = await page.locator('[data-section="main-columns"] > div').boundingBox();
              expect(app?.width ?? 0).toBeGreaterThan(900);
            }
            await expect(page).toHaveScreenshot(`${section}-${String(width)}-${mode}.png`, { fullPage: true });
          });
        }
      }
    });
  }
});

test.describe("the main screen in right-to-left text at 1280 px", () => {
  // axe runs on these sections in en-XB in "every gallery section passes axe".
  for (const section of ["main-tiles", "main-columns"] as const) {
    test(`${section}, screenshot`, async ({ page }) => {
      await show(page, { section, locale: "en-XB", mode: "light", scheme: "standard" });
      await expect(page).toHaveScreenshot(`${section}-rtl-light.png`, { fullPage: true });
    });
  }

  test("in RTL the allowance sidebar is at the visual left", async ({ page }) => {
    await show(page, { section: "main-tiles", locale: "en-XB", mode: "light", scheme: "standard" });
    const sidebar = await page.getByRole("complementary").boundingBox();
    const calendar = await page.getByRole("main").boundingBox();
    expect(sidebar && calendar).toBeTruthy();
    // The gallery page has its own padding, so "at the left" means left of the calendar, in the left half.
    expect(sidebar!.x + sidebar!.width).toBeLessThanOrEqual(calendar!.x + 1);
    expect(sidebar!.x).toBeLessThan(page.viewportSize()!.width / 2);
    await expectNoPageProblems(page);
  });
});

test("the day cells mirror their diagonal splits in right-to-left text", async ({ page }) => {
  await show(page, { section: "day-cell", locale: "en-XB", mode: "light", scheme: "standard" });
  await expect(page).toHaveScreenshot("day-cell-rtl-light.png", { fullPage: true });
});

// Forced colours (Windows contrast themes): the system colours replace the tokens. Pressed buttons and the
// digits on planned days draw their own Highlight and HighlightText, the rest is left to the browser.
test.describe("in forced colours", () => {
  for (const section of ["controls", "form", "toolbar", "help", "about", "day-cell", "main-tiles"] as const) {
    test(`${section}, screenshot`, async ({ page }) => {
      await page.emulateMedia({ forcedColors: "active" });
      await show(page, { section, locale: "de", mode: "light", scheme: "standard" });
      expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
      await expect(page).toHaveScreenshot(`${section}-forced-colors.png`, { fullPage: true });
    });
  }
});

test("the popover opens below its anchor, closes on Escape and gives the focus back", async ({ page, browserName }) => {
  await show(page, { section: "popover", locale: "en", mode: "light", scheme: "standard" });
  const popover = page.getByRole("dialog", { name: "Day details" });
  const anchor = page.getByRole("button", { name: "Show details" });
  const placement = await popover.getAttribute("data-placement");
  // CSS anchor positioning or the JS fallback: printed so the report can say which browser took which path.
  console.log(`popover placement in ${browserName}: ${placement ?? "none"}`);

  const popoverBox = await popover.boundingBox();
  const anchorBox = await anchor.boundingBox();
  expect(popoverBox && anchorBox && popoverBox.y >= anchorBox.y + anchorBox.height).toBe(true);
  await expect(popover.getByRole("button", { name: "Take the day" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(popover).toBeHidden();
  await expect(anchor).toBeFocused();

  await anchor.click();
  await expect(popover).toBeVisible();
  await popover.getByRole("button", { name: "Take the day" }).click();
  await expect(popover).toBeHidden();
  await expect(anchor).toBeFocused();
  await expectNoPageProblems(page);
});

test("the sheet closes by Escape, a backdrop click and its close button", async ({ page }) => {
  await show(page, { section: "sheet", locale: "en", mode: "light", scheme: "standard" });
  const sheet = page.getByRole("dialog", { name: "Settings" });
  const opener = page.getByRole("button", { name: "Show the sheet" });

  // Docked to the bottom of the window, full width.
  const box = await sheet.boundingBox();
  const viewport = page.viewportSize();
  expect(box && viewport && Math.round(box.y + box.height) === viewport.height && Math.round(box.width) === viewport.width).toBe(true);

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(opener).toBeFocused();

  await opener.click();
  await expect(sheet).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(sheet).toBeHidden();
  await expect(opener).toBeFocused();

  await opener.click();
  await expect(sheet).toBeVisible();
  // A click inside the sheet doesn't close it, nor does a press inside that is released on the backdrop.
  await sheet.getByText("On a phone").click();
  await expect(sheet).toBeVisible();
  const text = await sheet.getByText("On a phone").boundingBox();
  expect(text).not.toBeNull();
  await page.mouse.move(text!.x + 5, text!.y + 5);
  await page.mouse.down();
  await page.mouse.move(10, 10, { steps: 5 });
  await page.mouse.up();
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();
  await expect(opener).toBeFocused();
  await expectNoPageProblems(page);
});

test("the dialog takes the focus to its first button, and Escape asks its owner", async ({ page }) => {
  await show(page, { section: "dialog", locale: "en", mode: "light", scheme: "standard" });
  const dialog = page.getByRole("dialog", { name: "Open a file" });
  const opener = page.getByRole("button", { name: "Show the dialog" });
  await expect(dialog.getByRole("button", { name: "Choose file" })).toBeFocused();

  // In the middle of the window.
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize();
  expect(box && viewport).toBeTruthy();
  expect(Math.abs(box!.x + box!.width / 2 - viewport!.width / 2)).toBeLessThanOrEqual(1);
  expect(Math.abs(box!.y + box!.height / 2 - viewport!.height / 2)).toBeLessThanOrEqual(1);

  // The section's onescape sets open to false.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  // A click on the backdrop, outside the dialog's box, leaves it open.
  await opener.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Choose file" })).toBeFocused();
  await page.mouse.click(10, 10);
  await expect(dialog).toBeVisible();

  // A close the page didn't ask for (Chromium's on a second Escape) asks the owner once, which then closes it for good.
  await forceClose(dialog);
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await expectNoPageProblems(page);
});

test("the dialog's scrolling content is a Tab stop that keys scroll, short content is not", async ({ page }) => {
  await show(page, { section: "dialog-scroll", locale: "en", mode: "light", scheme: "standard" });
  const dialog = page.getByRole("dialog", { name: "Report" });
  const content = dialog.getByRole("group", { name: "Report" });
  await expect(dialog.getByRole("button", { name: "OK" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(content).toBeFocused();
  expect(await content.evaluate((element) => element.scrollTop)).toBe(0);
  await page.keyboard.press("PageDown");
  await expect.poll(() => content.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press("End");
  await expect.poll(() => content.evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop)).toBeLessThanOrEqual(1);
  // OK is the only choice, so Escape is OK.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await show(page, { section: "dialog", locale: "en", mode: "light", scheme: "standard" });
  // The short content's box is no Tab stop, and nothing else in the dialog has a tabindex; the menu inside the dialog
  // has its own tabindex="-1".
  await expect(page.getByRole("dialog", { name: "Open a file" }).locator("[tabindex]:not([popover])")).toHaveCount(0);
  await expectNoPageProblems(page);
});

test("undo and redo mirror in right-to-left text, other icons don't", async ({ page }) => {
  await show(page, { section: "controls", locale: "en-XB", mode: "light", scheme: "standard" });
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const scaleOf = (name: string) =>
    page.getByRole("button", { name, exact: true }).last().locator("svg").evaluate((svg) => getComputedStyle(svg).scale);
  expect(await scaleOf("‮Undo‬")).toBe("-1 1");
  expect(await scaleOf("‮Redo‬")).toBe("-1 1");
  expect(await scaleOf("‮More‬")).toBe("none");
});

test("the overview links to every section in every locale and mode, under the app's CSP", async ({ page }) => {
  await openGallery(page, undefined);
  await expect(page.locator("main a")).toHaveCount(allCombinations().length);
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute("content", /^default-src 'none'; connect-src 'none';/);
  await expectNoPageProblems(page);
});

test("a checkbox shows its checked value, not the click, until the owner changes it", async ({ page }) => {
  await show(page, { section: "controls", locale: "en", mode: "light", scheme: "standard" });
  // The first two checkboxes have a constant value (off, on); the click only reaches their owner.
  const boxes = page.getByRole("checkbox", { name: "Calendar weeks" });
  await boxes.nth(0).click();
  await expect(boxes.nth(0)).not.toBeChecked();
  await boxes.nth(1).click();
  await expect(boxes.nth(1)).toBeChecked();
  // The owner did store those clicks: the focus example shows that state (the last click asked for off),
  // and its own click changes it.
  await expect(boxes.nth(2)).not.toBeChecked();
  await boxes.nth(2).click();
  await expect(boxes.nth(2)).toBeChecked();
  await expectNoPageProblems(page);
});

test("a form field with an error is invalid and described by its hint and its error", async ({ page }) => {
  await show(page, { section: "form", locale: "en", mode: "light", scheme: "standard" });
  /** The texts of the elements that the field's aria-describedby names, in its order. */
  const descriptions = (field: Locator): Promise<string[]> =>
    field.evaluate((element) =>
      (element.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .filter((id) => id !== "")
        .map((id) => document.getElementById(id)?.textContent ?? `missing: ${id}`),
    );
  const error = page.locator('[data-state="error"]');
  const select = error.getByRole("combobox", { name: "State", exact: true });
  await expect(select).toHaveAttribute("aria-invalid", "true");
  expect(await descriptions(select)).toEqual(["Sets the public holidays.", "Choose a state."]);
  const text = error.getByRole("textbox", { name: "Allowance in days", exact: true });
  await expect(text).toHaveAttribute("aria-invalid", "true");
  expect(await descriptions(text)).toEqual(["Include remaining leave from the previous year here.", "Enter a number from 0 to 400."]);

  // With a hint only, the field is valid and described by the hint; plain, it is neither.
  const hint = page.locator('[data-state="hint"]').getByRole("textbox", { name: "Allowance in days", exact: true });
  await expect(hint).not.toHaveAttribute("aria-invalid");
  expect(await descriptions(hint)).toEqual(["Include remaining leave from the previous year here."]);
  const plain = page.locator('[data-state="default"]').getByRole("textbox", { name: "Allowance in days", exact: true });
  await expect(plain).not.toHaveAttribute("aria-invalid");
  await expect(plain).not.toHaveAttribute("aria-describedby");
  // Without a value the select shows its disabled placeholder.
  const empty = page.locator('[data-state="default"]').getByRole("combobox", { name: "State", exact: true });
  await expect(empty).toHaveValue("");
  await expect(empty.locator("option:checked")).toHaveText("Choose a state");
  await expect(empty.locator("option:checked")).toBeDisabled();
  await expectNoPageProblems(page);
});

test("a form's radio group is one Tab stop, and the arrow keys choose within it", async ({ page }) => {
  await show(page, { section: "form", locale: "en", mode: "light", scheme: "standard" });
  const group = page.locator('[data-state="default"]').getByRole("group", { name: "Smallest leave unit", exact: true });
  const whole = group.getByRole("radio", { name: "Whole days", exact: true });
  const half = group.getByRole("radio", { name: "Half days", exact: true });
  await expect(half).toBeChecked();

  // The field before the group in the Tab order is the last text field.
  await page.locator('[data-state="focus"]').getByRole("textbox").focus();
  await page.keyboard.press("Tab");
  await expect(half).toBeFocused();
  // The next Tab leaves the group: it reaches the chosen radio of the next group.
  await page.keyboard.press("Tab");
  const next = page.locator('[data-state="hint"]').getByRole("group", { name: "Smallest leave unit", exact: true });
  await expect(next.getByRole("radio", { checked: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(half).toBeFocused();

  await page.keyboard.press("ArrowUp");
  await expect(whole).toBeFocused();
  await expect(whole).toBeChecked();
  await page.keyboard.press("ArrowDown");
  await expect(half).toBeFocused();
  await expect(half).toBeChecked();
  await expectNoPageProblems(page);
});
