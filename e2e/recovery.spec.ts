// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The recovery copies (docs/dev/en/reference/file-operations.md, "Recovery copies") in the real IndexedDB with the
// real Web Locks: when one is written, what it holds, and what deletes it.
import { expect, test, type Download, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import {
  dropFiles,
  editedPlan,
  exampleText,
  hintLive,
  expectNoPageProblems,
  jsonFile,
  openApp,
  openExampleFromStart,
  openThroughInput,
  patientLookUps,
  recorded,
  recordTexts,
  stubFilePicker,
  useDownload,
  useFileInput,
  writes,
} from "./helpers.ts";

test.use({ locale: "en-GB", colorScheme: "light", viewport: { width: 1280, height: 800 } });

const ID = "11111111-2222-4333-8444-555555555555";
const NAME = "Plan.rev2.urlaub.json";

interface Copy {
  readonly id: string;
  readonly text: string;
  readonly revision: number;
  readonly fingerprint?: string;
  readonly neverSaved: boolean;
  readonly downloaded: boolean;
  readonly changed: boolean;
  readonly name: string;
  readonly time: number;
}

const title = (page: Page): Locator => page.getByRole("heading", { level: 1 });
const button = (scope: Page | Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });
const cell = (page: Page, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, 6, day))}"]`);
const prompt = (page: Page): Locator => page.getByRole("dialog", { name: "Unsaved changes" });
const newDialog = (page: Page): Locator => page.getByRole("dialog", { name: "New plan" });

/** The copies by their copyId. */
async function copiesById(page: Page): Promise<Record<string, Copy>> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("urlaubsplaner");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(request.error?.message));
    });
    const found: Record<string, unknown> = {};
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("recovery", "readonly");
      transaction.objectStore("recovery").openCursor().onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (cursor === null) return;
        found[cursor.key as string] = (cursor.value as { value: unknown }).value;
        cursor.continue();
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error(transaction.error?.message));
    });
    db.close();
    return found as Record<string, Copy>;
  });
}
const copies = async (page: Page): Promise<Copy[]> => Object.values(await copiesById(page));

/** The June days the plan file holds besides the example's own. */
const booked = (text: string): number[] =>
  (JSON.parse(text) as { plan: { days: { date: string }[] } }).plan.days.flatMap(({ date }) => (date.startsWith("2027-06-") ? [Number(date.slice(8))] : []));

/** The names of the locks held. */
const locks = (page: Page): Promise<string[]> =>
  page.evaluate(async () => (await navigator.locks.query()).held!.map(({ name }) => name!).sort());

type Brief = { days: number[]; changed: boolean; downloaded: boolean };
const brief = async (page: Page): Promise<Brief[]> =>
  (await copies(page)).map(({ text, changed, downloaded }) => ({ days: booked(text).filter((day) => day >= 14 && day <= 18), changed, downloaded }));
const expectCopies = (page: Page, ...expected: Brief[]): Promise<void> => expect.poll(() => brief(page)).toEqual(expected);
const U = (days: number[], downloaded = false): Brief => ({ days, changed: true, downloaded });
const D = (days: number[]): Brief => ({ days, changed: false, downloaded: true });

/** Time for a write or a deletion that must not come. */
async function expectStill(page: Page, ...expected: Brief[]): Promise<void> {
  await page.waitForTimeout(400);
  await expectCopies(page, ...expected);
}

/** The example as a plan "Muster-AG" at revision 2; `extra` gives its check a warning. */
async function plan(page: Page, extra = false): Promise<string> {
  return editedPlan(await exampleText(page), (file) => {
    file.id = ID;
    file.revision = 2;
    file.contract.name = "Muster-AG";
    file.plan.days = (file.plan.days as { date: string }[]).filter(({ date }) => !date.startsWith("2027-06-"));
    if (extra) file.extra = true;
  });
}

/** Opens the app so that it saves by download and picks through the file input. */
async function start(page: Page): Promise<void> {
  await useDownload(page);
  await useFileInput(page);
  await openApp(page);
}

/** Opens `text` through the file input, and waits until it is on screen. */
async function open(page: Page, text: string, name = NAME): Promise<void> {
  await openThroughInput(page, jsonFile(name, text));
  await expect(title(page)).toHaveText("Muster-AG");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByTestId("file-status")).toHaveText(new RegExp(`^${name}`));
}

/** Plans a day in June 2027, or takes it back. */
async function toggle(page: Page, day: number, label = /leave full/): Promise<void> {
  await cell(page, day).focus();
  await page.keyboard.press(" ");
  await expect(cell(page, day)).toHaveAttribute("aria-label", label);
}

async function startPlan(page: Page): Promise<string> {
  await start(page);
  const text = await plan(page);
  await open(page, text);
  return text;
}

/** A plan with the 14th booked, and its copy. */
async function changed(page: Page): Promise<string> {
  const text = await startPlan(page);
  await toggle(page, 14);
  await expectCopies(page, U([14]));
  return text;
}

async function downloadBy(page: Page, act: () => Promise<void>): Promise<Download> {
  const download = page.waitForEvent("download");
  await act();
  return download;
}

async function textOf(page: Page, download: Download): Promise<string> {
  const path = await download.path();
  const input = await page.evaluateHandle(() => {
    const element = document.createElement("input");
    element.type = "file";
    element.hidden = true;
    element.dataset.test = "download";
    document.body.append(element);
    return element;
  });
  await input.setInputFiles(path);
  return input.evaluate((element) => {
    const file = element.files?.[0];
    element.remove();
    return file === undefined ? "" : file.text();
  });
}

/** Saves by download, and gives what was downloaded. */
async function save(page: Page, name = "Save"): Promise<string> {
  return textOf(page, await downloadBy(page, () => button(page, name).click()));
}

/** The 14th booked and downloaded as revision 3, then the 15th booked. */
async function changedAfterDownload(page: Page): Promise<string> {
  await changed(page);
  const text = await save(page);
  await expectCopies(page, D([14]));
  await toggle(page, 15);
  await expectCopies(page, U([14, 15], true));
  return text;
}

/** No frame comes any more until the function it gives runs those that wait. */
async function holdFrames(page: Page): Promise<() => Promise<void>> {
  await page.evaluate(() => {
    const frame = window.requestAnimationFrame.bind(window);
    Object.assign(window, { frames: [] as (() => void)[] });
    window.requestAnimationFrame = (run) => frame((time) => void (window as unknown as { frames: (() => void)[] }).frames.push(() => run(time)));
  });
  return () =>
    page.evaluate(() => {
      for (const run of (window as unknown as { frames: (() => void)[] }).frames.splice(0)) run();
    });
}

/** From now on every write of a copy aborts, or none does. */
async function failCopies(page: Page, fail = true): Promise<void> {
  await page.evaluate((on) => {
    const state = window as unknown as { failCopies?: boolean };
    const patched = state.failCopies !== undefined;
    state.failCopies = on;
    if (patched) return;
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
      if (this.name === "recovery" && state.failCopies === true) throw new DOMException("", "QuotaExceededError");
      return put.apply(this, args);
    };
  }, fail);
}

const FAILED = "The recovery copy couldn't be written. Save the plan as a file.";
const noteRegion = (page: Page): Locator => page.getByTestId("revision-note").locator("[aria-live]");
const OTHER_TAB = "When you opened this plan, it was also open in another tab. Changes in one tab are missing in the other, and saving can overwrite them. Go on in one tab only.";

/** Every put of a copy works, and then its transaction aborts, as on a full disk. */
async function abortCopies(page: Page): Promise<void> {
  await page.evaluate(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
      const request = put.apply(this, args);
      if (this.name === "recovery") request.addEventListener("success", () => this.transaction.abort());
      return request;
    };
  });
}

/** Presses the key and holds it: `repeats` further presses come. */
async function hold(page: Page, key: string, repeats = 8): Promise<void> {
  for (let press = 0; press <= repeats; press += 1) {
    await page.keyboard.down(key);
    await page.waitForTimeout(33);
  }
}

/** The names of the downloads of the page from now on. */
function downloads(page: Page): string[] {
  const names: string[] = [];
  page.on("download", (download) => names.push(download.suggestedFilename()));
  return names;
}

/** Before the app opens: keeps the worker the page last sent a message to, the plan's, for `killWorker`. */
async function keepLastWorker(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // Kept unbound on purpose: it is called with each worker as `this` below.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, ...message: unknown[]) {
      window.__lastWorker = this;
      send.apply(this, message as Parameters<typeof send>);
    };
  });
}

/** The worker of the plan on screen fails. */
async function killWorker(page: Page): Promise<void> {
  await page.evaluate(() => window.__lastWorker?.dispatchEvent(new Event("error")));
  await expect(page.getByRole("alert")).toBeVisible();
}

async function fromFileMenu(page: Page, name: string): Promise<void> {
  await button(page, "File").click();
  await button(page.getByRole("dialog", { name: "File commands" }), name).click();
}

async function close(page: Page): Promise<void> {
  await fromFileMenu(page, "Close file");
}

async function dontSave(page: Page): Promise<void> {
  await button(prompt(page), "Don't save").click();
}

/** From the New dialog's first page to the new plan. */
async function createEmpty(page: Page): Promise<void> {
  const dialog = newDialog(page);
  await dialog.getByRole("button", { name: /^Empty plan/ }).click();
  await dialog.getByRole("combobox", { name: "State" }).selectOption("BE");
  await button(dialog, "Continue").click();
  await expect(dialog.getByRole("heading", { name: /^Step 2/ })).toBeFocused();
  await button(dialog, "Continue").click();
  await dialog.getByRole("textbox", { name: "Allowance in days" }).fill("30");
  await button(dialog, "Create plan").click();
  await expect(dialog).toBeHidden();
}

/** Another plan than the one on screen. */
const other = async (page: Page): Promise<string> =>
  editedPlan(await plan(page), (file) => {
    file.id = "99999999-2222-4333-8444-555555555555";
    file.contract.name = "Other-AG";
  });

/** "Don't save" of each command, and then that it goes on. */
const ways: [string, (page: Page) => Promise<void>][] = [
  ["Close", async (page) => {
    await close(page);
    await dontSave(page);
    await expect(title(page)).toHaveText("restlos");
  }],
  ["Open", async (page) => {
    const text = await other(page);
    const chooser = page.waitForEvent("filechooser");
    await button(page, "Open").click();
    await dontSave(page);
    await (await chooser).setFiles(jsonFile("Other.urlaub.json", text));
    await expect(title(page)).toHaveText("Other-AG");
  }],
  ["a drop", async (page) => {
    await dropFiles(page, [{ name: "Other.urlaub.json", text: await other(page) }]);
    await dontSave(page);
    await expect(title(page)).toHaveText("Other-AG");
  }],
];

test.describe("writing and deleting", () => {
  test("a change writes the plan, and undo to the opened state deletes it", async ({ page }) => {
    const text = await startPlan(page);
    await expectStill(page);
    const before = Date.now();
    await toggle(page, 14);
    await expectCopies(page, U([14]));
    const [copy] = await copies(page);
    expect(copy).toMatchObject({ id: ID, revision: 2, neverSaved: false, name: "Plan" });
    expect(copy!.fingerprint).toMatch(/^\d+:[0-9a-f]{16}$/);
    expect(copy!.time).toBeGreaterThanOrEqual(before - 1000);
    const [written, opened] = [copy!.text, text].map((json) => JSON.parse(json) as { plan: { days: object[] }; contract: object; sources: object; id: string; revision: number });
    expect(written).toMatchObject({ id: ID, revision: 2, contract: { name: "Muster-AG" } });
    expect(written!.plan.days).toHaveLength(opened!.plan.days.length + 1);
    await button(page, "Undo").click();
    await expectCopies(page);
    await expectNoPageProblems(page);
  });

  test("a save by download keeps exactly its text, and a change after it has it as its base", async ({ page }) => {
    const downloaded = await changedAfterDownload(page);
    expect((await copies(page))[0]).toMatchObject({ id: ID, revision: 3, changed: true });
    await button(page, "Undo").click();
    await expectCopies(page, D([14]));
    const [copy] = await copies(page);
    expect(copy!.text).toBe(downloaded);
    expect(copy).toMatchObject({ id: ID, revision: 3 });
    expect(Object.keys(await copiesById(page))).toHaveLength(1);
    await expectNoPageProblems(page);
  });

  test("Save as keeps the copy, and moves the plan's lock", async ({ page }) => {
    await changed(page);
    const [copyId] = Object.keys(await copiesById(page));
    await expect.poll(() => locks(page)).toEqual([`restlos-copy:${copyId!}`, `restlos-plan:${ID}`]);
    const download = page.waitForEvent("download");
    await fromFileMenu(page, "Save as");
    const { id } = JSON.parse(await textOf(page, await download)) as { id: string };
    expect(id).not.toBe(ID);
    await expectCopies(page, D([14]));
    expect(await copiesById(page)).toMatchObject({ [copyId!]: { id, revision: 1 } });
    await expect.poll(() => locks(page)).toEqual([`restlos-copy:${copyId!}`, `restlos-plan:${id}`]);
    await expectNoPageProblems(page);
  });

  test("a save through a handle deletes it, and so does undo to the saved state", async ({ page }) => {
    await openApp(page);
    await stubFilePicker(page, { name: NAME, text: await plan(page) });
    await openApp(page);
    await button(page, "Open file").click();
    await expect(title(page)).toHaveText("Muster-AG");
    await toggle(page, 14);
    await expectCopies(page, U([14]));
    await button(page, "Save").click();
    await expect.poll(() => writes(page)).toHaveLength(1);
    await expectCopies(page);
    await toggle(page, 15);
    await expectCopies(page, U([14, 15]));
    await button(page, "Undo").click();
    await expectCopies(page);
    await expectNoPageProblems(page);
  });

  test("a new plan has one at once, until the save", async ({ page }) => {
    await start(page);
    await button(page, "New plan").click();
    await createEmpty(page);
    await expect.poll(() => copies(page)).toMatchObject([{ revision: 1, neverSaved: true, changed: true, downloaded: false }]);
    await page.waitForTimeout(400);
    const [before] = await copies(page);
    const text = await save(page, "Save…");
    await expect.poll(() => copies(page)).toMatchObject([{ neverSaved: false, changed: false, downloaded: true, text }]);
    const [after] = await copies(page);
    expect(after!.id).toBe((JSON.parse(text) as { id: string }).id);
    expect(before!.id).not.toBe("");
    await expectNoPageProblems(page);
  });

  test("the example has none, until it is saved as a file", async ({ page }) => {
    await start(page);
    await openExampleFromStart(page);
    await toggle(page, 14);
    await expectStill(page);
    expect(await locks(page)).toEqual([]);
    await save(page, "Save as own file");
    await expect.poll(() => copies(page)).toMatchObject([{ revision: 1, changed: false, downloaded: true }]);
    await expectNoPageProblems(page);
  });

  test("the page hidden or left: what waits is written at once", async ({ page }) => {
    await startPlan(page);
    // No frame comes, as in a page that goes to the background.
    await page.evaluate(() => (window.requestAnimationFrame = () => 0));
    await cell(page, 14).focus();
    await page.keyboard.press(" ");
    await expect(page).toHaveTitle(/^• /);
    await expectStill(page);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false })));
    await expectCopies(page, U([14]));
    await cell(page, 15).focus();
    await page.keyboard.press(" ");
    await expectStill(page, U([14]));
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expectCopies(page, U([14, 15]));
    // From now on every change is written at once.
    await cell(page, 16).focus();
    await page.keyboard.press(" ");
    await expectCopies(page, U([14, 15, 16]));
    await expectNoPageProblems(page);
  });

  test("a drag holds the write until it ends", async ({ page }) => {
    await startPlan(page);
    const runFrames = await holdFrames(page);
    await cell(page, 14).focus();
    await page.keyboard.press(" ");
    await expect(page).toHaveTitle(/^• /);
    const box = (await cell(page, 16).boundingBox())!;
    await page.mouse.move(box.x + 5, box.y + 5);
    await page.mouse.down();
    await runFrames();
    await expectStill(page);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expectCopies(page, U([14]));
  });

  test("a selection that rests with its preview holds nothing", async ({ page }) => {
    await startPlan(page);
    const runFrames = await holdFrames(page);
    await cell(page, 14).focus();
    await page.keyboard.press(" ");
    await expect(page).toHaveTitle(/^• /);
    await page.keyboard.press("Shift+ArrowRight");
    await expect(page.getByTestId("hint-line")).toHaveClass(/active/);
    await runFrames();
    await expectCopies(page, U([14]));
    await expect(page.getByTestId("hint-line")).toHaveClass(/active/);
    await expectNoPageProblems(page);
  });
});

test.describe("Don't save", () => {
  for (const [name, go] of ways) {
    test(`of ${name} deletes it`, async ({ page }) => {
      await changed(page);
      await go(page);
      await expectCopies(page);
      await expectNoPageProblems(page);
    });

    test(`of ${name} after a download leaves the downloaded text`, async ({ page }) => {
      const text = await changedAfterDownload(page);
      await go(page);
      await expectCopies(page, D([14]));
      expect((await copies(page))[0]!.text).toBe(text);
      await expectNoPageProblems(page);
    });

    test(`of ${name} with a dead worker keeps it`, async ({ page }) => {
      await keepLastWorker(page);
      await changed(page);
      await killWorker(page);
      await go(page);
      await expectStill(page, U([14]));
      // Its lock is free.
      const [copyId] = Object.keys(await copiesById(page));
      await expect.poll(async () => (await locks(page)).includes(`restlos-copy:${copyId!}`)).toBe(false);
      await expectNoPageProblems(page);
    });
  }

  test("of New with a dead worker keeps it, and the new plan has its own", async ({ page }) => {
    await keepLastWorker(page);
    await changed(page);
    const [copyId] = Object.keys(await copiesById(page));
    await killWorker(page);
    await fromFileMenu(page, "New plan…");
    await dontSave(page);
    await createEmpty(page);
    await expect
      .poll(async () => (await copies(page)).map(({ neverSaved, text }) => (neverSaved ? "new" : booked(text).join())).sort())
      .toEqual(["14", "new"]);
    const [own] = Object.keys(await copiesById(page)).filter((id) => id !== copyId);
    await expect.poll(async () => (await locks(page)).filter((name) => name.startsWith("restlos-copy:"))).toEqual([`restlos-copy:${own!}`]);
    await expectNoPageProblems(page);
  });

  for (const download of [false, true]) {
    test(`of New counts once the new plan is there${download ? ", after a download too" : ""}`, async ({ page }) => {
      await (download ? changedAfterDownload(page) : changed(page));
      const kept = download ? U([14, 15], true) : U([14]);
      await fromFileMenu(page, "New plan…");
      await dontSave(page);
      await expectStill(page, kept);
      await createEmpty(page);
      await expect
        .poll(async () => (await copies(page)).map(({ neverSaved, text }) => (neverSaved ? "new" : booked(text).join())).sort())
        .toEqual(download ? ["14", "new"] : ["new"]);
      await expectNoPageProblems(page);
    });
  }

  test("then New cancelled, or the list of a file cancelled, keeps it, and so does what follows", async ({ page }) => {
    await changed(page);
    await fromFileMenu(page, "New plan…");
    await dontSave(page);
    await button(newDialog(page), "Cancel").click();
    await expectStill(page, U([14]));

    const chooser = page.waitForEvent("filechooser");
    await button(page, "Open").click();
    await dontSave(page);
    await (await chooser).setFiles(jsonFile("Warning.urlaub.json", await plan(page, true)));
    // The list's button, not the one of the reading, which it replaces.
    await expect(page.getByRole("dialog")).toContainText("extra");
    await button(page.getByRole("dialog"), "Cancel").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await toggle(page, 15);
    await expectCopies(page, U([14, 15]));

    // The next prompt is cancelled too, and the page goes.
    await close(page);
    await button(prompt(page), "Cancel").click();
    page.on("dialog", (dialog) => void dialog.accept());
    await page.reload();
    await expect(title(page)).toHaveText("restlos");
    await expectStill(page, U([14, 15]));
  });

  test("then a change while the picker is open keeps it, with the change", async ({ page }) => {
    await changed(page);
    const chooser = page.waitForEvent("filechooser");
    await button(page, "Open").click();
    await dontSave(page);
    const picker = await chooser;
    await toggle(page, 15);
    await picker.setFiles(jsonFile("Other.urlaub.json", await other(page)));
    await expect(title(page)).toHaveText("Other-AG");
    await expectStill(page, U([14, 15]));
    await expectNoPageProblems(page);
  });
});

test.describe("the page goes", () => {
  test("a reload with unsaved changes leaves it, with its lock free", async ({ page }) => {
    await changed(page);
    page.on("dialog", (dialog) => void dialog.accept());
    await page.reload();
    await expect(title(page)).toHaveText("restlos");
    await expectCopies(page, U([14]));
    await expect.poll(() => locks(page)).toEqual([]);
  });

  test("a reload with a dead worker leaves it too", async ({ page }) => {
    await keepLastWorker(page);
    await changed(page);
    await killWorker(page);
    page.on("dialog", (dialog) => void dialog.accept());
    await page.reload();
    await expect(title(page)).toHaveText("restlos");
    await expectCopies(page, U([14]));
  });

  test("back from the browser's cache with its locks, it stays the same copy", async ({ page }) => {
    await changed(page);
    const before = Object.keys(await copiesById(page));
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    await toggle(page, 15);
    await expectCopies(page, U([14, 15]));
    expect(Object.keys(await copiesById(page))).toEqual(before);
    await expectNoPageProblems(page);
  });
});

test.describe("the downloaded file opened", () => {
  test("by this tab: the unchanged copy goes", async ({ page }) => {
    await changed(page);
    const text = await save(page);
    await expectCopies(page, D([14]));
    await open(page, text, "Plan.rev3.urlaub.json");
    await expectCopies(page);
    await expectNoPageProblems(page);
  });

  test("with changes since: the copy stays", async ({ page }) => {
    const text = await changedAfterDownload(page);
    await patientLookUps(page);
    page.on("dialog", (dialog) => void dialog.accept());
    await page.reload();
    await expect(page.getByRole("button", { name: /^Restore: “/ })).toBeVisible();
    await openThroughInput(page, jsonFile("Plan.rev3.urlaub.json", text));
    await button(page.getByRole("dialog"), "Open file").click();
    await expect(page.getByRole("heading", { level: 1, name: "Muster-AG" })).toBeVisible();
    await expectStill(page, U([14, 15], true));
  });

  test("while another page shows the plan: the copy stays until that page closed it", async ({ page, context }) => {
    await changed(page);
    const text = await save(page);
    await expectCopies(page, D([14]));
    const second = await context.newPage();
    await start(second);
    await open(second, text, "Plan.rev3.urlaub.json");
    await expectStill(second, D([14]));
    await close(page);
    await expect(title(page)).toHaveText("restlos");
    await expectStill(second, D([14]));
    await open(second, text, "Plan.again.urlaub.json");
    await expectCopies(second);
    await expectNoPageProblems(second);
  });
});

test("two pages with the same plan write two copies, and each deletes its own", async ({ page, context }) => {
  const text = await changed(page);
  const second = await context.newPage();
  await start(second);
  await open(second, text);
  await toggle(second, 15);
  await expect.poll(async () => (await brief(page)).map(({ days }) => days.join()).sort()).toEqual(["14", "15"]);
  await close(second);
  await dontSave(second);
  await expectCopies(page, U([14]));
});

test.describe("the plan open in another tab too", () => {
  /** A page with the plan open, and a later one. */
  async function two(page: Page): Promise<{ second: Page; text: string }> {
    const text = await startPlan(page);
    await expect.poll(async () => (await locks(page)).length).toBe(2);
    const second = await page.context().newPage();
    await start(second);
    await open(second, text);
    await expect(noteRegion(second)).toHaveText(OTHER_TAB);
    return { second, text };
  }

  test("each later page says so, also once the first is closed, until its close button", async ({ page }) => {
    const { second, text } = await two(page);
    const third = await page.context().newPage();
    await start(third);
    await open(third, text);
    await expect(noteRegion(third)).toHaveText(OTHER_TAB);
    await page.waitForTimeout(400);
    await expect(noteRegion(page)).toHaveText("");
    // One note, with the icon, and the heading has the focus.
    await expect(second.getByRole("note")).toHaveCount(1);
    await expect(second.getByRole("note").locator("svg")).toHaveAttribute("aria-hidden", "true");
    await expect(title(second)).toBeFocused();
    const region = await noteRegion(second).textContent();
    await close(page);
    await page.close();
    await third.waitForTimeout(400);
    expect(await noteRegion(second).textContent()).toBe(region);
    await button(second, "Close note").click();
    await expect(noteRegion(second)).toHaveText("");
    await expect(button(second, "Save")).toBeFocused();
    await expect(noteRegion(third)).toHaveText(OTHER_TAB);
    await expectNoPageProblems(second);
    await expectNoPageProblems(third);
  });

  test("Save keeps the note, and Save as takes it away", async ({ page }) => {
    const { second } = await two(page);
    await toggle(second, 14);
    await save(second);
    await expect(second.getByTestId("file-status")).toContainText("downloaded at");
    await second.waitForTimeout(400);
    await expect(noteRegion(second)).toHaveText(OTHER_TAB);
    // The download note waits behind it.
    await expect(second.getByRole("note")).toHaveCount(1);
    await downloadBy(second, () => fromFileMenu(second, "Save as"));
    await expect(noteRegion(second)).toHaveText("");
    await expect(second.getByRole("note")).toContainText("downloads folder");
    await expectNoPageProblems(second);
  });

  test("another plan and Close take it away, and the next open says it again", async ({ page }) => {
    const { second, text } = await two(page);
    await open(second, text, "Again.urlaub.json");
    await expect(noteRegion(second)).toHaveText(OTHER_TAB);
    await close(second);
    await expect(title(second)).toHaveText("restlos");
    await expect(second.getByTestId("revision-note")).toHaveCount(0);
    await close(page);
    await expect(title(page)).toHaveText("restlos");
    await open(second, text);
    await second.waitForTimeout(400);
    await expect(noteRegion(second)).toHaveText("");
    await expectNoPageProblems(second);
  });

  test("a file dropped on a scrolled calendar scrolls the note into view; closing it doesn't scroll", async ({ page }) => {
    const { second, text } = await two(page);
    await button(second, "Close note").click();
    await second.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await dropFiles(second, [{ name: "Again.urlaub.json", text }]);
    await expect(second.getByRole("note")).toBeInViewport({ ratio: 1 });
    expect(await second.evaluate(() => window.scrollY)).toBe(0);
    await expectNoPageProblems(second);
  });

  test("a revision note comes first, and the other one is said once when that is closed or saved away", async ({ page }) => {
    const { second, text } = await two(page);
    const older = editedPlan(text, (file) => (file.revision = 1));
    for (const how of ["close", "save"]) {
      await open(second, older, `${how}.urlaub.json`);
      await expect(noteRegion(second)).toContainText("This file holds revision 1.");
      await second.waitForTimeout(400);
      await expect(second.getByRole("note")).toHaveCount(1);
      await second.evaluate(() => {
        const log: string[] = [];
        Object.assign(window, { noteLog: log });
        let last = "";
        new MutationObserver(() => {
          const said = [...document.querySelectorAll('[data-testid="hint-line"] [aria-live], [role="note"]')].map((element) => element.textContent.trim().slice(0, 15)).join("|");
          if (said !== last) log.push(said);
          last = said;
        }).observe(document.body, { childList: true, characterData: true, subtree: true });
      });
      if (how === "close") {
        await button(second, "Close note").click();
        await expect(button(second, "Save")).toBeFocused();
      } else {
        await downloadBy(second, () => second.keyboard.press("Control+s"));
      }
      await expect(noteRegion(second)).toHaveText(OTHER_TAB);
      const log = await second.evaluate(() => (window as unknown as { noteLog: string[] }).noteLog);
      // No other note in between; a mutation elsewhere may log the text before again.
      expect(log.filter((entry) => !entry.startsWith("This file"))).toEqual(how === "close" ? ["When you opened|"] : ["Downloaded as s", "When you opened|Downloaded as s"]);
    }
    await expectNoPageProblems(second);
  });

  /** The later page has changes; the first one has saved other content of the same revision. */
  async function beforeClash(page: Page): Promise<Page> {
    const { second } = await two(page);
    await toggle(page, 14);
    await save(page);
    await toggle(second, 15);
    return second;
  }

  test("a clash takes its place, in view, and it doesn't come back", async ({ page }) => {
    const second = await beforeClash(page);
    const all = second.getByRole("note");
    // While the clash waits for the release of a press, the note that shows stays.
    await cell(second, 21).scrollIntoViewIfNeeded();
    const box = (await cell(second, 21).boundingBox())!;
    await second.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await second.mouse.down();
    await downloadBy(second, () => second.keyboard.press("Control+s"));
    await expect(second.getByTestId("file-status")).toContainText("downloaded at");
    for (let wait = 0; wait < 4; wait += 1) {
      await expect(all).toHaveText(OTHER_TAB);
      await second.waitForTimeout(100);
    }
    await second.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      const log: string[] = [];
      Object.assign(window, { noteLog: log });
      new MutationObserver(() => {
        const note = document.querySelector('[role="note"]')?.textContent.trim().slice(0, 18) ?? "";
        if (note !== log.at(-1)) log.push(note);
      }).observe(document.body, { childList: true, characterData: true, subtree: true });
    });
    const focused = await second.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.day);
    await second.mouse.up();
    await expect(noteRegion(second)).toContainText("You saved revision 3.");
    await expect(all).toHaveCount(1);
    await expect.poll(() => second.evaluate(() => window.scrollY)).toBe(0);
    expect(focused).toBeDefined();
    expect(await second.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.day)).toBe(focused);
    await button(second, "Close note").click();
    await expect(button(second, "Save")).toBeFocused();
    await expect(all).toContainText("downloads folder");
    await second.waitForTimeout(400);
    await expect(noteRegion(second)).toHaveText("");
    const log = await second.evaluate(() => (window as unknown as { noteLog: string[] }).noteLog);
    expect(log.filter((entry) => entry.startsWith("When you opened")).length).toBeLessThanOrEqual(1);
    expect(log.filter((entry) => !entry.startsWith("When you opened"))).toEqual(["You saved revision", "The file is in you"]);
    await expectNoPageProblems(second);
  });

  test("the clash of a save on its close button leaves the focus there", async ({ page }) => {
    const second = await beforeClash(page);
    await button(second, "Close note").focus();
    await downloadBy(second, () => second.keyboard.press("Control+s"));
    await expect(noteRegion(second)).toContainText("You saved revision 3.");
    await expect(button(second, "Close note")).toBeFocused();
    await expectNoPageProblems(second);
  });

  test("the language switched says the note in it, and no focus moves", async ({ page }) => {
    const { second } = await two(page);
    await button(second, "DE").click();
    await expect(noteRegion(second)).toHaveText(/^Dieser Plan war beim Öffnen auch in einem anderen Tab offen\./);
    await expect(second.getByRole("note")).toHaveCount(1);
    await button(second, "EN").click();
    await expect(noteRegion(second)).toHaveText(OTHER_TAB);
    await expect(button(second, "EN")).toBeFocused();
    await expectNoPageProblems(second);
  });

  test("a key held on its close button presses nothing after it, until it is released", async ({ page }) => {
    const { second } = await two(page);
    const saved = downloads(second);
    await button(second, "Close note").focus();
    await hold(second, "Enter");
    await expect(noteRegion(second)).toHaveText("");
    await expect(button(second, "Save")).toBeFocused();
    await second.keyboard.up("Enter");
    await second.waitForTimeout(400);
    expect(saved).toEqual([]);
    await second.keyboard.press("Enter");
    await expect.poll(() => saved).toEqual(["Plan.rev3.urlaub.json"]);
    // The download note has the same close button.
    await button(second, "Close note").focus();
    await hold(second, "Enter");
    await second.keyboard.up("Enter");
    await second.waitForTimeout(400);
    await expect(button(second, "Save")).toBeFocused();
    expect(saved).toHaveLength(1);
    await expectNoPageProblems(second);
  });

  test("another key than the held one works meanwhile", async ({ page }) => {
    const { second } = await two(page);
    await toggle(second, 14);
    await button(second, "Close note").focus();
    await hold(second, "Enter", 2);
    await second.keyboard.press("Control+z");
    await expect(cell(second, 14)).not.toHaveAttribute("aria-label", /leave full/);
    await second.keyboard.up("Enter");
    await expectNoPageProblems(second);
  });

  test("a held Ctrl+S saves once, also from inside the note", async ({ page }) => {
    const { second } = await two(page);
    const saved = downloads(second);
    for (const [from, count] of [["Close note", 1], ["Save", 2]] as const) {
      await button(second, from).focus();
      await second.keyboard.down("Control");
      await hold(second, "s");
      await second.keyboard.up("s");
      await second.keyboard.up("Control");
      await second.waitForTimeout(400);
      expect(saved).toHaveLength(count);
    }
    await expectNoPageProblems(second);
  });

  test("without Web Locks there is no note", async ({ page }) => {
    const text = await startPlan(page);
    const second = await page.context().newPage();
    await second.addInitScript(() => Object.defineProperty(Navigator.prototype, "locks", { configurable: true, value: undefined }));
    await start(second);
    await open(second, text);
    await second.waitForTimeout(400);
    await expect(noteRegion(second)).toHaveText("");
    await expectNoPageProblems(second);
  });
});

test.describe("a copy that fails", () => {
  test("is said once after the change's result, in one text, and again after a success", async ({ page }) => {
    await changed(page);
    await failCopies(page);
    await recordTexts(hintLive(page));
    await toggle(page, 15);
    await expect(hintLive(page)).toHaveText(new RegExp(`^15\\sJun: leave full\\. .* left\\. ${FAILED}\\s*$`));
    expect((await recorded(page)).map((text) => text.replace(/ left\..*/, ""))).toEqual(["15 Jun: leave full. 6 days", "15 Jun: leave full. 6 days"]);
    await button(page, "DE").click();
    await expect(hintLive(page)).toHaveText(/übrig\. Die Wiederherstellungskopie konnte nicht geschrieben werden\. Speichere den Plan als Datei\.\s*$/);
    await button(page, "EN").click();
    await toggle(page, 16);
    await page.waitForTimeout(400);
    await expect(hintLive(page)).toHaveText(/^16\sJun: leave full\. .* left\.\s*$/);
    await failCopies(page, false);
    await toggle(page, 17);
    await expectCopies(page, U([14, 15, 16, 17]));
    await failCopies(page);
    await toggle(page, 18);
    await expect(hintLive(page)).toHaveText(new RegExp(`^18\\sJun: .*${FAILED}\\s*$`));
    await expectNoPageProblems(page);
  });

  test("by a transaction that aborts after its put is said once, and the copy before stays", async ({ page }) => {
    await changed(page);
    await abortCopies(page);
    await toggle(page, 15);
    await expect(hintLive(page)).toHaveText(new RegExp(`^15\\sJun: .*${FAILED}\\s*$`));
    await toggle(page, 16);
    await expectStill(page, U([14]));
    await expect(hintLive(page)).toHaveText(/^16\sJun: leave full\. .* left\.\s*$/);
    await expectNoPageProblems(page);
  });

  test("waits for a selection that rests", async ({ page }) => {
    await changed(page);
    await failCopies(page);
    const runFrames = await holdFrames(page);
    await cell(page, 15).focus();
    await page.keyboard.press(" ");
    await expect(cell(page, 15)).toHaveAttribute("aria-label", /leave full/);
    await page.keyboard.press("Shift+ArrowRight");
    await expect(page.getByTestId("hint-line")).toHaveClass(/active/);
    for (let i = 0; i < 4; i += 1) {
      await runFrames();
      await page.waitForTimeout(100);
    }
    await expect(hintLive(page)).not.toContainText(FAILED);
    await page.keyboard.press("Escape");
    await expect(async () => {
      await runFrames();
      await expect(hintLive(page)).toHaveText(FAILED, { timeout: 200 });
    }).toPass();
    await expectNoPageProblems(page);
  });

  test("waits for a dialog to close", async ({ page }) => {
    await changed(page);
    await failCopies(page);
    const runFrames = await holdFrames(page);
    const settle = async (): Promise<void> => {
      for (let i = 0; i < 4; i += 1) {
        await runFrames();
        await page.waitForTimeout(100);
      }
    };
    await cell(page, 15).focus();
    await page.keyboard.press(" ");
    await expect(cell(page, 15)).toHaveAttribute("aria-label", /leave full/);
    await close(page);
    await expect(prompt(page)).toBeVisible();
    await settle();
    await expect(hintLive(page)).not.toContainText(FAILED);
    await button(prompt(page), "Cancel").click();
    await settle();
    await expect(hintLive(page)).toHaveText(new RegExp(`^15\\sJun: .*${FAILED}\\s*$`));
    await expectNoPageProblems(page);
  });

  test("at 375 px it waits for the sheet to close", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await changed(page);
    await failCopies(page);
    await cell(page, 15).scrollIntoViewIfNeeded();
    await cell(page, 15).click({ button: "right" });
    const sheet = page.getByRole("dialog", { name: /^Details for / });
    await sheet.getByRole("checkbox", { name: "Full day" }).click();
    const line = sheet.locator('[aria-live="polite"]');
    await expect(line).toHaveText(/^15\sJun: leave full\. .* left\.\s*$/);
    await page.waitForTimeout(400);
    await expect(line).toHaveText(/^15\sJun: leave full\. .* left\.\s*$/);
    await expect(hintLive(page)).not.toContainText(FAILED);
    await page.keyboard.press("Escape");
    await expect(hintLive(page)).toHaveText(new RegExp(`^15\\sJun: leave full\\. .* left\\. ${FAILED}\\s*$`));
    await expectNoPageProblems(page);
  });

  test("isn't said for a new plan before its first change, and its first-save note names no copy then", async ({ page }) => {
    await start(page);
    await failCopies(page);
    await button(page, "New plan").click();
    await createEmpty(page);
    const note = page.getByRole("note");
    await expect(note).toContainText("Save it as a file so it isn't lost.");
    await expect(hintLive(page)).toContainText("Click a day");
    await page.waitForTimeout(400);
    await expect(hintLive(page)).not.toContainText(FAILED);
    await cell(page, 14).scrollIntoViewIfNeeded();
    await toggle(page, 14);
    await expect(hintLive(page)).toHaveText(new RegExp(`^14\\sJun: .*${FAILED}\\s*$`));
    await failCopies(page, false);
    await toggle(page, 15);
    await expect(note).toContainText("the browser keeps only a copy, which it can delete at any time.");
    await expectNoPageProblems(page);
  });

  test("isn't said for a download", async ({ page }) => {
    await changed(page);
    await failCopies(page);
    await save(page);
    await page.waitForTimeout(400);
    await expect(hintLive(page)).toHaveText(/^Downloaded as /);
    await expectNoPageProblems(page);
  });
});

test.describe("the switch in the settings", () => {
  const settings = (page: Page): Locator => page.locator("dialog#settings");
  const box = (page: Page): Locator => settings(page).getByRole("checkbox", { name: "Keep recovery copies", exact: true });

  async function openSettings(page: Page): Promise<void> {
    await fromFileMenu(page, "Settings…");
    await expect(settings(page)).toBeVisible();
  }

  async function turnOff(page: Page): Promise<void> {
    await box(page).click();
    await button(settings(page), "Delete and turn off").click();
    await expect(box(page)).not.toBeChecked();
    await expect(box(page)).toBeFocused();
  }

  test("off deletes the copies of two pages with two plans; neither writes one until it is on again", async ({ page, context, browserName }) => {
    const text = await changed(page);
    const other = await context.newPage();
    await start(other);
    await open(other, editedPlan(text, (file) => (file.id = "11111111-2222-4333-8444-666666666666")));
    await toggle(other, 15);
    await expect.poll(async () => (await copies(page)).length).toBe(2);

    await page.bringToFront();
    await openSettings(page);
    await box(page).click();
    await expect(settings(page).getByText("restlos has 2 recovery copies in this browser.")).toBeVisible();
    await button(settings(page), "Cancel").click();
    expect(await copies(page)).toHaveLength(2);
    await turnOff(page);
    await expectCopies(page);
    await button(settings(page), "Close").click();
    // Also a page that no message reached.
    await toggle(other, 16);
    await toggle(page, 16);
    await expectStill(page);

    await openSettings(page);
    await box(page).click();
    await expect(box(page)).toBeChecked();
    // WebKit's BroadcastChannel delivers nothing on file:, so there the other page learns of it at its next change.
    if (browserName === "webkit") await toggle(other, 17);
    await expect.poll(async () => (await brief(page)).map(({ days }) => days).sort((a, b) => a[0]! - b[0]!)).toEqual([[14, 16], browserName === "webkit" ? [15, 16, 17] : [15, 16]]);
    for (const opened of [page, other]) await expectNoPageProblems(opened);
  });

  test("off while another page begins a copy never leaves one behind", async ({ page, context }) => {
    const text = await changed(page);
    const other = await context.newPage();
    await start(other);
    await open(other, editedPlan(text, (file) => (file.id = "11111111-2222-4333-8444-666666666666")));
    await page.bringToFront();
    await openSettings(page);
    await box(page).click();
    const confirm = button(settings(page), "Delete and turn off");
    await expect(confirm).toBeVisible();
    await cell(other, 15).focus();
    // Either the write comes first and is asked about, or off does and nothing is written.
    await Promise.all([other.keyboard.press(" "), confirm.click()]);
    await expect(async () => {
      if (await confirm.isVisible()) await confirm.click({ timeout: 1000 });
      await expect(box(page)).not.toBeChecked({ timeout: 1000 });
    }).toPass();
    await expectStill(page);
    for (const opened of [page, other]) await expectNoPageProblems(opened);
  });

  test("after a download, on again writes the downloaded text", async ({ page }) => {
    await changed(page);
    await save(page);
    await expectCopies(page, D([14]));
    await openSettings(page);
    await turnOff(page);
    await expectStill(page);
    await box(page).click();
    await expectCopies(page, D([14]));
    await expectNoPageProblems(page);
  });

  test("an import that turns it off deletes the open plan's copy", async ({ page }) => {
    await changed(page);
    await openSettings(page);
    const chooser = page.waitForEvent("filechooser");
    await button(settings(page), "Import…").click();
    await (await chooser).setFiles(jsonFile("restlos.einstellungen.json", JSON.stringify({ schema: "restlos/1", kind: "settings", settings: { recovery: false } })));
    await button(settings(page), "Apply and delete copies").click();
    await expect(box(page)).not.toBeChecked();
    await expectStill(page);
    await expectNoPageProblems(page);
  });

  test("a failed write shows in the settings until one works", async ({ page }) => {
    await changed(page);
    await failCopies(page);
    await toggle(page, 15);
    await expect(hintLive(page)).toContainText(FAILED);
    await openSettings(page);
    const line = "The last copy couldn't be written. Save the plan as a file.";
    await expect(settings(page).getByText(line)).toBeVisible();
    await expect(box(page)).toHaveAccessibleDescription(new RegExp(`only the file is safe\\. ${line}$`));
    await button(settings(page), "Close").click();
    await failCopies(page, false);
    await toggle(page, 16);
    await expectCopies(page, U([14, 15, 16]));
    await openSettings(page);
    await expect(settings(page).getByText(line)).toHaveCount(0);
    await expectNoPageProblems(page);
  });
});

test.describe("what doesn't work", () => {
  /** The errors the page logs, but those of `expected`. */
  function errors(page: Page): string[] {
    const found: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") found.push(message.text());
    });
    return found;
  }

  test("a write that aborts leaves the one before, and the next one goes on", async ({ page }) => {
    const logged = errors(page);
    await changed(page);
    await failCopies(page);
    await toggle(page, 15);
    await expectStill(page, U([14]));
    await failCopies(page, false);
    await toggle(page, 16);
    await expectCopies(page, U([14, 15, 16]));
    expect(logged).toEqual([]);
    await expectNoPageProblems(page);
  });

  test("without Web Locks the copies are kept all the same", async ({ page }) => {
    const logged = errors(page);
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "locks", { configurable: true, value: undefined }));
    const text = await changedAfterDownload(page);
    await button(page, "Undo").click();
    await expectCopies(page, D([14]));
    await open(page, text, "Plan.rev3.urlaub.json");
    await expectCopies(page);
    expect(logged).toEqual([]);
    await expectNoPageProblems(page);
  });

  test("with locks that are refused too", async ({ page }) => {
    const logged = errors(page);
    await page.addInitScript(() => {
      LockManager.prototype.request = () => Promise.reject(new DOMException("", "SecurityError"));
    });
    await changed(page);
    await close(page);
    await dontSave(page);
    await expectCopies(page);
    expect(logged).toEqual([]);
    await expectNoPageProblems(page);
  });

  test("without storage, planning, saving and closing work", async ({ page }) => {
    const logged = errors(page);
    await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { configurable: true, value: undefined }));
    await startPlan(page);
    await toggle(page, 14);
    expect(booked(await save(page))).toContain(14);
    await toggle(page, 15);
    await close(page);
    await dontSave(page);
    await expect(title(page)).toHaveText("restlos");
    expect(logged).toEqual([]);
    await expectNoPageProblems(page);
  });

  test("with the switch off no copy is written, and turned on by another page the next change writes one", async ({ page, context }) => {
    await start(page);
    const put = (value: boolean): Promise<void> =>
      page.evaluate(async (on) => {
        const request = indexedDB.open("urlaubsplaner");
        const db = await new Promise<IDBDatabase>((resolve) => (request.onsuccess = () => resolve(request.result)));
        const transaction = db.transaction("settings", "readwrite");
        transaction.objectStore("settings").put({ schema: 1, app: "0.0.0", value: on }, "recovery");
        await new Promise<void>((resolve) => (transaction.oncomplete = () => resolve()));
        db.close();
      }, value);
    await put(false);
    await page.reload();
    await open(page, await plan(page));
    await toggle(page, 14);
    await expectStill(page);
    await put(true);
    await toggle(page, 15);
    await expectCopies(page, U([14, 15]));
    expect(context.pages()).toHaveLength(1);
    await expectNoPageProblems(page);
  });
});
