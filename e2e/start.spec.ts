// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { expect, test } from "@playwright/test";
import { editedPlan, exampleText, expectNoPageProblems, jsonFile, openApp, useFileInput } from "./helpers.ts";

test.describe("in German", () => {
  test.use({ locale: "de-DE" });

  test("the start screen offers the example and opens it", async ({ page }) => {
    // CSP violations also show up as console errors (in Firefox and Chromium, not as an event in every case).
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    const workers: string[] = [];
    page.on("worker", (worker) => workers.push(worker.url()));
    await openApp(page);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("restlos");
    await expect(page.getByText("Urlaub rund um Feiertage und Brückentage planen")).toBeVisible();
    // The three ways in, with "Neuer Plan" first and the area's one primary button, and the line under them.
    const actions = page.getByRole("main").getByRole("button", { name: /^(Neuer Plan|Datei öffnen|Beispiel ansehen)$/ });
    await expect(actions).toHaveText(["Neuer Plan", "Datei öffnen", "Beispiel ansehen"]);
    await expect(page.getByRole("main").locator("button.primary")).toHaveText(["Neuer Plan"]);
    const line = page.getByRole("main").getByText("„Datei öffnen“ öffnet einen gespeicherten Plan oder ein Regelwerk deines Arbeitgebers.");
    await expect(line).toBeVisible();
    const [last, below] = await Promise.all([actions.last().boundingBox(), line.boundingBox()]);
    expect(below!.y).toBeGreaterThanOrEqual(last!.y + last!.height);

    await page.getByRole("button", { name: "Beispiel ansehen" }).click();
    const toolbar = page.getByRole("banner");
    await expect(toolbar).toContainText("Beispiel GmbH");
    await expect(toolbar).toContainText("Beispiel – Änderungen werden nicht gespeichert");
    await expect(page.getByRole("button", { name: "Beispiel ansehen" })).toHaveCount(0);

    // The engine worker runs as a classic worker from a blob: URL, without a CSP violation.
    expect(workers).toHaveLength(1);
    expect(workers[0]).toMatch(/^blob:/);
    expect(consoleErrors, "console errors").toEqual([]);
    await expectNoPageProblems(page);
  });

  test("the start screen's language switch has a visible label and changes the language", async ({ page }) => {
    await openApp(page);
    const main = page.getByRole("main");
    const language = main.getByRole("group", { name: "Sprache / Language", exact: true });
    await expect(language).toBeVisible();
    await expect(main.getByText("Sprache / Language", { exact: true })).toBeVisible();
    await expect(language.getByRole("button", { name: "DE", exact: true })).toHaveAttribute("aria-pressed", "true");
    await language.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page.getByRole("button", { name: "New plan", exact: true })).toBeVisible();
    await expect(main.getByText("“Open file” opens a saved plan or your employer’s rule set.")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(language.getByRole("button", { name: "EN", exact: true })).toHaveAttribute("aria-pressed", "true");
    await language.getByRole("button", { name: "DE", exact: true }).click();
    await expect(page.getByRole("button", { name: "Neuer Plan", exact: true })).toBeVisible();
    await expectNoPageProblems(page);
  });

  test("New plan opens the New dialog, and Cancel gives the focus back to it", async ({ page }) => {
    await openApp(page);
    const opener = page.getByRole("button", { name: "Neuer Plan", exact: true });
    await opener.click();
    const dialog = page.getByRole("dialog", { name: "Neuer Plan" });
    await expect(dialog.getByRole("heading", { name: "Wie willst du anfangen?" })).toBeFocused();
    await dialog.getByRole("button", { name: "Leerer Plan" }).click();
    await expect(dialog.getByRole("heading", { name: "Schritt 1 von 3: Wo arbeitest du?" })).toBeFocused();
    // The step's fields first: Cancel is clicked once the dialog has its final size.
    await expect(dialog.getByRole("combobox", { name: "Bundesland" })).toBeVisible();
    await dialog.getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("restlos");
    await expectNoPageProblems(page);
  });
});

test("a double click on the example button starts one worker", async ({ page }) => {
  const workers: string[] = [];
  page.on("worker", (worker) => workers.push(worker.url()));
  await openApp(page);
  await page.getByRole("button", { name: "View example" }).dblclick();
  await expect(page.getByRole("banner")).toBeVisible();
  expect(workers).toHaveLength(1);
  await expectNoPageProblems(page);
});

test.describe("in English", () => {
  test.use({ locale: "en-US" });

  test("the start screen is in English when the browser is", async ({ page }) => {
    await openApp(page);
    await expect(page.getByText("Vacation planner for bridge days and holidays")).toBeVisible();
    await page.getByRole("button", { name: "View example" }).click();
    await expect(page.getByRole("banner")).toContainText("Example – changes are not saved");
    await expectNoPageProblems(page);
  });

  test("Open file opens the chosen plan and focuses its title", async ({ page }) => {
    await useFileInput(page);
    await openApp(page);
    const text = editedPlan(await exampleText(page), (file) => (file.contract.name = "Test AG"));
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Open file" }).click();
    await (await chooser).setFiles(jsonFile("test.urlaub.json", text));
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveText("Test AG");
    await expect(title).toBeFocused();
    await expect(page.getByRole("button", { name: "Open file" })).toHaveCount(0);
    await expectNoPageProblems(page);
  });
});
