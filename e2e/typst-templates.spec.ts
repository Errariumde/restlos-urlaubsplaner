// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The print dialog's Vorlagen page (docs/dev/en/reference/print.md, "The Vorlagen page"; typst-export.md, "Own
// templates"): a template loaded through the file input and given a PNG, its project exported, unpacked and in
// Chromium compiled with the dev shell's Typst; Ctrl+Z on the page; and the keyboard at 375 px with large text.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { checkRawJson } from "../src/export/typst/json.ts";
import { readZip } from "../tests/export/typst/zip-reader.ts";
import { emptyFolder, removeFolders, typst, writeFiles } from "../tests/typst/typst.ts";
import { expectNoPageProblems, forceClose, openApp, openEditedExample, openExampleFromStart } from "./helpers.ts";

test.use({ locale: "en-GB", colorScheme: "light", viewport: { width: 1280, height: 800 } });
test.afterAll(removeFolders);

const dialog = (page: Page): Locator => page.locator("dialog#print-dialog");
const templatesButton = (page: Page): Locator => dialog(page).getByRole("button", { name: "Templates…", exact: true });
const heading = (page: Page): Locator => dialog(page).getByRole("heading", { level: 3, name: "Templates", exact: true });
const live = (page: Page): Locator => dialog(page).getByRole("status");
const rows = (page: Page): Locator => dialog(page).locator("li");
const OVERVIEW = readFileSync("templates/typst/overview.typ");
const LOGO = readFileSync("tests/fixtures/typst/logo.png");

/** Opens the print dialog from `menu`, the Typst part and the Vorlagen page; with `templates`, of an example that has them. */
async function openPage(page: Page, menu = "File", templates?: unknown[]): Promise<void> {
  if (templates === undefined) {
    await openApp(page);
    await openExampleFromStart(page);
  } else await openEditedExample(page, { root: { templates } });
  await page.getByRole("button", { name: menu, exact: true }).click();
  await page.getByRole("button", { name: "Print…", exact: true }).click();
  await expect(dialog(page).getByRole("heading", { level: 2 })).toBeFocused();
  // A click within half a second near the menu's entry would be the second press of a double one.
  await page.waitForTimeout(500);
  await dialog(page).locator("details > summary").click();
  await templatesButton(page).click();
  await expect(heading(page)).toBeFocused();
}

/** Loads the built-in overview's text as a template file through the page's file input. */
async function loadOverview(page: Page): Promise<void> {
  const chooser = page.waitForEvent("filechooser");
  await dialog(page).getByRole("button", { name: "Load template…", exact: true }).click();
  await (await chooser).setFiles({ name: "my-overview.typ", mimeType: "text/plain", buffer: OVERVIEW });
  await expect(live(page)).toHaveText(/^“Leave overview” loaded\. You choose it under “Template” in “As a PDF with Typst”\.\s*$/);
  await expect(rows(page)).toHaveCount(1);
}

test("loads a template and a PNG, exports the project, and Typst compiles it with the heading", async ({ page, browserName }) => {
  await openPage(page);
  await expect(dialog(page).getByText(/^No templates of your own yet\./)).toBeVisible();
  await loadOverview(page);
  // The warning over the rows describes the export, and the help line "Load template…".
  const warning = dialog(page).getByText(/^The template is stored in your plan\. Typst runs it: it can read files in the same folder/);
  await expect(warning).toBeVisible();
  const exportDescribedby = (await rows(page).getByRole("button", { name: "Export as project", exact: true }).getAttribute("aria-describedby")) ?? "";
  expect(exportDescribedby.split(" ")).toContain(await warning.getAttribute("id"));
  await expect(dialog(page).getByRole("button", { name: "Load template…", exact: true })).toHaveAccessibleDescription(/^Load a template file \(\.typ\) here, such as the changed template-starter\.typ/);
  await expect(rows(page).getByRole("heading", { level: 4 })).toHaveText("Leave overview");
  await expect(rows(page)).toContainText("Leave overview · Typst 0.14 or later · data version 1 · no images");
  const chooser = page.waitForEvent("filechooser");
  await rows(page).getByRole("button", { name: "Add images…", exact: true }).click();
  await (await chooser).setFiles({ name: "Firmen Logo.png", mimeType: "image/png", buffer: LOGO });
  await expect(live(page)).toHaveText(/^Added to “Leave overview”: Firmen_Logo\.png\.\s*$/);
  await expect(rows(page)).toContainText("one image");
  await expect(rows(page)).toContainText("Images: Firmen_Logo.png");
  const waiting = page.waitForEvent("download");
  await rows(page).getByRole("button", { name: "Export as project", exact: true }).click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe(browserName === "webkit" ? "Leave_overview_2027.zip" : "Leave overview_2027.zip");
  const files = readZip(readFileSync(await download.path()));
  const template = files.find((file) => /^template-[0-9a-f-]+\.typ$/.test(file.name));
  expect(template).toBeDefined();
  expect(files.map((file) => file.name)).toEqual(["plan.typ", template!.name, "restlos.typ", "data.json", "images/Firmen_Logo.png", "README.txt"]);
  expect(files[4]!.bytes).toEqual(new Uint8Array(LOGO));
  await expect(live(page)).toHaveText(/^Downloaded as Leave overview_2027\.zip\.\s*$/);
  if (browserName === "chromium") {
    const folder = emptyFolder();
    writeFiles(folder, files);
    const run = typst("compile", folder, "plan.typ", [join(folder, "plan.pdf")], null);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    const query = typst("query", folder, "plan.typ", ["<rl-wrap>", "--field", "value"], null);
    expect((JSON.parse(query.stdout) as { text: string }[]).map((wrap) => wrap.text)).toContain("Leave overview 2027");
  }
  // Back: the focus on Templates…, the choices as they were.
  await page.keyboard.press("Escape");
  await expect(templatesButton(page)).toBeFocused();
  await expectNoPageProblems(page);
});

/** The single file's raw JSON block of the data. */
const blockOf = (file: string): string => /^#let data = json\(bytes\(```json\n(.*)\n```\.text\)\)$/m.exec(file)?.[1] ?? "";

test("the Vorlage select downloads the single file with the loaded template, with the based import only with images", async ({ page, browserName }) => {
  await openPage(page);
  await loadOverview(page);
  await page.keyboard.press("Escape");
  await expect(templatesButton(page)).toBeFocused();
  const select = dialog(page).getByRole("combobox", { name: "Template", exact: true });
  await expect(select.locator("option")).toHaveText(["Built in: Month tiles", "Leave overview"]);
  await select.selectOption({ label: "Leave overview" });
  await expect(dialog(page).getByRole("radio", { name: /^Leave overview/ })).toBeChecked();
  const sheetLine = dialog(page).getByText("This template uses the data of the sheet “Leave overview”. It is chosen above.", { exact: true });
  const foreign = dialog(page).getByText(/^The template “Leave overview” is stored in your plan\. Typst runs it/);
  await expect(sheetLine).toBeVisible();
  await expect(foreign).toBeVisible();
  const describedby = (await select.getAttribute("aria-describedby")) ?? "";
  expect(describedby.split(" ")).toEqual(expect.arrayContaining([await sheetLine.getAttribute("id"), await foreign.getAttribute("id")]));
  await expect(dialog(page).getByText(/^For most people: one single file\./)).not.toContainText("based");
  const download = dialog(page).getByRole("button", { name: "Download", exact: true });
  const rowsGroup = dialog(page).getByRole("group", { name: "Periods on the sheet" });
  await expect(rowsGroup.getByRole("checkbox").first()).toBeVisible();
  await expect(rowsGroup).not.toHaveAttribute("aria-busy");

  /** Downloads the single file, checks its name and raw block, and in Chromium compiles it offline. */
  const single = async (images: boolean): Promise<void> => {
    const waiting = page.waitForEvent("download");
    await download.click();
    const file = await waiting;
    expect(file.suggestedFilename()).toBe(browserName === "webkit" ? "Leave_overview_2027.typ" : "Leave overview_2027.typ");
    const bytes = readFileSync(await file.path());
    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith("// restlos-file: api=1 typst=0.14 sheet=overview name=Leave overview\n")).toBe(true);
    const json = blockOf(text);
    expect(() => checkRawJson(json)).not.toThrow();
    expect(text.includes('#import "@preview/based:0.2.0"')).toBe(images);
    await expect(dialog(page).locator("details [aria-live=polite]")).toHaveText(/^Downloaded as Leave overview_2027\.typ\.\s*$/);
    if (browserName === "chromium") {
      const folder = emptyFolder();
      writeFiles(folder, [{ name: "plan.typ", bytes }]);
      const run = typst("compile", folder, "plan.typ", [join(folder, "plan.pdf")], images ? undefined : null);
      expect(run.stderr).toBe("");
      expect(run.status).toBe(0);
    }
  };
  await single(false);
  // An image, added on the page: the choice stays, and the single file holds the image's package.
  await templatesButton(page).click();
  const chooser = page.waitForEvent("filechooser");
  await rows(page).getByRole("button", { name: "Add images…", exact: true }).click();
  await (await chooser).setFiles({ name: "logo.png", mimeType: "image/png", buffer: LOGO });
  await expect(live(page)).toHaveText(/^Added to “Leave overview”: logo\.png\.\s*$/);
  await page.keyboard.press("Escape");
  await expect(select).toHaveValue(/^[0-9a-f-]{36}$/);
  await expect(dialog(page).getByText(/^For most people: one single file\./)).toContainText("the package “based”");
  await single(true);
  // Removed on the page, the template goes back to built in.
  await templatesButton(page).click();
  await rows(page).getByRole("button", { name: "Remove", exact: true }).click();
  await rows(page).getByRole("button", { name: "Remove", exact: true }).click();
  await expect(rows(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(select).toHaveCount(0);
  await expect(foreign).toHaveCount(0);
  await expectNoPageProblems(page);
});

test("Escape in a confirmation is its Abbrechen; Zurück goes back to the choices", async ({ page }) => {
  await openPage(page);
  await loadOverview(page);
  await rows(page).getByRole("button", { name: "Remove", exact: true }).click();
  await expect(rows(page).getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(rows(page).getByRole("button", { name: "Remove", exact: true })).toBeFocused();
  await expect(heading(page)).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  await dialog(page).getByRole("button", { name: "Back", exact: true }).click();
  await expect(templatesButton(page)).toBeFocused();
  await expect(heading(page)).toHaveCount(0);
});

test("a close the browser forces is Escape: on the page back to the choices, on the choices the dialog closes", async ({ page }) => {
  await openPage(page);
  await loadOverview(page);
  await rows(page).getByRole("button", { name: "Remove", exact: true }).click();
  await expect(rows(page).getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  await forceClose(dialog(page));
  await expect(dialog(page)).toBeVisible();
  await expect(rows(page).getByRole("button", { name: "Remove", exact: true })).toBeFocused();
  await forceClose(dialog(page));
  await expect(dialog(page)).toBeVisible();
  await expect(heading(page)).toHaveCount(0);
  await expect(templatesButton(page)).toBeFocused();
  await forceClose(dialog(page));
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "File", exact: true })).toBeFocused();
  await expectNoPageProblems(page);
});

test("while a picked file is read, the add area is busy and the pickers unavailable", async ({ page }) => {
  await openPage(page);
  // The read waits until the test lets it go on.
  await page.evaluate(() => {
    const read = Object.getOwnPropertyDescriptor(Blob.prototype, "arrayBuffer")?.value as (this: Blob) => Promise<ArrayBuffer>;
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    (window as unknown as { releaseRead: () => void }).releaseRead = release;
    Blob.prototype.arrayBuffer = async function (this: Blob) {
      await held;
      return await read.call(this);
    };
  });
  const add = dialog(page).locator(".add");
  const load = dialog(page).getByRole("button", { name: "Load template…", exact: true });
  const chooser = page.waitForEvent("filechooser");
  await load.click();
  await (await chooser).setFiles({ name: "my-overview.typ", mimeType: "text/plain", buffer: OVERVIEW });
  await expect(add).toHaveAttribute("aria-busy", "true");
  await expect(load).toHaveAttribute("aria-disabled", "true");
  await expect(dialog(page).getByRole("button", { name: "Download starter template", exact: true })).toHaveAttribute("aria-disabled", "true");
  await page.evaluate(() => (window as unknown as { releaseRead: () => void }).releaseRead());
  await expect(live(page)).toHaveText(/^“Leave overview” loaded\. You choose it under “Template” in “As a PDF with Typst”\.\s*$/);
  await expect(add).not.toHaveAttribute("aria-busy", "true");
  await expect(load).not.toHaveAttribute("aria-disabled", "true");
});

test("a template of data version 2 from a file says why it can't be exported and has no export button", async ({ page }) => {
  const typ = new TextDecoder().decode(OVERVIEW).replace("api=1", "api=2");
  await openPage(page, "File", [{ id: "own", name: "Newer", api: 2, typst: ">=0.14", typ }]);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("This template needs a newer version of restlos.");
  await expect(rows(page).getByRole("button", { name: "Export as project", exact: true })).toHaveCount(0);
  await expect(rows(page).getByRole("button", { name: "Add images…", exact: true })).toBeVisible();
  await expect(rows(page).getByRole("button", { name: "Remove", exact: true })).toBeVisible();
});

test("Ctrl+Z on the page undoes the load: the row goes, and the live line and the hint line name the step", async ({ page }) => {
  await openPage(page);
  await loadOverview(page);
  await heading(page).focus();
  await page.keyboard.press("Control+z");
  await expect(rows(page)).toHaveCount(0);
  await expect(live(page)).toHaveText(/^Undone: .*“Leave overview”.*days? left\.\s*$/);
  await expect(page.getByTestId("hint-line")).toContainText("“Leave overview”");
  await page.keyboard.press("Control+y");
  await expect(rows(page)).toHaveCount(1);
  await expect(live(page)).toHaveText(/^Redone: .*“Leave overview”/);
});

test.describe("at 375 px with a 32 px root", () => {
  test.use({ viewport: { width: 375, height: 700 } });

  test("the keyboard reaches every button, and nothing scrolls sideways", async ({ page }) => {
    await openPage(page, "More");
    await page.evaluate(() => void (document.documentElement.style.fontSize = "32px"));
    await loadOverview(page);
    const names = ["Load template…", "Download starter template", "Add images…", "Export as project", "Remove", "Back"];
    // From the heading on, so the order is the page's: the focus stayed on "Load template…" after its pick.
    await heading(page).focus();
    const reached = new Set<string>();
    for (let press = 0; press < 30 && reached.size < names.length; press++) {
      await page.keyboard.press("Tab");
      const name = await page.evaluate(() => (document.activeElement instanceof HTMLButtonElement ? document.activeElement.textContent.trim() : ""));
      if (names.includes(name)) {
        reached.add(name);
        await expect(page.locator(":focus")).toBeInViewport();
      }
    }
    expect([...reached].sort()).toEqual([...names].sort());
    const sideways = await dialog(page).evaluate((element) => {
      const content = element.querySelector(".content")!;
      return content.scrollWidth > content.clientWidth + 1 || document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    });
    expect(sideways).toBe(false);
  });
});

test.describe("at 320 px with a 32 px root and an own template", () => {
  test.use({ viewport: { width: 320, height: 700 } });

  test("the Vorlage select fits the dialog, and its content doesn't scroll sideways", async ({ page }) => {
    await openPage(page, "More");
    await loadOverview(page);
    await page.keyboard.press("Escape");
    await expect(templatesButton(page)).toBeFocused();
    await page.evaluate(() => void (document.documentElement.style.fontSize = "32px"));
    const select = dialog(page).getByRole("combobox", { name: "Template", exact: true });
    await select.selectOption({ label: "Leave overview" });
    await expect(dialog(page).getByText(/^The template “Leave overview” is stored in your plan\./)).toBeVisible();
    const sizes = await dialog(page).evaluate((element) => {
      const content = element.querySelector(".content")!;
      const box = content.getBoundingClientRect();
      const field = element.querySelector("select")!.getBoundingClientRect();
      return {
        sideways: content.scrollWidth > content.clientWidth + 1 || document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        // Inside the content's padding, so its column.
        inside: field.left >= box.left + parseFloat(getComputedStyle(content).paddingLeft) - 1 && field.right <= box.right - parseFloat(getComputedStyle(content).paddingRight) + 1,
      };
    });
    expect(sizes).toEqual({ sideways: false, inside: true });
  });
});
