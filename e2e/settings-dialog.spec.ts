// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The settings dialog (docs/dev/en/reference/settings.md): its three entries and the focus it gives back, its controls
// and what they store, the half-day times, the single-key shortcuts, the export and the import of a settings file,
// turning the recovery copies off, the app without the storage, and the narrow widths. That the stored values are in place after a reload is settings.spec.ts.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { afterDoublePress, axeViolations, expectNoPageProblems, forceClose, jsonFile, openApp, openExampleFromStart, recordDownloadTypes, recordTexts, recorded } from "./helpers.ts";

test.use({ locale: "en-US", colorScheme: "light", viewport: { width: 1280, height: 800 } });

const dialog = (page: Page): Locator => page.locator("dialog#settings");
const title = (page: Page): Locator => dialog(page).getByRole("heading", { level: 2 });
const live = (page: Page): Locator => dialog(page).locator("[aria-live=polite]");
const button = (within: Page | Locator, name: string): Locator => within.getByRole("button", { name, exact: true });
const box = (within: Page | Locator, name: string): Locator => within.getByRole("checkbox", { name, exact: true });
const html = (page: Page): Locator => page.locator("html");
const heading = (page: Page): Locator => page.locator("h1");
const field = (page: Page, name: string): Locator => dialog(page).getByLabel(name, { exact: true });
const recovery = (page: Page): Locator => dialog(page).getByRole("group", { name: /^(Recovery|Wiederherstellung)$/ });
const copiesBox = (page: Page): Locator => dialog(page).getByRole("checkbox", { name: /^(Keep recovery copies|Wiederherstellungskopien behalten)$/ });
const halves = (page: Page): Locator => dialog(page).getByRole("group", { name: "Half-day times", exact: true });

/** The wait for the storage at start, in milliseconds (src/ui/main.ts). */
const LIMIT_MS = 300;

/** Lets a page wait for its storage as long as the read takes, so a slow computer can't end the wait first. */
async function waitForRead(page: Page): Promise<void> {
  await page.addInitScript((limit: number) => {
    const original = window.setTimeout.bind(window);
    window.setTimeout = ((run: () => void, ms?: number) => original(run, ms === limit ? 60_000 : ms)) as typeof window.setTimeout;
  }, LIMIT_MS);
}

/** The values of the stored settings, by key. */
async function stored(page: Page): Promise<Record<string, unknown>> {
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
        found[cursor.key as string] = (cursor.value as { value: unknown }).value;
        cursor.continue();
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error(transaction.error?.message));
    });
    db.close();
    return found;
  });
}

const expectStored = (page: Page, values: Record<string, unknown>): Promise<void> => expect.poll(() => stored(page)).toEqual(values);

/** Puts a record as it is. */
async function putRecord(page: Page, store: "settings" | "recovery", key: string, record: unknown): Promise<void> {
  await page.evaluate(
    ([name, id, value]) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("urlaubsplaner");
        request.onerror = () => reject(new Error(request.error?.message));
        request.onsuccess = () => {
          const transaction = request.result.transaction(name, "readwrite");
          transaction.objectStore(name).put(value, id);
          transaction.onabort = () => reject(new Error(transaction.error?.message));
          transaction.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
    [store, key, record] as const,
  );
}

/** Another version's upgrade of the database, which takes it from the other pages. */
async function loseStorage(page: Page): Promise<void> {
  await page.evaluate(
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
}

/** The app's storage doesn't answer until `letGo` of the page. */
async function holdOpen(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const original = IDBFactory.prototype.open;
    let first = true;
    IDBFactory.prototype.open = function (this: IDBFactory, ...args: Parameters<typeof original>) {
      const request = original.apply(this, args);
      if (!first) return request;
      first = false;
      let answer: (() => void) | undefined;
      let free = false;
      const on = { success: null as ((event: Event) => unknown) | null };
      Object.defineProperty(request, "onsuccess", { set: (run: (event: Event) => unknown) => (on.success = run), get: () => on.success });
      request.addEventListener("success", (event) => {
        answer = () => on.success?.call(request, event);
        if (free) answer();
      });
      Object.assign(window, {
        letGo: () => {
          free = true;
          answer?.();
        },
      });
      return request;
    };
  });
}

/** Every element that describes or names a part of the dialog, or the dialog, is there. */
async function expectIds(page: Page): Promise<void> {
  const missing = await dialog(page).evaluate((element) =>
    [element, ...element.querySelectorAll("[aria-describedby], [aria-labelledby]")].flatMap((one) =>
      ["aria-describedby", "aria-labelledby"]
        .flatMap((name) => (one.getAttribute(name) ?? "").split(" "))
        .filter((id) => id !== "" && document.getElementById(id) === null),
    ),
  );
  expect(missing).toEqual([]);
}

/** A switch of the recovery copies that a newer version wrote, and what the box says of it. */
const NEWER_SWITCH = { schema: 99, value: { on: true } };
const NEWER_TEXT = "A newer version of restlos stored this setting. This version keeps no copies.";

/** After "more copies", a press counts again. */
const SOON_MS = 1100;

/** Opens the dialog from the start screen. */
async function openFromStart(page: Page, name = "Settings…"): Promise<void> {
  await button(page, name).click();
  await expect(title(page)).toBeFocused();
}

/** Opens the dialog from the File or the More menu. */
async function openFromMenu(page: Page, menuButton: "File" | "More"): Promise<void> {
  await button(page, menuButton).click();
  const menu = page.getByRole("dialog", { name: menuButton === "File" ? "File commands and settings" : "More options", exact: true });
  await expect(menu).toBeVisible();
  await button(menu, "Settings…").click();
  await expect(menu).toBeHidden();
  await expect(title(page)).toBeFocused();
}

async function close(page: Page): Promise<void> {
  await button(dialog(page), "Close").click();
  await expect(dialog(page)).toBeHidden();
}

test.describe("the entries", () => {
  const ENTRIES = [
    { name: "the start screen", width: 1280, opener: "Settings…", menu: undefined },
    { name: "the File menu", width: 1280, opener: "File", menu: "File commands and settings" },
    { name: "the More menu", width: 375, opener: "More", menu: "More options" },
  ] as const;
  for (const entry of ENTRIES) {
    for (const way of ["pointer", "keyboard"] as const) {
      test(`${entry.name} opens the dialog by ${way}, and it gives the focus back`, async ({ page }) => {
        await page.setViewportSize({ width: entry.width, height: 800 });
        await openApp(page);
        if (entry.menu !== undefined) await openExampleFromStart(page);
        const opener = button(page, entry.opener);
        const press = async (target: Locator): Promise<void> => {
          if (way === "pointer") await target.click();
          else {
            await target.focus();
            await page.keyboard.press("Enter");
          }
        };
        for (const end of ["Escape", "Close"]) {
          await press(opener);
          if (entry.menu !== undefined) {
            const menu = page.getByRole("dialog", { name: entry.menu, exact: true });
            // The last button of the menu.
            await expect(menu.getByRole("button").last()).toHaveText("Settings…");
            await press(button(menu, "Settings…"));
            await expect(menu).toBeHidden();
          }
          await expect(title(page)).toBeFocused();
          await expect(title(page)).toHaveText("Settings");
          await expect(dialog(page)).toHaveAccessibleName("Settings");
          await expect(dialog(page)).toHaveAccessibleDescription("Applies on this device, not in the plan file. Changes apply at once.");
          await expect(live(page)).toHaveText("");
          if (end === "Escape") await page.keyboard.press("Escape");
          else await press(button(dialog(page), "Close"));
          await expect(dialog(page)).toBeHidden();
          await expect(opener).toBeFocused();
        }
        await expectNoPageProblems(page);
      });
    }
  }

  for (const [from, to, menu] of [
    [1280, 375, "File"],
    [375, 1280, "More"],
  ] as const) {
    test(`opened from ${menu}, which a width of ${String(to)} px takes away, the dialog leaves the focus to the title of the screen`, async ({ page }) => {
      await page.setViewportSize({ width: from, height: 800 });
      await openApp(page);
      await openExampleFromStart(page);
      await openFromMenu(page, menu);
      await page.setViewportSize({ width: to, height: 800 });
      await expect(page.locator("header.bar.compact")).toHaveCount(to === 375 ? 1 : 0);
      await close(page);
      await expect(heading(page)).toBeFocused();
      await expectNoPageProblems(page);
    });
  }
});

test("each control changes the app behind at once and is stored", async ({ page }) => {
  await waitForRead(page);
  await openApp(page);
  await openExampleFromStart(page);
  await openFromMenu(page, "File");
  const opened = dialog(page);
  for (const [name, pressed] of [
    ["EN", "EN"],
    ["Auto", "Auto"],
    ["Tiles", "Tiles"],
  ] as const) {
    await expect(button(opened, name), pressed).toHaveAttribute("aria-pressed", "true");
  }
  expect(await stored(page)).toEqual({});

  await button(opened, "Dark").click();
  await expect(button(opened, "Dark")).toBeFocused();
  await expect(html(page)).toHaveCSS("color-scheme", "dark");
  await opened.getByRole("radio", { name: "High contrast", exact: true }).click();
  await expect(opened.getByRole("radio", { name: "High contrast", exact: true })).toBeFocused();
  await expect(html(page)).toHaveAttribute("data-scheme", "contrast");
  await button(opened, "Columns").click();
  await expect(button(opened, "Columns")).toHaveAttribute("aria-pressed", "true");
  await box(opened, "Align by weekday").check();
  await box(opened, "Calendar weeks").uncheck();
  await box(opened, "Single-key shortcuts").uncheck();
  // The toolbar behind the modal dialog.
  await expect(page.locator("header.bar button", { hasText: "Columns" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("header.bar").getByLabel("Align by weekday")).toBeChecked();
  await expect(page.locator("header.bar").getByLabel("Calendar weeks")).not.toBeChecked();
  await expectStored(page, { mode: "dark", scheme: "contrast", view: "columns", align: true, weeks: false, shortcuts: false });
  await expect(live(page)).toHaveText("");

  await page.evaluate(() => {
    Object.assign(window, { titleFocused: 0 });
    document.querySelector("dialog#settings h2")?.addEventListener("focus", () => {
      (window as unknown as { titleFocused: number }).titleFocused += 1;
    });
  });
  await button(opened, "DE").click();
  await expect(title(page)).toHaveText("Einstellungen");
  await expect(button(opened, "DE")).toBeFocused();
  await expect(button(opened, "DE")).toHaveAttribute("aria-pressed", "true");
  await expect(html(page)).toHaveAttribute("lang", "de");
  await expect(opened.getByRole("group", { name: "Darstellung", exact: true })).toBeVisible();
  await expect(opened).toHaveAccessibleDescription("Gilt auf diesem Gerät, nicht in der Plandatei. Änderungen gelten sofort.");
  await expectStored(page, { language: "de", mode: "dark", scheme: "contrast", view: "columns", align: true, weeks: false, shortcuts: false });
  expect(await page.evaluate(() => (window as unknown as { titleFocused: number }).titleFocused)).toBe(0);
  await expectNoPageProblems(page);
});

test("the parts and their controls, in order", async ({ page }) => {
  await openApp(page);
  await openFromStart(page);
  const opened = dialog(page);
  await expect(opened.getByRole("heading", { level: 3 })).toHaveText(["Display", "Keyboard", "Half-day times", "Recovery", "Back up settings"]);
  for (const name of ["Display", "Keyboard", "Half-day times", "Recovery", "Back up settings", "Sprache / Language", "Color mode", "Color scheme", "View"]) {
    await expect(opened.getByRole("group", { name, exact: true })).toHaveCount(1);
  }
  await expect(opened.getByRole("button")).toHaveText(["", "DE", "EN", "Light", "Dark", "Auto", "More about this", "Tiles", "Columns", "Export", "Import…", "Close"]);
  const schemes = opened.getByRole("group", { name: "Color scheme", exact: true });
  await expect(schemes).toHaveAccessibleDescription("Applies in light and dark mode.");
  await expect(schemes.getByRole("radio")).toHaveCount(3);
  for (const [name, description] of [
    ["Standard", "Calm colors with pale fills for the day types."],
    ["High contrast", "If you have low vision: strong borders, dark patterns on the day types and text at the highest contrast."],
    ["Colorblind-friendly", "If red and green or blue and yellow look alike to you: colors that stay apart."],
  ] as const) {
    await expect(schemes.getByRole("radio", { name, exact: true })).toHaveAccessibleDescription(description);
  }
  await expect(schemes.getByRole("radio", { name: "Standard", exact: true })).toBeChecked();
  // Below the group, "More about this" opens the help topic on the colours (e2e/help-dialogs.spec.ts).
  await expect(button(opened, "More about this: Color scheme")).toBeVisible();
  // Only the "?" of the title row has an icon.
  await expect(opened.locator("button svg")).toHaveCount(1);
  await expect(button(opened, "Help on “Settings”").locator("svg")).toHaveCount(1);
  await expect(opened.locator("button.primary")).toHaveCount(0);
  // The tiles show: the alignment is there all the same.
  await expect(box(opened, "Align by weekday")).toBeEnabled();
  await expect(box(opened, "Align by weekday")).toHaveAccessibleDescription("Only has an effect in the “Columns” view.");
  await expect(box(opened, "Single-key shortcuts")).toBeChecked();
  await expect(box(opened, "Single-key shortcuts")).toHaveAccessibleDescription(
    "V, W, K and ?. Turn them off if they trigger by accident, for example with speech input. Ctrl shortcuts and the keys in the calendar (Space, H, Delete, arrows) stay.",
  );
  await expect(halves(page)).toHaveAccessibleDescription("Full day: 08:00–16:30 Used for the next iCal import and for calendar files. Days already imported don't change.");
  await expectNoPageProblems(page);
});

const REVISIONS =
  "To warn about older files, restlos remembers in this browser the identifier, revision, date and a checksum of plans you saved or opened, not their content. You can delete this in your browser's settings.";

test("the last paragraph of the recovery says what the browser remembers of plans, only with the storage", async ({ page, context }) => {
  await waitForRead(page);
  await openApp(page);
  await openFromStart(page);
  await expect(recovery(page).locator("p").last()).toHaveText(REVISIONS);
  await expectNoPageProblems(page);

  const without = await context.newPage();
  await without.addInitScript(() => void Object.defineProperty(window, "indexedDB", { configurable: true, value: undefined }));
  await openApp(without);
  await openFromStart(without);
  await expect(dialog(without).getByText("restlos remembers")).toHaveCount(0);
  await expectNoPageProblems(without);
});

test.describe("the single-key shortcuts", () => {
  const columns = (page: Page): Locator => page.locator("header.bar button", { hasText: "Columns" });
  /** A working day's leave, put in and taken back by Ctrl+Z. */
  async function undoes(page: Page): Promise<void> {
    const day = page.locator(`[data-day="${String(dayFromYmd(2027, 6, 15))}"]`);
    await day.focus();
    const before = await day.getAttribute("aria-label");
    await page.keyboard.press("Space");
    await expect(day).not.toHaveAttribute("aria-label", before!);
    await page.keyboard.press("Control+z");
    await expect(day).toHaveAttribute("aria-label", before!);
  }

  test("switched off, V changes nothing and Ctrl+Z works, also after a reload", async ({ page }) => {
    await waitForRead(page);
    await openApp(page);
    await openExampleFromStart(page);
    await openFromMenu(page, "File");
    await box(dialog(page), "Single-key shortcuts").uncheck();
    await close(page);
    await undoes(page);
    await page.keyboard.press("v");
    await undoes(page);
    await expect(columns(page)).toHaveAttribute("aria-pressed", "false");
    await expectStored(page, { shortcuts: false });

    await page.reload();
    await openExampleFromStart(page);
    await page.keyboard.press("v");
    await undoes(page);
    await expect(columns(page)).toHaveAttribute("aria-pressed", "false");
    await openFromMenu(page, "File");
    await expect(box(dialog(page), "Single-key shortcuts")).not.toBeChecked();
    await box(dialog(page), "Single-key shortcuts").check();
    await close(page);
    await page.keyboard.press("v");
    await expect(columns(page)).toHaveAttribute("aria-pressed", "true");
    await expectNoPageProblems(page);
  });

  test("switched off, another page follows at once, also in its open dialog", async ({ page, context, browserName }) => {
    test.skip(browserName === "webkit", "WebKit's BroadcastChannel delivers nothing on file:, not even within one page (2026-11-23).");
    const other = await context.newPage();
    for (const opened of [page, other]) {
      await waitForRead(opened);
      await openApp(opened);
      await openExampleFromStart(opened);
    }
    await openFromMenu(other, "File");
    await openFromMenu(page, "File");
    await box(dialog(page), "Single-key shortcuts").uncheck();
    await expect(box(dialog(other), "Single-key shortcuts")).not.toBeChecked();
    await expect(live(other)).toHaveText("");
    await close(other);
    await other.keyboard.press("v");
    await undoes(other);
    await expect(columns(other)).toHaveAttribute("aria-pressed", "false");
    for (const opened of [page, other]) await expectNoPageProblems(opened);
  });
});

test.describe("the half-day times", () => {
  const KEPT = "Not all times are valid yet. Until then, 08:00–12:00 and 12:30–16:30 apply.";

  test("a valid time is stored at once", async ({ page }) => {
    await waitForRead(page);
    await openApp(page);
    await openFromStart(page);
    await field(page, "Afternoon to").fill("17:00");
    await expect(halves(page).getByText("Full day: 08:00–17:00")).toBeVisible();
    await expectStored(page, { halves: { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 1020 } } });
    await button(dialog(page), "Close").focus();
    await expect(live(page)).toHaveText("");
    await expectNoPageProblems(page);
  });

  test("an invalid time shows its error, keeps the times that apply and says so once when the focus leaves", async ({ page }) => {
    await waitForRead(page);
    await openApp(page);
    await openFromStart(page);
    const gap = await live(page).evaluate((element) => element.parentElement!.getBoundingClientRect().height);
    expect(gap).toBe(0);
    await expect(live(page)).toHaveCSS("position", "absolute");
    await recordTexts(live(page));
    // The error lies on an earlier field than the changed one.
    await field(page, "Afternoon from").fill("11:00");
    await expect(field(page, "Morning to")).toHaveAttribute("aria-invalid", "true");
    await expect(field(page, "Morning to")).toHaveAccessibleDescription("The morning must end before the afternoon.");
    await expect(halves(page)).toHaveAccessibleDescription(`${KEPT} Used for the next iCal import and for calendar files. Days already imported don't change.`);
    await expect(halves(page).getByText("Full day")).toHaveCount(0);
    // Between the fields, nothing is said.
    await field(page, "Morning from").focus();
    await button(dialog(page), "Default times").focus();
    expect(await recorded(page)).toEqual([]);
    await button(dialog(page), "Close").focus();
    await expect(live(page)).toHaveText(KEPT);
    expect(await recorded(page)).toEqual([KEPT]);
    // A second leaving says it again.
    const first = await live(page).evaluate((element) => element.textContent);
    await field(page, "Morning to").focus();
    await button(dialog(page), "Close").focus();
    await expect.poll(() => live(page).evaluate((element) => element.textContent)).not.toBe(first);
    await expect(live(page)).toHaveText(KEPT);
    // A change of any control empties it.
    await box(dialog(page), "Calendar weeks").uncheck();
    await expect(live(page)).toHaveText("");
    await expectStored(page, { weeks: false });
    await close(page);

    await openFromStart(page);
    await expect(live(page)).toHaveText("");
    await expect(field(page, "Afternoon from")).toHaveValue("12:30");
    await expect(field(page, "Morning to")).not.toHaveAttribute("aria-invalid");
    await expect(halves(page).getByText("Full day: 08:00–16:30")).toBeVisible();
    await expectNoPageProblems(page);
  });

  test.describe("in a window with room for the dialog to grow", () => {
    test.use({ viewport: { width: 375, height: 1800 } });

    test("the press that leaves the fields closes the dialog with Close", async ({ page }) => {
      await openApp(page);
      await openFromStart(page);
      await field(page, "Morning to").fill("13:00");
      await expect(halves(page).getByText(KEPT)).toBeVisible();
      const area = (await button(dialog(page), "Close").boundingBox())!;
      await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
      await page.mouse.down();
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.mouse.up();
      await expect(dialog(page)).toBeHidden();
      await expectNoPageProblems(page);
    });

    test.describe("by touch", () => {
      test.use({ hasTouch: true });

      test("the tap that leaves the fields closes the dialog with Close", async ({ page }) => {
        await openApp(page);
        await openFromStart(page);
        await field(page, "Morning to").fill("13:00");
        await expect(halves(page).getByText(KEPT)).toBeVisible();
        await button(dialog(page), "Close").tap();
        await expect(dialog(page)).toBeHidden();
        await expectNoPageProblems(page);
      });
    });
  });

  test("the live text is rendered, takes no space and moves nothing", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 1800 });
    await openApp(page);
    await openFromStart(page);
    await field(page, "Morning to").fill("13:00");
    await expect(halves(page).getByText(KEPT)).toBeVisible();
    const before = await button(dialog(page), "Close").boundingBox();
    await title(page).click();
    await expect(live(page)).toHaveText(KEPT);
    expect(await button(dialog(page), "Close").boundingBox()).toEqual(before);
    const look = await live(page).evaluate((element) => {
      const { width, height } = element.getBoundingClientRect();
      const { display, visibility, position } = getComputedStyle(element);
      return { width, height, display, visibility, position };
    });
    expect(look).toEqual({ width: 1, height: 1, display: "block", visibility: "visible", position: "absolute" });
    await expectNoPageProblems(page);
  });

  test("a switch to another window, with the focus still in the fields, isn't a leave", async ({ page }) => {
    await openApp(page);
    await openFromStart(page);
    await field(page, "Morning to").fill("13:00");
    await expect(halves(page).getByText(KEPT)).toBeVisible();
    await field(page, "Morning to").focus();
    // What a browser sends when the window loses the focus: the element stays the document's active one.
    await field(page, "Morning to").evaluate((element) => {
      element.dispatchEvent(new FocusEvent("blur"));
      element.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(field(page, "Morning to")).toBeFocused();
    await expect(live(page)).toHaveText("");
    await button(dialog(page), "Close").focus();
    await expect(live(page)).toHaveText(KEPT);
    await expectNoPageProblems(page);
  });

  test("the text of the live line follows the language of another page's choice", async ({ page, context, browserName }) => {
    test.skip(browserName === "webkit", "WebKit's BroadcastChannel delivers nothing on file:, not even within one page (2026-11-23).");
    const other = await context.newPage();
    for (const opened of [page, other]) {
      await waitForRead(opened);
      await openApp(opened);
    }
    await openFromStart(page);
    await field(page, "Morning to").fill("13:00");
    await button(dialog(page), "Close").focus();
    await expect(live(page)).toHaveText(KEPT);
    await button(other, "DE").click();
    await expect(live(page)).toHaveText("Noch nicht alle Zeiten stimmen. Bis dahin gelten 08:00–12:00 und 12:30–16:30.");
    await expect(button(dialog(page), "Schließen")).toBeFocused();
    for (const opened of [page, other]) await expectNoPageProblems(opened);
  });

  test("another page's half-day times show in the open dialog; an invalid entry stays", async ({ page, context, browserName }) => {
    test.skip(browserName === "webkit", "WebKit's BroadcastChannel delivers nothing on file:, not even within one page (2026-11-23).");
    const other = await context.newPage();
    for (const opened of [page, other]) {
      await waitForRead(opened);
      await openApp(opened);
      await openFromStart(opened);
    }
    await field(other, "Afternoon to").fill("17:30");
    await field(other, "Afternoon to").blur();
    await expect(field(page, "Afternoon to")).toHaveValue("17:30");
    await expect(halves(page).getByText("Full day: 08:00–17:30")).toBeVisible();
    await expect(live(page)).toHaveText("");
    await field(page, "Morning to").fill("13:00");
    await field(other, "Afternoon to").fill("17:00");
    await field(other, "Afternoon to").blur();
    await expect(page.locator("dialog#settings").getByText("Until then, 08:00–12:00 and 12:30–17:00 apply.")).toBeVisible();
    await expect(field(page, "Morning to")).toHaveValue("13:00");
    await expect(field(page, "Afternoon to")).toHaveValue("17:30");
    for (const opened of [page, other]) await expectNoPageProblems(opened);
  });

  test("Default times sets and stores the defaults and focuses the first field", async ({ page }) => {
    await waitForRead(page);
    await openApp(page);
    await openFromStart(page);
    await expect(button(dialog(page), "Default times")).toHaveCount(0);
    await field(page, "Morning to").fill("11:00");
    await expectStored(page, { halves: { morning: { from: 480, to: 660 }, afternoon: { from: 750, to: 990 } } });
    await field(page, "Afternoon from").fill("10:00");
    await button(dialog(page), "Default times").click();
    await expect(field(page, "Morning from")).toBeFocused();
    await expect(field(page, "Morning to")).toHaveValue("12:00");
    await expect(field(page, "Afternoon from")).toHaveValue("12:30");
    await expect(button(dialog(page), "Default times")).toHaveCount(0);
    await expectStored(page, { halves: { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } } });
    await expect(live(page)).toHaveText("");
    await expectNoPageProblems(page);
  });

  test("the iCal import page uses the same times", async ({ page }) => {
    const sources = page.getByRole("dialog", { name: "Calendar sources", exact: true });
    await openApp(page);
    await openExampleFromStart(page);
    await openFromMenu(page, "File");
    await field(page, "Morning to").fill("11:00");
    await close(page);
    await button(page, "Plan").click();
    await button(page.getByRole("dialog", { name: "Plan commands" }), "Calendar sources…").click();
    const chooser = page.waitForEvent("filechooser");
    await sources.getByRole("button", { name: /iCal/ }).click();
    await (await chooser).setFiles("e2e/fixtures/outlook.ics");
    await sources.getByRole("radio", { name: /^Time off needed/ }).check();
    await expect(sources.getByLabel("Morning to", { exact: true })).toHaveValue("11:00");
    await sources.getByLabel("Morning to", { exact: true }).fill("11:30");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(sources).toBeHidden();
    await openFromMenu(page, "File");
    await expect(field(page, "Morning to")).toHaveValue("11:30");
    await expectNoPageProblems(page);
  });
});

const FILE = "restlos.einstellungen.json";
const exportButton = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Export|Exportieren)$/ });
const importButton = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Import|Importieren)…$/ });
const importHeading = (page: Page): Locator => dialog(page).getByRole("heading", { level: 3, name: /^(Import settings|Einstellungen importieren)$/ });
const alert = (page: Page): Locator => dialog(page).getByRole("alert");
const content = (page: Page): Locator => dialog(page).locator(".content");
/** A plan file, whose refusal is the longest. */
const PLAN = JSON.stringify({ schema: "restlos/1", kind: "plan" });
/** A text size of 200 %. */
const largeText = (page: Page): Promise<void> => page.evaluate(() => void (document.documentElement.style.fontSize = "32px"));

/** The whole box of `inner` lies in that of `outer`, up to a rounded pixel. */
async function expectInside(inner: Locator, outer: Locator): Promise<void> {
  const [a, b] = [(await inner.boundingBox())!, (await outer.boundingBox())!];
  expect(a.y).toBeGreaterThanOrEqual(b.y - 0.5);
  expect(a.y + a.height).toBeLessThanOrEqual(b.y + b.height + 0.5);
  expect(a.x).toBeGreaterThanOrEqual(b.x - 0.5);
  expect(a.x + a.width).toBeLessThanOrEqual(b.x + b.width + 0.5);
}
const rows = (page: Page): Locator => dialog(page).getByRole("listitem");
const applyButton = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Apply|Übernehmen)$/ });

const settingsFile = (settings: unknown): string => JSON.stringify({ schema: "restlos/1", kind: "settings", settings });

/** The export's text; its download has the name of every export. */
async function exported(page: Page): Promise<string> {
  const download = page.waitForEvent("download");
  await exportButton(page).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(FILE);
  // The specs have no file system: an input of the page reads the download.
  const path = await file.path();
  const input = await page.evaluateHandle(() => {
    const element = document.createElement("input");
    element.type = "file";
    return element;
  });
  await input.setInputFiles(path);
  return input.evaluate((element) => new Response(element.files![0]).text());
}

async function pick(page: Page, text: string, name = FILE): Promise<void> {
  const chooser = page.waitForEvent("filechooser");
  await importButton(page).click();
  await (await chooser).setFiles(jsonFile(name, text));
}

/** Opens the import page with `settings`. */
async function openImport(page: Page, settings: unknown, name = FILE): Promise<void> {
  await pick(page, settingsFile(settings), name);
  await expect(importHeading(page)).toBeFocused();
}

const DEFAULT_EXPORT = {
  schema: "restlos/1",
  kind: "settings",
  settings: {
    language: "en",
    mode: "auto",
    scheme: "standard",
    view: "tiles",
    weeks: true,
    align: false,
    shortcuts: true,
    recovery: true,
    halves: { morning: { from: "08:00", to: "12:00" }, afternoon: { from: "12:30", to: "16:30" } },
  },
};

const CHANGED = {
  language: "de",
  mode: "dark",
  scheme: "cvd",
  view: "columns",
  weeks: false,
  align: true,
  shortcuts: false,
  recovery: false,
  halves: { morning: { from: "07:00", to: "11:00" }, afternoon: { from: "11:30", to: "15:30" } },
};

/** `CHANGED` as the database holds it. */
const CHANGED_STORED = { ...CHANGED, halves: { morning: { from: 420, to: 660 }, afternoon: { from: 690, to: 930 } } };

test.describe("the export", () => {
  test("from the start screen, without and with changes", async ({ page }) => {
    await waitForRead(page);
    await openApp(page);
    await openFromStart(page);
    await expect(dialog(page).getByRole("group", { name: "Back up settings" })).toHaveAccessibleDescription(
      "Back them up before you update restlos or move its HTML file.",
    );
    const types = await recordDownloadTypes(page);
    expect(JSON.parse(await exported(page))).toEqual(DEFAULT_EXPORT);
    expect(await types()).toEqual(["application/json"]);
    await expect(live(page)).toHaveText(`Settings downloaded as “${FILE}”.`);
    await expect(live(page)).toBeInViewport();
    await expect(exportButton(page)).toBeFocused();
    expect(await stored(page)).toEqual({});
    // The same message again is a change of the text.
    const first = await live(page).evaluate((element) => element.textContent);
    await exported(page);
    await expect.poll(() => live(page).evaluate((element) => element.textContent)).not.toBe(first);

    await button(dialog(page), "Dark").click();
    await expect(live(page)).toHaveText("");
    await box(dialog(page), "Calendar weeks").uncheck();
    await field(page, "Afternoon to").fill("17:00");
    expect(JSON.parse(await exported(page))).toEqual({
      ...DEFAULT_EXPORT,
      settings: { ...DEFAULT_EXPORT.settings, mode: "dark", weeks: false, halves: { morning: { from: "08:00", to: "12:00" }, afternoon: { from: "12:30", to: "17:00" } } },
    });
    await expectNoPageProblems(page);
  });

  test("from the File menu isn't one of the plan's downloads", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openFromMenu(page, "File");
    expect(JSON.parse(await exported(page))).toEqual(DEFAULT_EXPORT);
    await close(page);
    // The note after the plan's first download.
    await expect(page.getByText("Ask where to save files before downloading")).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  test("with an invalid time holds the times that apply and says so", async ({ page }) => {
    await openApp(page);
    await openFromStart(page);
    await field(page, "Morning to").fill("13:00");
    expect(JSON.parse(await exported(page))).toEqual(DEFAULT_EXPORT);
    await expect(live(page)).toHaveText(`Settings downloaded as “${FILE}”, with the half-day times 08:00–12:00 and 12:30–16:30.`);
    await expect(field(page, "Morning to")).toHaveValue("13:00");
    await expectNoPageProblems(page);
  });
});

test.describe("the import", () => {
  test("of an export brings every field back, stored, with the title focused before the live line", async ({ page }) => {
    await waitForRead(page);
    await openApp(page);
    await openFromStart(page);
    await openImport(page, CHANGED);
    await applyButton(page).click();
    await expect(title(page)).toBeFocused();
    await expectStored(page, CHANGED_STORED);
    const text = await exported(page);
    expect((JSON.parse(text) as { settings: unknown }).settings).toEqual(CHANGED);

    const opened = dialog(page);
    await button(opened, "EN").click();
    await button(opened, "Light").click();
    await opened.getByRole("radio", { name: "Standard", exact: true }).click();
    await button(opened, "Tiles").click();
    await box(opened, "Calendar weeks").check();
    await box(opened, "Align by weekday").uncheck();
    await box(opened, "Single-key shortcuts").check();
    await copiesBox(page).click();
    await button(opened, "Default times").click();
    await expectStored(page, {
      language: "en",
      mode: "light",
      scheme: "standard",
      view: "tiles",
      weeks: true,
      align: false,
      shortcuts: true,
      recovery: true,
      halves: { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } },
    });

    await pick(page, text);
    await expect(importHeading(page)).toBeFocused();
    await expect(rows(page)).toHaveCount(9);
    await expect(live(page)).toHaveText("");
    // The focus, at each change of the live line.
    await live(page).evaluate((element) => {
      const log: string[] = [];
      Object.assign(window, { log });
      new MutationObserver(() => log.push(`${document.activeElement?.tagName ?? ""}: ${element.textContent.trim()}`)).observe(element, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
    await applyButton(page).click();
    await expect(live(page)).toHaveText("Einstellungen importiert.");
    await expect(live(page)).toBeInViewport();
    expect(await page.evaluate(() => (window as unknown as { log: string[] }).log)).toEqual(["H2: Einstellungen importiert."]);
    await expect(title(page)).toBeFocused();
    for (const name of ["DE", "Dunkel", "Spalten"]) await expect(button(opened, name)).toHaveAttribute("aria-pressed", "true");
    await expect(box(opened, "Kalenderwochen")).not.toBeChecked();
    await expect(box(opened, "Nach Wochentag ausrichten")).toBeChecked();
    await expect(box(opened, "Tastenkürzel mit einer Taste")).not.toBeChecked();
    await expect(field(page, "Vormittag bis")).toHaveValue("11:00");
    await expect(html(page)).toHaveCSS("color-scheme", "dark");
    await expect(opened.getByRole("radio", { name: "Farbenblind-freundlich", exact: true })).toBeChecked();
    await expect(html(page)).toHaveAttribute("data-scheme", "cvd");
    await expectStored(page, CHANGED_STORED);
    await expectNoPageProblems(page);
  });

  test("on a page that never chose a language shows the exporter's", async ({ browser, contextOptions }) => {
    const german = await browser.newContext({ ...contextOptions, locale: "de-DE" });
    const english = await browser.newContext({ ...contextOptions, locale: "en-US" });
    const from = await german.newPage();
    await openApp(from);
    await openFromStart(from, "Einstellungen…");
    const text = await exported(from);
    await expect(live(from)).toHaveText(`Einstellungen als „${FILE}“ heruntergeladen.`);

    const to = await english.newPage();
    await waitForRead(to);
    await openApp(to);
    await openFromStart(to);
    await pick(to, text);
    await expect(rows(to)).toHaveText(["Language: now English, then German."]);
    await applyButton(to).click();
    await expect(live(to)).toHaveText("Einstellungen importiert.");
    await expect(html(to)).toHaveAttribute("lang", "de");
    // Every valid field of the file, not only the one that differs.
    await expectStored(to, {
      language: "de",
      mode: "auto",
      scheme: "standard",
      view: "tiles",
      weeks: true,
      align: false,
      shortcuts: true,
      recovery: true,
      halves: { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } },
    });
    for (const page of [from, to]) await expectNoPageProblems(page);
    await german.close();
    await english.close();
  });

  test("leaves a record with a newer schema and stores the others in one transaction", async ({ page }) => {
    await waitForRead(page);
    await openApp(page);
    const newer = { app: "9.0.0", schema: 2, value: "columns", more: true };
    await page.evaluate(async (record) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("urlaubsplaner");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error(request.error?.message));
      });
      await new Promise<void>((resolve) => {
        const transaction = db.transaction("settings", "readwrite");
        transaction.objectStore("settings").put(record, "view");
        transaction.oncomplete = () => resolve();
      });
      db.close();
    }, newer);
    await openFromStart(page);
    await openImport(page, CHANGED);
    await page.evaluate(() => {
      const log: string[] = [];
      Object.assign(window, { transactions: log });
      const proto = IDBDatabase.prototype as { transaction: unknown };
      proto.transaction = new Proxy(proto.transaction as (...args: unknown[]) => unknown, {
        apply: (target, database, args: unknown[]) => {
          log.push(typeof args[1] === "string" ? args[1] : "readonly");
          return Reflect.apply(target, database, args);
        },
      });
    });
    await applyButton(page).click();
    await expect(live(page)).toHaveText("Einstellungen importiert.");
    expect(await page.evaluate(() => (window as unknown as { transactions: string[] }).transactions)).toEqual(["readwrite"]);
    await expectStored(page, CHANGED_STORED);
    const record = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("urlaubsplaner");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error(request.error?.message));
      });
      const found = await new Promise<unknown>((resolve) => {
        const request = db.transaction("settings").objectStore("settings").get("view");
        request.onsuccess = () => resolve(request.result);
      });
      db.close();
      return found;
    });
    expect(record).toEqual(newer);
    await expectNoPageProblems(page);
  });

  const PAGES = [
    {
      locale: "en-US",
      entry: "Settings…",
      heading: "Import settings",
      intro: "From “my.json”. Your current values are replaced; export them first if you want to keep them.",
      rows: [
        "Language: now English, then German.",
        "Color mode: now Auto, then Dark.",
        "Color scheme: now Standard, then Colorblind-friendly.",
        "View: now Tiles, then Columns.",
        "Calendar weeks: now on, then off.",
        "Align by weekday: now off, then on.",
        "Single-key shortcuts: now on, then off.",
        "Keep recovery copies: now on, then off.",
        "Half-day times: now 08:00–12:00 and 12:30–16:30, then 07:00–11:00 and 11:30–15:30.",
      ],
      other: "de",
      unknown: "Not taken over because this version doesn't know them: “colorSchemes” and “activeScheme”.",
      invalid: "Not taken over because the values are invalid: Color mode and Calendar weeks.",
      nothing: "From “my.json”. This file changes nothing.",
    },
    {
      locale: "de-DE",
      entry: "Einstellungen…",
      heading: "Einstellungen importieren",
      intro: "Aus „my.json“. Deine bisherigen Werte werden ersetzt; exportiere sie vorher, wenn du sie behalten willst.",
      rows: [
        "Sprache: jetzt Deutsch, danach Englisch.",
        "Darstellung: jetzt Automatisch, danach Dunkel.",
        "Farbschema: jetzt Standard, danach Farbenblind-freundlich.",
        "Ansicht: jetzt Kacheln, danach Spalten.",
        "Kalenderwochen: jetzt an, danach aus.",
        "Nach Wochentag ausrichten: jetzt aus, danach an.",
        "Tastenkürzel mit einer Taste: jetzt an, danach aus.",
        "Wiederherstellungskopien behalten: jetzt an, danach aus.",
        "Halbtagszeiten: jetzt 08:00–12:00 und 12:30–16:30, danach 07:00–11:00 und 11:30–15:30.",
      ],
      other: "en",
      unknown: "Nicht übernommen, weil diese Version sie nicht kennt: „colorSchemes“ und „activeScheme“.",
      invalid: "Nicht übernommen, weil die Werte ungültig sind: Darstellung und Kalenderwochen.",
      nothing: "Aus „my.json“. Diese Datei ändert nichts.",
    },
  ] as const;
  for (const texts of PAGES) {
    test.describe(texts.locale, () => {
      test.use({ locale: texts.locale });

      test("the import page", async ({ page }) => {
        await openApp(page);
        await openFromStart(page, texts.entry);
        const opened = dialog(page);
        await openImport(page, { ...CHANGED, language: texts.other }, "my.json");
        await expect(importHeading(page)).toHaveText(texts.heading);
        await expect(opened.locator("p").first()).toHaveText(texts.intro);
        await expect(rows(page)).toHaveText([...texts.rows]);
        await expect(applyButton(page)).toHaveAccessibleDescription(texts.rows.join(" "));
        await expect(opened.locator("button.primary")).toHaveCount(1);
        await expect(opened).not.toHaveAttribute("aria-describedby");
        await page.keyboard.press("Escape");
        await expect(importButton(page)).toBeFocused();

        await openImport(page, { language: texts.other, colorSchemes: [], mode: "blue", weeks: 1, activeScheme: 1 }, "my.json");
        await expect(opened.locator(".notice p")).toHaveText([texts.unknown, texts.invalid]);
        await expect(applyButton(page)).toHaveAccessibleDescription(`${texts.rows[0]} ${texts.unknown} ${texts.invalid}`);
        await page.keyboard.press("Escape");

        await openImport(page, { mode: "auto", later: 1 }, "my.json");
        await expect(opened.locator("p").first()).toHaveText(texts.nothing);
        await expect(rows(page)).toHaveCount(0);
        await expect(opened.locator(".notice p")).toHaveCount(1);
        await expect(opened.locator(".actions button")).toHaveText([texts.locale === "de-DE" ? "Zurück" : "Back"]);
        await expectNoPageProblems(page);
      });
    });
  }

  test("Escape and Back change nothing and keep the typed times; Apply follows the file", async ({ page }) => {
    await waitForRead(page);
    await openApp(page);
    await openFromStart(page);
    await field(page, "Morning to").fill("13:00");
    for (const end of ["Escape", "Back"]) {
      await openImport(page, CHANGED);
      if (end === "Escape") await page.keyboard.press("Escape");
      else await button(dialog(page), "Back").click();
      await expect(importButton(page)).toBeFocused();
      await expect(importButton(page)).toBeInViewport();
      await expect(field(page, "Morning to")).toHaveValue("13:00");
      await expect(field(page, "Morning to")).toHaveAttribute("aria-invalid", "true");
      await expect(live(page)).toHaveText("");
    }
    expect(await stored(page)).toEqual({});
    await openImport(page, { mode: "dark" });
    await applyButton(page).click();
    await expect(title(page)).toBeFocused();
    await expect(field(page, "Morning to")).toHaveValue("12:00");
    await expect(dialog(page).locator("[aria-invalid]")).toHaveCount(0);
    await expectStored(page, { mode: "dark" });
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expectNoPageProblems(page);
  });

  test("by keyboard alone", async ({ page }) => {
    await openApp(page);
    await openFromStart(page);
    await openImport(page, { mode: "dark" });
    await page.keyboard.press("Tab");
    await expect(button(dialog(page), "Back")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(applyButton(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(title(page)).toBeFocused();
    await expect(html(page)).toHaveCSS("color-scheme", "dark");
    await expectNoPageProblems(page);
  });

  test.describe("at 375 px", () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test("hostile names show cut and in order, and the page starts at its top", async ({ page }) => {
      await openApp(page);
      await openFromStart(page);
      const long = "x".repeat(60);
      const settings: Record<string, unknown> = { ...CHANGED, language: "de", [`${long}${"a".repeat(10_000)}`]: 1, [`${long}b`]: 1 };
      settings["\u202Eback\u2066wards"] = 1;
      settings["\u200F"] = 1;
      for (let i = 0; i < 100; i++) settings[`later${String(i)}`] = 1;
      // The content's position as the heading gets the focus, before the browser scrolls to it.
      await dialog(page).evaluate((element) => {
        const atFocus: number[] = [];
        Object.assign(window, { atFocus });
        const proto = HTMLElement.prototype as { focus: unknown };
        proto.focus = new Proxy(proto.focus as (...args: unknown[]) => unknown, {
          apply: (target, focused: HTMLElement, args: unknown[]) => {
            if (focused.tagName === "H3") atFocus.push(element.querySelector(".content")?.scrollTop ?? -1);
            return Reflect.apply(target, focused, args);
          },
        });
      });
      await openImport(page, settings, `a\u202E${"long".repeat(40)}.json`);
      await expect(dialog(page).locator(".notice p")).toHaveText(
        `Not taken over because this version doesn't know them: “${long}…”, “${long}…”, “backwards”, “…”, “later0” and 99 more.`,
      );
      await expect(dialog(page).locator("p").first()).toContainText("From “along");
      expect(await dialog(page).evaluate((element) => /[\u202A-\u202E\u2066-\u2069\u200E\u200F]/.test(element.textContent))).toBe(false);
      const content = dialog(page).locator(".content");
      const sizes = await content.evaluate(({ scrollTop, scrollWidth, clientWidth, scrollHeight, clientHeight }) => ({
        scrollTop,
        sideways: scrollWidth - clientWidth,
        scrolls: scrollHeight > clientHeight,
      }));
      expect(sizes).toEqual({ scrollTop: 0, sideways: 0, scrolls: true });
      await expect(importHeading(page)).toBeInViewport();
      // Already before the heading takes the focus.
      expect(await page.evaluate(() => (window as unknown as { atFocus: number[] }).atFocus)).toEqual([0]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
      const scrolled = await content.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
        return element.scrollTop;
      });
      expect(scrolled).toBeGreaterThan(0);
      await applyButton(page).click();
      await expect(live(page)).toHaveText("Einstellungen importiert.");
      expect(await content.evaluate((element) => element.scrollTop)).toBe(0);
      await expectNoPageProblems(page);
    });
  });

  const REFUSALS = (open: string): readonly (readonly [string, string])[] => [
    ['{"schema":"restlos/2","kind":"plan"}', `This isn't a settings file but a plan file or a rule set. Open it with “${open}”.`],
    ['{"schema":"restlos/1","kind":"ruleSet"}', `This isn't a settings file but a plan file or a rule set. Open it with “${open}”.`],
    [" ".repeat(65_540), `This file is too large for settings. You open a plan file or a rule set with “${open}”.`],
    ['{"schema":"restlos/2","kind":"settings"}', "This file comes from a newer version of restlos. Update restlos to import it."],
    ["no JSON", "This isn't a restlos settings file."],
  ];
  for (const screen of ["start", "main"] as const) {
    test(`each refusal on the ${screen} screen says why and takes the focus`, async ({ page }) => {
      await openApp(page);
      if (screen === "main") {
        await openExampleFromStart(page);
        await openFromMenu(page, "File");
      } else await openFromStart(page);
      for (const [text, reason] of REFUSALS(screen === "start" ? "Open file" : "Open")) {
        await exported(page);
        await expect(live(page)).not.toHaveText("");
        await pick(page, text);
        await expect(alert(page)).toHaveText(reason);
        await expect(alert(page)).toBeFocused();
        await expect(alert(page)).toBeInViewport();
        await expect(live(page)).toHaveText("");
        await expect(title(page)).toHaveText("Settings");
      }
      await page.evaluate(() => {
        File.prototype.text = () => Promise.reject(new Error("gone"));
      });
      await pick(page, "{}");
      await expect(alert(page)).toHaveText("This file couldn't be read.");
      await exported(page);
      await expect(alert(page)).toHaveCount(0);
      await expect(live(page)).toContainText(FILE);
      await expectNoPageProblems(page);
    });
  }

  test("the same refusal twice, and a file picked right after it", async ({ page }) => {
    await openApp(page);
    await openFromStart(page);
    await pick(page, "no JSON");
    await expect(alert(page)).toBeFocused();
    await alert(page).evaluate((element) => element.setAttribute("data-old", ""));
    await page.keyboard.press("Shift+Tab");
    const chooser = page.waitForEvent("filechooser");
    await importButton(page).click();
    const second = await chooser;
    // Gone with the press.
    await expect(alert(page)).toHaveCount(0);
    await second.setFiles(jsonFile("a.json", "no JSON"));
    await expect(alert(page)).toBeFocused();
    await expect(alert(page)).not.toHaveAttribute("data-old");
    await openImport(page, { mode: "dark" });
    await expect(alert(page)).toHaveCount(0);
    await button(dialog(page), "Back").click();
    await expect(alert(page)).toHaveCount(0);
    // The next opening has none either.
    await pick(page, "no JSON");
    await expect(alert(page)).toBeFocused();
    await close(page);
    await openFromStart(page);
    await expect(alert(page)).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  const LEAVES = [
    { name: "Shift+Tab from the first field", from: "Morning from", key: "Shift+Tab", to: (page: Page) => box(dialog(page), "Single-key shortcuts") },
    { name: "Tab from the last button", from: "Default times", key: "Tab", to: (page: Page) => copiesBox(page) },
    { name: "a click on a heading", from: "Morning from", key: undefined, to: undefined },
  ] as const;
  for (const leave of LEAVES) {
    test(`a refusal that goes with ${leave.name} of the half-day times leaves the focus where it goes`, async ({ page }) => {
      await openApp(page);
      await openFromStart(page);
      await field(page, "Morning to").fill("13:00");
      await pick(page, "no JSON");
      await expect(alert(page)).toBeFocused();
      const from = leave.from === "Default times" ? button(dialog(page), leave.from) : field(page, leave.from);
      await from.focus();
      await expect(alert(page)).toHaveCount(1);
      if (leave.key === undefined) await dialog(page).getByRole("heading", { level: 3, name: "Keyboard" }).click();
      else await page.keyboard.press(leave.key);
      await expect(alert(page)).toHaveCount(0);
      await expect(live(page)).toContainText("Not all times are valid yet.");
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      if (leave.to !== undefined) await expect(leave.to(page)).toBeFocused();
      await expect(importButton(page)).not.toBeFocused();
      await expectNoPageProblems(page);
    });
  }

  test("a refusal that a message replaces leaves the focus on Import", async ({ page, context }) => {
    await waitForRead(page);
    const other = await context.newPage();
    await openApp(other);
    await openApp(page);
    await openFromStart(page);
    await pick(page, "no JSON");
    await expect(alert(page)).toBeFocused();
    await loseStorage(other);
    await expect(live(page)).toContainText("A newer version of restlos");
    await expect(alert(page)).toHaveCount(0);
    await expect(importButton(page)).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("a cancelled picker changes nothing", async ({ page }) => {
    await openApp(page);
    await openFromStart(page);
    const chooser = page.waitForEvent("filechooser");
    await importButton(page).focus();
    await page.keyboard.press("Enter");
    await chooser;
    // What a browser sends when its picker closes without a file.
    await dialog(page)
      .locator("input[type=file]")
      .evaluate((element) => element.dispatchEvent(new Event("cancel", { bubbles: true })));
    await expect(dialog(page)).toBeVisible();
    await expect(importButton(page)).toBeFocused();
    await expect(live(page)).toHaveText("");
    await expect(alert(page)).toHaveCount(0);
    await expectNoPageProblems(page);
  });

  test("a file whose read answers after the close changes nothing", async ({ page }) => {
    await page.addInitScript(() => {
      File.prototype.text = () => new Promise((resolve) => Object.assign(window, { answer: () => resolve("no JSON") }));
    });
    await openApp(page);
    await openFromStart(page);
    await pick(page, "{}");
    await expect(importButton(page)).toHaveAttribute("aria-disabled", "true");
    await close(page);
    await openFromStart(page);
    await expect(importButton(page)).not.toHaveAttribute("aria-disabled");
    await page.evaluate(() => (window as unknown as { answer: () => void }).answer());
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(alert(page)).toHaveCount(0);
    await expect(title(page)).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("another page's changes while the import page shows", async ({ page, context, browserName }) => {
    test.skip(browserName === "webkit", "WebKit's BroadcastChannel delivers nothing on file:, not even within one page (2026-11-23).");
    const other = await context.newPage();
    for (const opened of [page, other]) {
      await waitForRead(opened);
      await openApp(opened);
      await openFromStart(opened);
    }
    await openImport(page, { language: "de", mode: "dark" });
    await expect(rows(page)).toHaveText(["Language: now English, then German.", "Color mode: now Auto, then Dark."]);
    await button(dialog(other), "Light").click();
    await expect(rows(page).last()).toHaveText("Color mode: now Light, then Dark.");
    await button(dialog(other), "DE").click();
    await expect(rows(page)).toHaveText(["Darstellung: jetzt Hell, danach Dunkel."]);
    await expect(importHeading(page)).toHaveText("Einstellungen importieren");
    await expect(importHeading(page)).toBeFocused();
    await button(dialog(other), "Dunkel").click();
    await expect(rows(page)).toHaveCount(0);
    await expect(dialog(page).locator("p").first()).toHaveText(`Aus „${FILE}“. Diese Datei ändert nichts.`);
    await expectIds(page);
    await expect(importHeading(page)).toBeFocused();
    await expect(live(page)).toHaveText("");
    await applyButton(page).click();
    await expect(live(page)).toHaveText("Einstellungen importiert.");
    for (const opened of [page, other]) await expectNoPageProblems(opened);
  });

  test("without the storage, export and import work until a reload", async ({ page }) => {
    await page.addInitScript(() => void Object.defineProperty(window, "indexedDB", { configurable: true, value: undefined }));
    await openApp(page);
    await openFromStart(page);
    await expect(dialog(page).getByText("Export them to import them again after reloading.")).toBeVisible();
    await openImport(page, CHANGED);
    await applyButton(page).click();
    await expect(live(page)).toHaveText("Einstellungen importiert.");
    const text = await exported(page);
    // Without the storage, no recovery copies are possible.
    expect((JSON.parse(text) as { settings: unknown }).settings).toEqual({ ...CHANGED, recovery: undefined });
    await page.reload();
    await openFromStart(page);
    await expect(html(page)).toHaveAttribute("lang", "en");
    await pick(page, text);
    await expect(rows(page)).toHaveCount(8);
    await expectNoPageProblems(page);
  });
});

test.describe("the recovery copies", () => {
  const HINT =
    "restlos keeps changes in this browser until they are saved to a file or you discard them. After a download the copy stays, also when you close the plan, until you open the downloaded file. The browser may delete copies, and in a private window they go with the window; only the file is safe.";
  const ONE =
    "restlos has one recovery copy in this browser. It will be deleted, and no new one will be kept. Changes that are only in it are lost for good. Open plans and saved files stay as they are.";
  const some = (count: number): string =>
    `restlos has ${String(count)} recovery copies in this browser. They will be deleted, and no new ones will be kept. Changes that are only in them are lost for good. Open plans and saved files stay as they are.`;
  const QUESTION = "Delete recovery copies?";
  const FAILED = "Turning it off didn't work. Nothing was changed, and the recovery copies are still there.";
  const DONE = "Recovery copies deleted and turned off.";

  /** A copy of another plan; one that is damaged counts as any other. */
  const putCopy = (page: Page, key: string): Promise<void> => putRecord(page, "recovery", key, { schema: 1, value: key });

  const copyKeys = (page: Page): Promise<string[]> =>
    page.evaluate(
      () =>
        new Promise<string[]>((resolve, reject) => {
          const request = indexedDB.open("urlaubsplaner");
          request.onerror = () => reject(new Error(request.error?.message));
          request.onsuccess = () => {
            const keys = request.result.transaction("recovery", "readonly").objectStore("recovery").getAllKeys();
            keys.onerror = () => reject(new Error(keys.error?.message));
            keys.onsuccess = () => {
              request.result.close();
              resolve(keys.result as string[]);
            };
          };
        }),
    );

  const question = (page: Page): Locator => dialog(page).getByRole("heading", { level: 3, name: /^(Delete recovery copies\?|Wiederherstellungskopien löschen\?)$/ });
  const cancel = (page: Page): Locator => button(dialog(page), "Cancel");
  const confirm = (page: Page): Locator => button(dialog(page), "Delete and turn off");
  const applyDelete = (page: Page): Locator => button(dialog(page), "Apply and delete copies");

  /** The dialog, with copies under `keys`. */
  async function start(page: Page, ...keys: string[]): Promise<void> {
    await waitForRead(page);
    await openApp(page);
    for (const key of keys) await putCopy(page, key);
    await openFromStart(page);
  }

  /** The confirmation page, with copies under `keys`. */
  async function ask(page: Page, ...keys: string[]): Promise<void> {
    await start(page, ...keys);
    await copiesBox(page).click();
    await expect(cancel(page)).toBeFocused();
  }

  /** Every transaction that deletes all copies aborts. */
  const failClears = (page: Page, fail = true): Promise<void> =>
    page.evaluate((on) => {
      const state = window as unknown as { clear?: () => IDBRequest<undefined> };
      // eslint-disable-next-line @typescript-eslint/unbound-method
      state.clear ??= IDBObjectStore.prototype.clear;
      const original = state.clear;
      IDBObjectStore.prototype.clear = on
        ? function (this: IDBObjectStore) {
            const request = original.call(this);
            this.transaction.abort();
            return request;
          }
        : original;
    }, fail);

  /** Every write of a setting aborts. */
  const failPuts = (page: Page, fail = true): Promise<void> =>
    page.evaluate((on) => {
      const state = window as unknown as { put?: (...args: unknown[]) => IDBRequest<IDBValidKey> };
      // eslint-disable-next-line @typescript-eslint/unbound-method
      state.put ??= IDBObjectStore.prototype.put as (...args: unknown[]) => IDBRequest<IDBValidKey>;
      const original = state.put;
      IDBObjectStore.prototype.put = on
        ? function (this: IDBObjectStore, ...args: unknown[]) {
            const request = original.apply(this, args);
            this.transaction.abort();
            return request;
          }
        : original;
    }, fail);

  test("the part, its texts and the box", async ({ page, browserName }) => {
    await start(page);
    await expect(copiesBox(page)).toBeChecked();
    await expect(copiesBox(page)).toHaveAccessibleDescription(HINT);
    const line = {
      chromium: ["In Chrome and Edge, other HTML files you open from your computer can read these copies."],
      firefox: ["In Firefox, settings and copies belong to this file in this place. After you rename or move it, restlos starts empty."],
      webkit: [],
    }[browserName];
    await expect(recovery(page).locator("p")).toHaveText([HINT, ...line, REVISIONS]);
    await expectNoPageProblems(page);
  });

  test("without copies, off and on are done at once, by keyboard", async ({ page }) => {
    await start(page);
    await copiesBox(page).focus();
    for (const on of [false, true, false]) {
      await page.keyboard.press("Space");
      await expect(copiesBox(page)).toBeChecked({ checked: on });
      await expect(copiesBox(page)).toBeFocused();
      await expectStored(page, { recovery: on });
    }
    await expect(live(page)).toHaveText("");
    await page.reload();
    await openFromStart(page);
    await expect(copiesBox(page)).not.toBeChecked();
    await expectNoPageProblems(page);
  });

  test("every id that describes something is there, on each page", async ({ page }) => {
    await start(page, "a");
    await expectIds(page);
    await copiesBox(page).click();
    await expect(cancel(page)).toBeFocused();
    await expectIds(page);
    await failClears(page);
    await confirm(page).click();
    await expect(alert(page)).toBeFocused();
    await expectIds(page);
    await cancel(page).click();
    for (const values of [{}, { mode: "dark" }, { mode: "dark", later: 1 }, { later: 1 }, { recovery: false }, { recovery: false, weeks: 1 }]) {
      await openImport(page, values);
      await expectIds(page);
      await button(dialog(page), "Back").click();
    }
    await expectNoPageProblems(page);
  });

  test("the confirmation page goes back when the database is deleted, and says that there is no storage", async ({ page }) => {
    await ask(page, "a");
    await recordTexts(live(page));
    await page.evaluate(() => void indexedDB.deleteDatabase("urlaubsplaner"));
    await expect(copiesBox(page)).toBeFocused();
    await expect(question(page)).toHaveCount(0);
    await expect(copiesBox(page)).not.toBeChecked();
    await expect(live(page)).toContainText("no recovery copies are written");
    await expect(live(page)).toBeInViewport();
    expect((await recorded(page)).filter((text) => text !== "")).toHaveLength(1);
    await expect(alert(page)).toHaveCount(0);
    await expectIds(page);
    await expectNoPageProblems(page);
  });

  for (const [count, keys, text] of [
    ["one copy", ["a"], ONE],
    ["two copies", ["a", "b"], some(2)],
  ] as const) {
    test(`with ${count}, off asks first and deletes them`, async ({ page }) => {
      await ask(page, ...keys);
      await expect(question(page)).toHaveText(QUESTION);
      await expect(dialog(page)).toHaveAccessibleName("Settings");
      await expect(dialog(page)).not.toHaveAttribute("aria-describedby");
      for (const one of [cancel(page), confirm(page)]) await expect(one).toHaveAccessibleDescription(`${QUESTION} ${text}`);
      await expect(dialog(page).locator("button.primary")).toHaveCount(0);
      expect(await content(page).evaluate((element) => element.scrollTop)).toBe(0);
      expect(await copyKeys(page)).toEqual([...keys]);
      expect(await stored(page)).toEqual({});

      // The focus, at each change of the live line.
      await live(page).evaluate((element) => {
        const log: string[] = [];
        Object.assign(window, { log });
        new MutationObserver(() => log.push(`${document.activeElement?.tagName ?? ""}: ${element.textContent.trim()}`)).observe(element, {
          childList: true,
          characterData: true,
          subtree: true,
        });
      });
      await confirm(page).click();
      await expect(copiesBox(page)).toBeFocused();
      await expect(copiesBox(page)).not.toBeChecked();
      await expect(live(page)).toHaveText(DONE);
      await expect(live(page)).toBeInViewport();
      expect(await page.evaluate(() => (window as unknown as { log: string[] }).log)).toEqual([`INPUT: ${DONE}`]);
      expect(await copyKeys(page)).toEqual([]);
      expect(await stored(page)).toEqual({ recovery: false });
      await copiesBox(page).click();
      await expect(copiesBox(page)).toBeChecked();
      await expect(live(page)).toHaveText("");
      await expectStored(page, { recovery: true });
      await expectNoPageProblems(page);
    });
  }

  test("Cancel and Escape change nothing and give the focus back to the box", async ({ page }) => {
    await start(page, "a");
    await field(page, "Morning to").fill("13:00");
    for (const end of ["Cancel", "Escape"]) {
      await copiesBox(page).focus();
      await page.keyboard.press("Space");
      await expect(cancel(page)).toBeFocused();
      await page.keyboard.press(end === "Escape" ? "Escape" : "Enter");
      await expect(copiesBox(page)).toBeFocused();
      await expect(copiesBox(page)).toBeChecked();
      await expect(field(page, "Morning to")).toHaveValue("13:00");
      await expect(dialog(page)).toBeVisible();
    }
    expect(await copyKeys(page)).toEqual(["a"]);
    expect(await stored(page)).toEqual({});
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expectNoPageProblems(page);
  });

  test("a close by the browser on the confirmation page changes nothing, and the dialog opens again", async ({ page }) => {
    await ask(page, "a");
    await forceClose(dialog(page));
    await expect(button(page, "Settings…")).toBeFocused();
    await openFromStart(page);
    await expect(copiesBox(page)).toBeChecked();
    expect(await copyKeys(page)).toEqual(["a"]);
    await expectNoPageProblems(page);
  });

  test("a copy of another page that came meanwhile changes nothing at first", async ({ page, context }) => {
    await ask(page, "a");
    const other = await context.newPage();
    await openApp(other);
    await putCopy(other, "b");
    await confirm(page).focus();
    await page.keyboard.press("Enter");
    await expect(live(page)).toHaveText("There is another recovery copy by now. Nothing was changed.");
    await expect(dialog(page).getByText(some(2))).toBeVisible();
    await expect(confirm(page)).toBeFocused();
    expect(await copyKeys(page)).toEqual(["a", "b"]);
    expect(await stored(page)).toEqual({});
    for (const key of ["c", "d"]) await putCopy(other, key);
    await page.waitForTimeout(SOON_MS);
    await confirm(page).click();
    await expect(live(page)).toHaveText("There are more recovery copies by now. Nothing was changed.");
    await expect(dialog(page).getByText(some(4))).toBeVisible();
    await page.waitForTimeout(SOON_MS);
    await confirm(page).click();
    await expect(live(page)).toHaveText(DONE);
    expect(await copyKeys(page)).toEqual([]);
    await expectNoPageProblems(page);
  });

  for (const where of ["the confirmation page", "the import page"] as const) {
    const press = where === "the import page" ? applyDelete : confirm;

    /** The page with copy "a", and a copy "b" that came meanwhile. */
    async function outdated(page: Page): Promise<void> {
      if (where === "the import page") {
        await start(page, "a");
        await openImport(page, { recovery: false });
      } else await ask(page, "a");
      await putCopy(page, "b");
    }

    test(`a double press on ${where} deletes no copy that wasn't shown`, async ({ page }) => {
      await outdated(page);
      // The first press has ended by the second one.
      await press(page).dblclick({ delay: 60 });
      await expect(live(page)).toHaveText("There is another recovery copy by now. Nothing was changed.");
      await expect(dialog(page).getByText(some(2))).toBeVisible();
      await page.waitForTimeout(SOON_MS);
      expect(await copyKeys(page)).toEqual(["a", "b"]);
      await press(page).click();
      await expect(copiesBox(page)).not.toBeChecked();
      expect(await copyKeys(page)).toEqual([]);
      await expectNoPageProblems(page);
    });

    test(`a held Enter on ${where} neither, until it is released`, async ({ page }) => {
      await outdated(page);
      await press(page).focus();
      for (let turn = 0; turn < 5; turn++) await page.keyboard.down("Enter");
      await expect(live(page)).toHaveText("There is another recovery copy by now. Nothing was changed.");
      await page.waitForTimeout(SOON_MS);
      for (let turn = 0; turn < 3; turn++) await page.keyboard.down("Enter");
      await page.waitForTimeout(200);
      expect(await copyKeys(page)).toEqual(["a", "b"]);
      await expect(press(page)).toBeFocused();
      await page.keyboard.up("Enter");
      await page.keyboard.press("Enter");
      await expect(copiesBox(page)).not.toBeChecked();
      expect(await copyKeys(page)).toEqual([]);
      await expectNoPageProblems(page);
    });

    test(`Enter pressed several times on ${where} neither`, async ({ page }) => {
      await outdated(page);
      await press(page).focus();
      for (let turn = 0; turn < 3; turn++) await page.keyboard.press("Enter");
      await page.waitForTimeout(200);
      expect(await copyKeys(page)).toEqual(["a", "b"]);
      await expectNoPageProblems(page);
    });
  }

  test("on that can't be stored says so and stays off, in another page too", async ({ page, context }) => {
    await start(page);
    const other = await context.newPage();
    await waitForRead(other);
    await openApp(other);
    await openFromStart(other);
    await page.bringToFront();
    await copiesBox(page).click();
    await expectStored(page, { recovery: false });
    await failPuts(page);
    await copiesBox(page).click();
    await expect(alert(page)).toHaveText("Recovery copies couldn't be turned on.");
    await expect(alert(page)).toBeFocused();
    await expect(copiesBox(page)).not.toBeChecked();
    if (test.info().project.name !== "webkit") await expect(copiesBox(other)).not.toBeChecked();
    expect(await stored(page)).toEqual({ recovery: false });
    await openImport(page, { mode: "dark", recovery: true });
    await applyButton(page).click();
    await expect(alert(page)).toHaveText("The import didn't work. Nothing was changed.");
    await expect(html(page)).toHaveCSS("color-scheme", "light dark");
    await button(dialog(page), "Back").click();
    await failPuts(page, false);
    await copiesBox(page).click();
    await expect(copiesBox(page)).toBeChecked();
    await expectStored(page, { recovery: true });
    for (const opened of [page, other]) await expectNoPageProblems(opened);
  });

  test("off and on are stored also after another setting's write failed", async ({ page }) => {
    await start(page);
    await failPuts(page);
    await box(dialog(page), "Calendar weeks").click();
    await expect(live(page)).toHaveText("The settings couldn't be stored. Settings last until you reload.");
    await failPuts(page, false);
    for (const on of [false, true]) {
      await copiesBox(page).click();
      await expectStored(page, { recovery: on });
      await expect(copiesBox(page)).toBeChecked({ checked: on });
    }
    await expectNoPageProblems(page);
  });

  test("a newer version's switch found while the dialog is open is said once", async ({ page }) => {
    await start(page);
    await putRecord(page, "settings", "recovery", NEWER_SWITCH);
    await recordTexts(live(page));
    await copiesBox(page).click();
    await expect(live(page)).toHaveText(NEWER_TEXT);
    await expect(live(page)).toBeInViewport();
    await expect(copiesBox(page)).toBeFocused();
    await expect(copiesBox(page)).toHaveAttribute("aria-disabled", "true");
    await expect(copiesBox(page)).toHaveAccessibleDescription(NEWER_TEXT);
    expect(await recorded(page)).toEqual([NEWER_TEXT]);
    await expectNoPageProblems(page);
  });

  test("an off that aborts changes nothing and says so, with copies and without", async ({ page }) => {
    await ask(page, "a");
    await failClears(page);
    await confirm(page).click();
    await expect(alert(page)).toHaveText(FAILED);
    await expect(alert(page)).toBeFocused();
    await expect(question(page)).toBeVisible();
    expect(await copyKeys(page)).toEqual(["a"]);
    expect(await stored(page)).toEqual({});
    await cancel(page).click();
    await expect(alert(page)).toHaveCount(0);
    await expect(copiesBox(page)).toBeChecked();
    await expect(copiesBox(page)).toBeFocused();
    await failClears(page, false);
    await copiesBox(page).click();
    await confirm(page).click();
    await expect(copiesBox(page)).not.toBeChecked();
    await copiesBox(page).click();

    await failClears(page);
    await copiesBox(page).click();
    await expect(alert(page)).toHaveText(FAILED);
    await expect(alert(page)).toBeFocused();
    await expect(copiesBox(page)).toBeChecked();
    await expectInside(copiesBox(page), content(page));
    await failClears(page, false);
    await copiesBox(page).click();
    await expect(copiesBox(page)).not.toBeChecked();
    await expect(alert(page)).toHaveCount(0);
    await expectStored(page, { recovery: false });
    await expectNoPageProblems(page);
  });

  test("while the transaction runs, the buttons don't act, and a page that closes ends normally", async ({ page }) => {
    await ask(page, "a");
    // It starts only once another transaction over the copies ends.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const request = indexedDB.open("urlaubsplaner");
          request.onsuccess = () => {
            const store = request.result.transaction("recovery", "readwrite").objectStore("recovery");
            let held = true;
            const hold = (): void => {
              store.count().onsuccess = () => {
                if (held) hold();
              };
            };
            hold();
            Object.assign(window, { letGo: () => (held = false) });
            resolve();
          };
        }),
    );
    await confirm(page).click();
    for (const one of [cancel(page), confirm(page)]) await expect(one).toHaveAttribute("aria-disabled", "true");
    await expect(confirm(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await cancel(page).click({ force: true });
    await expect(question(page)).toBeVisible();
    await forceClose(dialog(page));
    await expect(button(page, "Settings…")).toBeFocused();
    await page.evaluate(() => void (window as unknown as { letGo: () => void }).letGo());
    await expectStored(page, { recovery: false });
    expect(await copyKeys(page)).toEqual([]);
    await openFromStart(page);
    await expect(copiesBox(page)).not.toBeChecked();
    await expect(live(page)).toHaveText("");
    await expectNoPageProblems(page);
  });

  test("off in another page leaves the confirmation page, with the focus on the box", async ({ page, context, browserName }) => {
    test.skip(browserName === "webkit", "WebKit's BroadcastChannel delivers nothing on file:, not even within one page (2026-11-23).");
    await ask(page, "a");
    const other = await context.newPage();
    await waitForRead(other);
    await openApp(other);
    await openFromStart(other);
    await copiesBox(other).click();
    await confirm(other).click();
    await expect(copiesBox(other)).not.toBeChecked();
    await expect(question(page)).toHaveCount(0);
    await page.bringToFront();
    await expect(copiesBox(page)).toBeFocused();
    await expect(copiesBox(page)).not.toBeChecked();
    await expect(live(page)).toHaveText("");
    await other.bringToFront();
    await copiesBox(other).click();
    await expect(copiesBox(page)).toBeChecked();
    for (const opened of [page, other]) await expectNoPageProblems(opened);
  });

  test.describe("an import", () => {
    const OFF = { mode: "dark", recovery: false };

    test("that turns them off says so and deletes them with its values", async ({ page }) => {
      await start(page, "a", "b");
      await openImport(page, { ...OFF, later: 1 });
      await expect(rows(page)).toHaveText(["Color mode: now Auto, then Dark.", "Keep recovery copies: now on, then off."]);
      await expect(dialog(page).locator(".notice")).toHaveText([/“later”/, some(2)]);
      await expect(applyDelete(page)).toHaveAccessibleDescription(new RegExp(`${some(2)}$`));
      // A background would hide the content's scroll cue.
      for (const notice of await dialog(page).locator(".notice").all()) await expect(notice).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await applyDelete(page).click();
      await expect(title(page)).toBeFocused();
      await expect(live(page)).toHaveText("Settings imported and recovery copies deleted.");
      await expect(copiesBox(page)).not.toBeChecked();
      await expect(html(page)).toHaveCSS("color-scheme", "dark");
      expect(await stored(page)).toEqual(OFF);
      expect(await copyKeys(page)).toEqual([]);
      await openImport(page, { recovery: true });
      await expect(dialog(page).locator(".notice")).toHaveCount(0);
      await applyButton(page).click();
      await expect(live(page)).toHaveText("Settings imported.");
      await expect(copiesBox(page)).toBeChecked();
      await expectNoPageProblems(page);
    });

    test("that turns them off in another language says so in it", async ({ page }) => {
      await start(page, "a");
      await openImport(page, { ...OFF, language: "de" });
      await applyDelete(page).click();
      await expect(live(page)).toHaveText("Einstellungen importiert und Wiederherstellungskopien gelöscht.");
      await expect(html(page)).toHaveAttribute("lang", "de");
      expect(await stored(page)).toEqual({ ...OFF, language: "de" });
      await expectNoPageProblems(page);
    });

    test("without copies is a plain one, and changes nothing when one came meanwhile", async ({ page }) => {
      await start(page);
      await openImport(page, OFF);
      await expect(dialog(page).locator(".notice")).toHaveCount(0);
      await putCopy(page, "a");
      await applyButton(page).focus();
      await page.keyboard.press("Enter");
      await expect(live(page)).toHaveText("There is another recovery copy by now. Nothing was changed.");
      await expect(applyDelete(page)).toBeFocused();
      await expect(dialog(page).locator(".notice")).toHaveText(ONE);
      await expect(html(page)).toHaveCSS("color-scheme", "light dark");
      expect(await stored(page)).toEqual({});
      expect(await copyKeys(page)).toEqual(["a"]);
      await page.waitForTimeout(SOON_MS);
      await page.keyboard.press("Enter");
      await expect(live(page)).toHaveText("Settings imported and recovery copies deleted.");
      expect(await copyKeys(page)).toEqual([]);
      await expectNoPageProblems(page);
    });

    test("that warned changes nothing once the storage is lost", async ({ page, context }) => {
      await start(page, "a");
      await openImport(page, OFF);
      await expect(applyDelete(page)).toBeVisible();
      const other = await context.newPage();
      await openApp(other);
      await loseStorage(other);
      await expect(live(page)).toContainText("no recovery copies are written");
      await recordTexts(live(page));
      await applyDelete(page).click();
      await expect(alert(page)).toHaveText("The import didn't work. Nothing was changed.");
      await expect(alert(page)).toBeFocused();
      await expect(html(page)).toHaveCSS("color-scheme", "light dark");
      await expect(rows(page)).toHaveCount(2);
      expect((await recorded(page)).join()).not.toContain("deleted");
      for (const opened of [page, other]) await expectNoPageProblems(opened);
    });

    test("before the storage answered leaves the switch and the copies as they are", async ({ page }) => {
      await waitForRead(page);
      await openApp(page);
      await putCopy(page, "a");
      const held = await page.context().newPage();
      await holdOpen(held);
      await openApp(held);
      await openFromStart(held);
      await openImport(held, OFF);
      await expect(rows(held)).toHaveText(["Color mode: now Auto, then Dark."]);
      await applyButton(held).click();
      await expect(live(held)).toHaveText("Settings imported.");
      await held.evaluate(() => void (window as unknown as { letGo: () => void }).letGo());
      await expect(copiesBox(held)).toBeChecked();
      await expectStored(held, { mode: "dark" });
      expect(await copyKeys(held)).toEqual(["a"]);
      for (const opened of [page, held]) await expectNoPageProblems(opened);
    });

    for (const recovers of [false, true]) {
      test(`without the storage doesn't turn them ${recovers ? "on" : "off"} in another page`, async ({ page, context }) => {
        await start(page, "a");
        if (recovers) {
          await copiesBox(page).click();
          await confirm(page).click();
          await expect(copiesBox(page)).not.toBeChecked();
        }
        const without = await context.newPage();
        await without.addInitScript(() => void Object.defineProperty(window, "indexedDB", { configurable: true, value: undefined }));
        await openApp(without);
        await openFromStart(without);
        await openImport(without, { mode: "dark", recovery: recovers });
        await expect(rows(without)).toHaveText(["Color mode: now Auto, then Dark."]);
        await applyButton(without).click();
        await expect(live(without)).toHaveText("Settings imported.");
        // The message before it arrived.
        await expect(html(page)).toHaveCSS("color-scheme", test.info().project.name === "webkit" ? "light dark" : "dark");
        await expect(copiesBox(page)).toBeChecked({ checked: !recovers });
        expect(await copyKeys(page)).toEqual(recovers ? [] : ["a"]);
        for (const opened of [page, without]) await expectNoPageProblems(opened);
      });
    }

    test("that leaves the copies alone has no warning, and keeps them", async ({ page }) => {
      await start(page, "a");
      for (const settings of [{ mode: "dark" }, { mode: "light", recovery: true }]) {
        await openImport(page, settings);
        await expect(dialog(page).locator(".notice")).toHaveCount(0);
        await applyButton(page).click();
        await expect(live(page)).toHaveText("Settings imported.");
      }
      expect(await copyKeys(page)).toEqual(["a"]);
      await expectNoPageProblems(page);
    });

    test("whose transaction aborts changes nothing and says so", async ({ page }) => {
      await start(page, "a");
      await openImport(page, OFF);
      await failClears(page);
      await applyDelete(page).click();
      await expect(alert(page)).toHaveText("The import didn't work. Nothing was changed.");
      await expect(alert(page)).toBeFocused();
      await expect(html(page)).toHaveCSS("color-scheme", "light dark");
      expect(await stored(page)).toEqual({});
      expect(await copyKeys(page)).toEqual(["a"]);
      await page.keyboard.press("Escape");
      await expect(importButton(page)).toBeFocused();
      await expect(copiesBox(page)).toBeChecked();
      await expect(alert(page)).toHaveCount(0);
      await expectNoPageProblems(page);
    });
  });

  for (const width of [1280, 375, 320]) {
    for (const large of [false, true]) {
      test.describe(`${String(width)} px in German${large ? ", text at 200 %" : ""}`, () => {
        test.use({ locale: "de-DE", viewport: { width, height: 800 } });

        test("nothing scrolls sideways, and the buttons are in view", async ({ page }) => {
          await waitForRead(page);
          await openApp(page);
          if (large) await largeText(page);
          for (const key of ["a", "b"]) await putCopy(page, key);
          await openFromStart(page, "Einstellungen…");
          // What of `part` reaches beyond the content's edge.
          const fits = async (part: Locator): Promise<void> =>
            expect(
              await part.evaluate((element) => {
                const edge = element.closest(".content")!.getBoundingClientRect().right;
                return [...element.querySelectorAll("*")].filter((inner) => inner.getBoundingClientRect().right > edge + 0.5).map((inner) => inner.outerHTML.slice(0, 80));
              }),
            ).toEqual([]);
          await fits(recovery(page));
          await copiesBox(page).click();
          await expect(button(dialog(page), "Abbrechen")).toBeFocused();
          await fits(content(page));
          for (const name of ["Abbrechen", "Löschen und ausschalten"]) await expectInside(button(dialog(page), name), dialog(page));
          await button(dialog(page), "Abbrechen").click();
          // "Importieren…" may lie where it was.
          await afterDoublePress(page);
          await openImport(page, { recovery: false });
          await fits(content(page));
          for (const name of ["Zurück", "Übernehmen und Kopien löschen"]) await expectInside(button(dialog(page), name), dialog(page));
          await expectNoPageProblems(page);
        });
      });
    }
  }

  test.describe("axe", () => {
    test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
    // axe is injected as a script, which the app's CSP would block.
    test.use({ bypassCSP: true });

    for (const width of [1280, 375]) {
      for (const colorScheme of ["light", "dark"] as const) {
        test.describe(`${String(width)} px, ${colorScheme}`, () => {
          test.use({ colorScheme, viewport: { width, height: 800 } });

          test("the part, the confirmation page and the import's warning pass axe", async ({ page }) => {
            await start(page, "a");
            expect(await axeViolations(page)).toEqual([]);
            await copiesBox(page).click();
            await expect(cancel(page)).toBeFocused();
            expect(await axeViolations(page)).toEqual([]);
            await failClears(page);
            await confirm(page).click();
            await expect(alert(page)).toBeFocused();
            expect(await axeViolations(page)).toEqual([]);
            await cancel(page).click();
            await openImport(page, { recovery: false });
            expect(await axeViolations(page)).toEqual([]);
            await expectNoPageProblems(page);
          });
        });
      }
    }
  });
});

test.describe("without the storage", () => {
  const INTRO = "Applies on this device, not in the plan file. Changes apply at once.";
  const NO_COPIES = "Settings last until you reload, and no recovery copies are written. Save your plan as a file.";
  const MISSING = `This browser doesn't let restlos store anything here. ${NO_COPIES}`;
  const NEWER = `A newer version of restlos created this browser's data. This version can't read it. ${NO_COPIES}`;
  const UNWRITTEN = "The settings couldn't be stored. Settings last until you reload.";

  /** The box is a Tab stop that a press doesn't change; `description` says why. */
  async function expectNoCopies(page: Page, description: string): Promise<void> {
    await expect(copiesBox(page)).not.toBeChecked();
    await expect(copiesBox(page)).toHaveAttribute("aria-disabled", "true");
    await expect(copiesBox(page)).toHaveAccessibleDescription(description);
    await expect(recovery(page)).not.toContainText("restlos keeps changes in this browser");
    await expectIds(page);
    await copiesBox(page).focus();
    await page.keyboard.press("Space");
    await recovery(page).getByText("Keep recovery copies").click({ force: true });
    await expect(copiesBox(page)).not.toBeChecked();
    await expect(dialog(page).getByText("Delete recovery copies?")).toHaveCount(0);
  }

  for (const [name, text, refuse] of [
    ["missing", MISSING, () => void Object.defineProperty(window, "indexedDB", { configurable: true, value: undefined })],
    ["newer", NEWER, () => void indexedDB.open("urlaubsplaner", 99)],
  ] as const) {
    test(`${name}: the dialog says so, and its controls work`, async ({ page }) => {
      await page.addInitScript(refuse);
      await openApp(page);
      await openFromStart(page);
      await expect(dialog(page).getByText(text)).toBeVisible();
      await expect(dialog(page)).toHaveAccessibleDescription(`${INTRO} ${text}`);
      await expect(dialog(page).getByRole("alert")).toHaveCount(0);
      await button(dialog(page), "Dark").click();
      await expect(html(page)).toHaveCSS("color-scheme", "dark");
      await expect(live(page)).toHaveText("");
      await expectNoCopies(page, text);
      await expectNoPageProblems(page);
    });
  }

  test("that hasn't answered: the box waits, without a text", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => ({}) } });
    });
    await openApp(page);
    await openFromStart(page);
    await expect(dialog(page)).toHaveAccessibleDescription(INTRO);
    await expectNoCopies(page, "");
    await expectNoPageProblems(page);
  });

  test("with a switch of a newer version, no copies are possible, and the export leaves it out", async ({ page }) => {
    await waitForRead(page);
    await openApp(page);
    await putRecord(page, "settings", "recovery", NEWER_SWITCH);
    await page.reload();
    await openFromStart(page);
    // The other settings are stored.
    await expect(dialog(page)).toHaveAccessibleDescription(INTRO);
    await expect(live(page)).toHaveText("");
    await expectNoCopies(page, NEWER_TEXT);
    expect((JSON.parse(await exported(page)) as { settings: object }).settings).not.toHaveProperty("recovery");
    await page.evaluate(() => {
      IDBObjectStore.prototype.put = () => {
        throw new DOMException("", "QuotaExceededError");
      };
    });
    await box(dialog(page), "Calendar weeks").uncheck();
    await expect(live(page)).toHaveText(UNWRITTEN);
    await expectNoCopies(page, NEWER_TEXT);
    await expectNoPageProblems(page);
  });

  test("with a switch that can't be read, the dialog says that there is no storage", async ({ page }) => {
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const original = IDBObjectStore.prototype.get;
      let first = true;
      IDBObjectStore.prototype.get = function (this: IDBObjectStore, key: IDBValidKey | IDBKeyRange) {
        // The copies read it before the settings do.
        if (this.name === "settings" && key === "recovery" && first) {
          first = false;
          throw new DOMException("", "UnknownError");
        }
        return original.call(this, key);
      };
    });
    await waitForRead(page);
    await openApp(page);
    await openFromStart(page);
    await expect(dialog(page)).toHaveAccessibleDescription(`${INTRO} ${MISSING}`);
    await expectNoCopies(page, MISSING);
    await expectNoPageProblems(page);
  });

  test("lost by another page's upgrade while the dialog is open", async ({ page, context }) => {
    await waitForRead(page);
    const other = await context.newPage();
    await openApp(other);
    await openApp(page);
    await openFromStart(page);
    await expect(dialog(page)).toHaveAccessibleDescription(INTRO);
    await copiesBox(page).focus();
    await recordTexts(live(page));
    await loseStorage(other);
    await expect(live(page)).toHaveText(NEWER);
    await expect(dialog(page)).toHaveAccessibleDescription(`${INTRO} ${NEWER}`);
    await expect(copiesBox(page)).toBeFocused();
    expect(await recorded(page)).toEqual([NEWER]);
    await expectNoCopies(page, NEWER);
    // Said once: a change empties the line, and the next opening has it in the description only.
    await button(dialog(page), "Dark").click();
    await expect(live(page)).toHaveText("");
    await close(page);
    await openFromStart(page);
    await expect(dialog(page)).toHaveAccessibleDescription(`${INTRO} ${NEWER}`);
    await expect(live(page)).toHaveText("");
    await expectNoPageProblems(page);
  });

  test("lost by a change's failed write", async ({ page }) => {
    await page.addInitScript(() => {
      IDBObjectStore.prototype.put = () => {
        throw new DOMException("", "QuotaExceededError");
      };
    });
    await waitForRead(page);
    await openApp(page);
    await openFromStart(page);
    await expect(dialog(page)).toHaveAccessibleDescription(INTRO);
    await box(dialog(page), "Calendar weeks").uncheck();
    await expect(live(page)).toHaveText(UNWRITTEN);
    await expect(live(page)).toBeInViewport();
    expect((await live(page).boundingBox())!.height).toBeGreaterThan(10);
    await expect(dialog(page)).toHaveAccessibleDescription(`${INTRO} ${UNWRITTEN}`);
    await expect(box(dialog(page), "Calendar weeks")).not.toBeChecked();
    // The copies' switch is as it was.
    await expect(copiesBox(page)).toBeChecked();
    await expect(copiesBox(page)).not.toHaveAttribute("aria-disabled");
    await expectNoPageProblems(page);
  });
});

test.describe("narrow", () => {
  for (const width of [375, 320]) {
    for (const [locale, entry] of [
      ["de-DE", "Einstellungen…"],
      ["en-US", "Settings…"],
    ] as const) {
      test.describe(`${String(width)} px, ${locale}`, () => {
        test.use({ locale, viewport: { width, height: 800 } });

        test("nothing scrolls sideways", async ({ page }) => {
          await openApp(page);
          await openFromStart(page, entry);
          const content = dialog(page).locator(".content");
          const sizes = (): Promise<number[]> => content.evaluate((element) => [element.scrollWidth, element.clientWidth]);
          const [inner, outer] = await sizes();
          expect(inner).toBe(outer);
          // With an error and the default times' button, too.
          await dialog(page).locator("input[type=time]").nth(1).fill("13:00");
          await expect(dialog(page).locator("[aria-invalid=true]")).toHaveCount(1);
          const [innerError, outerError] = await sizes();
          expect(innerError).toBe(outerError);
          if (width === 375) expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
          await expectNoPageProblems(page);
        });
      });
    }
  }

  test.describe("at 375 px in German", () => {
    test.use({ locale: "de-DE", viewport: { width: 375, height: 800 } });

    test("the start screen doesn't scroll sideways", async ({ page }) => {
      await openApp(page);
      await expect(button(page, "Einstellungen…")).toBeInViewport();
      expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])).toEqual([375, 375]);
      await expectNoPageProblems(page);
    });
  });
});

test.describe("a message in the footer", () => {
  /** Opens the dialog of the start screen, in German, scrolled to its end. */
  async function openAtEnd(page: Page): Promise<void> {
    await openApp(page);
    await openFromStart(page, "Einstellungen…");
    await content(page).evaluate((element) => (element.scrollTop = element.scrollHeight));
  }

  for (const [width, height] of [
    [1280, 800],
    [375, 800],
  ] as const) {
    test.describe(`at ${String(width)} px in German`, () => {
      test.use({ locale: "de-DE", viewport: { width, height } });

      test("leaves the pressed Export in view", async ({ page }) => {
        await openAtEnd(page);
        await exported(page);
        await expect(live(page)).not.toHaveText("");
        await expect(exportButton(page)).toBeFocused();
        await expectInside(exportButton(page), content(page));
        await expectNoPageProblems(page);
      });

      test("of a refusal leaves Import in view", async ({ page }) => {
        await openAtEnd(page);
        await pick(page, PLAN);
        await expect(alert(page)).toBeFocused();
        await expectInside(importButton(page), content(page));
        await expectNoPageProblems(page);
      });
    });
  }

  for (const [width, height] of [
    [375, 812],
    [320, 640],
  ] as const) {
    test.describe(`with a text size of 200 % at ${String(width)} px in German`, () => {
      test.use({ locale: "de-DE", viewport: { width, height } });

      test("leaves room for the content and the actions", async ({ page }) => {
        await openApp(page);
        await largeText(page);
        await openFromStart(page, "Einstellungen…");
        await dialog(page).locator("input[type=time]").nth(1).fill("13:00");
        await expect(dialog(page).locator("[aria-invalid=true]")).toHaveCount(1);
        await pick(page, PLAN);
        await expect(alert(page)).toBeFocused();
        if (width === 375) expect((await content(page).boundingBox())!.height).toBeGreaterThanOrEqual(6 * 32);
        await expectInside(button(dialog(page), "Schließen"), dialog(page));
        // The text begins in view, and keys scroll it.
        const messages = alert(page).locator("..");
        const top = await messages.evaluate((element) => element.scrollTop);
        expect((await alert(page).boundingBox())!.y).toBeGreaterThanOrEqual((await messages.boundingBox())!.y - 0.5);
        expect(await messages.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
        expect(await messages.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
        await page.keyboard.press("ArrowDown");
        await expect.poll(() => messages.evaluate((element) => element.scrollTop)).toBeGreaterThan(top);
        await pick(page, "no JSON");
        await expect(alert(page)).toBeFocused();
        await button(dialog(page), "Schließen").click();
        await expect(dialog(page)).toBeHidden();
        await expectNoPageProblems(page);
      });
    });
  }
});

test.describe("the half-day fields in German", () => {
  test.use({ locale: "de-DE" });

  async function openFields(page: Page, width: number, large: boolean): Promise<{ x: number; y: number; width: number; height: number }[]> {
    await page.setViewportSize({ width, height: 812 });
    await openApp(page);
    if (large) await largeText(page);
    await openFromStart(page, "Einstellungen…");
    const found = [];
    for (const input of await dialog(page).locator("input[type=time]").all()) found.push((await input.boundingBox())!);
    expect(found).toHaveLength(4);
    return found;
  }

  test("at 375 px, a row's two fields share their top", async ({ page }) => {
    const [a, b, c, d] = await openFields(page, 375, false);
    expect(b!.y).toBe(a!.y);
    expect(d!.y).toBe(c!.y);
    expect(c!.y).toBeGreaterThan(a!.y);
  });

  test("at 320 px, they share their top or stand in one column", async ({ page }) => {
    const found = await openFields(page, 320, false);
    for (const [index, one] of found.entries()) {
      for (const other of found.slice(index + 1)) {
        if (other.x !== one.x) expect(Math.abs(other.y - one.y) < 1 || Math.abs(other.y - one.y) >= one.height).toBe(true);
      }
    }
  });

  test("with a text size of 200 % at 375 px, no field and no label overlaps another, and they fit the width", async ({ page }) => {
    const inputs = await openFields(page, 375, true);
    const labels = await dialog(page)
      .locator("label[for]:has(+ input[type=time])")
      .evaluateAll((elements) =>
        elements.map((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const { x, y, width, height } = range.getBoundingClientRect();
          return { x, y, width, height };
        }),
      );
    expect(labels).toHaveLength(4);
    for (const found of [inputs, labels]) {
      for (const [index, one] of found.entries()) {
        for (const other of found.slice(index + 1)) {
          const apart = one.x + one.width <= other.x || other.x + other.width <= one.x || one.y + one.height <= other.y || other.y + other.height <= one.y;
          expect(apart).toBe(true);
        }
      }
    }
    const fields = dialog(page).locator("fieldset.halves .fields");
    expect(await fields.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  });
});

test.describe("axe", () => {
  test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
  // axe is injected as a script, which the app's CSP would block.
  test.use({ bypassCSP: true });

  for (const width of [1280, 375]) {
    for (const colorScheme of ["light", "dark"] as const) {
      test.describe(`${String(width)} px, ${colorScheme}`, () => {
        test.use({ colorScheme, viewport: { width, height: 800 } });

        test("the start screen and the dialog pass axe", async ({ page }) => {
          await page.addInitScript(() => void Object.defineProperty(window, "indexedDB", { configurable: true, value: undefined }));
          await openApp(page);
          expect(await axeViolations(page)).toEqual([]);
          await openFromStart(page);
          // With the storage paragraph, an error and a filled live line.
          await field(page, "Morning to").fill("13:00");
          await button(dialog(page), "Close").focus();
          await expect(live(page)).not.toHaveText("");
          expect(await axeViolations(page)).toEqual([]);
          await pick(page, "no JSON");
          await expect(alert(page)).toBeFocused();
          expect(await axeViolations(page)).toEqual([]);
          await openImport(page, { ...CHANGED, language: "en", later: 1, weeks: 1 });
          expect(await axeViolations(page)).toEqual([]);
          await expectNoPageProblems(page);
        });
      });
    }
  }
});
