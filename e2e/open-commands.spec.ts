// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The ways a file comes in (docs/dev/en/reference/file-operations.md, "Open"): Ctrl+O with the Open dialog, the
// browser's picker, the drop, and the prompt over unsaved changes. Every test ends on the app's own URL: a drop
// the page doesn't catch would make the browser show the dropped file in place of the app.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { BAVARIA_CONTRACT, planFile } from "../tests/engine/file/helpers.ts";
import {
  APP_URL,
  afterDoublePress,
  axeViolations,
  dropFiles,
  editedPlan,
  exampleText,
  expectNoPageProblems,
  jsonFile,
  openApp,
  openExampleFromStart,
  openThroughInput,
  slowWorker,
  stubFilePicker,
  useFileInput,
} from "./helpers.ts";

/** Distinct one-off days in 2030, so each rule applies. Only for building fixtures; the engine never uses `Date`. */
function isoDate(year: number, offset: number): string {
  return new Date(Date.UTC(year, 0, 1 + offset)).toISOString().slice(0, 10);
}

/** A plan named "Many rules" with 1000 day rules, the limit, so its check takes long under `slowWorker`. */
const MANY_RULES = planFile(
  {},
  {
    contract: {
      ...BAVARIA_CONTRACT,
      name: "Many rules",
      rules: Array.from({ length: 1000 }, (_, index) => ({ id: `once-${String(index)}`, match: { type: "once", date: isoDate(2030, index) }, requiredAtMost: "0" })),
    },
  },
);

const dialog = (page: Page): Locator => page.locator("dialog[open]");
const title = (page: Page): Locator => page.getByRole("heading", { level: 1 });
const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);
const overlay = (page: Page, text: string): Locator => page.getByText(text, { exact: true });

/** The example's text with the contract name "Test AG", as a file to drop. */
async function testAg(page: Page): Promise<{ name: string; text: string }> {
  return { name: "test.urlaub.json", text: editedPlan(await exampleText(page), (file) => (file.contract.name = "Test AG")) };
}

/** Plans a full day on 14 June 2027 with Space, so the plan has unsaved changes. */
async function change(page: Page, leave: RegExp): Promise<void> {
  await cell(page, 6, 14).focus();
  await page.keyboard.press(" ");
  await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", leave);
}

/** Starts a drag with one file over the page, without dropping it. */
async function dragOver(page: Page): Promise<void> {
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["{}"], "dragged.json", { type: "application/json" }));
    document.body.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: transfer }));
  });
}

/** The page is still the app, and nothing went wrong on it. */
async function expectAppStays(page: Page): Promise<void> {
  expect(page.url()).toBe(APP_URL);
  await expectNoPageProblems(page);
}

test.describe("in English", () => {
  test.use({ locale: "en-GB", viewport: { width: 1280, height: 800 } });

  test.describe("through the file input", () => {
    test.beforeEach(async ({ page }) => {
      await useFileInput(page);
    });

    test("Ctrl+O opens the Open dialog with the focus on Choose file, and Enter opens the file chooser", async ({ page }) => {
      await openApp(page);
      const file = await testAg(page);
      await openExampleFromStart(page);
      // Undo is disabled without a change; the toolbar's checkbox takes its place, which is a field.
      const weeks = page.getByRole("checkbox", { name: "Calendar weeks" });
      await weeks.focus();
      // Waiting starts before the steps that lead to the chooser: Playwright turns on catching the chooser
      // asynchronously, and a key press right after the wait began could open it before that.
      const chooser = page.waitForEvent("filechooser");
      await page.keyboard.press("Control+o");
      await expect(page.getByRole("dialog", { name: "Open a file" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Choose file…" })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(weeks).toBeFocused();
      await (await chooser).setFiles(jsonFile(file.name, file.text));
      await expect(title(page)).toHaveText("Test AG");
      await expect(dialog(page)).toHaveCount(0);
      await expectAppStays(page);
    });

    test("Ctrl+O does nothing while a dialog is open", async ({ page }) => {
      // From the start screen: Ctrl+O works on both screens.
      await openApp(page);
      await page.keyboard.press("Control+o");
      await expect(page.getByRole("dialog", { name: "Open a file" })).toBeVisible();
      await page.keyboard.press("Control+o");
      await expect(dialog(page)).toHaveCount(1);
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);
      await expect(title(page)).toHaveText("restlos");
      await expectAppStays(page);
    });

    test("a dropped file opens and the page stays", async ({ page }) => {
      await openApp(page);
      const file = await testAg(page);
      await openExampleFromStart(page);
      await dragOver(page);
      await expect(overlay(page, "Drop the file to open it")).toBeVisible();
      expect(await dropFiles(page, [file])).toBe(true);
      await expect(title(page)).toHaveText("Test AG");
      await expect(overlay(page, "Drop the file to open it")).toHaveCount(0);
      await expectAppStays(page);
    });

    test("two files or text dropped give one message", async ({ page }) => {
      await openApp(page);
      const file = await testAg(page);
      await openExampleFromStart(page);
      const before = await title(page).textContent();
      for (const [files, text] of [[[file, file], undefined], [[], "plain text"]] as const) {
        expect(await dropFiles(page, [...files], text)).toBe(true);
        await expect(dialog(page)).toContainText("Open one file at a time.");
        // The first button is the title row's "?", an icon button without text.
        await expect(dialog(page).getByRole("button")).toHaveText(["", "OK"]);
        await dialog(page).getByRole("button", { name: "OK" }).click();
        await expect(dialog(page)).toHaveCount(0);
        expect(page.url()).toBe(APP_URL);
        // The next OK lies where this one was.
        await afterDoublePress(page);
      }
      await expect(title(page)).toHaveText(before ?? "");
      await expectAppStays(page);
    });

    test("a drop during the open dialog or the prompt is ignored, and the Open dialog takes it", async ({ page }) => {
      await slowWorker(page, { stepDelay: 20 });
      await openApp(page);
      const file = await testAg(page);
      await openExampleFromStart(page);

      // A drop with unsaved changes asks; a drop during the prompt changes nothing.
      await change(page, /leave full/);
      expect(await dropFiles(page, [file])).toBe(true);
      const prompt = page.getByRole("dialog", { name: "Unsaved changes" });
      await expect(prompt).toBeVisible();
      expect(await dropFiles(page, [file])).toBe(true);
      await expect(dialog(page)).toHaveCount(1);
      await expect(prompt).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);

      // The prompt comes before the Open dialog; a drop on the Open dialog opens at once.
      await page.keyboard.press("Control+o");
      await prompt.getByRole("button", { name: "Don't save" }).click();
      await expect(page.getByRole("dialog", { name: "Open a file" })).toBeVisible();
      expect(await dropFiles(page, [file])).toBe(true);
      await expect(title(page)).toHaveText("Test AG");
      await expect(dialog(page)).toHaveCount(0);

      // A drop while a file is checked leaves that file's dialog.
      await openThroughInput(page, jsonFile("many-rules.urlaub.json", MANY_RULES));
      await expect(dialog(page)).toContainText("Checking rule");
      expect(await dropFiles(page, [file])).toBe(true);
      await expect(dialog(page)).toHaveCount(1);
      await expect(page.getByRole("dialog", { name: "Open many-rules.urlaub.json" })).toBeVisible();
      await dialog(page).getByRole("button", { name: "Skip" }).click();
      await dialog(page).getByRole("button", { name: "OK" }).click();
      await expect(dialog(page)).toHaveCount(0);
      await expect(title(page)).toHaveText("Many rules");
      await expectAppStays(page);
    });

    test("a drop and Ctrl+O while a file is opening start nothing", async ({ page }) => {
      await slowWorker(page, { messageDelay: 60_000 });
      let workers = 0;
      page.on("worker", () => (workers += 1));
      await openApp(page);
      const file = await testAg(page);
      await openExampleFromStart(page);
      const before = await title(page).textContent();

      await openThroughInput(page, jsonFile("a.urlaub.json", file.text));
      await expect(dialog(page)).toContainText("Reading the file");
      await expect.poll(() => workers).toBe(2);
      expect(await dropFiles(page, [{ ...file, name: "b.urlaub.json" }])).toBe(true);
      await page.keyboard.press("Control+o");
      await expect(dialog(page)).toHaveCount(1);
      await expect(dialog(page)).toContainText("Reading the file");
      expect(workers).toBe(2);
      await dialog(page).getByRole("button", { name: "Cancel" }).click();
      await expect(dialog(page)).toHaveCount(0);
      await expect(title(page)).toHaveText(before ?? "");
      await expectAppStays(page);
    });

    test("a drop with unsaved changes asks after the file is in hand", async ({ page }) => {
      await openApp(page);
      const file = await testAg(page);
      await openExampleFromStart(page);
      await change(page, /leave full/);
      expect(await dropFiles(page, [file])).toBe(true);
      const prompt = page.getByRole("dialog", { name: "Unsaved changes" });
      await expect(prompt.getByRole("button", { name: "Cancel" })).toBeFocused();
      await prompt.getByRole("button", { name: "Don't save" }).click();
      await expect(title(page)).toHaveText("Test AG");
      await expect(dialog(page)).toHaveCount(0);
      await expectAppStays(page);
    });

    test("a plan in quarters opened from a file offers quarters", async ({ page }) => {
      await openApp(page);
      const text = editedPlan(await exampleText(page), (file) => (file.contract.minUnit = "1/4"));
      await openThroughInput(page, jsonFile("quarters.urlaub.json", text));
      await expect(page.getByRole("grid", { name: "Calendar" })).toBeVisible();
      await cell(page, 6, 14).focus();
      await page.keyboard.press("ContextMenu");
      const bar = page.getByRole("group", { name: "Leave on this day" });
      await expect(bar.getByRole("button", { name: /^(1st|2nd|3rd|4th) quarter/ })).toHaveCount(4);
      await expectAppStays(page);
    });
  });

  test.describe("through the browser's picker", () => {
    test.skip(({ browserName }) => browserName !== "chromium", "Only Chromium has File System Access.");

    test("the picker of the browser is used where it exists", async ({ page }) => {
      await stubFilePicker(page, { name: "test.urlaub.json", text: planFile({}, { contract: { ...BAVARIA_CONTRACT, name: "Picked AG" } }) });
      await openApp(page);
      await page.keyboard.press("Control+o");
      await page.getByRole("button", { name: "Choose file…" }).click();
      await expect(title(page)).toHaveText("Picked AG");
      const calls = await page.evaluate(() => window.__pickerCalls);
      expect(calls).toHaveLength(1);
      expect(calls?.[0]).toMatchObject({ multiple: false, types: [{ accept: { "application/json": [".json"] } }] });
      await expectAppStays(page);
    });

    test("a cancelled picker changes nothing", async ({ page }) => {
      await stubFilePicker(page, "cancel");
      let chooser = false;
      page.on("filechooser", () => (chooser = true));
      await openApp(page);
      await openExampleFromStart(page);
      const before = await title(page).textContent();
      await page.keyboard.press("Control+o");
      await page.getByRole("button", { name: "Choose file…" }).click();
      await expect.poll(() => page.evaluate(() => window.__pickerCalls?.length)).toBe(1);
      await expect(dialog(page)).toHaveCount(0);
      await expect(title(page)).toHaveText(before ?? "");
      expect(chooser).toBe(false);
      await expectAppStays(page);
    });
  });
});

test.describe("in German", () => {
  test.use({ locale: "de-DE", viewport: { width: 1280, height: 800 } });

  test.beforeEach(async ({ page }) => {
    await useFileInput(page);
  });

  test("with unsaved changes, Ctrl+O asks first", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await change(page, /ganzer Tag Urlaub/);
    await page.keyboard.press("Control+o");
    const prompt = page.getByRole("dialog", { name: "Ungespeicherte Änderungen" });
    await expect(prompt).toBeVisible();
    await expect(prompt.getByRole("button", { name: "Abbrechen" })).toBeFocused();
    // After the title row's "?", Cancel first, then "Don't save", then Save in the primary look; the text names what follows.
    await expect(prompt.getByRole("button")).toHaveText(["", "Abbrechen", "Nicht speichern", "Speichern"]);
    await expect(prompt.getByRole("button", { name: "Speichern", exact: true })).toHaveClass(/\bprimary\b/);
    await expect(prompt.getByRole("button", { name: "Nicht speichern" })).not.toHaveClass(/\bprimary\b/);
    await expect(prompt).toContainText("Wenn du eine andere Datei öffnest, gehen sie verloren.");
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /ganzer Tag Urlaub/);
    // The focus goes back where it was when Ctrl+O was pressed.
    await expect(cell(page, 6, 14)).toBeFocused();

    await page.keyboard.press("Control+o");
    // By key: the button can lie where "Beispiel ansehen" was, and the test is here within 500 ms of its press
    // (docs/dev/en/reference/calendar-interaction.md, "Double press").
    await prompt.getByRole("button", { name: "Nicht speichern" }).press("Enter");
    await expect(page.getByRole("dialog", { name: "Datei öffnen" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Datei wählen…" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /ganzer Tag Urlaub/);
    await expectAppStays(page);
  });

  test.describe("axe", () => {
    test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
    // axe is injected as a script, which the app's CSP would block.
    test.use({ bypassCSP: true });

    test("the Open dialog and the prompt pass axe", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      await page.keyboard.press("Control+o");
      await expect(page.getByRole("dialog", { name: "Datei öffnen" })).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);

      await change(page, /ganzer Tag Urlaub/);
      await page.keyboard.press("Control+o");
      await expect(page.getByRole("dialog", { name: "Ungespeicherte Änderungen" })).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);
      await expectAppStays(page);
    });
  });
});
