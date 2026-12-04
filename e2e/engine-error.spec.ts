// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Engine failures on the main screen: a failed change and a dead worker each show one alert line in the sticky region
// and in an open bottom sheet (docs/dev/en/reference/accessibility.md, "Live regions"). The example plan runs from
// January to December 2027.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { expectNoPageProblems, openApp, openExampleFromStart } from "./helpers.ts";

const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);

declare global {
  interface Window {
    /** While true, every "apply" to the engine worker goes out with a negative take, which the engine fails. */
    __failApply?: boolean;
    /** The worker the page last sent a message to: the one that holds the plan on screen. */
    __lastWorker?: Worker;
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // Kept unbound on purpose: it is called with each worker as `this` below.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: unknown[]) {
      window.__lastWorker = this;
      const request = message as { type?: string; changes?: { day: number }[] } | null;
      const first = request?.changes?.[0];
      // A negative take is typed input out of range: the engine throws and the worker answers "failed".
      const sent = window.__failApply === true && request?.type === "apply" && first !== undefined ? { ...request, changes: [{ day: first.day, take: -1 }] } : message;
      send.call(this, sent, ...(rest as [StructuredSerializeOptions]));
    };
  });
  await openApp(page);
  await openExampleFromStart(page);
  await expect(page.getByRole("grid")).toBeVisible();
});

test.describe("in English", () => {
  test.use({ locale: "en-GB", viewport: { width: 1280, height: 800 } });

  test("a failed change shows an alert that the next change clears", async ({ page }) => {
    const alert = page.getByRole("alert");
    await expect(alert).toHaveCount(0);
    await page.evaluate(() => (window.__failApply = true));
    await cell(page, 6, 14).focus();
    await page.keyboard.press("Space");
    await expect(alert).toHaveText("That didn't work because of an error in restlos.");
    await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /no leave/);
    // The alert is a third live region beside the hint line and the empty one of the revision notes while it shows.
    await expect(page.locator('[aria-live], [role="alert"]')).toHaveCount(3);
    await expect(page.getByTestId("revision-note").locator("[aria-live]")).toHaveText("");
    await page.evaluate(() => (window.__failApply = false));
    await page.keyboard.press("Space");
    await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /leave full/);
    await expect(alert).toHaveCount(0);
    await expectNoPageProblems(page);
  });
});

for (const width of [1280, 600]) {
  // At 1280 px the alert hangs below the hint line beside the sidebar, at 600 px below the compact bar.
  test.describe(`in English at ${String(width)} px`, () => {
    test.use({ locale: "en-GB", viewport: { width, height: 800 } });

    test("the alert stays in view after scrolling and doesn't move the calendar", async ({ page }) => {
      const day = cell(page, 11, 15);
      await day.focus();
      // The scroll that brings the focused day into view may land after focus() returns (seen in WebKit).
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      let before = await day.boundingBox();
      await expect
        .poll(async () => {
          const now = await day.boundingBox();
          const settled = JSON.stringify(now) === JSON.stringify(before);
          before = now;
          return settled;
        })
        .toBe(true);
      await page.evaluate(() => (window.__failApply = true));
      await page.keyboard.press("Space");
      const alert = page.getByRole("alert");
      await expect(alert).toHaveText("That didn't work because of an error in restlos.");
      await expect(alert).toBeInViewport();
      expect(await day.boundingBox()).toEqual(before);
      await expectNoPageProblems(page);
    });
  });
}

test.describe("on a narrow calendar, in English", () => {
  test.use({ locale: "en-GB", viewport: { width: 375, height: 800 } });

  test("the day detail's sheet has the alert too, inserted again for a second failure", async ({ page }) => {
    // The sheet makes the page inert, so the page's alert line can't be read meanwhile.
    const day = cell(page, 6, 14);
    await day.scrollIntoViewIfNeeded();
    await day.click({ button: "right" });
    const sheet = page.getByRole("dialog", { name: /^Details for / });
    await expect(sheet).toBeVisible();
    await page.evaluate(() => (window.__failApply = true));
    const fullDay = sheet.getByRole("checkbox", { name: "Full day" });
    await fullDay.click();
    const alert = sheet.getByRole("alert");
    await expect(alert).toHaveText("That didn't work because of an error in restlos.");
    await expect(day).toHaveAttribute("aria-label", /no leave/);
    // The same text again is a new line, which screen readers announce again.
    await alert.evaluate((element) => element.setAttribute("data-seen", ""));
    await fullDay.click();
    await expect(alert).toHaveText("That didn't work because of an error in restlos.");
    await expect(alert).not.toHaveAttribute("data-seen");
    await page.evaluate(() => (window.__failApply = false));
    await fullDay.click();
    await expect(day).toHaveAttribute("aria-label", /leave full/);
    await expect(alert).toHaveCount(0);
    await expectNoPageProblems(page);
  });
});

test.describe("in German", () => {
  test.use({ locale: "de-DE", viewport: { width: 1280, height: 800 } });

  test("a dead worker asks for a reload", async ({ page }) => {
    // The worker of the plan on screen dies: it isn't restarted, and no rejection is left unhandled.
    const alert = page.getByRole("alert");
    await page.evaluate(() => window.__lastWorker?.dispatchEvent(new Event("error")));
    const dead = "restlos funktioniert wegen eines Fehlers nicht mehr. Lade die Seite neu; nicht gespeicherte Änderungen gehen dabei verloren.";
    await expect(alert).toHaveText(dead);
    await cell(page, 6, 14).focus();
    await page.keyboard.press("Space");
    await expect(alert).toHaveText(dead);
    await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /kein Urlaub/);
    await expectNoPageProblems(page);
  });
});
