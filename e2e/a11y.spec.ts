// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// axe on the built app with the built-in example: the month tiles, the month columns, the detail of a day,
// the selection bar, the settings dialog and its confirmation page, a revision note, the note on another tab, and the
// start screen without and with recovery copies, at 1280 and 375 px, in light and dark. The gallery checks every section in every locale
// (gallery.spec.ts); this checks the screens as they are put together. Chromium and Firefox only.
import { expect, test, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { axeViolations, editedPlan, exampleText, expectNoPageProblems, jsonFile, openApp, openExampleFromStart, openThroughInput, openWithCopies } from "./helpers.ts";

test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
// axe is injected as a script, which the app's CSP would block.
test.use({ bypassCSP: true, locale: "de-DE" });

const cell = (page: Page, month: number, day: number) => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);

/** Waits until the browser holds one record of a plan. */
async function expectRecorded(page: Page, store: "revisions" | "recovery"): Promise<void> {
  const count = (): Promise<number> =>
    page.evaluate(
      (name) =>
        new Promise<number>((resolve, reject) => {
          const open = indexedDB.open("urlaubsplaner");
          open.onerror = () => reject(new Error(open.error?.message));
          open.onsuccess = () => {
            const request = open.result.transaction(name, "readonly").objectStore(name).count();
            request.onerror = () => reject(new Error(request.error?.message));
            request.onsuccess = () => {
              open.result.close();
              resolve(request.result);
            };
          };
        }),
      store,
    );
  await expect.poll(count).toBe(1);
}

const STATES = ["tiles", "columns", "detail", "selection", "settings", "recoveryOff", "revision", "otherTab"] as const;
type State = (typeof STATES)[number];

/** Brings the example into `state`. The app starts in the tiles view. */
async function reach(page: Page, state: State, width: number): Promise<void> {
  switch (state) {
    case "tiles":
      break;
    case "columns":
      await page.getByRole("button", { name: "Spalten", exact: true }).click();
      await expect(page.getByRole("columnheader").first()).toBeVisible();
      break;
    case "detail":
      // A popover at 1280 px, a sheet on the narrow calendar.
      await cell(page, 6, 14).click({ button: "right" });
      await expect(page.getByRole("dialog")).toBeVisible();
      break;
    case "settings":
      await page.getByRole("button", { name: width >= 800 ? "Datei" : "Mehr", exact: true }).click();
      await page.getByRole("button", { name: "Einstellungen…", exact: true }).click();
      await expect(page.getByRole("heading", { level: 2, name: "Einstellungen", exact: true })).toBeFocused();
      break;
    case "recoveryOff": {
      await openThroughInput(page, jsonFile("Plan.urlaub.json", editedPlan(await exampleText(page), (file) => (file.id = "11111111-2222-4333-8444-555555555555"))));
      await expect(page.getByTestId("file-status")).toHaveText("Plan.urlaub.json");
      await cell(page, 6, 14).focus();
      await page.keyboard.press(" ");
      await expectRecorded(page, "recovery");
      await page.getByRole("button", { name: width >= 800 ? "Datei" : "Mehr", exact: true }).click();
      await page.getByRole("button", { name: "Einstellungen…", exact: true }).click();
      const dialog = page.locator("dialog#settings");
      await dialog.getByRole("checkbox", { name: "Wiederherstellungskopien behalten", exact: true }).click();
      await expect(dialog.getByRole("button", { name: "Abbrechen", exact: true })).toBeFocused();
      break;
    }
    case "revision": {
      // Two versions of one revision of a plan.
      const text = await exampleText(page);
      for (const days of [[], [{ date: "2027-06-14", take: "1" }]]) {
        const name = `Plan.${String(days.length)}.urlaub.json`;
        const plan = editedPlan(text, (file) => {
          file.id = "11111111-2222-4333-8444-555555555555";
          file.plan.days = days;
        });
        await openThroughInput(page, jsonFile(name, plan));
        await expect(page.getByTestId("file-status")).toHaveText(name);
        // The second one is compared with the first one's record.
        await expectRecorded(page, "revisions");
      }
      await expect(page.getByRole("note")).toContainText("Diese Datei ist eine andere Fassung von Revision");
      break;
    }
    case "otherTab": {
      const plan = jsonFile("Plan.urlaub.json", editedPlan(await exampleText(page), (file) => (file.id = "11111111-2222-4333-8444-555555555555")));
      const other = await page.context().newPage();
      await openApp(other);
      for (const tab of [other, page]) {
        await openThroughInput(tab, plan);
        await expect(tab.getByTestId("file-status")).toHaveText("Plan.urlaub.json");
        await expect.poll(() => tab.evaluate(async () => (await navigator.locks.query()).held!.length)).toBeGreaterThan(1);
      }
      await page.bringToFront();
      await expect(page.getByRole("note")).toContainText("auch in einem anderen Tab offen");
      break;
    }
    case "selection": {
      // The Select toggle shows below 800 px (or on a touch screen) and stays while the mode is on.
      if (width >= 800) await page.setViewportSize({ width: 375, height: 800 });
      await page.getByRole("button", { name: "Auswählen", exact: true }).click();
      if (width >= 800) await page.setViewportSize({ width, height: 800 });
      await cell(page, 6, 14).click();
      await expect(page.locator('[aria-selected="true"]')).toHaveCount(1);
      await expect(page.getByRole("region", { name: "Auswahl" })).toBeVisible();
      break;
    }
  }
}

for (const width of [1280, 375]) {
  for (const mode of ["light", "dark"] as const) {
    test.describe(`${String(width)} px, ${mode}`, () => {
      test.use({ viewport: { width, height: 800 }, colorScheme: mode });

      test("the start screen passes axe", async ({ page }) => {
        await openApp(page);
        await expect(page.getByRole("button", { name: "Einstellungen…", exact: true })).toBeVisible();
        expect(await axeViolations(page)).toEqual([]);
        await expectNoPageProblems(page);
      });

      test("the start screen with recovery copies and its questions pass axe", async ({ page }) => {
        await openWithCopies(page);
        await page.getByRole("button", { name: "Alle 3 anzeigen" }).click();
        await page.getByRole("button", { name: "Heruntergeladene Pläne (2)" }).click();
        expect(await axeViolations(page)).toEqual([]);
        await page.getByRole("button", { name: "Alle verwerfen…" }).click();
        await expect(page.getByRole("dialog", { name: "2 Kopien verwerfen?" })).toBeVisible();
        expect(await axeViolations(page)).toEqual([]);
        await page.keyboard.press("Escape");
        await page.getByRole("checkbox").click();
        await expect(page.getByRole("dialog", { name: "Wiederherstellungskopien löschen?" })).toBeVisible();
        expect(await axeViolations(page)).toEqual([]);
        await expectNoPageProblems(page);
      });

      test("the open dialog that offers a copy passes axe", async ({ page }) => {
        await openWithCopies(page);
        const text = editedPlan(await exampleText(page), (file) => {
          file.id = "11111111-2222-4333-8444-555555555555";
          file.contract.name = "Muster-AG";
        });
        await openThroughInput(page, jsonFile("Urlaub.urlaub.json", text));
        await expect(page.getByRole("button", { name: "Änderungen wiederherstellen" })).toBeFocused();
        expect(await axeViolations(page)).toEqual([]);
        await expectNoPageProblems(page);
      });

      for (const state of STATES) {
        test(`${state} passes axe`, async ({ page }) => {
          // axe checks every one of the 365 day cells.
          test.slow();
          await openApp(page);
          await openExampleFromStart(page);
          await expect(page.getByRole("grid").first()).toBeVisible();
          await reach(page, state, width);
          expect(await page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(mode === "dark");
          expect(await axeViolations(page)).toEqual([]);
          await expectNoPageProblems(page);
        });
      }
    });
  }
}
