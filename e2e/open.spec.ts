// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Opening real files through the page's file input: the open dialog with its progress, its list and its
// refusals, the rule set notice, and Cancel and Skip (docs/dev/en/reference/file-operations.md).
import { expect, test, type Page } from "@playwright/test";
import { BAVARIA_CONTRACT, MINIMAL_CONTRACT, minimal, planFile } from "../tests/engine/file/helpers.ts";
import { INVALID_CORE, INVALID_CORE_ERRORS, NOT_JSON, NOT_JSON_AT } from "../tests/fixtures/open-files.ts";
import {
  axeViolations,
  editedPlan,
  exampleText,
  expectNoPageProblems,
  jsonFile,
  openApp,
  openExampleFromStart,
  openThroughInput,
  slowWorker,
} from "./helpers.ts";

/** A rule that never applies: once in 2019, valid from 2020 (`neverApplies`). */
const oldClosure = { id: "old-closure", label: "Old closure", match: { type: "once", date: "2019-07-01" }, validFrom: 2020, requiredAtMost: "0" };
const ruleSet = minimal({ contract: { ...MINIMAL_CONTRACT, rules: [oldClosure] } });

/** The ISO date `offset` days after 1 January of `year`. Only for building fixtures; the engine never uses `Date`. */
function isoDate(year: number, offset: number): string {
  return new Date(Date.UTC(year, 0, 1 + offset)).toISOString().slice(0, 10);
}

/** A plan with 1000 day rules, the limit: `oldClosure` first, then distinct one-off days that apply. */
const MANY_RULES = planFile(
  {},
  {
    contract: {
      ...BAVARIA_CONTRACT,
      rules: [oldClosure, ...Array.from({ length: 999 }, (_, index) => ({ id: `once-${String(index)}`, match: { type: "once", date: isoDate(2030, index) }, requiredAtMost: "0" }))],
    },
  },
);

const dialog = (page: Page) => page.getByRole("dialog");
const title = (page: Page) => page.getByRole("heading", { level: 1 });

/** Opens the app and the example plan's text. */
async function startWithText(page: Page): Promise<string> {
  await openApp(page);
  return exampleText(page);
}

test.describe("in English", () => {
  test.use({ locale: "en-US" });

  test("a plan with Warnings lists them, and OK opens it", async ({ page }) => {
    const text = await startWithText(page);
    const file = editedPlan(text, (plan) => {
      plan.contract.name = "Test AG";
      (plan.plan.days as object[]).push({ date: "2027-06-14", take: "1/4" });
    });
    await openThroughInput(page, jsonFile("test.urlaub.json", file));
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole("heading", { name: "Warnings (2)" })).toBeVisible();
    await expect(dialog(page).getByRole("listitem")).toHaveCount(2);
    await expect(dialog(page).locator("code").filter({ hasText: "plan.days[" })).not.toHaveCount(0);
    await expect(dialog(page).getByRole("button", { name: "OK" })).toBeFocused();
    // OK is the only choice, so Escape is OK.
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(title(page)).toHaveText("Test AG");
    await expectNoPageProblems(page);
  });

  test("invalidCore lists every Error", async ({ page }) => {
    await openApp(page);
    await openThroughInput(page, jsonFile("broken.urlaub.json", INVALID_CORE));
    await expect(dialog(page)).toContainText("A required part of this file is missing or invalid.");
    await expect(dialog(page).getByRole("listitem")).toHaveCount(INVALID_CORE_ERRORS);
    // Exact: the title row's "?" is named after the title, which holds "broken".
    await dialog(page).getByRole("button", { name: "OK", exact: true }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(title(page)).toHaveText("restlos");
    await expectNoPageProblems(page);
  });

  test("notJson says the line and column", async ({ page }) => {
    await openApp(page);
    const { line, column } = NOT_JSON_AT;
    await openThroughInput(page, jsonFile("oops.json", NOT_JSON));
    await expect(dialog(page)).toContainText(`The error is in line ${String(line)}, column ${String(column)}.`);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expectNoPageProblems(page);
  });

  test("a file of exactly 10 MB opens, one byte more is refused", async ({ page }) => {
    const text = await startWithText(page);
    const pad = (bytes: number): string => text + " ".repeat(bytes - new TextEncoder().encode(text).length);
    await openThroughInput(page, jsonFile("large.urlaub.json", pad(10_485_761)));
    await expect(dialog(page)).toContainText("This file is larger than 10 MB.");
    await dialog(page).getByRole("button", { name: "OK" }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(title(page)).toHaveText("restlos");

    await openThroughInput(page, jsonFile("large.urlaub.json", pad(10_485_760)));
    await expect(title(page)).not.toHaveText("restlos");
    await expect(dialog(page)).toBeHidden();
    await expectNoPageProblems(page);
  });

  test("newerSchema and settingsFile say why", async ({ page }) => {
    const text = await startWithText(page);
    await openThroughInput(page, jsonFile("new.urlaub.json", editedPlan(text, (file) => (file.schema = "restlos/2"))));
    await expect(dialog(page)).toContainText("This file was made with a newer version of restlos.");
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await openThroughInput(page, jsonFile("restlos.einstellungen.json", '{"schema":"restlos/1","kind":"settings"}'));
    await expect(dialog(page)).toContainText("This file contains settings. Import it under “Settings…” → “Import…”.");
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(title(page)).toHaveText("restlos");
    await expectNoPageProblems(page);
  });

  test("a rule set is checked and named, and the screen stays", async ({ page }) => {
    await openApp(page);
    await openThroughInput(page, jsonFile("test.regeln.json", ruleSet));
    await expect(dialog(page).getByRole("heading", { name: "Warnings (1)" })).toBeVisible();
    await expect(dialog(page).getByRole("listitem")).toHaveCount(1);
    await expect(dialog(page)).toContainText("Old closure");
    await expect(dialog(page)).toContainText("This file is a rule set.");
    // The first button is the title row's "?", an icon button without text.
    await expect(dialog(page).getByRole("button")).toHaveText(["", "Cancel", "Edit rule set", "Create a plan from it"]);
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(title(page)).toHaveText("restlos");

    await openThroughInput(page, jsonFile("empty.regeln.json", minimal()));
    await expect(dialog(page)).toContainText("This file is a rule set.");
    await expect(dialog(page).getByRole("listitem")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(title(page)).toHaveText("restlos");
    await expectNoPageProblems(page);
  });

  test("the list shows 500 entries and says how many more", async ({ page }) => {
    const text = await startWithText(page);
    const file = editedPlan(text, (plan) => {
      plan.plan.range = { from: "2027-01", to: "2028-12" };
      plan.plan.days = Array.from({ length: 600 }, (_, index) => ({ date: isoDate(2027, index), take: "1", extra: true }));
    });
    await openThroughInput(page, jsonFile("many.urlaub.json", file));
    await expect(dialog(page).getByRole("heading", { name: "Errors (600)" })).toBeVisible();
    await expect(dialog(page).getByRole("listitem")).toHaveCount(500);
    await expect(dialog(page)).toContainText("100 more entries aren't shown.");

    // The list is taller than the dialog: its box is a Tab stop, and keys scroll it.
    const content = dialog(page).getByRole("group");
    await expect(content).toHaveAttribute("tabindex", "0");
    await expect(dialog(page).getByRole("button", { name: "Cancel" })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(content).toBeFocused();
    expect(await content.evaluate((element) => element.scrollTop)).toBe(0);
    await page.keyboard.press("PageDown");
    await expect.poll(() => content.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(title(page)).toHaveText("restlos");
    await expectNoPageProblems(page);
  });

  test("a file with many rules shows rule n of N, and Skip opens it without hints", async ({ page }) => {
    await slowWorker(page, { stepDelay: 20 });
    await openApp(page);
    await openThroughInput(page, jsonFile("many-rules.urlaub.json", MANY_RULES));
    await expect(dialog(page)).toContainText("Checking rule");
    await expect(dialog(page)).toContainText("of 1,000");
    await expect(dialog(page).getByRole("progressbar")).toHaveAttribute("max", "1000");
    await dialog(page).getByRole("button", { name: "Skip" }).click();
    await expect(dialog(page)).toContainText("The check of the day rules was skipped.");
    await expect(dialog(page)).not.toContainText("never applies");
    await expect(dialog(page).getByRole("button", { name: "OK" })).toBeFocused();
    await dialog(page).getByRole("button", { name: "OK" }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByRole("banner")).toBeVisible();
    await expectNoPageProblems(page);
  });

  test("Cancel while reading stops the new worker and keeps the plan", async ({ page }) => {
    await slowWorker(page, { messageDelay: 60_000 });
    const workers: import("@playwright/test").Worker[] = [];
    page.on("worker", (worker) => workers.push(worker));
    await openApp(page);
    const text = await exampleText(page);
    await openExampleFromStart(page);
    const before = await title(page).textContent();
    expect(workers).toHaveLength(1);

    await openThroughInput(page, jsonFile("test.urlaub.json", editedPlan(text, (plan) => (plan.contract.name = "Test AG"))));
    await expect(dialog(page)).toContainText("Reading the file");
    await expect(dialog(page).getByRole("progressbar", { name: "Progress of opening" })).not.toHaveAttribute("value");
    await expect.poll(() => workers.length).toBe(2);
    const second = workers[1];
    if (second === undefined) throw new Error("No second worker");
    const closed = new Promise<void>((resolve) => second.once("close", () => resolve()));
    await expect(dialog(page).getByRole("button", { name: "Cancel" })).toBeFocused();
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await expect(dialog(page)).toBeHidden();
    await closed;
    await expect(title(page)).toHaveText(before ?? "");
    await expectNoPageProblems(page);
  });

  test("Cancel while checking keeps the plan before", async ({ page }) => {
    await slowWorker(page, { stepDelay: 20 });
    await openApp(page);
    await openExampleFromStart(page);
    const before = await title(page).textContent();
    await openThroughInput(page, jsonFile("many-rules.urlaub.json", MANY_RULES));
    await expect(dialog(page)).toContainText("Checking rule");
    // Escape is Cancel while the file opens.
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(title(page)).toHaveText(before ?? "");
    await expectNoPageProblems(page);
  });
});

test.describe("in German", () => {
  test.use({ locale: "de-DE" });

  /** The example with the contract name "Test AG" and an unknown top-level key: one Error. */
  const withError = (text: string): string =>
    editedPlan(text, (file) => {
      file.contract.name = "Test AG";
      file.extra = true;
    });

  test("a plan with an Error offers to open without it, and Cancel keeps the plan before", async ({ page }) => {
    await openApp(page);
    const text = await exampleText(page);
    await openExampleFromStart(page);
    const before = await title(page).textContent();

    await openThroughInput(page, jsonFile("test.urlaub.json", withError(text)));
    await expect(dialog(page).getByRole("heading", { name: "Fehler (1)" })).toBeVisible();
    await expect(dialog(page)).toContainText("Die Teile mit einem Fehler werden nicht geladen.");
    await expect(dialog(page).getByRole("button", { name: "Abbrechen" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(title(page)).toHaveText(before ?? "");

    await openThroughInput(page, jsonFile("test.urlaub.json", withError(text)));
    await dialog(page).getByRole("button", { name: "Ohne diese Teile öffnen" }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(title(page)).toHaveText("Test AG");
    await expectNoPageProblems(page);
  });

  test.describe("axe", () => {
    test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
    // axe is injected as a script, which the app's CSP would block.
    test.use({ bypassCSP: true });

    test("the open dialog passes axe", async ({ page }) => {
      await openApp(page);
      const text = await exampleText(page);
      await openThroughInput(page, jsonFile("test.urlaub.json", withError(text)));
      await expect(dialog(page).getByRole("heading", { name: "Fehler (1)" })).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);
      await expectNoPageProblems(page);
    });
  });
});
