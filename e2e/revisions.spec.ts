// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The revision notes under the toolbar (docs/dev/en/reference/file-operations.md, "Revision notes") with the real
// IndexedDB: which opens and saves show one, its announcement, its place, the focus when it goes, the notes that wait
// behind it, and the app without the storage.
import { expect, test, type BrowserContext, type Download, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import {
  axeViolations,
  dropFiles,
  editedPlan,
  exampleText,
  expectNoPageProblems,
  jsonFile,
  openApp,
  openExampleFromStart,
  openThroughInput,
  patientLookUps,
  stubFilePicker,
  useDownload,
  useFileInput,
  writes,
} from "./helpers.ts";

test.use({ locale: "en-GB", colorScheme: "light", viewport: { width: 1280, height: 800 } });

const ID = "11111111-2222-4333-8444-555555555555";

const title = (page: Page): Locator => page.getByRole("heading", { level: 1 });
const button = (scope: Page | Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });
const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);
const note = (page: Page): Locator => page.getByTestId("revision-note").getByRole("note");
const live = (page: Page): Locator => page.getByTestId("revision-note").locator("[aria-live]");
const closeNote = (page: Page): Locator => page.getByTestId("revision-note").getByRole("button", { name: /^(Close note|Hinweis schließen)$/ });
const status = (page: Page): Locator => page.getByTestId("file-status");

/** The wait for the storage at start and for the record at an open, in milliseconds. */
const LIMIT_MS = 300;

/** Lets the page wait for its storage as long as the read takes: a file is then accepted with its answer. */
async function waitForRead(page: Page): Promise<void> {
  await page.addInitScript((limit: number) => {
    const original = window.setTimeout.bind(window);
    window.setTimeout = ((run: () => void, ms?: number) => original(run, ms === limit ? 60_000 : ms)) as typeof window.setTimeout;
  }, LIMIT_MS);
}

/** Opens the app so that it saves by download and picks through the file input. */
async function start(page: Page): Promise<void> {
  await waitForRead(page);
  await useDownload(page);
  await useFileInput(page);
  await openApp(page);
}

/** The example as a plan "Muster-AG" at `revision`; `day` (June 2027) is planned leave that makes another content. */
async function plan(page: Page, revision: number, day?: number, extra = false): Promise<string> {
  return editedPlan(await exampleText(page), (file) => {
    file.id = ID;
    file.revision = revision;
    file.contract.name = "Muster-AG";
    if (day !== undefined) (file.plan.days as object[]).push({ date: `2027-06-${String(day)}`, take: "1" });
    if (extra) file.extra = true;
  });
}

/** Opens `text` under `name`, which no file before it had, and waits until it is on screen. */
async function open(page: Page, name: string, text: string): Promise<void> {
  await openThroughInput(page, jsonFile(`${name}.urlaub.json`, text));
  await expect(status(page)).toHaveText(`${name}.urlaub.json`);
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

/** The records of the plans, by id. */
async function records(page: Page): Promise<Record<string, { revision: number; how: string; fingerprint?: string }>> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("urlaubsplaner");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(request.error?.message));
    });
    const found: Record<string, { revision: number; how: string }> = {};
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("revisions", "readonly");
      transaction.objectStore("revisions").openCursor().onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (cursor === null) return;
        found[cursor.key as string] = (cursor.value as { value: { revision: number; how: string } }).value;
        cursor.continue();
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error(transaction.error?.message));
    });
    db.close();
    return found;
  });
}

const expectRecord = (page: Page, revision: number, how: string): Promise<void> =>
  expect.poll(async () => (await records(page))[ID]).toMatchObject({ revision, how });

/** Time for an answer that must not show a note, then that there is none. */
async function expectNoNote(page: Page): Promise<void> {
  await page.waitForTimeout(400);
  await expect(live(page)).toHaveText("");
  await expect(live(page)).toBeAttached();
  await expect(closeNote(page)).toHaveCount(0);
}

/** Opens revision 3, whose record then exists, and then revision 2 of it. */
async function openOlder(page: Page): Promise<void> {
  await open(page, "Plan.rev3", await plan(page, 3));
  await expectRecord(page, 3, "opened");
  await expectNoNote(page);
  await open(page, "Plan.rev2", await plan(page, 2));
}

/** Plans a full day in June 2027, so the plan has unsaved changes. */
async function book(page: Page, day: number): Promise<void> {
  await cell(page, 6, day).focus();
  await page.keyboard.press(" ");
  await expect(cell(page, 6, day)).toHaveAttribute("aria-label", /leave full/);
}

async function downloadBy(page: Page, act: () => Promise<void>): Promise<Download> {
  const download = page.waitForEvent("download");
  await act();
  return download;
}

const OLDER_START = "This file holds revision 2. On ";
const OLDER_END = "revision 3 of this plan was already opened on this device. If you want that one, open its file. To keep both, use “Save as”.";

test.describe("an older revision", () => {
  test("shows the note under the toolbar, says it once after the heading's focus, and again at the next open", async ({ page }) => {
    await start(page);
    const [third, second] = [await plan(page, 3), await plan(page, 2)];
    await openThroughInput(page, jsonFile("Plan.rev3.urlaub.json", third));
    await expectRecord(page, 3, "opened");
    await expectNoNote(page);
    await button(page, "File").click();
    await button(page, "Close file").click();
    await expect(title(page)).toHaveText("restlos");

    // What has the focus and what the region holds, in order; the region is empty when the screen comes.
    await page.evaluate(() => {
      const log: string[] = [];
      Object.assign(window, { noteLog: log });
      let last: string | undefined;
      document.addEventListener("focusin", (event) => log.push(`focus ${(event.target as Element).tagName}`));
      new MutationObserver(() => {
        const region = document.querySelector('[data-testid="revision-note"] [aria-live]');
        if (region === null || region.textContent === last) return;
        last = region.textContent;
        log.push(`text ${last.slice(0, 27)}${document.querySelector("dialog:modal") === null ? "" : " behind a dialog"}`);
      }).observe(document.body, { childList: true, characterData: true, subtree: true });
    });
    await open(page, "Plan.rev2", second);
    await expect(note(page)).toContainText(OLDER_START);
    await expect(note(page)).toContainText(OLDER_END);
    await expect(title(page)).toBeFocused();
    const log = await page.evaluate(() => (window as unknown as { noteLog: string[] }).noteLog);
    expect(log.slice(log.lastIndexOf("focus H1"))).toEqual(["focus H1", "text This file holds revision 2."]);
    expect(log.filter((entry) => entry.startsWith("text"))).toEqual(["text ", "text This file holds revision 2."]);

    // Under the toolbar, over the calendar, as wide as the screen; the text beside its buttons.
    const box = (await note(page).boundingBox())!;
    expect(box.y).toBeGreaterThan((await button(page, "Save").boundingBox())!.y);
    expect(box.y + box.height).toBeLessThanOrEqual((await page.getByTestId("hint-line").boundingBox())!.y);
    expect((await page.getByTestId("revision-note").boundingBox())!.width).toBeGreaterThan(1100);
    expect(box.width).toBeGreaterThan(900);
    await expect(note(page).locator("svg")).toHaveAttribute("aria-hidden", "true");
    await expect(page.getByRole("note")).toHaveCount(1);
    // One copy in the accessibility tree: the region's own.
    await expect(page.getByText(/^This file holds revision 2/)).toHaveCount(1);
    const first = await live(page).textContent();

    await closeNote(page).click();
    await expectNoNote(page);
    await expect(button(page, "Save")).toBeFocused();
    // The same note of the next open is a change of the text.
    await open(page, "Plan.again", second);
    await expect(note(page)).toContainText(OLDER_END);
    expect(await live(page).textContent()).not.toBe(first);
    await expectRecord(page, 3, "opened");
    await expectNoPageProblems(page);
  });

  test("a save in between raises the record", async ({ page }) => {
    await start(page);
    await open(page, "Plan.rev2", await plan(page, 2));
    await expectRecord(page, 2, "opened");
    await book(page, 14);
    await downloadBy(page, () => button(page, "Save").click());
    await expectRecord(page, 3, "downloaded");
    await open(page, "Plan.old", await plan(page, 2));
    await expect(note(page)).toContainText("revision 3 of this plan was already downloaded on this device.");
    await expectNoPageProblems(page);
  });

  test("a save in the prompt of Close raises the record", async ({ page }) => {
    await patientLookUps(page);
    await start(page);
    await open(page, "Plan.rev2", await plan(page, 2));
    await expectRecord(page, 2, "opened");
    await book(page, 14);
    await button(page, "File").click();
    await button(page, "Close file").click();
    await downloadBy(page, () => button(page.getByRole("dialog", { name: "Unsaved changes" }), "Save").click());
    await expect(title(page)).toHaveText("restlos");
    await expectRecord(page, 3, "downloaded");
    await expect(button(page, "Downloaded plans (1)")).toBeVisible();
    await openThroughInput(page, jsonFile("Plan.old.urlaub.json", await plan(page, 2)));
    await button(page.getByRole("dialog"), "Open file").click();
    await expect(status(page)).toHaveText("Plan.old.urlaub.json");
    await expect(note(page)).toContainText("revision 3 of this plan was already downloaded on this device.");
    await expectNoPageProblems(page);
  });

  test("a key held on its close button presses nothing after it", async ({ page }) => {
    await start(page);
    await openOlder(page);
    await expect(note(page)).toContainText(OLDER_START);
    const saved: string[] = [];
    page.on("download", (download) => saved.push(download.suggestedFilename()));
    await closeNote(page).focus();
    for (let press = 0; press < 9; press += 1) {
      await page.keyboard.down("Enter");
      await page.waitForTimeout(33);
    }
    await expect(button(page, "Save")).toBeFocused();
    await page.keyboard.up("Enter");
    await expectNoNote(page);
    expect(saved).toEqual([]);
    await expectNoPageProblems(page);
  });

  test("a language change says the note in the new language", async ({ page }) => {
    await start(page);
    await openOlder(page);
    await expect(note(page)).toContainText(OLDER_END);
    await button(page, "DE").click();
    await expect(note(page)).toContainText("schon Revision 3 dieses Plans geöffnet. Suchst du diese, öffne ihre Datei.");
    await expect(closeNote(page)).toHaveAccessibleName("Hinweis schließen");
    await expectNoPageProblems(page);
  });

  test("Save takes the note away and none comes; the next open shows it again", async ({ page }) => {
    await start(page);
    await openOlder(page);
    await expect(note(page)).toBeVisible();
    await book(page, 14);
    await expect(note(page)).toBeVisible();
    await downloadBy(page, () => button(page, "Save").click());
    await expectNoNote(page);
    await expectRecord(page, 3, "opened");
    await open(page, "Plan.old", await plan(page, 2));
    await expect(note(page)).toBeVisible();
    await expectNoPageProblems(page);
  });

  test("Close takes the note away, and the start screen's heading has the focus", async ({ page }) => {
    await start(page);
    await openOlder(page);
    await expect(note(page)).toBeVisible();
    await button(page, "File").click();
    await button(page, "Close file").click();
    await expect(title(page)).toHaveText("restlos");
    await expect(title(page)).toBeFocused();
    await expect(page.getByTestId("revision-note")).toHaveCount(0);
    await expectNoPageProblems(page);
  });
});

test.describe("the same revision", () => {
  test("with other content: the note says so", async ({ page }) => {
    await start(page);
    await open(page, "Plan.rev3", await plan(page, 3));
    await expectRecord(page, 3, "opened");
    await open(page, "Plan.other", await plan(page, 3, 16));
    await expect(note(page)).toContainText("This file is a different version of revision 3 than the one opened on this device on ");
    await expect(note(page)).toContainText("Compare both before you save.");
    await expectNoPageProblems(page);
  });

  test("reformatted: no note", async ({ page }) => {
    await start(page);
    const text = await plan(page, 3);
    await open(page, "Plan.rev3", text);
    await expectRecord(page, 3, "opened");
    const entries = Object.entries(JSON.parse(text) as Record<string, unknown>).reverse();
    await open(page, "Plan.spaced", JSON.stringify(Object.fromEntries(entries), null, 4));
    await expectNoNote(page);
    await expectNoPageProblems(page);
  });

  test("opened without its broken parts: no note", async ({ page }) => {
    await start(page);
    await open(page, "Plan.rev3", await plan(page, 3));
    await expectRecord(page, 3, "opened");
    await openThroughInput(page, jsonFile("Plan.broken.urlaub.json", await plan(page, 3, 16, true)));
    await button(page.getByRole("dialog"), "Open without these parts").click();
    await expect(status(page)).toContainText("Plan.broken.urlaub.json");
    await expectNoNote(page);
    await expectNoPageProblems(page);
  });
});

test.describe("a saved file opened again has no note", () => {
  test("by download", async ({ page }, info) => {
    await start(page);
    await open(page, "Plan.rev2", await plan(page, 2));
    await book(page, 14);
    const download = await downloadBy(page, () => button(page, "Save").click());
    await expectRecord(page, 3, "downloaded");
    const path = info.outputPath("Reopened.urlaub.json");
    await download.saveAs(path);
    await page.locator("input[type=file]").setInputFiles(path);
    await expect(status(page)).toHaveText("Reopened.urlaub.json");
    await expectNoNote(page);
    await expectNoPageProblems(page);
  });

  test("through a handle", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Only Chromium has File System Access.");
    await waitForRead(page);
    await openApp(page);
    await stubFilePicker(page, { name: "Plan.rev2.urlaub.json", text: await plan(page, 2) });
    await openApp(page);
    await button(page, "Open file").click();
    await expect(title(page)).toHaveText("Muster-AG");
    await book(page, 14);
    await button(page, "Save").click();
    await expectRecord(page, 3, "saved");
    const [written] = await writes(page);
    await open(page, "Reopened", written?.text ?? "");
    await expectNoNote(page);
    await expectNoPageProblems(page);
  });

  for (const path of [
    "examples/plans/beispiel-gmbh-2027.urlaub.json",
    "examples/plans/muster-ag-2027.urlaub.json",
    "examples/plans/muster-ag-2028.urlaub.json",
    "examples/minimal/minimal.urlaub.json",
  ]) {
    test(path, async ({ page }, info) => {
      await start(page);
      const input = page.locator("input[type=file]");
      await input.setInputFiles(path);
      await expect(status(page)).toHaveText(path.split("/").pop()!);
      await expectNoNote(page);
      const download = await downloadBy(page, () => button(page, "Save").click());
      await expect.poll(async () => Object.values(await records(page)).map(({ how }) => how)).toEqual(["downloaded"]);
      const copy = info.outputPath("Reopened.urlaub.json");
      await download.saveAs(copy);
      await input.setInputFiles(copy);
      await expect(status(page)).toHaveText("Reopened.urlaub.json");
      await expectNoNote(page);
      await expectNoPageProblems(page);
    });
  }
});

/** Two pages that share the storage. */
async function twoPages(page: Page, context: BrowserContext): Promise<Page> {
  const other = await context.newPage();
  await start(other);
  await start(page);
  return other;
}

test("two pages save the same revision: the second says so, the record keeps the first, and Save as ends it", async ({ page, context }) => {
  const other = await twoPages(page, context);
  const text = await plan(page, 2);
  // This page is the later one, so the note on the other tab shows here.
  await open(other, "Plan.rev2", text);
  await expectNoNote(other);
  await open(page, "Plan.rev2", text);
  await expect(note(page)).toContainText("it was also open in another tab.");
  await book(page, 14);
  await downloadBy(page, () => button(page, "Save").click());
  await expectRecord(page, 3, "downloaded");
  const kept = (await records(page))[ID];
  await book(other, 15);
  await downloadBy(other, () => button(other, "Save").click());
  await expect(note(other)).toContainText("You saved revision 3. But on ");
  await expect(note(other)).toContainText(
    "revision 3 of this plan with different content was already downloaded on this device, for example in another tab. To keep both, use “Save as” in one of the tabs.",
  );
  // It takes the place of the download note, which is due too.
  await expect(other.getByRole("note")).toHaveCount(1);
  await expect(button(other, "Save")).toBeFocused();
  expect((await records(other))[ID]).toEqual(kept);
  await expect(note(page)).toContainText("it was also open in another tab.");

  await button(other, "File").click();
  const copy = await downloadBy(other, () => button(other, "Save as").click());
  await expectNoNote(other);
  await expect.poll(async () => Object.keys(await records(other))).toHaveLength(2);
  const path = test.info().outputPath("Copy.urlaub.json");
  await copy.saveAs(path);
  await other.locator("input[type=file]").setInputFiles(path);
  await expect(status(other)).toHaveText("Copy.urlaub.json");
  await expectNoNote(other);
  await expectNoPageProblems(other);
  await expectNoPageProblems(page);
});

test.describe("on a calendar scrolled to its end", () => {
  /** Revision 3 on screen, the page at its end and the focus on a checkbox above the view. */
  async function scrolled(page: Page): Promise<Locator> {
    await start(page);
    await open(page, "Plan.rev3", await plan(page, 3));
    await expectRecord(page, 3, "opened");
    const weeks = page.getByRole("checkbox", { name: "Calendar weeks" });
    await weeks.evaluate((element) => element.focus({ preventScroll: true }));
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(150);
    return weeks;
  }

  test("Ctrl+O and an older file: the note is in view and the focus stays where it was", async ({ page }) => {
    const weeks = await scrolled(page);
    const text = await plan(page, 2);
    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.press("Control+o");
    await expect(button(page, "Choose file…")).toBeFocused();
    await page.keyboard.press("Enter");
    const picker = await chooser;
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await picker.setFiles(jsonFile("Plan.rev2.urlaub.json", text));
    await expect(note(page)).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(weeks).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("a drop of an older file: the note is in view and the focus stays where it was", async ({ page }) => {
    const weeks = await scrolled(page);
    await dropFiles(page, [{ name: "Plan.rev2.urlaub.json", text: await plan(page, 2) }]);
    await expect(note(page)).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(weeks).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("with the focus on a day scrolled into view", () => {
  for (const view of ["Tiles", "Columns"] as const) {
    /** Revision 3 on screen and the focus on the last day of December, for which the page is scrolled. */
    async function onDecember(page: Page): Promise<Locator> {
      await start(page);
      await open(page, "Plan.rev3", await plan(page, 3));
      await expectRecord(page, 3, "opened");
      await button(page, view).click();
      const day = cell(page, 12, 31);
      await day.focus();
      await day.evaluate((element) => element.scrollIntoView({ block: "center" }));
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(20);
      return day;
    }

    /** The note in view once the day has the focus again, also some frames later. */
    async function expectNoteInView(page: Page, day: Locator): Promise<void> {
      await expect(note(page)).toBeVisible();
      await expect(day).toBeFocused();
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 200)));
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expect(note(page)).toBeInViewport({ ratio: 1 });
      await expect(day).toBeFocused();
    }

    test(`${view}: a drop of an older file leaves the note in view and the focus on the day`, async ({ page }) => {
      const day = await onDecember(page);
      await dropFiles(page, [{ name: "Plan.rev2.urlaub.json", text: await plan(page, 2) }]);
      await expectNoteInView(page, day);
      await expectNoPageProblems(page);
    });

    test(`${view}: Ctrl+O and an older file leaves the note in view and the focus on the day`, async ({ page }) => {
      const day = await onDecember(page);
      const text = await plan(page, 2);
      const chooser = page.waitForEvent("filechooser");
      await page.keyboard.press("Control+o");
      await expect(button(page, "Choose file…")).toBeFocused();
      await page.keyboard.press("Enter");
      await (await chooser).setFiles(jsonFile("Plan.rev2.urlaub.json", text));
      await expectNoteInView(page, day);
      await expectNoPageProblems(page);
    });
  }
});

test.describe("the other notes", () => {
  test("the download note waits behind a revision note and shows after it, with the focus on Save", async ({ page }) => {
    await start(page);
    await open(page, "Plan.rev2", await plan(page, 2));
    await book(page, 14);
    await downloadBy(page, () => button(page, "Save").click());
    const all = page.getByRole("note");
    await expect(all).toContainText("downloads folder");
    await expectRecord(page, 3, "downloaded");
    await open(page, "Plan.old", await plan(page, 2));
    await expect(all).toHaveCount(1);
    await expect(all).toContainText("This file holds revision 2.");
    await closeNote(page).focus();
    await page.keyboard.press("Enter");
    await expect(all).toHaveCount(1);
    await expect(all).toContainText("downloads folder");
    await expect(live(page)).toHaveText("");
    await expect(button(page, "Save")).toBeFocused();
    await button(all, "Close note").click();
    await expect(all).toHaveCount(0);
    await expect(button(page, "Save")).toBeFocused();
    await expectNoPageProblems(page);
  });

  for (const [width, target] of [
    [1280, "Save"],
    [375, "More"],
  ] as const) {
    test(`Ctrl+S with the focus on Close note leaves the focus on ${target} at ${String(width)} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await start(page);
      await openOlder(page);
      await expect(note(page)).toBeVisible();
      await closeNote(page).focus();
      await downloadBy(page, () => page.keyboard.press("Control+s"));
      await expect(live(page)).toHaveText("");
      await expect(page.getByRole("note")).toContainText("downloads folder");
      await expect(button(page, target)).toBeFocused();
      await expectNoPageProblems(page);
    });
  }
});

test.describe("a note after a save", () => {
  /**
   * A second page whose next save meets another content of its revision, with a change to save: a first page saved
   * that revision.
   */
  async function beforeClash(page: Page, context: BrowserContext): Promise<Page> {
    const other = await twoPages(page, context);
    const text = await plan(page, 2);
    // This page is the later one, so the note on the other tab shows here.
    await open(other, "Plan.rev2", text);
    await open(page, "Plan.rev2", text);
    await book(page, 14);
    await downloadBy(page, () => button(page, "Save").click());
    await expectRecord(page, 3, "downloaded");
    await book(other, 15);
    return other;
  }

  async function centre(locator: Locator): Promise<{ x: number; y: number }> {
    const box = (await locator.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }

  for (const moved of [true, false]) {
    test(`waits for the release of a ${moved ? "drag" : "press"} on the calendar`, async ({ page, context }) => {
      const other = await beforeClash(page, context);
      await cell(other, 6, 21).scrollIntoViewIfNeeded();
      const from = await centre(cell(other, 6, 21));
      await other.mouse.move(from.x, from.y);
      await other.mouse.down();
      if (moved) {
        const to = await centre(cell(other, 6, 23));
        await other.mouse.move(to.x, to.y, { steps: 4 });
        await expect(other.getByTestId("hint-line").locator("[aria-live]")).toContainText("working days");
      }
      await downloadBy(other, () => other.keyboard.press("Control+s"));
      await expect(status(other)).toContainText("downloaded at");
      await expectNoNote(other);
      await other.mouse.up();
      await expect(note(other)).toContainText("You saved revision 3.");
      await expect(cell(other, 6, 21)).toHaveAttribute("aria-label", /leave full/);
      await expectNoPageProblems(other);
    });
  }

  test("the download note shows until the revision note takes its place", async ({ page, context }) => {
    const other = await beforeClash(page, context);
    const all = other.getByRole("note");
    await cell(other, 6, 21).scrollIntoViewIfNeeded();
    const from = await centre(cell(other, 6, 21));
    await other.mouse.move(from.x, from.y);
    await other.mouse.down();
    await downloadBy(other, () => other.keyboard.press("Control+s"));
    await expect(status(other)).toContainText("downloaded at");
    await expect(all).toHaveCount(1);
    await expect(all).toContainText("downloads folder");
    // The note due is held, and the one that shows stays.
    await expectNoNote(other);
    await expect(all).toContainText("downloads folder");
    await other.mouse.up();
    await expect(all).toHaveCount(1);
    await expect(all).toContainText("You saved revision 3.");
    await closeNote(other).click();
    await expect(all).toContainText("downloads folder");
    await expectNoPageProblems(other);
  });

  test("a clash that is held stays due after another save", async ({ page, context }) => {
    const other = await beforeClash(page, context);
    await cell(other, 6, 21).scrollIntoViewIfNeeded();
    const from = await centre(cell(other, 6, 21));
    await other.mouse.move(from.x, from.y);
    await other.mouse.down();
    await downloadBy(other, () => other.keyboard.press("Control+s"));
    await expectNoNote(other);
    await downloadBy(other, () => other.keyboard.press("Control+s"));
    await expectRecord(other, 4, "downloaded");
    await other.mouse.up();
    await expect(note(other)).toContainText("You saved revision 3.");
    await expectNoPageProblems(other);
  });

  test("waits for the release of a drag on the leave bar", async ({ page, context }) => {
    const other = await beforeClash(page, context);
    await cell(other, 6, 16).focus();
    await other.keyboard.press("ContextMenu");
    const bar = other.getByRole("group", { name: "Leave on this day" });
    const from = await centre(bar.getByRole("button", { name: "Afternoon", exact: true }));
    const to = await centre(bar.getByRole("button", { name: "Morning", exact: true }));
    await other.mouse.move(from.x, from.y);
    await other.mouse.down();
    await other.mouse.move(to.x, to.y, { steps: 4 });
    await downloadBy(other, () => other.keyboard.press("Control+s"));
    await expect(status(other)).toContainText("downloaded at");
    await expectNoNote(other);
    await other.mouse.up();
    await expect(note(other)).toContainText("You saved revision 3.");
    await expectNoPageProblems(other);
  });

  test("doesn't wait for a selection that rests; the next save takes it away", async ({ page, context }) => {
    const other = await beforeClash(page, context);
    const hint = other.getByTestId("hint-line").locator("[aria-live]");
    await cell(other, 6, 21).focus();
    await other.keyboard.press("Shift+ArrowRight");
    await expect(hint).toContainText("working days");
    await downloadBy(other, () => other.keyboard.press("Control+s"));
    await expect(note(other)).toContainText("You saved revision 3.");
    await expect(cell(other, 6, 21)).toHaveAttribute("aria-selected", "true");
    await downloadBy(other, () => other.keyboard.press("Control+s"));
    await expectRecord(other, 4, "downloaded");
    await expectNoNote(other);
    await expectNoPageProblems(other);
  });
});

test.describe("no record and no note", () => {
  test("for the example and a rule set", async ({ page }) => {
    await start(page);
    await openExampleFromStart(page);
    await expectNoNote(page);
    await book(page, 14);
    await page.locator("input[type=file]").setInputFiles("examples/minimal/minimal.regeln.json");
    // The reading and the check have a Cancel of their own, which this one replaces.
    await expect(page.getByRole("dialog")).toContainText("This file is a rule set.");
    await button(page.getByRole("dialog"), "Cancel").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expectNoNote(page);
    expect(await records(page)).toEqual({});
    await expectNoPageProblems(page);
  });

  test("for a file that isn't accepted", async ({ page }) => {
    await start(page);
    const text = await plan(page, 3, undefined, true);
    await openExampleFromStart(page);
    await openThroughInput(page, jsonFile("Plan.broken.urlaub.json", text));
    await expect(button(page.getByRole("dialog"), "Open without these parts")).toBeVisible();
    await button(page.getByRole("dialog"), "Cancel").click();
    await expectNoNote(page);
    expect(await records(page)).toEqual({});
    await expectNoPageProblems(page);
  });

  test("for a new plan, which has the first-save note as before", async ({ page }) => {
    await start(page);
    await button(page, "New plan").click();
    const dialog = page.getByRole("dialog", { name: "New plan" });
    await button(dialog, "Empty plan").click();
    await dialog.getByRole("combobox", { name: "State" }).selectOption("BE");
    await button(dialog, "Continue").click();
    await expect(dialog.getByRole("heading", { name: /^Step 2 of 3/ })).toBeFocused();
    await button(dialog, "Continue").click();
    await dialog.getByRole("textbox", { name: "Allowance in days" }).fill("30");
    await button(dialog, "Create plan").click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("note")).toContainText("This plan isn't saved yet.");
    await expectNoNote(page);
    expect(await records(page)).toEqual({});
    await downloadBy(page, () => button(page.getByRole("note"), "Save…").click());
    await expect(button(page, "Save")).toBeFocused();
    await expect.poll(async () => Object.values(await records(page))).toMatchObject([{ revision: 1, how: "downloaded" }]);
    await expectNoNote(page);
    await expectNoPageProblems(page);
  });
});

test.describe("without the storage", () => {
  for (const [name, refuse] of [
    ["indexedDB is missing", () => void Object.defineProperty(window, "indexedDB", { configurable: true, value: undefined })],
    ["a newer version's database", () => void indexedDB.open("urlaubsplaner", 99)],
    [
      "an open that never answers",
      () => {
        IDBFactory.prototype.open = () => new EventTarget() as IDBOpenDBRequest;
      },
    ],
    [
      "a read that never answers",
      () => {
        // Kept unbound on purpose: it is called with each store as `this` below.
        // eslint-disable-next-line @typescript-eslint/unbound-method
        const get = IDBObjectStore.prototype.get;
        IDBObjectStore.prototype.get = function (this: IDBObjectStore, key: IDBValidKey | IDBKeyRange) {
          return this.name === "revisions" ? (new EventTarget() as IDBRequest<unknown>) : (get.call(this, key) as IDBRequest<unknown>);
        };
      },
    ],
  ] as const) {
    test(`${name}: files open and save, without a note`, async ({ page }) => {
      await page.addInitScript(refuse);
      await useDownload(page);
      await openApp(page);
      await open(page, "Plan.rev3", await plan(page, 3));
      await open(page, "Plan.rev2", await plan(page, 2));
      await expectNoNote(page);
      await book(page, 14);
      await downloadBy(page, () => button(page, "Save").click());
      await expect(status(page)).toContainText("downloaded at");
      await expectNoNote(page);
      await expect(page.getByRole("alert")).toHaveCount(0);
      await expectNoPageProblems(page);
    });
  }
});

test.describe("narrow, in German", () => {
  test.use({ locale: "de-DE" });

  for (const width of [375, 320]) {
    test(`nothing scrolls sideways at ${String(width)} px, and the close button keeps its size`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await start(page);
      await openOlder(page);
      await expect(note(page)).toContainText("In dieser Datei steht Revision 2. Am ");
      const root = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(root[0]).toBeLessThanOrEqual(root[1]!);
      const box = (await closeNote(page).boundingBox())!;
      const more = (await button(page, "Mehr").boundingBox())!;
      expect(Math.abs(box.height - more.height)).toBeLessThan(1);
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      // The icon keeps its size too.
      const icon = (await note(page).locator("svg").boundingBox())!;
      expect(icon.width).toBeGreaterThanOrEqual(16);
      await expectNoPageProblems(page);
    });
  }
});

test.describe("larger text, in German", () => {
  test.use({ locale: "de-DE" });

  for (const [size, width] of [
    [20, 320],
    [24, 375],
    [32, 375],
  ] as const) {
    test(`no word breaks and the close button and "Mehr dazu" are within the width at ${String(width)} px with ${String(size)} px text`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await start(page);
      await openOlder(page);
      await page.evaluate((px) => void (document.documentElement.style.fontSize = `${String(px)}px`), size);
      await expect(note(page)).toContainText("2026");
      // The words that lie on more than one line.
      const broken = await note(page).locator("p").evaluate((paragraph) => {
        const text = paragraph.firstChild as Text;
        return [...text.data.matchAll(/\S+/g)].flatMap((word) => {
          const range = document.createRange();
          range.setStart(text, word.index);
          range.setEnd(text, word.index + word[0].length);
          const tops = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
          return tops.size > 1 ? [word[0]] : [];
        });
      });
      expect(broken).toEqual([]);
      const box = (await page.getByTestId("revision-note").boundingBox())!;
      const close = (await closeNote(page).boundingBox())!;
      expect(close.x).toBeGreaterThanOrEqual(0);
      expect(close.x + close.width).toBeLessThanOrEqual(width);
      expect(close.y + close.height).toBeLessThanOrEqual(box.y + box.height);
      // "Mehr dazu" stays within the width too.
      const more = (await page.getByTestId("revision-note").getByRole("button", { name: /^(More about this|Mehr dazu): / }).boundingBox())!;
      expect(more.x).toBeGreaterThanOrEqual(0);
      expect(more.x + more.width).toBeLessThanOrEqual(width);
      expect(box.height).toBeLessThan(800);
      const root = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(root[0]).toBeLessThanOrEqual(root[1]!);
      await expectNoPageProblems(page);
    });
  }
});

test.describe("axe", () => {
  test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
  // axe is injected as a script, which the app's CSP would block.
  test.use({ bypassCSP: true, locale: "de-DE" });

  test("the note at 320 px passes axe", async ({ page }) => {
    // axe checks every one of the 365 day cells.
    test.slow();
    await page.setViewportSize({ width: 320, height: 800 });
    await start(page);
    await openOlder(page);
    await expect(note(page)).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    await expectNoPageProblems(page);
  });
});
