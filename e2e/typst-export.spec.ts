// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The Typst part of the print dialog (docs/dev/en/reference/print.md, "The Typst part"; typst-export.md,
// "Downloads"): the closed details, the always visible hints, the steps of the chosen output, a download of each
// output for each sheet from file:// with its bytes read back, in Chromium the single file compiled with the dev
// shell's Typst, the live line and the focus, a double press and a held Enter, no row ticked, and the keyboard at
// 375 px with large text, where the label of Download breaks only at a soft hyphen.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Download, type Locator, type Page } from "@playwright/test";
import { checkRawJson } from "../src/export/typst/json.ts";
import { readZip } from "../tests/export/typst/zip-reader.ts";
import { emptyFolder, removeFolders, typst, writeFiles } from "../tests/typst/typst.ts";
import { expectNoPageProblems, openApp, openExampleFromStart } from "./helpers.ts";

test.use({ locale: "en-GB", colorScheme: "light", viewport: { width: 1280, height: 800 } });
test.afterAll(removeFolders);

const dialog = (page: Page): Locator => page.locator("dialog#print-dialog");
const details = (page: Page): Locator => dialog(page).locator("details");
const summary = (page: Page): Locator => details(page).locator("summary");
const radio = (page: Page, name: RegExp): Locator => dialog(page).getByRole("radio", { name });
const downloadButton = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Download|Herunterladen)$/ });
const steps = (page: Page): Locator => details(page).locator("ol > li");
const live = (page: Page): Locator => details(page).locator("[aria-live=polite]");
const ONE = /^One Typst file \(\.typ\)/;
const ZIP = /^A Typst project \(\.zip\)/;
const SHEETS = { overview: /^Leave overview \(A4 portrait\)/, band: /^Year band \(A4 landscape\)/, tiles: /^Month tiles \(A4 portrait\)/ } as const;
/** The sheets' names in English, which name their files. */
const NAMES = { overview: "Leave overview", band: "Year band", tiles: "Month tiles" } as const;

async function start(page: Page): Promise<void> {
  await openApp(page);
  await openExampleFromStart(page);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Print…", exact: true }).click();
  await expect(dialog(page).getByRole("heading", { level: 2 })).toBeFocused();
  // A click within half a second near the menu's entry would be the second press of a double one.
  await page.waitForTimeout(500);
}

/** Opens the details by their summary. */
async function openDetails(page: Page): Promise<void> {
  await summary(page).click();
  await expect(details(page)).toHaveAttribute("open");
}

/** Chooses `sheet`, and for the leave overview waits for its rows. */
async function chooseSheet(page: Page, sheet: keyof typeof SHEETS): Promise<void> {
  await radio(page, SHEETS[sheet]).check();
  if (sheet === "overview") {
    const rows = dialog(page).getByRole("group", { name: "Periods on the sheet" });
    await expect(rows.getByRole("checkbox").first()).toBeVisible();
    await expect(rows).not.toHaveAttribute("aria-busy");
  }
}

/** The download of `press`, waited for from before the press, with its bytes. */
async function downloaded(page: Page, press: () => Promise<void>): Promise<{ readonly name: string; readonly bytes: Uint8Array }> {
  const waiting = page.waitForEvent("download");
  await press();
  const file = await waiting;
  return { name: file.suggestedFilename(), bytes: readFileSync(await file.path()) };
}

/** Counts the downloads from here on. */
function downloads(page: Page): Download[] {
  const made: Download[] = [];
  page.on("download", (download) => made.push(download));
  return made;
}

const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);

/** The name a download arrives with: Playwright's WebKit writes a space of the page's name as "_". */
const arrived = (name: string, browserName: string): string => (browserName === "webkit" ? name.replaceAll(" ", "_") : name);

/** The JSON on the single file's data line. */
const blockOf = (file: string): string => /^#let data = json\(bytes\(```json\n(.*)\n```\.text\)\)$/m.exec(file)?.[1] ?? "";

test("the details are closed at first, and opening them leaves the focus on their summary", async ({ page }) => {
  await start(page);
  await expect(details(page)).not.toHaveAttribute("open");
  await expect(summary(page)).toHaveText("As a PDF with Typst");
  await expect(downloadButton(page)).toBeHidden();
  await summary(page).focus();
  await page.keyboard.press("Enter");
  await expect(details(page)).toHaveAttribute("open");
  await expect(summary(page)).toBeFocused();
  await expect(downloadButton(page)).toBeVisible();
  // Kept for the plan on screen.
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Print…", exact: true }).click();
  await expect(details(page)).toHaveAttribute("open");
  await expectNoPageProblems(page);
});

test("the hints are always visible and describe their options; the steps follow the choice; no text promises a PDF from restlos", async ({ page }) => {
  await start(page);
  await openDetails(page);
  await expect(radio(page, ONE)).toBeChecked();
  await expect(radio(page, ONE)).toHaveAccessibleName("One Typst file (.typ)");
  await expect(radio(page, ONE)).toHaveAccessibleDescription(/^For most people: one single file\. Typst makes a PDF of it/);
  await expect(radio(page, ZIP)).toHaveAccessibleName("A Typst project (.zip)");
  await expect(radio(page, ZIP)).toHaveAccessibleDescription(/^For adapting or writing a template:/);
  await expect(details(page).getByText(/^For adapting or writing a template:/)).toBeVisible();
  await expect(details(page).getByRole("heading", { name: "What comes next" })).toBeVisible();
  await expect(steps(page)).toHaveText([
    /^Sign in to typst\.app/,
    /^Make the file the main file with the eye icon/,
    'Or with the Typst program on your computer, in a terminal in the folder with the downloaded file: typst compile "Month tiles_2027.typ"',
    /github\.com\/typst\/typst/,
  ]);
  await expect(details(page).getByRole("link")).toHaveCount(0);
  await expect(details(page).getByText("On typst.app you upload your leave to another service.")).toBeVisible();
  await radio(page, ZIP).check();
  await expect(radio(page, ZIP)).toBeFocused();
  await expect(steps(page)).toHaveText(["Unpack the file into a new, empty folder.", "In the folder, run: typst watch plan.typ", "Open plan.pdf in a viewer that reloads. There is more in README.txt."]);
  await expect(details(page).getByText("On typst.app you upload your leave to another service.")).toHaveCount(0);
  await expect(downloadButton(page)).toHaveAccessibleDescription(/^The file contains your leave in the period and the printed calendar sources with their names\. Notes/);
  // Without the sources, the sentence names none.
  await dialog(page).getByRole("checkbox", { name: "Print calendar sources" }).uncheck();
  await expect(downloadButton(page)).toHaveAccessibleDescription(/^The file contains your leave in the period\. Notes/);
  await dialog(page).getByRole("checkbox", { name: "Print calendar sources" }).check();
  expect(await details(page).textContent()).not.toMatch(/create a PDF/i);
  await radio(page, ONE).check();
  expect(await details(page).textContent()).not.toMatch(/create a PDF/i);
});

test.describe("in German", () => {
  test.use({ locale: "de-DE" });

  test("the texts of either output say what is downloaded, and none promises a PDF from restlos", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "Datei", exact: true }).click();
    await page.getByRole("button", { name: "Drucken…", exact: true }).click();
    await page.waitForTimeout(500);
    await openDetails(page);
    await expect(summary(page)).toHaveText("Mit Typst als PDF");
    await expect(dialog(page).getByRole("group", { name: "Was möchtest du herunterladen?" })).toBeVisible();
    await expect(steps(page).nth(2)).toHaveText('Oder mit dem Programm Typst auf deinem Rechner, in einem Terminal im Ordner mit der heruntergeladenen Datei: typst compile "Monatskacheln_2027.typ"');
    expect(await details(page).textContent()).not.toMatch(/PDF erstellen/i);
    await dialog(page).getByRole("radio", { name: /^Ein Typst-Projekt \(\.zip\)/ }).check();
    await expect(steps(page).last()).toHaveText("Öffne plan.pdf in einem Betrachter, der neu lädt. Mehr steht in LIESMICH.txt.");
    expect(await details(page).textContent()).not.toMatch(/PDF erstellen/i);
  });
});

for (const sheet of ["overview", "band", "tiles"] as const) {
  test(`${sheet}: downloads one .typ file and a project zip, with their bytes`, async ({ page, browserName }) => {
    await start(page);
    await chooseSheet(page, sheet);
    await openDetails(page);
    const heading = await dialog(page).getByRole("textbox", { name: "Heading" }).inputValue();
    const one = await downloaded(page, () => downloadButton(page).click());
    expect(one.name).toBe(arrived(`${NAMES[sheet]}_2027.typ`, browserName));
    const file = text(one.bytes);
    expect(file.startsWith(`// restlos-file: api=1 typst=0.14 sheet=${sheet} name=`)).toBe(true);
    const json = blockOf(file);
    expect(() => checkRawJson(json)).not.toThrow();
    expect(JSON.parse(json)).toMatchObject({ api: 1, sheet, language: "en", heading });
    await expect(live(page)).toHaveText(`Downloaded as ${NAMES[sheet]}_2027.typ.`);
    await expect(downloadButton(page)).toBeFocused();
    if (browserName === "chromium") {
      const folder = emptyFolder();
      writeFiles(folder, [{ name: "plan.typ", bytes: one.bytes }]);
      const run = typst("compile", folder, "plan.typ", [join(folder, "plan.pdf")], null);
      expect(run.stderr).toBe("");
      expect(run.status).toBe(0);
    }
    await radio(page, ZIP).check();
    const zip = await downloaded(page, () => downloadButton(page).click());
    expect(zip.name).toBe(arrived(`${NAMES[sheet]}_2027.zip`, browserName));
    const files = readZip(zip.bytes);
    expect(files.map((one) => one.name)).toEqual(["plan.typ", `template-${sheet}.typ`, "restlos.typ", "data.json", "README.txt"]);
    expect(JSON.parse(text(files[3]!.bytes))).toMatchObject({ api: 1, sheet, language: "en", heading });
    await expect(live(page)).toHaveText(`Downloaded as ${NAMES[sheet]}_2027.zip.`);
    await expect(downloadButton(page)).toBeFocused();
    // The download makes the sheet the preset, as a print does.
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "File", exact: true }).click();
    await page.getByRole("button", { name: "Print…", exact: true }).click();
    await expect(radio(page, SHEETS[sheet])).toBeChecked();
  });
}

test("a double press and a held Enter download once each", async ({ page }) => {
  await start(page);
  await openDetails(page);
  const made = downloads(page);
  const first = page.waitForEvent("download");
  await downloadButton(page).dblclick({ delay: 60 });
  await first;
  await page.waitForTimeout(500);
  expect(made).toHaveLength(1);
  await downloadButton(page).focus();
  const next = page.waitForEvent("download");
  for (let press = 0; press < 12; press += 1) {
    await page.keyboard.down("Enter");
    await page.waitForTimeout(33);
  }
  await page.keyboard.up("Enter");
  await next;
  await page.waitForTimeout(500);
  expect(made).toHaveLength(2);
});

test("with no row ticked, Download gives the alert on the rows and downloads nothing", async ({ page }) => {
  await start(page);
  await chooseSheet(page, "overview");
  await openDetails(page);
  const made = downloads(page);
  await dialog(page).getByRole("button", { name: "None", exact: true }).click();
  await downloadButton(page).click();
  const rows = dialog(page).getByRole("group", { name: "Periods on the sheet" });
  await expect(rows).toBeFocused();
  await expect(dialog(page).getByRole("alert")).toHaveText("Choose at least one period.");
  await page.waitForTimeout(300);
  expect(made).toHaveLength(0);
  await expect(live(page)).toBeEmpty();
});

test.describe("at 375 px with a 32 px root", () => {
  test.use({ viewport: { width: 375, height: 700 } });

  test("the keyboard alone opens the details, chooses the zip and downloads it, and nothing scrolls sideways", async ({ page, browserName }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await page.getByRole("button", { name: "More", exact: true }).click();
    await page.getByRole("button", { name: "Print…", exact: true }).click();
    await expect(dialog(page).getByRole("heading", { level: 2 })).toBeFocused();
    await page.evaluate(() => void (document.documentElement.style.fontSize = "32px"));
    for (let press = 0; press < 30 && !(await summary(page).evaluate((element) => element === document.activeElement)); press++) await page.keyboard.press("Tab");
    await expect(summary(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(dialog(page).getByRole("button", { name: "Templates…", exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(radio(page, ONE)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(radio(page, ZIP)).toBeChecked();
    // The details stay open: the choice came before the browser's toggle event.
    await expect(details(page)).toHaveAttribute("open");
    await expect(radio(page, ZIP)).toBeChecked();
    for (let press = 0; press < 10 && !(await downloadButton(page).evaluate((element) => element === document.activeElement)); press++) await page.keyboard.press("Tab");
    await expect(downloadButton(page)).toBeFocused();
    const zip = await downloaded(page, () => page.keyboard.press("Enter"));
    const sheet = (await radio(page, SHEETS.band).isChecked()) ? "band" : "tiles";
    expect(zip.name).toBe(arrived(`${NAMES[sheet]}_2027.zip`, browserName));
    await expect(live(page)).toHaveText(`Downloaded as ${NAMES[sheet]}_2027.zip.`);
    await expect(downloadButton(page)).toBeFocused();
    await expect(downloadButton(page)).toBeInViewport();
    const sideways = await dialog(page).evaluate((element) => {
      const content = element.querySelector(".content")!;
      return content.scrollWidth > content.clientWidth + 1 || document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    });
    expect(sideways).toBe(false);
  });
});

for (const width of [320, 375]) {
  for (const locale of ["de-DE", "en-GB"]) {
    test.describe(`at ${String(width)} px with a 32 px root, ${locale}`, () => {
      test.use({ locale, viewport: { width, height: 700 } });

      test("the label of Download is on one line or breaks only at a soft hyphen, where the browser shows a hyphen", async ({ page }) => {
        await openApp(page);
        await openExampleFromStart(page);
        await page.getByRole("button", { name: /^(More|Mehr)$/ }).click();
        await page.getByRole("button", { name: /^(Print…|Drucken…)$/ }).click();
        await expect(dialog(page).getByRole("heading", { level: 2 })).toBeFocused();
        await page.evaluate(() => void (document.documentElement.style.fontSize = "32px"));
        await summary(page).click();
        await expect(downloadButton(page)).toBeVisible();
        // The lines of the label's characters: between two characters on different lines stands a soft hyphen.
        const breaks = await downloadButton(page).evaluate((button) => {
          const text = button.querySelector("span")!.firstChild!;
          const label = text.textContent ?? "";
          const range = document.createRange();
          const tops: [number, number][] = [];
          for (let index = 0; index < label.length; index++) {
            if (label[index] === "\u00ad") continue;
            range.setStart(text, index);
            range.setEnd(text, index + 1);
            // A break at a soft hyphen can give the next character a box at the end of the line before, empty or, in
            // Chromium, the hyphen's: the character is in its last box with a width.
            const box = [...range.getClientRects()].findLast((rect) => rect.width > 0);
            if (box !== undefined) tops.push([index, Math.round(box.top)]);
          }
          const wrong: string[] = [];
          for (let at = 1; at < tops.length; at++) {
            const [before, top] = tops[at - 1]!;
            const [index, next] = tops[at]!;
            if (next === top) continue;
            if (!label.slice(before + 1, index).includes("\u00ad")) wrong.push(`${label.slice(0, index)}|${label.slice(index)}`);
          }
          return { wrong };
        });
        expect(breaks.wrong).toEqual([]);
      });
    });
  }
}
