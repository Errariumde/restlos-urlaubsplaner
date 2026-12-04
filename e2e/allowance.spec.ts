// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The allowance panel: figures, the bar with its overdraft, the stretches and the compact layout.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { expectNoPageProblems, hintLive, openApp, openExampleFromStart } from "./helpers.ts";

import { EXAMPLE_PLANNED_DAYS as PLANNED } from "../tests/fixtures/example-planned.ts";

const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);

async function centre(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("The element has no box");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function drag(page: Page, from: Locator, to: Locator): Promise<void> {
  await from.scrollIntoViewIfNeeded();
  const start = await centre(from);
  const end = await centre(to);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 12 });
  await page.mouse.up();
}

test.describe("in English at 1280 px", () => {
  test.use({ locale: "en-GB", viewport: { width: 1280, height: 800 } });

  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await expect(page.getByRole("grid", { name: "Calendar" })).toBeVisible();
  });

  test("the example shows its allowance and what the engine computes", async ({ page }) => {
    await expect(page.getByTestId("allowance")).toHaveText("30");
    await expect(page.getByTestId("planned")).toHaveText(String(PLANNED));
    await expect(page.getByTestId("remaining")).toHaveText(String(30 - PLANNED));
    await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", String(PLANNED * 480));
    await expect(page.getByRole("complementary", { name: "Allowance" })).toBeVisible();
    await expectNoPageProblems(page);
  });

  test("dragging five days lowers the remaining figure by five", async ({ page }) => {
    await drag(page, cell(page, 6, 14), cell(page, 6, 18));
    await expect(page.getByTestId("planned")).toHaveText(String(PLANNED + 5));
    await expect(page.getByTestId("remaining")).toHaveText(String(30 - PLANNED - 5));
    await expectNoPageProblems(page);
  });

  test("the stretches and the yearly totals are listed", async ({ page }) => {
    const stretches = page.getByRole("list", { name: "Stretches" });
    await expect(stretches.getByRole("listitem").first()).toContainText(/days? off/);
    await expect(page.getByRole("table", { name: /^Per calendar year/ })).toContainText("2027");
    await expectNoPageProblems(page);
  });

  test("planning past the allowance shows the warning and a value above 30", async ({ page }) => {
    const over = 30 - PLANNED + 2;
    // Eleven weeks of working days in autumn and winter are more than enough; plan week by week.
    let planned = 0;
    for (let week = 0; planned < over; week++) {
      const monday = dayFromYmd(2027, 9, 6) + week * 7;
      await drag(page, page.locator(`[data-day="${String(monday)}"]`), page.locator(`[data-day="${String(monday + 4)}"]`));
      planned += 5;
      await expect(page.getByTestId("planned")).toHaveText(String(PLANNED + planned));
    }
    await expect(page.getByTestId("remaining")).toHaveText(/^[−-]\d/);
    // The warning beside the bar, and the hint line's result after the last drag.
    await expect(page.getByText(/^\d+(?:½)?\sdays? over the allowance$/)).toBeVisible();
    await expect(page.getByTestId("hint-line")).toHaveText(/^5 days changed\. \d+(?:½)?\sdays? over the allowance\.\s*$/);
    const valuenow = Number(await page.getByRole("meter").getAttribute("aria-valuenow"));
    expect(valuenow).toBeGreaterThan(30 * 480);
    await expect(page.getByRole("meter")).toHaveAttribute("aria-valuetext", /^\d+ of 30 days planned/);
    await expectNoPageProblems(page);
  });
});

/** Scrolls the page until September's last days are on screen, then to the end of the page. */
async function scrollThroughSeptember(page: Page, check: () => Promise<void>): Promise<void> {
  await cell(page, 9, 30).scrollIntoViewIfNeeded();
  await expect(cell(page, 9, 30)).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  await check();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await check();
}

// docs/dev/en/reference/screen-sizes.md, "Always in view": the allowance display is always visible.
test.describe("the allowance stays in view while the calendar scrolls", () => {
  test.use({ locale: "en-GB" });

  for (const view of ["Tiles", "Columns"] as const) {
    test.describe(`at 1280 px in the ${view.toLowerCase()} view`, () => {
      test.use({ viewport: { width: 1280, height: 600 } });

      test("the sidebar keeps its figures and bar on screen", async ({ page }) => {
        await openApp(page);
        await openExampleFromStart(page);
        await page.getByRole("button", { name: view, exact: true }).click();
        await expect(page.getByRole("button", { name: view, exact: true })).toHaveAttribute("aria-pressed", "true");
        await scrollThroughSeptember(page, async () => {
          await expect(page.getByTestId("remaining")).toBeInViewport({ ratio: 1 });
          await expect(page.getByTestId("planned")).toBeInViewport({ ratio: 1 });
          await expect(page.getByRole("meter")).toBeInViewport({ ratio: 1 });
        });
        await expectNoPageProblems(page);
      });
    });
  }

  test.describe("in a window lower than the sidebar", () => {
    test.use({ viewport: { width: 1280, height: 400 } });

    test("the sidebar scrolls itself and takes the focus for the keyboard", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      const sidebar = page.getByRole("complementary", { name: "Allowance" });
      await expect(sidebar).toHaveAttribute("tabindex", "0");
      expect(await sidebar.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
      await sidebar.focus();
      await expect(sidebar).toBeFocused();
      await page.keyboard.press("PageDown");
      // The browsers scroll smoothly: wait for the sidebar to move, not for a time.
      await expect.poll(() => sidebar.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await expectNoPageProblems(page);
    });
  });

  test.describe("at 375 px", () => {
    test.use({ viewport: { width: 375, height: 800 } });

    test("the compact bar stays at the top and leaves most of the calendar free", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      const bar = page.getByRole("region", { name: "Allowance" });
      await scrollThroughSeptember(page, async () => {
        await expect(page.getByText(/days? left$/)).toBeInViewport({ ratio: 1 });
        await expect(page.getByRole("meter")).toBeInViewport({ ratio: 1 });
        const box = await bar.boundingBox();
        expect(box!.y).toBeLessThanOrEqual(1);
        expect(box!.height).toBeLessThan(800 / 6);
      });
      await expectNoPageProblems(page);
    });

    test("a day reached with the arrows stops below the bar, not under it", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      await cell(page, 9, 15).focus();
      // The week above sits just below the top of the window, under the sticky bar.
      await cell(page, 9, 8).evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 10));
      await page.keyboard.press("ArrowUp");
      const focused = cell(page, 9, 8);
      await expect(focused).toBeFocused();
      const bar = await page.getByRole("region", { name: "Allowance" }).boundingBox();
      const box = await focused.boundingBox();
      expect(bar!.y).toBeLessThanOrEqual(1);
      expect(box!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height - 1);
      await expectNoPageProblems(page);
    });
  });
});

// docs/dev/en/reference/calendar-interaction.md, "Mouse": the hint line is the drag's feedback, so it sticks with
// the allowance.
test.describe("the hint line stays in view during a drag", () => {
  test.use({ locale: "en-GB" });

  const sizes = [
    { width: 1100, view: "Tiles" },
    { width: 1280, view: "Columns" },
    { width: 375, view: "Tiles" },
  ] as const;

  for (const { width, view } of sizes) {
    test.describe(`at ${String(width)} px in the ${view.toLowerCase()} view`, () => {
      test.use({ viewport: { width, height: 700 } });

      test.beforeEach(async ({ page }) => {
        await openApp(page);
        await openExampleFromStart(page);
        if (view === "Columns") {
          await page.getByRole("button", { name: view, exact: true }).click();
          await expect(page.getByRole("button", { name: view, exact: true })).toHaveAttribute("aria-pressed", "true");
        }
      });

      test("while dragging in December", async ({ page }) => {
        const from = cell(page, 12, 20);
        const to = cell(page, 12, 22);
        // To the end of the page first: in the columns, December's 20th row fits in the window unscrolled.
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await from.scrollIntoViewIfNeeded();
        // Further down than the hint line's place in the page flow (below the toolbar).
        expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(150);
        const start = await centre(from);
        const hint = hintLive(page);
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        const next = await centre(cell(page, 12, 21));
        await page.mouse.move(next.x, next.y, { steps: 3 });
        await expect(hint).toContainText(/^2\sworking days · /);
        // The hint text may wrap and grow the sticky region; WebKit has no scroll anchoring, so the cells can
        // move under the pointer. Measure the last day again once the hint is there.
        const end = await centre(to);
        await page.mouse.move(end.x, end.y, { steps: 3 });
        await expect(hint).toContainText(/^3\sworking days · /);
        await expect(hint).toBeInViewport({ ratio: 1 });
        await page.mouse.up();
        // After the release the line says the result.
        await expect(hint).toHaveText("3 days changed. 5 days left.");
        // The hint line's, and the empty one of the revision notes.
        await expect(page.locator('[aria-live="polite"]')).toHaveCount(2);
        await expectNoPageProblems(page);
      });

      test("a day reached with the arrows stops below the hint line, not under it", async ({ page }) => {
        await cell(page, 9, 15).focus();
        // The week above sits just below the top of the window, under the sticky region.
        await cell(page, 9, view === "Columns" ? 14 : 8).evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 10));
        await page.keyboard.press("ArrowUp");
        const focused = cell(page, 9, view === "Columns" ? 14 : 8);
        await expect(focused).toBeFocused();
        const line = await page.getByTestId("hint-line").boundingBox();
        const box = await focused.boundingBox();
        expect(line!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y).toBeGreaterThanOrEqual(line!.y + line!.height - 1);
        await expectNoPageProblems(page);
      });
    });
  }
});

// The hint line keeps a one-line slot; a longer text grows over the calendar, so the cells don't move under the
// pointer when a drag makes it wrap (WebKit has no scroll anchoring, and Firefox none at the top of the page).
test.describe("a hint that wraps at 375 px", () => {
  test.use({ locale: "en-GB", viewport: { width: 375, height: 700 } });

  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
  });

  for (const scrolled of [false, true]) {
    test(`leaves the cells in place during a drag${scrolled ? " on a scrolled page" : " at the top of the page"}`, async ({ page }) => {
      const hint = page.getByTestId("hint-line");
      const slot = (await hint.boundingBox())!.height;
      const [from, to] = scrolled ? [cell(page, 3, 1), cell(page, 3, 2)] : [cell(page, 1, 11), cell(page, 1, 12)];
      if (scrolled) await from.evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 300));
      const before = await from.boundingBox();
      const start = await centre(from);
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      const end = await centre(to);
      await page.mouse.move(end.x, end.y, { steps: 3 });
      await expect(hint).toContainText(/^2\sworking days · /);
      // The text takes more than one line here, so it would have grown the sticky region.
      expect((await hint.boundingBox())!.height).toBeGreaterThan(slot + 8);
      // It breaks between its parts, never between a number and its unit or inside a date.
      expect(await hint.textContent()).toMatch(/^2\u00a0working days · 2\u00a0days of leave · \d+\u00a0[A-Z][a-z]{2} – \d+\u00a0[A-Z][a-z]{2}: /);
      expect((await from.boundingBox())!.y).toBeCloseTo(before!.y, 0);
      await page.mouse.up();
      await expectNoPageProblems(page);
    });
  }

  test("a day reached with Shift and the arrows stops below the whole hint, not under its second line", async ({ page }) => {
    await cell(page, 3, 10).focus();
    await page.keyboard.press("Shift+ArrowRight");
    const hint = page.getByTestId("hint-line");
    await expect(hint).toContainText(/^2\sworking days · /);
    // The week above sits at the top of the window, under the sticky region.
    await cell(page, 3, 3).evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 10));
    // The cells' scroll margin takes the wrapped hint in once its size is measured, a few frames later in WebKit.
    await expect
      .poll(async () => {
        const line = (await hint.boundingBox())!;
        const margin = await cell(page, 3, 4).evaluate((element) => parseFloat(getComputedStyle(element).scrollMarginBlockStart));
        return margin - (line.y + line.height);
      })
      .toBeGreaterThanOrEqual(-1);
    await page.keyboard.press("Shift+ArrowUp");
    const focused = cell(page, 3, 4);
    await expect(focused).toBeFocused();
    const line = await hint.boundingBox();
    expect((await focused.boundingBox())!.y).toBeGreaterThanOrEqual(line!.y + line!.height - 1);
    await expectNoPageProblems(page);
  });
});

test.describe("at 600 px", () => {
  test.use({ locale: "en-GB", viewport: { width: 600, height: 800 } });

  test("the compact bar shows and Details expands the panel", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await expect(page.getByRole("meter")).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Allowance" })).toHaveCount(0);
    const details = page.getByRole("button", { name: "Details", exact: true });
    await expect(details).toHaveAttribute("aria-expanded", "false");
    await details.click();
    await expect(details).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("list", { name: "Stretches" })).toBeVisible();
    await details.click();
    await expect(page.getByRole("list", { name: "Stretches" })).toBeHidden();
    await expectNoPageProblems(page);
  });
});

test.describe("when the app narrows", () => {
  test.use({ locale: "en-GB", viewport: { width: 600, height: 800 } });

  test("expanded details do not open the sheet by themselves", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    const details = page.getByRole("button", { name: "Details", exact: true });
    await details.click();
    await expect(page.getByRole("list", { name: "Stretches" })).toBeVisible();
    await page.setViewportSize({ width: 400, height: 800 });
    await expect(page.getByRole("button", { name: "More", exact: true })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(details).toHaveAttribute("aria-expanded", "false");
    // WebKit's harmless "ResizeObserver loop" message under the resize is filtered by the helper.
    await expectNoPageProblems(page);
  });
});

test.describe("at 375 px", () => {
  test.use({ locale: "en-GB", viewport: { width: 375, height: 800 } });

  test("the page does not scroll sideways", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await expect(page.getByRole("meter")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expectNoPageProblems(page);
  });
});

test.describe("at 400 px", () => {
  test.use({ locale: "en-GB", viewport: { width: 400, height: 800 } });

  test("Details opens a sheet", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "Details", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Allowance" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("list", { name: "Stretches" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expectNoPageProblems(page);
  });
});
