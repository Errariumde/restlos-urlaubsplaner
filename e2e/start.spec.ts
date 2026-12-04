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
    // "Open file" first; "View example" is the area's one primary button.
    await expect(page.getByRole("button")).toHaveText(["Datei öffnen", "Beispiel ansehen"]);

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
