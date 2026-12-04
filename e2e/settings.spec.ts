// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The settings this device remembers (docs/dev/en/reference/files.md, "What is stored where"), in the real IndexedDB:
// each one survives a reload, they are in place with the first content, two pages of the app, invalid and newer
// records, a slow read, and the app without the storage.
import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { APP_URL, expectNoPageProblems, jsonFile, openApp, openExampleFromStart } from "./helpers.ts";

test.use({ locale: "en-US", colorScheme: "light", viewport: { width: 1280, height: 800 } });

const button = (page: Page, name: string): Locator => page.getByRole("button", { name, exact: true });
const checkbox = (page: Page, name: string): Locator => page.getByRole("checkbox", { name, exact: true });
const html = (page: Page): Locator => page.locator("html");
const startHeading = (page: Page): Locator => page.getByRole("heading", { level: 1, name: "restlos", exact: true });

/** The wait for the storage at start, in milliseconds (src/ui/main.ts). */
const LIMIT_MS = 300;

/** Lets a page wait for its storage as long as the read takes, so a slow computer can't end the wait first. */
async function waitForRead(page: Page): Promise<void> {
  await page.addInitScript((limit: number) => {
    const original = window.setTimeout.bind(window);
    window.setTimeout = ((run: () => void, ms?: number) => original(run, ms === limit ? 60_000 : ms)) as typeof window.setTimeout;
  }, LIMIT_MS);
}

/** The records of the settings, by key, read from the page's database. */
async function records(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("urlaubsplaner");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(request.error?.message));
    });
    const found: Record<string, unknown> = {};
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("settings", "readonly");
      transaction.objectStore("settings").openCursor().onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (cursor === null) return;
        found[cursor.key as string] = cursor.value;
        cursor.continue();
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error(transaction.error?.message));
    });
    db.close();
    return found;
  });
}

/** Waits until the value of the setting `name` is `value` in the database. */
async function expectStored(page: Page, name: string, value: unknown): Promise<void> {
  await expect.poll(async () => (await records(page))[name]).toMatchObject({ app: expect.any(String), schema: 1, value });
}

/** Writes records as they are, past the app. */
async function writeRecords(page: Page, entries: Record<string, unknown>): Promise<void> {
  await page.evaluate(async (values) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("urlaubsplaner");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(request.error?.message));
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("settings", "readwrite");
      for (const [key, value] of Object.entries(values)) transaction.objectStore("settings").put(value, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error(transaction.error?.message));
    });
    db.close();
  }, entries);
}

const envelope = (value: unknown): unknown => ({ app: "0.0.0", schema: 1, value });

/** The example opens and the mode switch works: what the app does with and without its storage. */
async function expectAppWorks(page: Page): Promise<void> {
  await openExampleFromStart(page);
  await button(page, "Dark").click();
  await expect(html(page)).toHaveCSS("color-scheme", "dark");
  await button(page, "Columns").click();
  await expect(button(page, "Columns")).toHaveAttribute("aria-pressed", "true");
  await expectNoPageProblems(page);
}

const sourcesDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Calendar sources" });

/** Opens the example and the iCal import page with a meaning that has the half-day times. */
async function openIcs(page: Page): Promise<void> {
  const dialog = sourcesDialog(page);
  await openExampleFromStart(page);
  await button(page, "Plan").click();
  await page.getByRole("dialog", { name: "Plan commands" }).getByRole("button", { name: "Calendar sources…" }).click();
  const chooser = page.waitForEvent("filechooser");
  await dialog.getByRole("button", { name: /iCal/ }).click();
  await (await chooser).setFiles("e2e/fixtures/outlook.ics");
  // The first type with an extent.
  await dialog.getByRole("radio", { name: /^Time off needed/ }).check();
}

test("opening the example stores nothing", async ({ page }) => {
  await openApp(page);
  await openExampleFromStart(page);
  expect(await records(page)).toEqual({});
  await expectNoPageProblems(page);
});

test("mode, view, calendar weeks, alignment and language survive a reload", async ({ page }) => {
  await waitForRead(page);
  await openApp(page);
  await openExampleFromStart(page);
  await button(page, "Dark").click();
  await button(page, "Columns").click();
  await checkbox(page, "Align by weekday").check();
  await checkbox(page, "Calendar weeks").uncheck();
  await button(page, "DE").click();
  await expectStored(page, "mode", "dark");
  await expectStored(page, "view", "columns");
  await expectStored(page, "align", true);
  await expectStored(page, "weeks", false);
  await expectStored(page, "language", "de");
  expect(Object.keys(await records(page)).sort()).toEqual(["align", "language", "mode", "view", "weeks"]);

  await page.reload();
  await expect(html(page)).toHaveAttribute("lang", "de");
  await expect(html(page)).toHaveCSS("color-scheme", "dark");
  await openExampleFromStart(page);
  await expect(button(page, "Dunkel")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "Spalten")).toHaveAttribute("aria-pressed", "true");
  await expect(checkbox(page, "Nach Wochentag ausrichten")).toBeChecked();
  await expect(checkbox(page, "Kalenderwochen")).not.toBeChecked();
  await expectNoPageProblems(page);
});

test("the view keys store what they change", async ({ page }) => {
  await openApp(page);
  await openExampleFromStart(page);
  await page.keyboard.press("v");
  await expectStored(page, "view", "columns");
  await page.keyboard.press("w");
  await expectStored(page, "align", true);
  await page.keyboard.press("k");
  await expectStored(page, "weeks", false);
  await expectNoPageProblems(page);
});

test("with the single-letter shortcuts off, V, W and K do nothing and the other keys work", async ({ page }) => {
  await waitForRead(page);
  await openApp(page);
  // In the columns, where W would work.
  const stored = { view: envelope("columns"), shortcuts: envelope(false) };
  await writeRecords(page, stored);
  await page.reload();
  await openExampleFromStart(page);
  const day = page.locator(`[data-day="${String(dayFromYmd(2027, 6, 15))}"]`);
  await expect(day).toHaveAttribute("aria-label", /no leave/);
  await day.focus();
  for (const key of ["v", "w", "k"]) await page.keyboard.press(key);
  await page.keyboard.press("Space");
  await expect(day).toHaveAttribute("aria-label", /leave full/);
  await page.keyboard.press("Control+z");
  await expect(day).toHaveAttribute("aria-label", /no leave/);
  await page.keyboard.press("h");
  await expect(day).toHaveAttribute("aria-label", /leave half/);
  await expect(button(page, "Columns")).toHaveAttribute("aria-pressed", "true");
  await expect(checkbox(page, "Align by weekday")).not.toBeChecked();
  await expect(checkbox(page, "Calendar weeks")).toBeChecked();
  expect(await records(page)).toEqual(stored);
  await expectNoPageProblems(page);
});

test("the half-day times survive a reload", async ({ page }) => {
  const dialog = sourcesDialog(page);
  await waitForRead(page);
  await openApp(page);
  await openIcs(page);
  await expect(dialog.getByRole("group", { name: "Half-day times" })).toHaveAccessibleDescription(
    "Full day: 08:00–16:30 Events with a time are suggested as a full or half day by these. The app remembers the times on this device.",
  );
  // Out of order: stored only once all four are valid.
  await dialog.getByLabel("Morning to", { exact: true }).fill("13:00");
  await expect(dialog.getByLabel("Morning to", { exact: true })).toHaveAttribute("aria-invalid", "true");
  expect(await records(page)).toEqual({});
  await dialog.getByLabel("Afternoon from", { exact: true }).fill("13:15");
  await expectStored(page, "halves", { morning: { from: 480, to: 780 }, afternoon: { from: 795, to: 990 } });

  await page.reload();
  await openIcs(page);
  await expect(dialog.getByLabel("Morning to", { exact: true })).toHaveValue("13:00");
  await expect(dialog.getByLabel("Afternoon from", { exact: true })).toHaveValue("13:15");
  await expectNoPageProblems(page);
});

test("the stored language and mode are in place with the first content", async ({ page }) => {
  await waitForRead(page);
  await openApp(page);
  await writeRecords(page, { language: envelope("de"), mode: envelope("dark") });
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector("#app > *") === null) return;
      observer.disconnect();
      Object.assign(window, { firstContent: { lang: document.documentElement.lang, scheme: getComputedStyle(document.documentElement).colorScheme } });
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  await expect(startHeading(page)).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { firstContent: unknown }).firstContent)).toEqual({ lang: "de", scheme: "dark" });
  await expect(button(page, "Neuer Plan")).toBeVisible();
  await expectNoPageProblems(page);
});

test.describe("two pages", () => {
  async function openBoth(page: Page, context: BrowserContext): Promise<Page> {
    const other = await context.newPage();
    for (const opened of [page, other]) {
      await waitForRead(opened);
      await openApp(opened);
      await openExampleFromStart(opened);
    }
    return other;
  }

  test("the other one takes over the mode and the language at once, and not the view", async ({ page, context, browserName }) => {
    test.skip(browserName === "webkit", "WebKit's BroadcastChannel delivers nothing on file:, not even within one page (2026-11-23).");
    const other = await openBoth(page, context);
    await button(page, "Columns").click();
    await button(page, "Dark").click();
    await expect(html(other)).toHaveCSS("color-scheme", "dark");
    // The messages arrive in order, so the one for the view is there too.
    await expect(button(other, "Tiles")).toHaveAttribute("aria-pressed", "true");
    await button(page, "DE").click();
    await expect(html(other)).toHaveAttribute("lang", "de");
    for (const opened of [page, other]) await expectNoPageProblems(opened);
  });

  test("the changes of both at the same moment are there after a reload", async ({ page, context }) => {
    const other = await openBoth(page, context);
    await Promise.all([button(page, "Columns").click(), checkbox(other, "Calendar weeks").uncheck()]);
    await Promise.all([button(page, "Dark").click(), checkbox(other, "Calendar weeks").check()]);
    await Promise.all([button(page, "Auto").click(), checkbox(other, "Calendar weeks").uncheck()]);
    await button(page, "Dark").click();
    await expectStored(page, "view", "columns");
    await expectStored(page, "mode", "dark");
    await expectStored(page, "weeks", false);
    for (const reloaded of [page, other]) {
      await reloaded.reload();
      await openExampleFromStart(reloaded);
      await expect(button(reloaded, "Columns")).toHaveAttribute("aria-pressed", "true");
      await expect(button(reloaded, "Dark")).toHaveAttribute("aria-pressed", "true");
      await expect(checkbox(reloaded, "Calendar weeks")).not.toBeChecked();
      await expectNoPageProblems(reloaded);
    }
  });
});

test("an invalid and a newer record give the default, and the newer one stays", async ({ page }) => {
  await waitForRead(page);
  await openApp(page);
  const newer = { app: "9.0.0", schema: 2, value: "columns" };
  await writeRecords(page, { mode: envelope("blue"), view: newer, weeks: envelope(false) });
  await page.reload();
  await openExampleFromStart(page);
  await expect(html(page)).toHaveCSS("color-scheme", "light dark");
  await expect(button(page, "Tiles")).toHaveAttribute("aria-pressed", "true");
  await expect(checkbox(page, "Calendar weeks")).not.toBeChecked();
  await button(page, "Columns").click();
  await button(page, "Tiles").click();
  // The invalid record is replaced, and its write comes after those of the view.
  await button(page, "Dark").click();
  await expectStored(page, "mode", "dark");
  expect((await records(page)).view).toEqual(newer);
  await expectNoPageProblems(page);
});

test.describe("a read that takes longer than the wait", () => {
  /** Stores a mode, then holds the settings in `holder` until `release`, so that `page`'s read waits. */
  async function hold(holder: Page): Promise<() => Promise<void>> {
    await openApp(holder);
    await writeRecords(holder, { mode: envelope("dark") });
    await holder.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const request = indexedDB.open("urlaubsplaner");
          request.onsuccess = () => {
            const store = request.result.transaction("settings", "readwrite").objectStore("settings");
            const keep = (): void => {
              resolve();
              if (!(window as unknown as { released?: boolean }).released) store.get("mode").onsuccess = keep;
            };
            keep();
          };
        }),
    );
    return () => holder.evaluate(() => void Object.assign(window, { released: true }));
  }

  test("sets the stored values while the user has done nothing", async ({ page, context }) => {
    const release = await hold(await context.newPage());
    await openApp(page);
    await expect(startHeading(page)).toBeVisible();
    await expect(html(page)).toHaveCSS("color-scheme", "light dark");
    await release();
    await expect(html(page)).toHaveCSS("color-scheme", "dark");
    await expectNoPageProblems(page);
  });

  for (const input of ["key", "pointer", "click", "drop"] as const) {
    test(`changes nothing on screen after the first ${input}`, async ({ page, context }) => {
      const release = await hold(await context.newPage());
      await openApp(page);
      await expect(startHeading(page)).toBeVisible();
      if (input === "key") await page.keyboard.press("x");
      else if (input === "pointer") await page.mouse.click(5, 5);
      // Assistive technology clicks without a pointer, and a drop from outside the page brings none either.
      else if (input === "click") await button(page, "EN").evaluate((element: HTMLElement) => element.click());
      else await page.evaluate(() => document.body.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() })));
      await release();
      // The page writes after its read, so its write shows that the read has ended.
      await button(page, "EN").evaluate((element: HTMLElement) => element.click());
      await expectStored(page, "language", "en");
      await expect(html(page)).toHaveCSS("color-scheme", "light dark");
      await expectNoPageProblems(page);
    });
  }
});

test("an import with a field that can't be written leaves every field as it was stored", async ({ page }) => {
  const before = { mode: envelope("light"), view: envelope("columns"), align: envelope(false) };
  await waitForRead(page);
  await openApp(page);
  await writeRecords(page, before);
  await page.reload();
  await expect(startHeading(page)).toBeVisible();
  await page.evaluate(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value: unknown, key?: IDBValidKey) {
      if (key === "weeks") {
        document.documentElement.dataset.refused = "";
        throw new DOMException("", "QuotaExceededError");
      }
      return original.call(this, value, key);
    };
  });
  await button(page, "Settings…").click();
  const dialog = page.locator("dialog#settings");
  const chooser = page.waitForEvent("filechooser");
  await dialog.getByRole("button", { name: "Import…", exact: true }).click();
  const settings = { mode: "dark", view: "tiles", weeks: false, align: true };
  await (await chooser).setFiles(jsonFile("restlos.einstellungen.json", JSON.stringify({ schema: "restlos/1", kind: "settings", settings })));
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(html(page)).toHaveAttribute("data-refused");
  // The page goes on with the import's values, and says that they last until a reload.
  await expect(html(page)).toHaveCSS("color-scheme", "dark");
  await expect(dialog.locator("[aria-live=polite]")).toHaveText(/Settings last until you reload\.$/);
  expect(await records(page)).toEqual(before);
  await expectNoPageProblems(page);
});

test.describe("without the storage", () => {
  /** Ways in which a browser refuses IndexedDB, each put in place before the app starts. */
  const REFUSALS: Readonly<Record<string, () => void>> = {
    "indexedDB is missing": () => void Object.defineProperty(window, "indexedDB", { configurable: true, value: undefined }),
    "reading indexedDB throws": () =>
      void Object.defineProperty(window, "indexedDB", {
        configurable: true,
        get: () => {
          throw new DOMException("", "SecurityError");
        },
      }),
    "open throws": () => {
      IDBFactory.prototype.open = () => {
        throw new DOMException("", "SecurityError");
      };
    },
    "open never answers": () => {
      IDBFactory.prototype.open = () => new EventTarget() as IDBOpenDBRequest;
    },
    "open is blocked": () => {
      IDBFactory.prototype.open = () => {
        const request = new EventTarget() as IDBOpenDBRequest;
        setTimeout(() => void request.onblocked?.(new Event("blocked") as IDBVersionChangeEvent), 0);
        return request;
      };
    },
    "BroadcastChannel throws": () => {
      window.BroadcastChannel = class {
        constructor() {
          throw new DOMException("", "SecurityError");
        }
      } as unknown as typeof BroadcastChannel;
    },
    "posting a message throws": () => {
      BroadcastChannel.prototype.postMessage = () => {
        throw new DOMException("", "InvalidStateError");
      };
    },
  };
  for (const [name, refuse] of Object.entries(REFUSALS)) {
    test(`${name}: the app starts and works`, async ({ page }) => {
      await page.addInitScript(refuse);
      await openApp(page);
      await expectAppWorks(page);
    });
  }

  const REMEMBERS_HERE = "Full day: 08:00–16:30 Events with a time are suggested as a full or half day by these. The app remembers the times on this device.";
  const REMEMBERS_UNTIL_RELOAD =
    "Full day: 08:00–16:30 Events with a time are suggested as a full or half day by these. The app remembers the times until you reload the page.";

  test("the half-day times' hint says that they last until a reload, and they do", async ({ page }) => {
    await page.addInitScript(() => void Object.defineProperty(window, "indexedDB", { configurable: true, value: undefined }));
    await openApp(page);
    await openIcs(page);
    const dialog = sourcesDialog(page);
    await expect(dialog.getByRole("group", { name: "Half-day times" })).toHaveAccessibleDescription(REMEMBERS_UNTIL_RELOAD);
    await dialog.getByLabel("Morning to", { exact: true }).fill("11:00");
    await expect(dialog.getByRole("button", { name: "Default times" })).toBeVisible();
    // Behind the modal dialog, so without a pointer.
    await page.evaluate(() => {
      [...document.querySelectorAll("button")].find((element) => element.textContent.trim() === "DE")?.click();
    });
    await expect(page.getByRole("group", { name: "Halbtagszeiten" })).toHaveAccessibleDescription(
      "Ganzer Tag: 08:00–16:30 Termine mit Uhrzeit werden danach als ganzer oder halber Tag vorgeschlagen. Die App merkt sich die Zeiten, bis du die Seite neu lädst.",
    );
    await expectNoPageProblems(page);

    await page.reload();
    await openIcs(page);
    await expect(dialog.getByLabel("Morning to", { exact: true })).toHaveValue("12:00");
    await expectNoPageProblems(page);
  });

  test("the half-day times' hint changes when their write fails", async ({ page }) => {
    await page.addInitScript(() => {
      IDBObjectStore.prototype.put = () => {
        throw new DOMException("", "QuotaExceededError");
      };
    });
    await openApp(page);
    await openIcs(page);
    const dialog = sourcesDialog(page);
    const group = dialog.getByRole("group", { name: "Half-day times" });
    await expect(group).toHaveAccessibleDescription(REMEMBERS_HERE);
    await dialog.getByLabel("Morning to", { exact: true }).fill("11:00");
    await expect(group).toHaveAccessibleDescription(REMEMBERS_UNTIL_RELOAD);
    await expect(dialog.getByLabel("Morning to", { exact: true })).toHaveValue("11:00");
    await expectNoPageProblems(page);
  });

  test("the half-day times' hint stays while the storage hasn't answered", async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => new EventTarget() as IDBOpenDBRequest;
    });
    await openApp(page);
    await openIcs(page);
    await expect(sourcesDialog(page).getByRole("group", { name: "Half-day times" })).toHaveAccessibleDescription(REMEMBERS_HERE);
    await expectNoPageProblems(page);
  });

  test("an open that never answers keeps the page empty until the limit and no longer", async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => new EventTarget() as IDBOpenDBRequest;
    });
    await page.clock.install({ time: new Date("2026-11-23T12:00:00") });
    await page.clock.pauseAt(new Date("2026-11-23T12:00:01"));
    await page.goto(APP_URL);
    await page.clock.runFor(LIMIT_MS - 1);
    await expect(page.locator("#app > *")).toHaveCount(0);
    await page.clock.runFor(1);
    await expect(startHeading(page)).toBeVisible();
  });

  test("a newer database: the app starts and works, and leaves it as it is", async ({ page }) => {
    await page.addInitScript(() => void indexedDB.open("urlaubsplaner", 99));
    await openApp(page);
    await expectAppWorks(page);
    const found = await page.evaluate(
      () =>
        new Promise<unknown>((resolve) => {
          const request = indexedDB.open("urlaubsplaner");
          request.onsuccess = () => resolve([request.result.version, [...request.result.objectStoreNames]]);
        }),
    );
    expect(found).toEqual([99, []]);
  });

  test("another page upgrades the database: it isn't blocked, and the first page goes on without the storage", async ({ page, context }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await button(page, "Dark").click();
    await expectStored(page, "mode", "dark");
    const other = await context.newPage();
    await openApp(other);
    await other.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const request = indexedDB.open("urlaubsplaner", 2);
          request.onblocked = () => reject(new Error("blocked"));
          request.onerror = () => reject(new Error(request.error?.message));
          request.onsuccess = () => {
            request.result.close();
            resolve();
          };
        }),
    );
    await button(page, "Light").click();
    await expect(html(page)).toHaveCSS("color-scheme", "light");
    await button(page, "Columns").click();
    await expect(button(page, "Columns")).toHaveAttribute("aria-pressed", "true");
    expect((await records(page)).mode).toMatchObject({ value: "dark" });
    await expectNoPageProblems(page);
    await expectNoPageProblems(other);
  });
});
