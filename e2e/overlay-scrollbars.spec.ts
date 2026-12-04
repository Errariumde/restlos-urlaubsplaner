// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Overlay scrollbars (Firefox on Linux with GTK, macOS, phones) are drawn over the content: the month columns'
// own scrollbar must not cover their last row. Chromium only: the DevTools protocol's `Emulation.setScrollbarsHidden`
// gives its scrollers scrollbars that take no room, as an overlay scrollbar does, which is what the app measures.
// Chromium 156 ignores the feature flag `OverlayScrollbar` that did this before (classic-scrollbars.spec.ts explains
// why Firefox can't).
import { expect, test, type Page } from "@playwright/test";
import { BROWSER_ENV, columnsScroller, expectNoPageProblems, openApp, openExampleFromStart, openGallery } from "./helpers.ts";

// Without Playwright's default `--hide-scrollbars`, headless Chromium draws classic scrollbars, so the scrollbars take
// no room only through `Emulation.setScrollbarsHidden`.
test.use({ launchOptions: { env: BROWSER_ENV, ignoreDefaultArgs: ["--hide-scrollbars"] } });

async function expectRowFree(page: Page): Promise<void> {
  await expect(page.getByRole("grid")).toHaveClass(/overlay-scrollbar/);
  const scroller = await columnsScroller(page);
  expect(scroller.scrolls).toBe(true);
  expect(scroller.scrollbar).toBe(0);
  // At least 0.75 rem between the last row and the end of the scroller, where the overlay scrollbar is drawn.
  expect(scroller.roomBelowLastRow).toBeGreaterThanOrEqual(12);
}

test.describe("with overlay scrollbars", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "Only Chromium switches its scrollbars through the DevTools protocol.");

  test.beforeEach(async ({ page }) => {
    await (await page.context().newCDPSession(page)).send("Emulation.setScrollbarsHidden", { hidden: true });
  });

  test.describe("at 900 px", () => {
    test.use({ locale: "en-GB", viewport: { width: 900, height: 900 } });

    test("the scrollbar of the month columns leaves the last row free", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      await page.getByRole("button", { name: "Columns", exact: true }).click();
      await expectRowFree(page);
      await expectNoPageProblems(page);
    });
  });

  test.describe("in right-to-left text", () => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test("the scrollbar of the month columns leaves the last row free", async ({ page }) => {
      await openGallery(page, { section: "main-columns", locale: "en-XB", mode: "light" });
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await expectRowFree(page);
      await expectNoPageProblems(page);
    });
  });

  test.describe("at 1920 px", () => {
    test.use({ locale: "en-GB", viewport: { width: 1920, height: 1000 } });

    test("all 12 months fit: no scrollbar, no extra room", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      await page.getByRole("button", { name: "Columns", exact: true }).click();
      await expect(page.getByRole("grid")).toBeVisible();
      const scroller = await columnsScroller(page);
      expect(scroller.scrolls).toBe(false);
      await expect(page.getByRole("grid")).not.toHaveClass(/overlay-scrollbar/);
      expect(scroller.paddingEnd).toBe(0);
      await expectNoPageProblems(page);
    });
  });
});
