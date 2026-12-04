// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Restoring a plan from its recovery copy (docs/dev/en/reference/file-operations.md, "Restoring a copy"), with the
// records on the real IndexedDB, the real Web Locks and the real worker.
import { expect, test, type Download, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import {
  axeViolations,
  downloadedText,
  editedPlan,
  exampleText,
  expectNoPageProblems,
  expectNoWarnings,
  forceClose,
  hintLive,
  jsonFile,
  openApp,
  openWithCopies,
  openThroughInput,
  passEventTime,
  patientLookUps,
  recordDownloadTypes,
  slowWorker,
  stopEventTime,
  stubSavePicker,
  useDownload,
  useFileInput,
  writes,
} from "./helpers.ts";

test.use({ locale: "en-GB", colorScheme: "light", viewport: { width: 1280, height: 800 } });

const ID = "11111111-2222-4333-8444-555555555555";
const NAME = "Plan.rev2.urlaub.json";
/** As in examples/minimal/minimal.regeln.json. */
const RULE_SET = JSON.stringify({
  schema: "restlos/1",
  kind: "ruleSet",
  id: "my-rules",
  revision: 1,
  contract: { region: { country: "DE" }, week: [{ from: "2027-01-01", required: { mon: "1", tue: "1", wed: "1", thu: "1", fri: "1", sat: "0", sun: "0" } }] },
});
const OTHER_TAB = "When you opened this plan, it was also open in another tab.";

declare global {
  interface Window {
    /** How many recovery copies the page has read. */
    __copyReads?: number;
    /** What the page logged as errors. */
    __logged?: string[];
  }
}

interface Copy {
  id: string;
  text: string;
  revision: number;
  fingerprint?: string;
  neverSaved: boolean;
  downloaded: boolean;
  changed: boolean;
  name: string;
  time: number;
}

const title = (page: Page): Locator => page.getByRole("heading", { level: 1 });
const button = (scope: Page | Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });
const cell = (page: Page, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, 6, day))}"]`);
const prompt = (page: Page): Locator => page.getByRole("dialog", { name: "Unsaved changes" });
const dialog = (page: Page, name = "Plan"): Locator => page.getByRole("dialog", { name: `Restore “${name}”` });
const restoreButtons = (page: Page): Locator => page.getByRole("button", { name: /^Restore: “/ });
const fileStatus = (page: Page): Locator => page.getByTestId("file-status");
const note = (page: Page): Locator => page.getByTestId("revision-note").locator("[aria-live]");

/** Runs `work` in the page on an object store; it gives what its request gave. */
async function inStore<T>(page: Page, store: string, work: "all" | "put" | "get", key = "", value: unknown = undefined): Promise<T> {
  return page.evaluate(
    async ({ store, work, key, value }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("urlaubsplaner");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error(request.error?.message));
      });
      const result = await new Promise<unknown>((resolve, reject) => {
        const transaction = db.transaction(store, "readwrite");
        const objects = transaction.objectStore(store);
        const found: Record<string, unknown> = {};
        let got: unknown;
        if (work === "put") objects.put(value, key);
        else if (work === "get") {
          const request = objects.get(key);
          request.onsuccess = () => {
            got = request.result as unknown;
          };
        } else {
          const request = objects.openCursor();
          request.onsuccess = () => {
            const cursor = request.result;
            if (cursor === null) return;
            found[cursor.key as string] = (cursor.value as { value: unknown }).value;
            cursor.continue();
          };
        }
        transaction.oncomplete = () => resolve(work === "all" ? found : got);
        transaction.onerror = () => reject(new Error(transaction.error?.message));
      });
      db.close();
      return result as never;
    },
    { store, work, key, value },
  );
}
const copies = (page: Page): Promise<Record<string, Copy>> => inStore(page, "recovery", "all");
const put = (page: Page, key: string, copy: Copy): Promise<void> => inStore(page, "recovery", "put", key, { app: "0", schema: 1, value: copy });
const only = async (page: Page): Promise<[string, Copy]> => Object.entries(await copies(page))[0]!;

const locks = (page: Page): Promise<string[]> =>
  page.evaluate(async () => (await navigator.locks.query()).held!.map(({ name }) => name!).filter((name) => name.startsWith("restlos-copy:")));

const plan = async (page: Page): Promise<string> =>
  editedPlan(await exampleText(page), (file) => {
    file.id = ID;
    file.revision = 2;
    file.contract.name = "Muster-AG";
    file.plan.days = (file.plan.days as { date: string }[]).filter(({ date }) => !date.startsWith("2027-06-"));
  });

async function start(page: Page): Promise<void> {
  await useDownload(page);
  await useFileInput(page);
  await openApp(page);
}

async function open(page: Page): Promise<void> {
  await openThroughInput(page, jsonFile(NAME, await plan(page)));
  await expect(title(page)).toHaveText("Muster-AG");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

async function toggle(page: Page, day: number): Promise<void> {
  await cell(page, day).focus();
  await page.keyboard.press(" ");
  await expect(cell(page, day)).toHaveAttribute("aria-label", /leave full/);
}

const booked = (text: string): number[] =>
  (JSON.parse(text) as { plan: { days: { date: string }[] } }).plan.days.flatMap(({ date }) => (/^2027-06-1[4-8]/.test(date) ? [Number(date.slice(8))] : []));
const days = async (page: Page): Promise<number[][]> => Object.values(await copies(page)).map(({ text }) => booked(text)).sort();

/** The page goes as after a crash, and the app starts again. */
async function again(page: Page): Promise<void> {
  page.removeAllListeners("dialog");
  page.on("dialog", (asked) => void asked.accept());
  await page.reload();
  await expect(title(page)).toHaveText("restlos");
}

/** A plan with the 14th booked, its copy, and the start screen. */
async function crashed(page: Page): Promise<[string, Copy]> {
  await start(page);
  await open(page);
  await toggle(page, 14);
  await expect.poll(() => days(page)).toEqual([[14]]);
  await again(page);
  await expect(restoreButtons(page)).toHaveCount(1);
  return only(page);
}

/** The same, downloaded and unchanged. */
async function downloaded(page: Page): Promise<[string, Copy]> {
  await start(page);
  await open(page);
  await toggle(page, 14);
  const download = page.waitForEvent("download");
  await button(page, "Save").click();
  await download;
  await expect.poll(async () => Object.values(await copies(page)).map(({ changed }) => changed)).toEqual([false]);
  await again(page);
  await showDownloads(page);
  return only(page);
}

async function showDownloads(page: Page): Promise<void> {
  await button(page, "Downloaded plans (1)").click();
  await expect(restoreButtons(page)).toHaveCount(1);
}

async function restore(page: Page): Promise<void> {
  await restoreButtons(page).click();
  await expect(title(page)).toHaveText("Muster-AG");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

async function close(page: Page): Promise<void> {
  await button(page, "File").click();
  await button(page.getByRole("dialog", { name: "File commands" }), "Close file").click();
}

/** The stored copies are these, and none of them is held. */
async function expectFree(page: Page, stored: Record<string, Copy>): Promise<void> {
  await expect.poll(() => locks(page)).toEqual([]);
  expect(await copies(page)).toEqual(stored);
}

/** The start screen with a copy of the crashed plan after `edit`. */
async function edited(page: Page, edit: (copy: Copy) => void): Promise<[string, Copy]> {
  const [key, copy] = await crashed(page);
  edit(copy);
  await put(page, key, copy);
  await again(page);
  return [key, copy];
}
const textWith = (copy: Copy, edit: (file: { id: string; contract: { rules: unknown[] } }) => void): void => {
  const file = JSON.parse(copy.text) as Parameters<typeof edit>[0];
  edit(file);
  copy.text = JSON.stringify(file);
};

/** The browser closes the app's database when the app next uses it; its event comes before or after the use failed. */
const losesStorage = (page: Page, eventFirst = false): Promise<void> =>
  page.evaluate((first) => {
    IDBDatabase.prototype.transaction = function (this: IDBDatabase) {
      const told = (): void => void this.onclose?.(new Event("close"));
      if (first) told();
      else setTimeout(told);
      throw new DOMException("The connection is closed.", "InvalidStateError");
    };
  }, eventFirst);

test.afterEach(({ page }) => expectNoWarnings(page));

test.describe("changes", () => {
  test("come back with the title, the status and the focus, also after a second reload", async ({ page }) => {
    const [key, copy] = await crashed(page);
    await expect(restoreButtons(page)).toHaveAccessibleName(/^Restore: “Plan”, \d+ \w+ \d{4}, \d\d:\d\d$/);
    for (let i = 0; i < 2; i += 1) {
      await restore(page);
      await expect(cell(page, 14)).toHaveAttribute("aria-label", /leave full/);
      await expect(page).toHaveTitle("• Plan – restlos");
      await expect(fileStatus(page)).toHaveText("Plan – unsaved changes");
      await expect(title(page)).toBeFocused();
      await expect(hintLive(page)).toHaveText(/^“Plan” restored\. Not saved to a file yet\.\s*$/);
      expect(await copies(page)).toEqual({ [key]: copy });
      expect(await locks(page)).toEqual([`restlos-copy:${key}`]);
      await again(page);
      await expect(restoreButtons(page)).toHaveCount(1);
    }
    await expectNoPageProblems(page);
  });

  test("are restored by keyboard, and a change after it keeps the first base, also after a second crash", async ({ page }) => {
    const [key, copy] = await crashed(page);
    await restoreButtons(page).focus();
    await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("Muster-AG");
    await toggle(page, 15);
    await expect.poll(() => days(page)).toEqual([[14, 15]]);
    const { text, time, ...rest } = (await copies(page))[key]!;
    expect(rest).toEqual({ id: copy.id, revision: 2, fingerprint: copy.fingerprint, neverSaved: false, downloaded: false, changed: true, name: "Plan" });
    expect(text).not.toBe(copy.text);
    expect(time).toBeGreaterThan(copy.time);
    await again(page);
    await restore(page);
    await expect(cell(page, 15)).toHaveAttribute("aria-label", /leave full/);
    await expect(note(page)).toHaveText("");
  });

  for (const change of [false, true]) {
    test(`Don't save puts the copy back as it was restored${change ? ", after a change" : ""}`, async ({ page }) => {
      const [key, copy] = await crashed(page);
      await restore(page);
      if (change) {
        await toggle(page, 15);
        await expect.poll(() => days(page)).toEqual([[14, 15]]);
      }
      await close(page);
      await expect(prompt(page)).toContainText(
        "Your restored plan isn't saved to a file. If you close it without saving, the copy stays as you restored it and is on the start screen again. Later changes are lost.",
      );
      await button(prompt(page), "Don't save").click();
      await expect(title(page)).toHaveText("restlos");
      await expect(title(page)).toBeFocused();
      await expect.poll(() => copies(page)).toEqual({ [key]: copy });
      // At once, with its lock free.
      await expect(restoreButtons(page)).toHaveCount(1);
      await restore(page);
      await expect(cell(page, 15)).toHaveAttribute("aria-label", /no leave/);
      await expectNoPageProblems(page);
    });
  }

  test("Save by download writes the next revision, and the copy is the download", async ({ page }) => {
    const [key] = await crashed(page);
    await restore(page);
    const waiting: Promise<Download> = page.waitForEvent("download");
    await button(page, "Save").click();
    expect((await waiting).suggestedFilename()).toBe("Plan.rev3.urlaub.json");
    await expect.poll(async () => (await copies(page))[key]).toMatchObject({ revision: 3, changed: false, downloaded: true });
    await toggle(page, 15);
    await close(page);
    await expect(prompt(page)).toContainText("Your plan has changes");
  });

  test("Save asks where, and through a handle deletes the copy", async ({ page }) => {
    await crashed(page);
    await stubSavePicker(page, { name: "Plan.rev3.urlaub.json" });
    await page.reload();
    await restore(page);
    await button(page, "Save").click();
    await expect.poll(async () => (await writes(page)).map(({ name }) => name)).toEqual(["Plan.rev3.urlaub.json"]);
    await expect.poll(() => copies(page)).toEqual({});
    await expect(page).toHaveTitle("Plan.rev3.urlaub.json – restlos");
  });

  test("of a plan never saved come back as a new plan, and the hint line says the restore first", async ({ page }) => {
    const [key, copy] = await edited(page, (made) => (made.neverSaved = true));
    await page.evaluate(() => {
      const said: string[] = [];
      Object.assign(window, { said });
      new MutationObserver(() => {
        const live = document.querySelector("[aria-live]:not([data-testid='revision-note'] [aria-live])")?.textContent ?? "";
        if (live !== "" && said.at(-1) !== live) said.push(live);
      }).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await restore(page);
    await expect(page).toHaveTitle("• New plan – restlos");
    await expect(fileStatus(page)).toHaveText("Not saved yet");
    await expect(hintLive(page)).toHaveText(/^“Plan” restored\./);
    expect(await page.evaluate(() => (window as unknown as { said: string[] }).said[0])).toMatch(/^“Plan” restored\./);
    await expect(page.getByText("This plan isn't saved yet.")).toBeVisible();
    await close(page);
    await button(prompt(page), "Don't save").click();
    await expect.poll(() => copies(page)).toEqual({ [key]: copy });
  });
});

test.describe("with axe", () => {
  // axe is injected as a script.
  test.use({ bypassCSP: true });
  test("the start screen and the open dialog of a copy have no violation", async ({ page }) => {
    await edited(page, (copy) => (copy.text = "{"));
    expect(await axeViolations(page)).toEqual([]);
    await restoreButtons(page).click();
    await expect(dialog(page)).toContainText("This copy couldn't be restored.");
    expect(await axeViolations(page)).toEqual([]);
  });
});

test.describe("a downloaded plan", () => {
  test("comes back unchanged, and closes without a prompt", async ({ page }) => {
    const [key, copy] = await downloaded(page);
    await restore(page);
    await expect(page).toHaveTitle("Plan – restlos");
    await expect(fileStatus(page)).toHaveText("Plan");
    await expect(hintLive(page)).toHaveText(/^“Plan” restored\. If you don't have the downloaded file, save the plan again\./);
    await close(page);
    await expect(title(page)).toHaveText("restlos");
    await expect(prompt(page)).toBeHidden();
    await expectFree(page, { [key]: copy });
  });

  test("changed, Don't save puts the download back, and undo too", async ({ page }) => {
    const [key, copy] = await downloaded(page);
    await restore(page);
    await toggle(page, 15);
    await expect.poll(async () => (await copies(page))[key]?.changed).toBe(true);
    await page.keyboard.press("Control+z");
    await expect.poll(() => copies(page)).toEqual({ [key]: copy });
    await toggle(page, 16);
    await expect.poll(async () => (await copies(page))[key]?.changed).toBe(true);
    await close(page);
    await expect(prompt(page)).toContainText("the copy stays as you restored it");
    await button(prompt(page), "Don't save").click();
    await expect.poll(() => copies(page)).toEqual({ [key]: copy });
  });
});

test.describe("parts with an error", () => {
  const broken = (copy: Copy): void => textWith(copy, (file) => file.contract.rules.push({ id: "broken", nonsense: true }));

  test("Cancel leaves the copy; without them the original stays beside a copy of its own", async ({ page }) => {
    const [key, copy] = await edited(page, broken);
    await restoreButtons(page).click();
    await expect(dialog(page)).toContainText("The parts with an error aren't loaded. The copy with all parts stays on the start screen.");
    await expect(button(dialog(page), "Cancel")).toBeFocused();
    await button(dialog(page), "Cancel").click();
    await expect(restoreButtons(page)).toBeFocused();
    await expectFree(page, { [key]: copy });

    await restoreButtons(page).click();
    await button(dialog(page), "Restore without these parts").click();
    await expect(title(page)).toHaveText("Muster-AG");
    await expect(page).toHaveTitle("• Plan – restlos");
    await expect(hintLive(page)).toHaveText(/^“Plan” restored without the broken parts\. Not saved to a file yet; the complete copy stays on the start screen\./);
    await expect.poll(() => locks(page)).not.toContain(`restlos-copy:${key}`);
    expect(await copies(page)).toEqual({ [key]: copy });
    await toggle(page, 15);
    await expect.poll(async () => Object.keys(await copies(page)).length).toBe(2);
    expect((await copies(page))[key]).toEqual(copy);
    await close(page);
    await button(prompt(page), "Don't save").click();
    await expectFree(page, { [key]: copy });
  });
});

test.describe("refused", () => {
  const kinds: [string, (copy: Copy) => void, string][] = [
    ["a text that is no plan", (copy) => (copy.text = "{"), "This file isn't valid JSON."],
    ["a text of another plan", (copy) => textWith(copy, (file) => (file.id = "99999999-2222-4333-8444-555555555555")), "This copy is damaged."],
    ["another revision than its record's", (copy) => (copy.revision = 9), "This copy is damaged."],
    ["a rule set", (copy) => (copy.text = RULE_SET), "This copy is damaged."],
  ];
  for (const [name, edit, sentence] of kinds) {
    test(name, async ({ page }) => {
      const [key, copy] = await edited(page, edit);
      await restoreButtons(page).click();
      await expect(dialog(page)).toContainText("This copy couldn't be restored. It is kept. You can save it as a file here on the start screen.");
      await expect(dialog(page)).toContainText(sentence);
      await expectFree(page, { [key]: copy });
      await button(dialog(page), "OK").click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(title(page)).toHaveText("restlos");
      // Not offered again in this page, but as a file; the same button keeps the focus.
      await expect(restoreButtons(page)).toHaveCount(0);
      await expect(page.getByRole("listitem")).toContainText("This copy is damaged.");
      await expect(page.getByRole("button", { name: /^Save as file: “Plan”, / })).toBeFocused();
      await expectNoPageProblems(page);
    });
  }

  test("a name of markup and direction marks is text", async ({ page }) => {
    await edited(page, (copy) => (copy.name = "<img src=x onerror=alert(1)>\u202egnp"));
    await restoreButtons(page).click();
    await expect(title(page)).toHaveText("Muster-AG");
    await expect(page).toHaveTitle("• img src-x onerror-alert(1)-gnp – restlos");
    await expectNoPageProblems(page);
  });
});

test.describe("on the way", () => {
  test("Escape while it is read leaves the copy, its lock free and its row with the focus", async ({ page }) => {
    const [key, copy] = await crashed(page);
    await slowWorker(page, { messageDelay: 1000 });
    await page.reload();
    await restoreButtons(page).click();
    await expect(dialog(page)).toContainText("Reading the copy…");
    // A second press has nothing to act on: the page behind is inert.
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(restoreButtons(page)).toBeFocused();
    await expectFree(page, { [key]: copy });
    await restore(page);
  });

  test("the page goes while it is read", async ({ page }) => {
    const [key, copy] = await crashed(page);
    await slowWorker(page, { messageDelay: 3000 });
    await page.reload();
    await restoreButtons(page).click();
    await expect(dialog(page)).toBeVisible();
    await again(page);
    await expectFree(page, { [key]: copy });
  });

  test("the new worker dies: the copy stays and is free", async ({ page }) => {
    const [key, copy] = await crashed(page);
    await slowWorker(page, { messageDelay: 2000 });
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const send = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (this: Worker, ...message: unknown[]) {
        window.__lastWorker = this;
        send.apply(this, message as Parameters<typeof send>);
      };
    });
    await page.reload();
    await restoreButtons(page).click();
    await page.waitForFunction(() => window.__lastWorker !== undefined);
    await page.evaluate(() => window.__lastWorker?.dispatchEvent(new Event("error")));
    await expect(dialog(page)).toContainText("This copy couldn't be restored. It is kept.");
    await expectFree(page, { [key]: copy });
  });

  test("a copy changed meanwhile isn't restored, and a deleted one goes", async ({ page }) => {
    const [key, copy] = await crashed(page);
    await put(page, key, { ...copy, time: copy.time + 1 });
    await restoreButtons(page).click();
    await expect(page.getByRole("status")).toHaveText("This copy has meanwhile been opened, changed or deleted in another tab.");
    await expect(title(page)).toHaveText("restlos");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await locks(page)).toEqual([]);
    // Read again, the row is that of the changed copy.
    await restore(page);
  });
});

test("two pages that hear nothing of each other: one restores, the other says so and deletes nothing", async ({ page, context }) => {
  const [key, copy] = await crashed(page);
  const second = await context.newPage();
  await second.addInitScript(() => {
    Object.defineProperty(window, "BroadcastChannel", { value: undefined });
    // Nor does it look when it comes to the front.
    window.addEventListener("visibilitychange", (event) => event.stopImmediatePropagation(), true);
  });
  await start(second);
  await expect(restoreButtons(second)).toHaveCount(1);
  await restore(page);
  await restoreButtons(second).click();
  await expect(second.getByRole("status")).toHaveText("This copy has meanwhile been opened, changed or deleted in another tab.");
  await expect(restoreButtons(second)).toHaveCount(0);
  expect(await copies(second)).toEqual({ [key]: copy });
  expect(await locks(second)).toEqual([`restlos-copy:${key}`]);
  await toggle(page, 15);
  await expect.poll(() => days(second)).toEqual([[14, 15]]);
});

test.describe("the notes", () => {
  const record = (page: Page, revision: number, fingerprint = "1:0000000000000001"): Promise<void> =>
    inStore(page, "revisions", "put", ID, { app: "0", schema: 1, value: { revision, date: "2026-11-03", how: "saved", fingerprint } });

  test("older: the record is above the base; it isn't raised, and the save after it gives no other note", async ({ page }) => {
    await crashed(page);
    await record(page, 5);
    await restoreButtons(page).click();
    await expect(note(page)).toHaveText(/^The restored plan is based on revision 2\. On Tuesday,? 3 November 2026, revision 5 of this plan was already saved on this device\. Compare both before you save\. To keep both, use “Save as”\.\s*$/);
    await expect(inStore(page, "revisions", "get", ID)).resolves.toMatchObject({ value: { revision: 5 } });
    const download = page.waitForEvent("download");
    await button(page, "Save").click();
    await download;
    await expect(hintLive(page)).toHaveText(/^Downloaded as/);
    await expect(note(page)).toHaveText("");
  });

  test("other: the record has another version of the base", async ({ page }) => {
    await crashed(page);
    await record(page, 2);
    await restoreButtons(page).click();
    await expect(note(page)).toHaveText(/^The restored plan is based on a different version of revision 2 than the one saved on this device on Tuesday,? 3 November 2026\./);
  });

  test("none against its own record; the hint line comes first, and another tab's note shows", async ({ page, context }) => {
    await crashed(page);
    const second = await context.newPage();
    await start(second);
    await openThroughInput(second, jsonFile(NAME, await plan(second)));
    await button(second.getByRole("dialog"), "Open file").click();
    await expect(title(second)).toHaveText("Muster-AG");
    await restore(page);
    await expect(note(page)).toContainText(OTHER_TAB);
    await expect(hintLive(page)).toHaveText(/^“Plan” restored\./);
  });
});

test.describe("a dead worker", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const send = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (this: Worker, ...message: unknown[]) {
        window.__lastWorker = this;
        send.apply(this, message as Parameters<typeof send>);
      };
    });
  });
  const kill = (page: Page): Promise<unknown> => page.evaluate(() => window.__lastWorker?.dispatchEvent(new Event("error")));

  test("says that a reload restores the changes, and it does", async ({ page }) => {
    await start(page);
    await open(page);
    await toggle(page, 14);
    await expect.poll(() => days(page)).toEqual([[14]]);
    await kill(page);
    await expect(page.getByRole("alert")).toHaveText("restlos stopped working because of an error. Reload the page; then you can restore your changes.");
    await again(page);
    await restore(page);
    await expect(cell(page, 14)).toHaveAttribute("aria-label", /leave full/);
  });

  test("without a copy the changes are lost", async ({ page }) => {
    await start(page);
    await open(page);
    await kill(page);
    await expect(page.getByRole("alert")).toHaveText("restlos stopped working because of an error. Reload the page; unsaved changes are lost.");
  });

  test("of a restored plan, then Don't save: the usual prompt, and the copy stays", async ({ page }) => {
    const [key, copy] = await crashed(page);
    await restore(page);
    await kill(page);
    await expect(page.getByRole("alert")).toContainText("then you can restore your changes.");
    await close(page);
    await expect(prompt(page)).toContainText("Your plan has changes");
    await button(prompt(page), "Don't save").click();
    await expectFree(page, { [key]: copy });
  });
});

test("without Web Locks a restored plan has a copy of its own, and the original stays", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "locks", { value: undefined });
  });
  await start(page);
  await open(page);
  await toggle(page, 14);
  await expect.poll(() => days(page)).toEqual([[14]]);
  await again(page);
  const [key, copy] = await only(page);
  await restore(page);
  await toggle(page, 15);
  await expect.poll(async () => (await days(page)).length).toBe(2);
  const { [key]: original, ...own } = await copies(page);
  expect(original).toEqual(copy);
  expect(Object.values(own)[0]).toMatchObject({ revision: 2, fingerprint: copy.fingerprint, changed: true });
  await close(page);
  await button(prompt(page), "Don't save").click();
  await expect.poll(() => copies(page)).toEqual({ [key]: copy });
});

test("at 375 px it is restored by keyboard, and nothing overflows", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await edited(page, (copy) => (copy.name = "x".repeat(90)));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await restoreButtons(page).focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("Muster-AG");
});

test("Don't save before New: the ways-in page says what the prompt said", async ({ page }) => {
  const [key, copy] = await crashed(page);
  await restore(page);
  await toggle(page, 15);
  await expect.poll(() => days(page)).toEqual([[14, 15]]);
  await button(page, "File").click();
  await button(page.getByRole("dialog", { name: "File commands" }), "New plan…").click();
  await expect(prompt(page)).toContainText("If you create a new plan without saving, the copy stays as you restored it");
  await button(prompt(page), "Don't save").click();
  const ways = page.getByRole("dialog", { name: "New plan" });
  await expect(ways.getByRole("note")).toContainText(
    "This restored plan isn't saved to a file. The new plan replaces it on screen. Without saving, the copy stays as you restored it and is on the start screen again. Later changes are lost.",
  );
  await button(ways, "Cancel").click();
  await close(page);
  await button(prompt(page), "Don't save").click();
  await expect.poll(() => copies(page)).toEqual({ [key]: copy });
});

test.describe("the list", () => {
  const status = (page: Page): Locator => page.getByRole("status");
  const section = (page: Page): Locator => page.getByRole("region", { name: "Unsaved changes" });
  const rows = (page: Page): Locator => page.getByRole("listitem");
  const names = (page: Page): Locator => page.getByRole("heading", { level: 3 });
  const row = (page: Page, name: string): Locator => rows(page).filter({ has: page.getByRole("heading", { level: 3, name, exact: true }) });
  const within = (page: Page, name: string, label: string): Locator => row(page, name).getByRole("button", { name: new RegExp(`^${label}`) });
  const discardDialog = (page: Page): Locator => page.getByRole("dialog", { name: /^Discard / });
  const offDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Delete recovery copies?" });
  const box = (page: Page): Locator => page.getByRole("checkbox", { name: "Don't keep recovery copies anymore (you can change this in the settings)" });
  /** Minutes before noon on 3 November 2026. */
  const at = (minutes: number): number => new Date(2026, 10, 3, 12, 0).getTime() - minutes * 60_000;
  type Seed = Partial<Copy> | { raw: unknown };

  /** The start screen with these copies, whose keys are `a`, `b` and so on. */
  async function seeded(page: Page, ...seeds: Seed[]): Promise<void> {
    await start(page);
    const text = await plan(page);
    for (const [i, seed] of seeds.entries()) {
      const key = "abcdefgh"[i]!;
      const record = "raw" in seed ? seed.raw : {
        app: "0",
        schema: 1,
        value: { id: ID, text, revision: 2, neverSaved: false, downloaded: false, changed: true, name: key.toUpperCase(), time: at(i), ...seed },
      };
      await inStore(page, "recovery", "put", key, record);
    }
    await again(page);
  }
  const D = { downloaded: true, changed: false };
  const DAMAGED = { raw: { app: "0", schema: 1, value: { name: "Broken", time: at(60), text: "not a plan" } } };
  const NEWER = { raw: { app: "9", schema: 99, value: { name: "Future", time: at(61), parts: [1, 2] } } };
  const keys = async (page: Page): Promise<string[]> => Object.keys(await copies(page));
  const label = (locator: Locator): Promise<string[]> => locator.evaluateAll((elements) => elements.map((element) => element.getAttribute("aria-label") ?? element.textContent.trim()));
  const overflows = (page: Page): Promise<boolean> => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

  test("one copy: the section above the buttons, the checkbox below them", async ({ page }) => {
    await seeded(page, { neverSaved: true });
    await expect(section(page)).toContainText("restlos has a copy of a plan in this browser with changes that may not be in any file.");
    await expect(section(page)).not.toContainText("new tab");
    await expect(row(page, "A")).toContainText("Last change: 3 November 2026, 12:00");
    await expect(row(page, "A")).toContainText("Never saved");
    expect(await label(page.getByRole("main").getByRole("button"))).toEqual([
      "DE", "EN", "Settings…", "Help", "Restore: “A”, 3 November 2026, 12:00", "Discard…: “A”, 3 November 2026, 12:00", "New plan", "Open file", "View example",
      "New here? Getting started",
    ]);
    const [list, ways, below] = await Promise.all([section(page).boundingBox(), button(page, "New plan").boundingBox(), box(page).boundingBox()]);
    expect(ways!.y).toBeGreaterThan(list!.y + list!.height);
    expect(below!.y).toBeGreaterThan(ways!.y + ways!.height);
    expect(list!.width).toBeLessThanOrEqual(640);
    await expect(status(page)).toHaveText("One plan with unsaved changes can be restored.");
    await expect(page.locator("body")).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("two copies show, five show two and then all", async ({ page }) => {
    await seeded(page, {}, { downloaded: true });
    await expect(section(page)).toContainText("For another copy, open restlos in a new tab. What you don't restore stays here.");
    await expect(row(page, "A")).toContainText("Changed since revision 2");
    await expect(row(page, "B")).toContainText("Changed since revision 2 (downloaded)");
    await expect(page.getByRole("button", { name: /^Show all/ })).toHaveCount(0);
    await seeded(page, {}, {}, {}, DAMAGED, {});
    await expect(names(page)).toHaveText(["A", "B"]);
    await expect(status(page)).toHaveText("4 plans with unsaved changes can be restored.");
    await button(page, "Show all 5").click();
    await expect(names(page)).toHaveText(["A", "B", "C", "E", "Broken"]);
    await expect(within(page, "C", "Restore")).toBeFocused();
    await expect(page.getByRole("button", { name: /^Show all/ })).toHaveCount(0);
  });

  test("only downloads: a quiet line below the buttons", async ({ page }) => {
    await seeded(page, D, { ...D, revision: 3 });
    await expect(section(page)).toHaveCount(0);
    const disclosure = button(page, "Downloaded plans (2)");
    await expect(page.getByRole("heading", { level: 2, name: "Downloaded plans (2)" })).toBeVisible();
    await expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await expect(rows(page)).toHaveCount(0);
    await page.waitForTimeout(200);
    await expect(status(page)).toBeEmpty();
    await disclosure.press("Enter");
    await expect(disclosure).toHaveAttribute("aria-expanded", "true");
    const group = page.getByRole("group", { name: "Downloaded plans (2)" });
    await expect(group).toContainText("You downloaded these plans. restlos keeps their copies because it can't see whether the files exist. When you open one of the files, its copy goes.");
    await expect(row(page, "A")).toContainText("As of: 3 November 2026, 12:00");
    await expect(row(page, "B")).toContainText("Revision 3, downloaded");
    expect((await disclosure.boundingBox())!.y).toBeGreaterThan((await button(page, "New plan").boundingBox())!.y);
    await within(page, "A", "Restore").click();
    await expect(title(page)).toHaveText("Muster-AG");
  });

  test("the record's line: with a warning on changes, quiet on a download", async ({ page }) => {
    await start(page);
    await inStore(page, "revisions", "put", ID, { app: "0", schema: 1, value: { revision: 5, date: "2026-11-03", how: "saved", fingerprint: "1:0000000000000001" } });
    await seeded(page, {}, { neverSaved: true }, D);
    await expect(row(page, "A")).toContainText("On 3 November 2026, revision 5 of this plan was already saved on this device. Check the plan before you save it.");
    await expect(row(page, "A").locator("svg")).toHaveCount(1);
    await expect(row(page, "B")).not.toContainText("revision 5");
    await button(page, "Downloaded plans (1)").click();
    await expect(row(page, "C")).toContainText("On 3 November 2026, revision 5 of this plan was already saved on this device.");
    await expect(row(page, "C")).not.toContainText("Check the plan");
    await expect(row(page, "C").locator("svg")).toHaveCount(0);
  });

  test("unreadable copies: as a file, and kept", async ({ page }) => {
    await seeded(page, DAMAGED, NEWER, { raw: { app: "0", schema: 1, value: { name: "\u202e", time: "soon", text: 1 } } });
    await expect(section(page)).toContainText("restlos has copies of plans in this browser that it can't read.");
    await expect(row(page, "Broken")).toContainText("This copy is damaged.");
    await expect(row(page, "Future")).toContainText("This copy comes from a newer version of restlos.");
    await button(page, "Show all 3").click();
    await expect(row(page, "Unnamed copy")).toContainText("Last change: unknown");
    await page.waitForTimeout(200);
    await expect(status(page)).toBeEmpty();
    const saved = async (name: string): Promise<[string, string]> => {
      const waiting = page.waitForEvent("download");
      await within(page, name, "Save as file").click();
      const download = await waiting;
      return [download.suggestedFilename(), await downloadedText(page, download)];
    };
    const types = await recordDownloadTypes(page);
    expect(await saved("Broken")).toEqual(["restlos-Broken.urlaub.json", "not a plan"]);
    await expect(status(page)).toHaveText("Downloaded as restlos-Broken.urlaub.json. The copy stays until you discard it.");
    await expect(within(page, "Broken", "Save as file")).toBeFocused();
    expect(await saved("Future")).toEqual(["restlos-Future.json", JSON.stringify(NEWER.raw)]);
    expect((await saved("Unnamed copy"))[0]).toBe("restlos-copy.json");
    expect(await types()).toEqual(["application/json", "application/json", "application/json"]);
    expect(await keys(page)).toEqual(["a", "b", "c"]);
    await within(page, "Future", "Discard").click();
    await expect(discardDialog(page)).toContainText("The copy “Future”, 3 November 2026, 10:59, will be deleted. This can't be undone. What is only in it is lost.");
    await button(discardDialog(page), "Discard").click();
    await expect.poll(() => keys(page)).toEqual(["a", "c"]);
    await expectNoPageProblems(page);
  });

  test("a refused download moves to the section, and takes the focus there", async ({ page }) => {
    await seeded(page, {}, {}, { ...D, text: "{" });
    await button(page, "Downloaded plans (1)").click();
    await within(page, "C", "Restore").click();
    await button(dialog(page, "C"), "OK").click();
    await expect(within(page, "C", "Save as file")).toBeFocused();
    await expect(section(page)).toContainText("This copy is damaged.");
    await expect(button(page, "Downloaded plans (1)")).toHaveCount(0);
  });

  test("Discard asks, and gives the focus on", async ({ page }) => {
    await seeded(page, {}, {}, {});
    await within(page, "A", "Discard").click();
    await expect(discardDialog(page)).toHaveAccessibleName("Discard copy?");
    await expect(discardDialog(page)).toContainText("The copy of “A”, last changed 3 November 2026, 12:00, will be deleted. This can't be undone. Changes that are only in it are lost.");
    await expect(button(discardDialog(page), "Cancel")).toBeFocused();
    // Neither a drop nor Ctrl+O gets past the question.
    await page.keyboard.press("Control+o");
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(within(page, "A", "Discard")).toBeFocused();
    expect(await keys(page)).toEqual(["a", "b", "c"]);

    for (const [name, next] of [["B", "C"], ["C", "A"]] as const) {
      await within(page, name, "Discard").focus();
      await page.keyboard.press("Enter");
      await button(discardDialog(page), "Discard").focus();
      await page.keyboard.press("Enter");
      await expect(row(page, name)).toHaveCount(0);
      await expect(within(page, next, "Restore")).toBeFocused();
      await expect(status(page)).toHaveText("Copy discarded.");
    }
    await within(page, "A", "Discard").click();
    await button(discardDialog(page), "Discard").click();
    await expect(title(page)).toBeFocused();
    await expect(section(page)).toHaveCount(0);
    await expect(box(page)).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await keys(page)).toEqual([]);
    await expectNoPageProblems(page);
  });

  test("Discard deletes nothing that changed, is held or is gone by then", async ({ page, context }) => {
    await seeded(page, {}, {}, {});
    const other = await context.newPage();
    await start(other);
    const discard = async (name: string): Promise<void> => {
      await within(page, name, "Discard").click();
      await expect(discardDialog(page)).toBeVisible();
    };
    const confirmed = async (): Promise<void> => {
      await button(discardDialog(page), "Discard").click();
      await expect(status(page)).toHaveText("This copy has meanwhile been opened, changed or deleted in another tab.");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    };
    await discard("A");
    await put(other, "a", { ...(await copies(other)).a!, time: at(-5) });
    await confirmed();
    await expect(row(page, "A")).toContainText("12:05");
    await discard("B");
    await other.evaluate(() => void navigator.locks.request("restlos-copy:b", () => new Promise(() => undefined)));
    await expect.poll(() => locks(other)).toEqual(["restlos-copy:b"]);
    await confirmed();
    await expect(row(page, "B")).toHaveCount(0);
    await expect(within(page, "C", "Restore")).toBeFocused();
    expect(await keys(page)).toEqual(["a", "b", "c"]);
  });

  test("all downloads at once; one that came later stays", async ({ page }) => {
    await seeded(page, D, D, {});
    await button(page, "Downloaded plans (2)").click();
    await within(page, "A", "Discard").click();
    await expect(discardDialog(page)).toContainText("The copy of “A”, 3 November 2026, 12:00, will be deleted. If you don't have the downloaded file, this version is lost for good.");
    await button(discardDialog(page), "Cancel").click();
    await button(page, "Discard all…").click();
    await expect(discardDialog(page)).toHaveAccessibleName("Discard 2 copies?");
    await expect(discardDialog(page)).toContainText("The copies of the downloaded plans will be deleted. What you don't also have as a file is lost for good.");
    await put(page, "z", { ...(await copies(page)).a!, name: "Z" });
    await button(discardDialog(page), "Discard all").click();
    await expect(button(page, "Downloaded plans (1)")).toBeFocused();
    await expect(status(page)).toHaveText("2 copies discarded.");
    await expect(page.getByRole("button", { name: "Discard all…" })).toHaveCount(0);
    expect(await keys(page)).toEqual(["c", "z"]);
  });

  test("two start screens: what one discards goes in the other", async ({ page, context, browserName }) => {
    test.skip(browserName === "webkit", "WebKit delivers no BroadcastChannel message on file:.");
    await seeded(page, {}, {});
    const other = await context.newPage();
    await start(other);
    await expect(names(other)).toHaveText(["A", "B"]);
    await within(other, "A", "Discard").click();
    await button(discardDialog(other), "Discard").click();
    await expect(names(page)).toHaveText(["B"]);
    await within(other, "B", "Restore").click();
    await expect(title(other)).toHaveText("Muster-AG");
    await expect(section(page)).toHaveCount(0);
    await close(other);
    await button(prompt(other), "Don't save").click();
    await expect(names(page)).toHaveText(["B"]);
  });

  test("a lock that frees late: the row comes, said, and the focus stays", async ({ page, context }) => {
    await seeded(page, {});
    const holder = await context.newPage();
    await start(holder);
    await holder.evaluate(() => void navigator.locks.request("restlos-copy:a", () => new Promise(() => undefined)));
    await page.bringToFront();
    await again(page);
    await expect(section(page)).toHaveCount(0);
    await button(page, "New plan").focus();
    await holder.close();
    await expect(names(page)).toHaveText(["A"], { timeout: 12_000 });
    await expect(status(page)).toHaveText("One plan with unsaved changes can be restored.");
    await expect(button(page, "New plan")).toBeFocused();
  });

  test("Close: the heading has the focus, and then the status says the copy put back", async ({ page }) => {
    await crashed(page);
    await restore(page);
    await page.evaluate(() => {
      const said: string[] = [];
      Object.assign(window, { said });
      new MutationObserver(() => {
        const live = document.querySelector("main [role=status]");
        const text = live === null ? "" : `${live.textContent.trim()}|${document.activeElement?.tagName ?? ""}`;
        if (live !== null && said.at(-1) !== text) said.push(text);
      }).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await close(page);
    await button(prompt(page), "Don't save").click();
    await expect(status(page)).toHaveText("One plan with unsaved changes can be restored.");
    await expect(title(page)).toBeFocused();
    const said = await page.evaluate(() => (window as unknown as { said: string[] }).said);
    expect(said.at(-1)).toBe("One plan with unsaved changes can be restored.|H1");
    expect(said[0]).toMatch(/^\|/);
  });

  test("the status line is there and empty at the first paint", async ({ page }) => {
    await page.addInitScript(() => {
      const seen: (string | undefined)[] = [];
      Object.assign(window, { seen });
      new MutationObserver((_, observer) => {
        const live = document.querySelector("main [role=status]");
        if (live === null) return;
        observer.disconnect();
        seen.push(live.textContent);
        requestAnimationFrame(() => requestAnimationFrame(() => seen.push("painted")));
        new MutationObserver(() => seen.push(live.textContent)).observe(live, { childList: true, characterData: true, subtree: true });
      }).observe(document, { subtree: true, childList: true });
    });
    await seeded(page, {});
    await expect(status(page)).toHaveText("One plan with unsaved changes can be restored.");
    expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen[0])).toBe("");
    // Visually hidden, since the section says the same.
    expect((await status(page).boundingBox())!.height).toBeLessThanOrEqual(1);
  });

  test("the checkbox asks, and turns the copies off", async ({ page }) => {
    // The page's clock stands still once `clock` is set.
    await page.addInitScript(() => {
      const now = performance.now.bind(performance);
      performance.now = () => (window as unknown as { clock?: number }).clock ?? now();
    });
    const passes = (ms: number): Promise<void> =>
      page.evaluate((passed) => {
        const scope = window as unknown as { clock?: number };
        scope.clock = performance.now() + passed;
      }, ms);
    await seeded(page, {}, D);
    await expect(box(page)).not.toBeChecked();
    await box(page).click();
    await expect(offDialog(page)).toContainText("restlos has 2 recovery copies in this browser.");
    await expect(button(offDialog(page), "Cancel")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(box(page)).toBeFocused();
    await expect(box(page)).not.toBeChecked();
    expect(await keys(page)).toEqual(["a", "b"]);

    await page.keyboard.press("Space");
    await expect(offDialog(page)).toBeVisible();
    // Another copy by then: nothing changes, and the button counts again a second later.
    await passes(0);
    await put(page, "z", { ...(await copies(page)).a!, name: "Z" });
    await button(offDialog(page), "Delete and turn off").click();
    await expect(offDialog(page)).toContainText("There is another recovery copy by now. Nothing was changed.");
    await expect(offDialog(page)).toContainText("restlos has 3 recovery copies in this browser.");
    await passes(999);
    await button(offDialog(page), "Delete and turn off").click();
    expect(await keys(page)).toHaveLength(3);
    await passes(1);
    await button(offDialog(page), "Delete and turn off").click();
    await expect(title(page)).toBeFocused();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(status(page)).toHaveText("Recovery copies deleted and turned off. You can turn them on again in the settings.");
    await expect(section(page)).toHaveCount(0);
    await expect(box(page)).toHaveCount(0);
    expect(await keys(page)).toEqual([]);
    await button(page, "Settings…").click();
    await expect(page.getByRole("checkbox", { name: "Keep recovery copies" })).not.toBeChecked();
    await expectNoPageProblems(page);
  });

  for (const confirming of [false, true]) {
    test(`another tab takes the last copy while the question is open${confirming ? ", and the confirm runs" : ""}`, async ({ page, context }) => {
      await seeded(page, {});
      const other = await context.newPage();
      await start(other);
      await box(page).click();
      await expect(offDialog(page)).toBeVisible();
      const take = async (): Promise<void> => {
        await within(other, "A", "Discard").click();
        await button(discardDialog(other), "Discard").click();
        await expect(title(other)).toBeFocused();
      };
      if (confirming) {
        // The transaction that turns off begins, and is told as ended, late.
        await page.evaluate(() => {
          // eslint-disable-next-line @typescript-eslint/unbound-method
          const transaction = IDBDatabase.prototype.transaction;
          IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...args: Parameters<typeof transaction>) {
            const made = transaction.apply(this, args);
            if (args[1] !== "readwrite") return made;
            let complete: IDBTransaction["oncomplete"] = null;
            Object.defineProperty(made, "oncomplete", {
              set: (listener: IDBTransaction["oncomplete"]) => {
                complete = listener;
              },
            });
            made.addEventListener("complete", (event) => setTimeout(() => void complete?.call(made, event), 1500));
            return made;
          };
        });
        await button(offDialog(page), "Delete and turn off").click();
        await expect.poll(() => keys(other)).toEqual([]);
        await other.evaluate(() => new BroadcastChannel("urlaubsplaner-copies").postMessage("copies"));
        await expect(offDialog(page)).toBeVisible();
      } else {
        await take();
        await page.waitForTimeout(300);
        await expect(offDialog(page)).toBeVisible();
        await button(offDialog(page), "Delete and turn off").click();
      }
      await expect(status(page)).toHaveText("Recovery copies deleted and turned off. You can turn them on again in the settings.");
      await expect(title(page)).toBeFocused();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(section(page)).toHaveCount(0);
    });
  }

  test("a double press and a held Enter save one file each, and the row stays", async ({ page }) => {
    await seeded(page, DAMAGED, {});
    const saved: string[] = [];
    page.on("download", (download) => saved.push(download.suggestedFilename()));
    const first = page.waitForEvent("download");
    await within(page, "Broken", "Save as file").dblclick({ delay: 60 });
    await first;
    await expect(status(page)).toHaveText(/^Downloaded as/);
    await page.waitForTimeout(500);
    expect(saved).toHaveLength(1);
    await within(page, "Broken", "Save as file").focus();
    const second = page.waitForEvent("download");
    for (let press = 0; press < 12; press += 1) {
      await page.keyboard.down("Enter");
      await page.waitForTimeout(33);
    }
    await page.keyboard.up("Enter");
    await second;
    await page.waitForTimeout(500);
    expect(saved).toHaveLength(2);
    await expect(status(page)).toHaveText(/^Downloaded as/);
    await expect(row(page, "Broken")).toHaveCount(1);
  });

  test("a held arrow key moves on in a radio group of New over the screen", async ({ page }) => {
    await start(page);
    const opener = button(page, "New plan");
    await opener.click();
    const ways = page.getByRole("dialog", { name: "New plan" });
    await ways.getByRole("button", { name: "Empty plan" }).click();
    await expect(ways.getByRole("combobox").first()).toBeVisible();
    await ways.getByRole("combobox").nth(1).selectOption({ index: 1 });
    await button(ways, "Continue").click();
    const saturday = ways.getByRole("radiogroup", { name: "Saturday" }).or(ways.getByRole("group", { name: "Saturday" }));
    await expect(saturday.getByRole("radio", { name: "free" })).toBeChecked();
    await saturday.getByRole("radio", { name: "free" }).focus();
    for (let press = 0; press < 2; press += 1) await page.keyboard.down("ArrowDown");
    await page.keyboard.up("ArrowDown");
    await expect(saturday.getByRole("radio", { name: "full" })).toBeChecked();
  });

  test("several messages are each an element of the status line", async ({ page }) => {
    await seeded(page, {}, {});
    await within(page, "A", "Discard").click();
    await inStore(page, "recovery", "get", "b").then((record) => inStore(page, "recovery", "put", "c", record));
    await button(discardDialog(page), "Discard").click();
    await expect(names(page)).toHaveCount(2);
    await expect(status(page).locator("span")).toHaveCount(2);
    const texts = ["Copy discarded.", "2 plans with unsaved changes can be restored."];
    // The last one may end in the no-break space of every second announcement.
    const own = await status(page).locator("span").allTextContents();
    expect([own[0], own[1]!.replace(/\u00a0$/, "")]).toEqual(texts);
    expect((await status(page).textContent())!.replace(/\u00a0$/, "")).toBe(texts.join(" "));
  });

  test("a key held from a discard presses nothing on the next row", async ({ page }) => {
    await seeded(page, {}, {});
    await within(page, "A", "Discard").click();
    await button(discardDialog(page), "Discard").focus();
    for (let press = 0; press < 25; press += 1) {
      await page.keyboard.down("Enter");
      await page.waitForTimeout(33);
    }
    await expect(within(page, "B", "Restore")).toBeFocused();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.keyboard.up("Enter");
    expect(await keys(page)).toEqual(["b"]);
    await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("Muster-AG");
  });

  test("a failed off says so and deletes nothing", async ({ page }) => {
    await seeded(page, {});
    await box(page).click();
    await page.evaluate(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const open = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...args: Parameters<typeof open>) {
        if (args[1] === "readwrite") throw new Error("no");
        return open.apply(this, args);
      };
    });
    await button(offDialog(page), "Delete and turn off").click();
    await expect(offDialog(page).getByRole("alert")).toHaveText("Turning it off didn't work. Nothing was changed, and the recovery copies are still there.");
    await expect(offDialog(page).getByRole("alert")).toBeFocused();
    await button(offDialog(page), "Cancel").click();
    await expect(box(page)).toBeFocused();
    await again(page);
    expect(await keys(page)).toEqual(["a"]);
  });

  for (const what of ["Discard", "Restore", "Save as file"]) {
    test(`the storage lost at a "${what}": the status says only that it didn't work`, async ({ page }) => {
      await seeded(page, {}, D, DAMAGED);
      if (what === "Discard") {
        await within(page, "A", "Discard").click();
        await losesStorage(page);
        await button(discardDialog(page), "Discard").click();
      } else {
        await losesStorage(page);
        await within(page, what === "Restore" ? "A" : "Broken", what).click();
      }
      await expect(rows(page)).toHaveCount(0);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(title(page)).toBeFocused();
      await expect(status(page)).toHaveText("That didn't work. The copy wasn't changed.");
      await page.waitForTimeout(300);
      await expect(status(page)).toHaveText("That didn't work. The copy wasn't changed.");
      await expectNoPageProblems(page);
    });
  }

  for (const eventFirst of [false, true]) {
    test(`the storage lost at the confirm of an off, told ${eventFirst ? "before" : "after"} the failure`, async ({ page }) => {
      await seeded(page, {}, D);
      await box(page).click();
      await expect(offDialog(page)).toBeVisible();
      await losesStorage(page, eventFirst);
      await button(offDialog(page), "Delete and turn off").click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(rows(page)).toHaveCount(0);
      await expect(title(page)).toBeFocused();
      await expect(status(page)).toHaveText("Turning it off didn't work. Nothing was changed, and the recovery copies are still there.");
      await expectNoPageProblems(page);
    });
  }

  test("the downloads' button shows whether it is open", async ({ page, browserName }) => {
    await seeded(page, D);
    const disclosure = button(page, "Downloaded plans (1)");
    const mark = disclosure.locator("[aria-hidden=true]");
    await expect(disclosure.locator("svg")).toHaveCount(0);
    /** Where the triangle points: the side of its box that its tip lies on. */
    const points = (): Promise<string> =>
      mark.evaluate((element) => {
        const { clipPath, scale } = getComputedStyle(element);
        const corners = [...clipPath.matchAll(/([\d.]+)% ([\d.]+)%|([\d.]+)px ([\d.]+)(?:px|%)?/g)].map((corner) => [Number(corner[1] ?? corner[3]), Number(corner[2] ?? corner[4])]);
        const onLeft = corners.filter(([x]) => x === 0).length;
        if (onLeft !== 2) return "down";
        return scale.startsWith("-1") ? "left" : "right";
      });
    const look = async (): Promise<{ width: number; height: number; color: string; text: string }> =>
      mark.evaluate((element) => {
        const { width, height } = element.getBoundingClientRect();
        return { width, height, color: getComputedStyle(element).backgroundColor, text: element.textContent };
      });
    const textColor = (): Promise<string> => disclosure.evaluate((element) => getComputedStyle(element).color);
    await expect(mark).toBeVisible();
    expect(await points()).toBe("right");
    const { width, height, color, text } = await look();
    expect([width <= 16, height <= 16, text]).toEqual([true, true, ""]);
    expect(color).toBe(await textColor());
    await disclosure.click();
    await expect(disclosure).toHaveAttribute("aria-expanded", "true");
    expect(await points()).toBe("down");
    await page.evaluate(() => (document.documentElement.dir = "rtl"));
    expect(await points()).toBe("down");
    await disclosure.click();
    expect(await points()).toBe("left");
    // WebKit's emulation forces no colours.
    if (browserName === "webkit") return;
    await page.emulateMedia({ forcedColors: "active" });
    const forced = await look();
    expect(forced.color).toBe(await textColor());
    expect(forced.color).not.toBe(await disclosure.evaluate((element) => getComputedStyle(element).backgroundColor));
  });

  test("turned off in the settings, the list goes", async ({ page }) => {
    await seeded(page, {}, D);
    await button(page, "Settings…").click();
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.getByRole("checkbox", { name: "Keep recovery copies" }).click();
    await button(settings, "Delete and turn off").click();
    await button(settings, "Close").click();
    await expect(section(page)).toHaveCount(0);
    await expect(box(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Downloaded plans/ })).toHaveCount(0);
  });

  test("a switch of a newer version: the rows stay, without the checkbox", async ({ page }) => {
    await start(page);
    await inStore(page, "settings", "put", "recovery", { app: "9", schema: 99, value: { on: true } });
    await seeded(page, {});
    await expect(names(page)).toHaveText(["A"]);
    await expect(box(page)).toHaveCount(0);
  });

  test("in Chromium a line says who can read the copies", async ({ page, browserName }) => {
    await openWithCopies(page);
    const picker = await page.evaluate(() => "showOpenFilePicker" in window);
    const line = page.getByText("In Chrome and Edge, other HTML files you open from your computer can read these copies.");
    await expect(line).toHaveCount(picker ? 1 : 0);
    expect(picker).toBe(browserName === "chromium");
    if (!picker) return;
    await expect(page.getByRole("checkbox")).toHaveAccessibleDescription(/^In Chrome and Edge/);
  });

  test("the keyboard's order", async ({ page, browserName }) => {
    await seeded(page, {}, {}, {}, D);
    await expect(names(page)).toHaveText(["A", "B"]);
    const reached: string[] = [];
    const key = browserName === "webkit" ? "Alt+Tab" : "Tab";
    for (let i = 0; i < 15; i += 1) {
      await page.keyboard.press(key);
      reached.push(await page.evaluate(() => {
        const active = document.activeElement;
        return active instanceof HTMLInputElement ? "checkbox" : (active?.getAttribute("aria-label") ?? active?.textContent.trim() ?? "").replace(/, \d.*/, "");
      }));
    }
    expect(reached).toEqual([
      "DE", "EN", "Settings…", "Help", "Restore: “A”", "Discard…: “A”", "Restore: “B”", "Discard…: “B”", "Show all 3", "New plan", "Open file", "View example", "New here? Getting started", "Downloaded plans (1)", "checkbox",
    ]);
  });

  test("the rows do nothing while the example opens", async ({ page }) => {
    await seeded(page, {});
    await button(page, "View example").evaluate((example: HTMLElement) => {
      example.click();
      for (const own of document.querySelectorAll<HTMLElement>("[data-copy] button")) own.click();
    });
    await expect(title(page)).not.toHaveText("restlos");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await locks(page)).toEqual([]);
  });

  for (const locale of ["de-DE", "en-GB"]) for (const [width, size] of [[375, 16], [320, 16], [375, 32], [320, 32]] as const) {
    test.describe(locale, () => {
      test.use({ locale });
      test(`at ${String(width)} px and ${String(size)} px text nothing overflows`, async ({ page }) => {
        await page.setViewportSize({ width, height: 667 });
        await page.addInitScript((px) => {
          document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = `${String(px)}px`));
        }, size);
        await seeded(page, { name: "x".repeat(90) }, DAMAGED, {}, D, D);
        await expect(names(page)).toHaveCount(2);
        await page.getByRole("button", { name: /^(Show all|Alle 3)/ }).click();
        await page.getByRole("button", { name: /^(Downloaded|Heruntergeladene)/ }).click();
        expect(await overflows(page)).toBe(false);
        const wide = await page.getByRole("main").locator("*").evaluateAll((elements) =>
          elements.filter((element) => {
            const { left, right, width: own } = element.getBoundingClientRect();
            return own > 1 && (right > document.documentElement.clientWidth + 0.5 || left < -0.5);
          }).map((element) => element.outerHTML.slice(0, 80)),
        );
        expect(wide).toEqual([]);
        await page.getByRole("button", { name: /^(Discard all|Alle verwerfen)/ }).click();
        expect(await overflows(page)).toBe(false);
      });
    });
  }

  test.describe("in German", () => {
    test.use({ locale: "de-DE" });
    test("the texts", async ({ page }) => {
      await seeded(page, {}, NEWER, { ...D, revision: 3 }, D);
      const list = page.getByRole("region", { name: "Ungespeicherte Änderungen" });
      await expect(list).toContainText("restlos hat in diesem Browser eine Kopie eines Plans mit Änderungen, die vielleicht in keiner Datei stehen.");
      await expect(status(page)).toHaveText("Ein Plan mit ungespeicherten Änderungen lässt sich wiederherstellen.");
      await expect(row(page, "A")).toContainText("Letzte Änderung: 3. November 2026, 12:00");
      await expect(row(page, "A")).toContainText("Geändert seit Revision 2");
      await expect(row(page, "A").getByRole("button", { name: "Wiederherstellen: „A“, 3. November 2026, 12:00" })).toBeVisible();
      await expect(row(page, "Future")).toContainText("Diese Kopie stammt von einer neueren Version von restlos.");
      await expect(page.getByRole("checkbox", { name: "Keine Wiederherstellungskopien mehr behalten (in den Einstellungen änderbar)" })).toBeVisible();
      await button(page, "Heruntergeladene Pläne (2)").click();
      await expect(row(page, "C")).toContainText("Stand: 3. November 2026, 11:58");
      await expect(row(page, "C")).toContainText("Revision 3, heruntergeladen");
      await button(page, "Alle verwerfen…").click();
      const asked = page.getByRole("dialog", { name: "2 Kopien verwerfen?" });
      await expect(asked).toContainText("Die Kopien der heruntergeladenen Pläne werden gelöscht. Was du nicht auch als Datei hast, geht endgültig verloren.");
      await button(asked, "Alle verwerfen").click();
      await expect(status(page)).toHaveText("2 Kopien verworfen.");
      await page.getByRole("button", { name: /^Als Datei sichern: „Future“/ }).click();
      await expect(status(page)).toHaveText("Heruntergeladen als restlos-Future.json. Die Kopie bleibt, bis du sie verwirfst.");
    });
  });
});

test.describe("a file of its plan", () => {
  const FILE = "Urlaub.rev2.urlaub.json";
  const fileDialog = (page: Page, name = FILE): Locator => page.getByRole("dialog", { name: `Open ${name}` });
  const openFile = (page: Page): Locator => button(fileDialog(page), "Open file");
  const restoreChanges = (page: Page): Locator => button(fileDialog(page), "Restore changes");
  const fileDays = (page: Page): Promise<string | null> => cell(page, 14).getAttribute("aria-label");

  test.beforeEach(async ({ page }) => {
    await patientLookUps(page);
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const get = IDBObjectStore.prototype.get;
      IDBObjectStore.prototype.get = function (this: IDBObjectStore, key: IDBValidKey) {
        const request = get.call(this, key);
        if (this.name === "recovery") request.addEventListener("success", () => (window.__copyReads = (window.__copyReads ?? 0) + 1));
        return request;
      };
    });
  });

  /** A file that opens with a list, once its plan's only copy was looked up, however long that takes. */
  const pickListed = async (page: Page, text: string): Promise<void> => {
    const reads = (): Promise<number> => page.evaluate(() => window.__copyReads ?? 0);
    // The start screen's own reads are over.
    await page.evaluate(() => navigator.locks.query());
    const before = await reads();
    await pick(page, text);
    await expect(fileDialog(page).getByRole("listitem").first()).toBeVisible();
    await expect.poll(reads).toBeGreaterThan(before);
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
  };

  const pick = async (page: Page, text: string, name = FILE): Promise<void> => openThroughInput(page, jsonFile(name, text));

  /** The copy is as it was and free; the plan on screen has the lock of a copy of its own. */
  async function expectKept(page: Page, key: string, copy: Copy): Promise<void> {
    await expect.poll(() => locks(page)).not.toContain(`restlos-copy:${key}`);
    expect(await copies(page)).toEqual({ [key]: copy });
  }

  /** The page of the open dialog over the start screen, with the copy of the crashed plan. */
  async function offered(page: Page, edit?: (copy: Copy) => void): Promise<[string, Copy]> {
    const found = edit === undefined ? await crashed(page) : await edited(page, edit);
    await pick(page, await plan(page));
    await expect(openFile(page)).toBeVisible();
    return found;
  }

  test("with changes: the page, with the restore first", async ({ page }) => {
    const [key, copy] = await offered(page);
    const shown = fileDialog(page);
    await expect(shown).toContainText(/There is a copy of this plan with changes\. Last change: \d+ \w+ \d{4}, \d\d:\d\d\. It is based on revision 2; the file holds revision 2\./);
    await expect(shown).toContainText("Copy of: Plan");
    await expect(shown.getByText("If you open the file, the copy is kept.", { exact: true })).toBeVisible();
    await expect(shown).not.toContainText("same revision");
    expect(await shown.getByRole("button").allTextContents().then((texts) => texts.map((text) => text.trim()))).toEqual(["", "Cancel", "Open file", "Restore changes"]);
    await expect(restoreChanges(page)).toBeFocused();
    for (const name of ["Cancel", "Open file", "Restore changes"]) await expect(button(shown, name)).toHaveAccessibleDescription(/^There is a copy of this plan with changes\./);
    await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("Muster-AG");
    await expect(title(page)).toBeFocused();
    await expect(page).toHaveTitle("• Plan – restlos");
    await expect(cell(page, 14)).toHaveAttribute("aria-label", /leave full/);
    await expect(hintLive(page)).toHaveText(/^“Plan” restored\./);
    expect(await copies(page)).toEqual({ [key]: copy });
    expect(await locks(page)).toEqual([`restlos-copy:${key}`]);
    await expectNoPageProblems(page);
  });

  test("with changes: the file is opened, and the copy stays", async ({ page }) => {
    const [key, copy] = await offered(page);
    await page.keyboard.press("Shift+Tab");
    await expect(openFile(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(title(page)).toBeFocused();
    await expect(page).toHaveTitle(`${FILE} – restlos`);
    expect(await fileDays(page)).toMatch(/no leave/);
    await expectKept(page, key, copy);
    await close(page);
    await expect(restoreButtons(page)).toHaveCount(1);
    await expectNoPageProblems(page);
  });

  for (const way of ["Escape", "Cancel", "a close by the browser"]) {
    test(`${way} on the page ends the open`, async ({ page }) => {
      const [key, copy] = await offered(page);
      if (way === "Escape") await page.keyboard.press("Escape");
      else if (way === "Cancel") await button(fileDialog(page), "Cancel").click();
      else await forceClose(page.locator("dialog[open]"));
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(title(page)).toHaveText("restlos");
      await expectFree(page, { [key]: copy });
      // Nothing is left of it.
      await restore(page);
    });
  }

  test("a copy on a lower revision isn't offered, nor is one of another plan", async ({ page }) => {
    await crashed(page);
    await pick(page, editedPlan(await plan(page), (file) => (file.revision = 3)));
    await expect(title(page)).toHaveText("Muster-AG");
    await close(page);
    await pick(page, editedPlan(await plan(page), (file) => (file.id = "99999999-2222-4333-8444-555555555555")));
    await expect(title(page)).toHaveText("Muster-AG");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("a download above the file: the page, with the file first, and then the older note", async ({ page }) => {
    const [key, copy] = await downloaded(page);
    await pick(page, await plan(page));
    const shown = fileDialog(page);
    await expect(shown).toContainText(/You downloaded revision 3 of this plan\. restlos still has a copy of it, as of \d+ \w+ \d{4}, \d\d:\d\d\. The file holds revision 2\./);
    await expect(openFile(page)).toBeFocused();
    await expect(button(shown, "Restore copy")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveTitle(`${FILE} – restlos`);
    await expect(note(page)).toContainText("revision 3 of this plan was already downloaded");
    await expectKept(page, key, copy);

    await close(page);
    await pick(page, await plan(page));
    await button(shown, "Restore copy").click();
    await expect(page).toHaveTitle("Plan – restlos");
    await expect(cell(page, 14)).toHaveAttribute("aria-label", /leave full/);
    expect(await copies(page)).toEqual({ [key]: copy });
    await expectNoPageProblems(page);
  });

  test("a download of the file's revision with other content says so; the same content goes with the open", async ({ page }) => {
    const [, copy] = await downloaded(page);
    await pick(page, editedPlan(copy.text, (file) => (file.contract.name = "Other")));
    await expect(fileDialog(page)).toContainText("Both have the same revision, but different content.");
    await page.keyboard.press("Escape");
    await pick(page, copy.text);
    await expect(title(page)).toHaveText("Muster-AG");
    await expect.poll(() => copies(page)).toEqual({});
  });

  test("a file with Errors: the list first, then the page, and the file without these parts", async ({ page }) => {
    const [key, copy] = await crashed(page);
    const broken = editedPlan(await plan(page), (file) => (file.contract.rules as unknown[]).push({ id: "broken", nonsense: true }));
    await pickListed(page, broken);
    const shown = fileDialog(page);
    await expect(button(shown, "Open without these parts")).toBeVisible();
    await button(shown, "Open without these parts").click();
    await expect(restoreChanges(page)).toBeFocused();
    await button(shown, "Cancel").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await pickListed(page, broken);
    await button(shown, "Open without these parts").click();
    await openFile(page).click();
    await expect(page).toHaveTitle(`• ${FILE} – restlos`);
    await expectKept(page, key, copy);
  });

  test("a held key or a double click on the list's button doesn't reach the page's", async ({ page }) => {
    await crashed(page);
    const warned = editedPlan(await plan(page), (file) => (file.contract.rules as unknown[]).push({ id: "far", type: "fixed", month: 2, day: 30, share: "1", name: { de: "x", en: "x" } }));
    await pickListed(page, warned);
    const shown = fileDialog(page);
    await expect(shown.getByRole("listitem").first()).toBeVisible();
    const accepting = shown.getByRole("button").last();
    await accepting.focus();
    await page.keyboard.down("Enter");
    await expect(restoreChanges(page)).toBeVisible();
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.waitForTimeout(100);
    await expect(restoreChanges(page)).toBeFocused();
    await page.keyboard.up("Enter");
    await page.keyboard.press("Escape");

    await pickListed(page, warned);
    await expect(shown.getByRole("listitem").first()).toBeVisible();
    await accepting.dblclick();
    await expect(restoreChanges(page)).toBeVisible();
    // The dialog is another size by then, so the second click may land beside its buttons.
    await restoreChanges(page).dispatchEvent("click", { detail: 2 });
    await expect(restoreChanges(page)).toBeVisible();
  });

  test("a copy that is refused leads back to the page, without its restore", async ({ page }) => {
    const [key, copy] = await offered(page, (made) => (made.text = "{"));
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toContainText("This copy couldn't be restored. It is kept. On the start screen you can save it as a file.");
    await button(dialog(page), "OK").click();
    await expect(openFile(page)).toBeFocused();
    await expect(restoreChanges(page)).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(page).toHaveTitle(`${FILE} – restlos`);
    await expectKept(page, key, copy);
    await close(page);
    // Not again in this page.
    await expect(page.getByRole("button", { name: /^Save as file: “Plan”/ })).toBeVisible();
    await pick(page, await plan(page));
    await expect(title(page)).toHaveText("Muster-AG");
  });

  test("a copy with Errors shows its list, whose Cancel leads back to the page", async ({ page }) => {
    const [key, copy] = await offered(page, (made) => textWith(made, (file) => file.contract.rules.push({ id: "broken", nonsense: true })));
    await page.keyboard.press("Enter");
    await expect(button(dialog(page), "Cancel")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(openFile(page)).toBeFocused();
    await expect(restoreChanges(page)).toBeVisible();
    await expectFree(page, { [key]: copy });
    await restoreChanges(page).click();
    await button(dialog(page), "Restore without these parts").click();
    await expect(hintLive(page)).toHaveText(/^“Plan” restored without the broken parts\./);
    expect(await copies(page)).toEqual({ [key]: copy });
  });

  for (const way of ["Escape", "a close by the browser"]) {
    test(`${way} while the copy is read leads back to the page`, async ({ page }) => {
      const [key, copy] = await crashed(page);
      await slowWorker(page, { messageDelay: 1500 });
      await page.reload();
      await pick(page, await plan(page));
      await restoreChanges(page).click();
      await expect(dialog(page)).toContainText("Reading the copy…");
      await expect(button(dialog(page), "Cancel")).toBeFocused();
      if (way === "Escape") await page.keyboard.press("Escape");
      else await forceClose(page.locator("dialog[open]"));
      await expect(openFile(page)).toBeFocused();
      expect(await page.evaluate(() => document.querySelector("dialog[open]")?.matches(":modal"))).toBe(true);
      await expectFree(page, { [key]: copy });
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(title(page)).toHaveText("restlos");
    });
  }

  test("the file's worker dies while the page shows, and while the copy opens", async ({ page }) => {
    const [key, copy] = await crashed(page);
    await slowWorker(page, { messageDelay: 1500 });
    await page.addInitScript(() => {
      const all: Worker[] = [];
      Object.assign(window, { workers: all });
      const Original = window.Worker;
      window.Worker = class extends Original {
        constructor(url: string | URL) {
          super(url);
          all.push(this);
        }
      };
    });
    await page.reload();
    const kill = (): Promise<unknown> => page.evaluate(() => (window as unknown as { workers: Worker[] }).workers.at(-1)?.dispatchEvent(new Event("error")));
    const killFile = (): Promise<unknown> => page.evaluate(() => (window as unknown as { workers: Worker[] }).workers.at(-2)?.dispatchEvent(new Event("error")));
    await pick(page, await plan(page));
    await expect(restoreChanges(page)).toBeVisible();
    await kill();
    await expect(button(fileDialog(page), "OK")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await pick(page, await plan(page));
    const count = await page.evaluate(() => (window as unknown as { workers: Worker[] }).workers.length);
    await restoreChanges(page).click();
    await page.waitForFunction((before) => (window as unknown as { workers: Worker[] }).workers.length > before, count);
    await killFile();
    await expect(dialog(page)).toContainText("Reading the copy…");
    await page.keyboard.press("Escape");
    await expect(button(fileDialog(page), "OK")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expectFree(page, { [key]: copy });
  });

  test("two copies: the changes before the download, and the other one is named", async ({ page }) => {
    const [key, copy] = await crashed(page);
    await put(page, "later", { ...copy, revision: 3, fingerprint: "1:0000000000000001", downloaded: true, changed: false, name: "Later", time: copy.time + 60_000 });
    await put(page, "older", { ...copy, name: "Older", time: copy.time - 60_000 });
    await pick(page, await plan(page));
    await expect(fileDialog(page)).toContainText("Copy of: Plan");
    await expect(fileDialog(page)).toContainText("If you open the file, the copy is kept. You'll find more copies on the start screen.");
    await page.keyboard.press("Escape");
    await put(page, key, { ...copy, id: "99999999-2222-4333-8444-555555555555" });
    await pick(page, await plan(page));
    await expect(fileDialog(page)).toContainText("Copy of: Older");
    await expect(fileDialog(page)).toContainText("You'll find another copy on the start screen.");
  });

  test("a copy that went meanwhile: the page says so, and the file opens", async ({ page }) => {
    const [key, copy] = await offered(page);
    await put(page, key, { ...copy, time: copy.time + 1 });
    await page.keyboard.press("Enter");
    await expect(fileDialog(page)).toContainText("This copy has meanwhile been opened, changed or deleted in another tab.");
    await expect(openFile(page)).toBeFocused();
    await expect(openFile(page)).toHaveAccessibleDescription(/^This copy has meanwhile/);
    await expect(restoreChanges(page)).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("Muster-AG");
  });

  test("the copies of other tabs and of the plan on screen aren't offered; those with the file's text go with it", async ({ page, context }) => {
    await start(page);
    await open(page);
    await toggle(page, 14);
    await expect.poll(() => days(page)).toEqual([[14]]);
    const [key, copy] = await only(page);
    const second = await context.newPage();
    await start(second);
    const text = await plan(second);
    await put(second, "same", { ...copy, text });
    await pick(second, text);
    await expect(title(second)).toHaveText("Muster-AG");
    await expect(second.getByRole("dialog")).toHaveCount(0);
    await expect.poll(() => copies(second)).toEqual({ [key]: copy });
    // The same in the tab that shows it.
    const chooser = page.waitForEvent("filechooser");
    await button(page, "Open").click();
    await button(prompt(page), "Don't save").click();
    await (await chooser).setFiles(jsonFile(FILE, text));
    await expect(page).toHaveTitle(`${FILE} – restlos`);
    await expect.poll(() => copies(page)).toEqual({});
  });

  test("over an open plan with changes: Cancel keeps it and its copy, the file's acceptance lets them go", async ({ page }) => {
    const [key, copy] = await crashed(page);
    await pick(page, editedPlan(await plan(page), (file) => (file.id = "99999999-2222-4333-8444-555555555555")));
    await expect(title(page)).toHaveText("Muster-AG");
    await toggle(page, 16);
    await expect.poll(async () => Object.keys(await copies(page)).length).toBe(2);
    const stored = await copies(page);
    const text = await plan(page);
    const choose = async (): Promise<void> => {
      const chooser = page.waitForEvent("filechooser");
      await button(page, "Open").click();
      await button(prompt(page), "Don't save").click();
      await (await chooser).setFiles(jsonFile(FILE, text));
      await expect(restoreChanges(page)).toBeVisible();
    };
    await choose();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(button(page, "Open")).toBeFocused();
    await expect(cell(page, 16)).toHaveAttribute("aria-label", /leave full/);
    expect(await copies(page)).toEqual(stored);
    await button(page, "Open").click();
    await expect(prompt(page)).toBeVisible();
    await button(prompt(page), "Cancel").click();
    await choose();
    await restoreChanges(page).click();
    await expect(page).toHaveTitle("• Plan – restlos");
    await expect.poll(() => copies(page)).toEqual({ [key]: copy });
    await expectNoPageProblems(page);
  });

  test("a look-up that takes too long holds nothing up", async ({ page }) => {
    const [key, copy] = await crashed(page);
    await page.clock.install();
    const text = await plan(page);
    await page.evaluate(() => {
      // The copies are never read.
      IDBObjectStore.prototype.get = function (this: IDBObjectStore, key: IDBValidKey) {
        const request = IDBObjectStore.prototype.count.call(this, key);
        Object.defineProperty(request, "onsuccess", { set: () => undefined });
        return request;
      };
    });
    await pick(page, text);
    await expect(fileDialog(page)).toBeVisible();
    await page.clock.runFor(25_000);
    await expect(title(page)).toHaveText("Muster-AG");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(Object.keys(await copies(page))).toEqual([key]);
    expect((await copies(page))[key]).toEqual(copy);
  });

  test.describe("with axe", () => {
    test.use({ bypassCSP: true });
    test("the page has no violation", async ({ page }) => {
      await offered(page);
      expect(await axeViolations(page)).toEqual([]);
    });
  });

  for (const locale of ["de-DE", "en-GB"]) for (const [width, size] of [[375, 16], [320, 16], [375, 32], [320, 32]] as const) {
    test.describe(locale, () => {
      test.use({ locale });
      test(`at ${String(width)} px and ${String(size)} px text the page overflows nothing, by keyboard`, async ({ page }) => {
        await page.setViewportSize({ width, height: 667 });
        await page.addInitScript((px) => {
          document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = `${String(px)}px`));
        }, size);
        await start(page);
        const text = await plan(page);
        const copy = { id: ID, text: `${text} `, revision: 2, neverSaved: false, downloaded: true, changed: false, fingerprint: "1:0000000000000001", name: "x".repeat(90), time: new Date(2026, 10, 3).getTime() };
        await put(page, "a", copy);
        await put(page, "b", { ...copy, name: "B" });
        await pick(page, text, "Urlaub.urlaub.json");
        const shown = page.getByRole("dialog");
        await expect(shown.getByRole("button", { name: /^(Datei öffnen|Open file)$/ })).toBeFocused();
        // The title, and the title row that holds it, are issue 0088 (dialogs at 200 % text on a phone's width).
        const wide = await shown.locator(":not(h2, .title)").evaluateAll((elements) =>
          elements.filter((element) => {
            const box = element.getBoundingClientRect();
            const edge = element.closest("dialog")!.getBoundingClientRect();
            return box.left < edge.left || box.right > edge.right || (element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1);
          }).map((element) => element.outerHTML.slice(0, 80)),
        );
        expect(wide).toEqual([]);
        await page.keyboard.press("Tab");
        await page.keyboard.press("Enter");
        await expect(title(page)).toHaveText("Muster-AG");
      });
    });
  }

  test.describe("in German", () => {
    test.use({ locale: "de-DE" });
    test("the texts", async ({ page }) => {
      await start(page);
      const text = await plan(page);
      const copy = { id: ID, text: `${text} `, revision: 2, fingerprint: "1:0000000000000001", neverSaved: false, downloaded: false, changed: true, name: "Plan", time: new Date(2026, 10, 3, 12, 0).getTime() };
      await put(page, "a", copy);
      const shown = page.getByRole("dialog", { name: `${FILE} öffnen` });
      await pick(page, text);
      await expect(shown).toContainText("Zu diesem Plan gibt es eine Kopie mit Änderungen. Letzte Änderung: 3. November 2026, 12:00. Sie baut auf Revision 2 auf; in der Datei steht Revision 2.");
      await expect(shown).toContainText("Kopie von: Plan");
      await expect(shown).toContainText("Öffnest du die Datei, bleibt die Kopie erhalten.");
      await expect(button(shown, "Änderungen wiederherstellen")).toBeFocused();
      await page.keyboard.press("Escape");
      await put(page, "a", { ...copy, downloaded: true, changed: false });
      await pick(page, text);
      await expect(shown).toContainText("Von diesem Plan hast du Revision 2 heruntergeladen. restlos hat davon noch eine Kopie, Stand 3. November 2026, 12:00. In der Datei steht Revision 2.");
      await expect(shown).toContainText("Beide haben dieselbe Revision, aber verschiedenen Inhalt.");
      await expect(button(shown, "Datei öffnen")).toBeFocused();
      await expect(button(shown, "Kopie wiederherstellen")).toBeVisible();
    });
  });
});

test.describe("a double press", () => {
  const bookings = (page: Page): Promise<number> => page.locator('[data-day][aria-label*="leave full"]').count();
  const press = (page: Page, { x, y }: { x: number; y: number }, clickCount = 1): Promise<void> => page.mouse.click(x, y, { clickCount });
  const middle = async (locator: Locator): Promise<{ x: number; y: number }> => {
    await locator.scrollIntoViewIfNeeded();
    const box = (await locator.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  /** The day under the point, if any. */
  const dayAt = (page: Page, { x, y }: { x: number; y: number }): Promise<string | undefined> =>
    page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-day]")?.getAttribute("data-day") ?? undefined, { x, y });

  /**
   * The second press changes nothing, and neither does its focus; a later one there books the day under it.
   * A day must lie under the point at the second press, or the press could not reach the plan anyway.
   */
  async function expectHeld(page: Page, at: { x: number; y: number }): Promise<void> {
    await expect(title(page)).toBeFocused();
    const day = await dayAt(page, at);
    expect(day).toBeDefined();
    const before = await bookings(page);
    await press(page, at, 2);
    await page.waitForTimeout(300);
    expect(await bookings(page)).toBe(before);
    await expect(title(page)).toBeFocused();
    await passEventTime(page, 501);
    // The same day, by a press that counts.
    expect(await dayAt(page, at)).toBe(day);
    await press(page, at);
    await expect(page.locator(`[data-day="${day!}"]`)).toBeFocused();
  }

  test.beforeEach(async ({ page }) => {
    await stopEventTime(page);
    await patientLookUps(page);
  });

  test("on a row's Restore at 375 px doesn't reach the plan", async ({ page }) => {
    await crashed(page);
    await page.setViewportSize({ width: 375, height: 667 });
    const at = await middle(restoreButtons(page));
    await press(page, at);
    await expect(title(page)).toHaveText("Muster-AG");
    await expectHeld(page, at);
    await expectNoPageProblems(page);
  });

  test("on Open file of the page for a copy doesn't reach the plan", async ({ page }) => {
    // Wide enough for the wide toolbar to keep one row, so that a day of the plan lies under the button.
    await page.setViewportSize({ width: 1600, height: 800 });
    await crashed(page);
    await openThroughInput(page, jsonFile("Urlaub.rev2.urlaub.json", await plan(page)));
    const at = await middle(button(page.getByRole("dialog"), "Open file"));
    await press(page, at);
    await expect(title(page)).toHaveText("Muster-AG");
    await expectHeld(page, at);
    await expect(page).toHaveTitle(/Urlaub\.rev2\.urlaub\.json – restlos$/);
    await expectNoPageProblems(page);
  });

  test("on View example doesn't reach it; a press elsewhere counts at once", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openApp(page);
    const example = button(page, "View example");
    const at = await middle(example);
    await press(page, at);
    await expect(title(page)).not.toHaveText("restlos");
    await expectHeld(page, at);

    await page.reload();
    page.removeAllListeners("dialog");
    await expect(title(page)).toHaveText("restlos");
    const again = await middle(example);
    await press(page, again);
    await expect(title(page)).not.toHaveText("restlos");
    const free = page.locator(`[data-day="${String(dayFromYmd(2027, 1, 14))}"]`);
    const there = await middle(free);
    expect(Math.hypot(there.x - again.x, there.y - again.y)).toBeGreaterThan(16);
    await press(page, there);
    await expect(free).toHaveAttribute("aria-label", /leave full/);
    // A double click on a day is two clicks, as before.
    await press(page, there, 2);
    await expect(free).not.toHaveAttribute("aria-label", /leave full/);
  });

  test("on a button of the open dialog doesn't reach the next step's", async ({ page }) => {
    const [key, copy] = await edited(page, (copy) => textWith(copy, (file) => file.contract.rules.push({ id: "broken", nonsense: true })));
    await openThroughInput(page, jsonFile("Urlaub.rev2.urlaub.json", await plan(page)));
    const restoring = button(page.getByRole("dialog"), "Restore changes");
    await expect(restoring).toBeVisible();
    // The last button of each step is at the same place.
    await page.evaluate(() => {
      const place = (): void => {
        const last = document.querySelector<HTMLElement>("dialog[open] .actions button:last-child");
        if (last?.style.position !== "fixed") last?.style.setProperty("position", "fixed");
        last?.style.setProperty("inset", "auto");
        last?.style.setProperty("left", "600px");
        last?.style.setProperty("top", "20px");
      };
      place();
      new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
    });
    const at = { x: 620, y: 35 };
    await press(page, at);
    const without = button(dialog(page), "Restore without these parts");
    await expect(without).toBeVisible();
    await expect.poll(() => page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("button")?.textContent.trim(), at)).toBe("Restore without these parts");
    await press(page, at, 2);
    await page.waitForTimeout(300);
    await expect(without).toBeVisible();
    await passEventTime(page, 501);
    await press(page, at);
    await expect(title(page)).toHaveText("Muster-AG");
    expect((await copies(page))[key]).toEqual(copy);
  });

  const discardButton = (page: Page): Locator => page.getByRole("button", { name: /^Discard…: “/ });
  const offBox = (page: Page): Locator => page.getByRole("checkbox", { name: "Don't keep recovery copies anymore (you can change this in the settings)" });
  const textAt = (page: Page, { x, y }: { x: number; y: number }): Promise<string | undefined> =>
    page.evaluate(([left, top]) => document.elementFromPoint(left!, top!)?.closest("button")?.textContent.trim(), [x, y]);

  /** The element's middle is at `at`, wherever the page scrolls. */
  async function place(locator: Locator, at: { x: number; y: number }): Promise<void> {
    await locator.evaluate((element: HTMLElement, { x, y }) => {
      element.style.cssText += "position: fixed; margin: 0; inset: auto; transform: translate(-50%, -50%)";
      element.style.left = `${String(x)}px`;
      element.style.top = `${String(y)}px`;
    }, at);
  }

  /**
   * Presses `opener`, which lies where `confirm` of its question comes up, twice: the second press does nothing. One
   * elsewhere, on Cancel, counts at once, and a later one on `confirm` too.
   */
  async function expectAsked(page: Page, opener: () => Promise<Locator>, question: Locator, confirm: string): Promise<void> {
    await (await opener()).click();
    const at = await middle(button(question, confirm));
    await button(question, "Cancel").click();
    await expect(question).toHaveCount(0);
    await passEventTime(page, 501);

    const placed = await opener();
    await place(placed, at);
    await press(page, at);
    await expect.poll(() => textAt(page, at)).toBe(confirm);
    await press(page, at, 2);
    await page.waitForTimeout(300);
    await expect(question).toBeVisible();
    await button(question, "Cancel").click();
    await expect(question).toHaveCount(0);

    await passEventTime(page, 501);
    await place(await opener(), at);
    await press(page, at);
    await expect.poll(() => textAt(page, at)).toBe(confirm);
    await passEventTime(page, 501);
    await press(page, at);
    await expect(question).toHaveCount(0);
  }

  for (const width of [320, 1280]) {
    test(`on a row's Discard at ${String(width)} px doesn't discard the copy`, async ({ page }) => {
      await crashed(page);
      await page.setViewportSize({ width, height: 667 });
      const question = page.getByRole("dialog", { name: /^Discard / });
      await expectAsked(page, () => Promise.resolve(discardButton(page)), question, "Discard");
      await expect.poll(() => copies(page)).toEqual({});
      await expectNoPageProblems(page);
    });
  }

  test("on the start screen's checkbox doesn't delete the copies", async ({ page }) => {
    await crashed(page);
    const question = page.getByRole("dialog", { name: "Delete recovery copies?" });
    await expectAsked(page, () => Promise.resolve(offBox(page)), question, "Delete and turn off");
    await expect.poll(() => copies(page)).toEqual({});
    await expectNoPageProblems(page);
  });

  test("on the settings' checkbox doesn't delete the copies", async ({ page }) => {
    await crashed(page);
    await button(page, "Settings…").click();
    const settings = page.locator("#settings");
    const box = settings.getByRole("checkbox", { name: "Keep recovery copies" });
    const confirm = button(settings, "Delete and turn off");
    await passEventTime(page, 501);
    await box.click();
    await expect(confirm).toBeVisible();
    const at = await middle(confirm);
    await button(settings, "Cancel").click();
    await passEventTime(page, 501);
    await place(box, at);
    await press(page, at);
    await expect.poll(() => textAt(page, at)).toBe("Delete and turn off");
    await press(page, at, 2);
    await page.waitForTimeout(300);
    await expect(confirm).toBeVisible();
    expect(Object.keys(await copies(page))).toHaveLength(1);
    await passEventTime(page, 501);
    await press(page, at);
    await expect.poll(() => copies(page)).toEqual({});
    await expectNoPageProblems(page);
  });

  test("on Close doesn't reach the prompt", async ({ page }) => {
    await start(page);
    await open(page);
    await toggle(page, 14);
    const closing = async (): Promise<Locator> => {
      await button(page, "File").click();
      return button(page.getByRole("dialog", { name: "File commands" }), "Close file");
    };
    await expectAsked(page, closing, prompt(page), "Don't save");
    await expect(title(page)).toHaveText("restlos");
    await expectNoPageProblems(page);
  });

  test("that is a right click opens no day", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openApp(page);
    const at = await middle(button(page, "View example"));
    await press(page, at);
    await expect(title(page)).not.toHaveText("restlos");
    await page.mouse.click(at.x, at.y, { button: "right" });
    await page.waitForTimeout(300);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // Nothing of it waits for the next release.
    await passEventTime(page, 501);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(300);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await passEventTime(page, 501);
    await page.mouse.click(at.x, at.y, { button: "right" });
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await expectNoPageProblems(page);
  });

  test("inside a dialog is two presses, also right after it opened", async ({ page }) => {
    await start(page);
    await button(page, "Settings…").click();
    const settings = page.locator("#settings");
    const weeks = settings.getByRole("checkbox", { name: "Calendar weeks" });
    await expect(weeks).toBeChecked();
    const box = await middle(weeks);
    await press(page, box);
    await expect(weeks).not.toBeChecked();
    await press(page, box);
    await expect(weeks).toBeChecked();
    await weeks.dblclick();
    await expect(weeks).toBeChecked();
    const time = settings.locator('input[type="time"]').first();
    await time.dblclick();
    await expect(time).toBeFocused();
    await time.fill("07:30");
    await expect(time).toHaveValue("07:30");
    await button(settings, "Close").click();
    await expect(settings).toBeHidden();

    await passEventTime(page, 501);
    await button(page, "New plan").click();
    const setup = page.getByRole("dialog", { name: "New plan" });
    await setup.getByRole("button", { name: "Empty plan" }).click();
    const select = setup.getByRole("combobox").first();
    await select.dblclick();
    await expect(select).toBeFocused();
    await setup.getByRole("combobox").nth(1).selectOption({ index: 1 });
    await expect(setup).toBeVisible();
    await expectNoPageProblems(page);
  });
});

test("a first look at the copies that fails doesn't keep the app from starting", async ({ page }) => {
  await page.addInitScript(() => {
    // The console's own text of an error is another one in each browser.
    console.error = (...args: unknown[]) => (window.__logged = [...(window.__logged ?? []), ...args.map(String)]);
    const active = Object.getOwnPropertyDescriptor(Document.prototype, "activeElement")!;
    let first = true;
    Object.defineProperty(Document.prototype, "activeElement", {
      configurable: true,
      get(this: Document) {
        if (!first) return active.get!.call(this) as unknown;
        first = false;
        throw new Error("The first look fails.");
      },
    });
  });
  await openApp(page);
  await expect(title(page)).toHaveText("restlos");
  expect(await page.evaluate(() => window.__logged)).toEqual(["Error: The first look fails."]);
  await expectNoPageProblems(page);
});
