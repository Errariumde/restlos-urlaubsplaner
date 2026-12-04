// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { expect, type Download, type Locator, type Page } from "@playwright/test";

/** The file URL of the built app (npm run build). */
export const APP_URL: string = new URL("../dist/restlos-urlaubsplaner.html", import.meta.url).href;

declare global {
  interface Window {
    /** CSP violations of the page, recorded by the init script of `openApp`. */
    __restlosCspViolations?: string[];
    /** axe-core, injected by `axeViolations`. */
    axe: typeof import("axe-core");
    /** The options of every call of the picker `stubFilePicker` puts in place. */
    __pickerCalls?: unknown[];
    /** The options of every call of the save picker `stubSavePicker` puts in place. */
    __savePickerCalls?: unknown[];
    /** What the stubbed handles wrote, one entry per closed write, with the handle's name. */
    __writes?: { name: string; text: string }[];
    /** The time stamp of every event of the page (`stopEventTime`). */
    __eventTime?: number;
  }
}

const AXE_PATH = new URL("../node_modules/axe-core/axe.min.js", import.meta.url).pathname;

/**
 * Injects axe-core and returns its WCAG 2.2 AA violations for the whole page but the elements `exclude` selects,
 * one line per node. The page must be opened with `test.use({ bypassCSP: true })`: the app's CSP blocks the
 * injected script.
 */
export async function axeViolations(page: Page, exclude: readonly string[] = []): Promise<{ id: string; nodes: string[] }[]> {
  await page.addScriptTag({ path: AXE_PATH });
  return page.evaluate(async (skipped) => {
    const context = { include: [document], exclude: [...skipped] };
    const result = await window.axe.run(context, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] });
    return result.violations.map((violation) => ({
      id: violation.id,
      nodes: violation.nodes.map((node) => `${node.target.join(" ")}: ${node.failureSummary ?? ""}`),
    }));
  }, exclude);
}

/**
 * WebKit reports this when a layout change under a resize makes a ResizeObserver callback resize again. It is
 * harmless (the notifications arrive in the next frame) and not an error of the app.
 */
const BENIGN_WEBKIT_ERRORS = new Set(["ResizeObserver loop completed with undelivered notifications."]);

/** The uncaught errors of each page opened with `openApp` or `openGallery`. */
const pageErrors = new WeakMap<Page, string[]>();

/** The warnings on the console of each page opened with `openApp` or `openGallery`. */
const pageWarnings = new WeakMap<Page, string[]>();

/** The file URL of the built component gallery (npm run build:gallery). */
export const GALLERY_URL: string = new URL("../dist-gallery/gallery.html", import.meta.url).href;

/**
 * Opens `url` and records what `expectNoPageProblems` checks. Every request that isn't `file:` or `blob:`
 * fails the test.
 */
async function open(page: Page, url: string): Promise<void> {
  page.on("request", (request) => {
    const requested = request.url();
    expect.soft(/^(file|blob):/.test(requested), `network request to ${requested}`).toBe(true);
  });
  const errors: string[] = [];
  pageErrors.set(page, errors);
  const warnings: string[] = [];
  pageWarnings.set(page, warnings);
  page.on("console", (message) => {
    if (message.type() === "warning") warnings.push(message.text());
  });
  // Only in WebKit: elsewhere the same message would point at a real resize loop of the app.
  const webkit = page.context().browser()?.browserType().name() === "webkit";
  page.on("pageerror", (error) => {
    if (!(webkit && BENIGN_WEBKIT_ERRORS.has(error.message))) errors.push(`${error.name}: ${error.message}`);
  });
  await page.addInitScript(() => {
    const violations: string[] = [];
    window.__restlosCspViolations = violations;
    document.addEventListener("securitypolicyviolation", (event) => {
      violations.push(`${event.effectiveDirective} blocked ${event.blockedURI || "inline code"}`);
    });
  });
  await page.goto(url);
}

/**
 * Opens the built app. Every request that isn't `file:` or `blob:` fails the test: the app makes no network
 * request (docs/dev/en/reference/security.md, "Network access"). CSP violations and uncaught page errors are recorded
 * for `expectNoPageProblems`. Waits for the app: it starts once the stored settings are read.
 */
export async function openApp(page: Page): Promise<void> {
  await open(page, APP_URL);
  await expect(page.locator("#app > *").first()).toBeAttached();
}

/**
 * Puts recovery copies of the example as a plan into the browser's storage and reloads: with changes ("Crash"), never
 * saved, downloaded and unchanged twice, and damaged. Their times are on 3 November 2026, in this order from 12:00 back.
 */
export async function openWithCopies(page: Page): Promise<void> {
  await openApp(page);
  const text = editedPlan(await exampleText(page), (file) => {
    file.id = "11111111-2222-4333-8444-555555555555";
    file.revision = 2;
  });
  await page.evaluate(async (plan) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("urlaubsplaner");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(request.error?.message));
    });
    const time = new Date(2026, 10, 3, 12, 0).getTime();
    const copy = (name: string, minutes: number, extra: object): object => ({
      app: "0",
      schema: 1,
      value: { id: "11111111-2222-4333-8444-555555555555", text: plan, revision: 2, neverSaved: false, downloaded: false, changed: true, name, time: time - minutes * 60_000, ...extra },
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("recovery", "readwrite");
      const store = transaction.objectStore("recovery");
      store.put(copy("Crash", 0, {}), "a");
      store.put(copy("New", 1, { neverSaved: true }), "b");
      store.put(copy("Download", 2, { downloaded: true, changed: false }), "c");
      store.put(copy("Other download", 3, { downloaded: true, changed: false }), "d");
      store.put(copy("Broken", 4, { revision: "two" }), "e");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error(transaction.error?.message));
    });
    db.close();
  }, text);
  await page.reload();
  await expect(page.locator("[data-copy]").first()).toBeVisible();
}

/** Clicks the start screen's "View example", which opens the built-in example, and waits for the main screen. */
export async function openExampleFromStart(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^(View example|Beispiel ansehen)$/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("restlos");
}

/**
 * Opens the app and the example with some of its file's values replaced: the keys of `edits.contract`, `edits.plan`
 * and `edits.root` overwrite those of the example's contract, plan and top level (the file is the page's data block).
 */
export async function openEditedExample(
  page: Page,
  edits: { contract?: Record<string, unknown>; plan?: Record<string, unknown>; root?: Record<string, unknown> },
): Promise<void> {
  await openApp(page);
  await page.evaluate((changes) => {
    const block = document.getElementById("example-plan");
    if (!block?.textContent) throw new Error("The page has no example data block");
    const file = JSON.parse(block.textContent) as Record<string, unknown> & { contract: object; plan: object };
    Object.assign(file.contract, changes.contract);
    Object.assign(file.plan, changes.plan);
    Object.assign(file, changes.root);
    block.textContent = JSON.stringify(file);
  }, edits);
  await openExampleFromStart(page);
}

/**
 * Opens the app and the example with three more Info sources after its own, so September 2027 has cells with one,
 * two and three lanes and a "+" (docs/dev/en/reference/day-cell.md, "Layers", item 4). The example's project phase
 * (6 September to 29 October) takes lane 0; the added runs pack in the order of the sources list:
 * 13 to 17 September takes lane 1, 15 to 16 September lane 2, and 16 September finds no free lane.
 */
export async function openExampleWithLanes(page: Page): Promise<void> {
  await openApp(page);
  await page.evaluate(() => {
    const block = document.getElementById("example-plan");
    if (!block?.textContent) throw new Error("The page has no example data block");
    const file = JSON.parse(block.textContent) as { sources: object[] };
    const info = (id: string, slot: string, dates: readonly string[]): object => ({
      id,
      name: { de: id, en: id },
      type: "info",
      color: { slot },
      visible: true,
      entries: dates.map((date) => ({ date })),
    });
    file.sources.push(
      info("lane-two", "accent-4", ["2027-09-13", "2027-09-14", "2027-09-15", "2027-09-16", "2027-09-17"]),
      info("lane-three", "accent-5", ["2027-09-15", "2027-09-16"]),
      info("lane-more", "accent-6", ["2027-09-16"]),
    );
    block.textContent = JSON.stringify(file);
  });
  await openExampleFromStart(page);
}

/**
 * The number of cells with lanes, by their lane count, with "+" added where the cell also shows a "+": for the
 * example of `openExampleWithLanes`, `{ "1": 51, "2": 3, "3": 1, "3+": 1 }`.
 */
export async function laneCounts(page: Page): Promise<Record<string, number>> {
  return page.locator("[role=gridcell]:has(.lanes, .more)").evaluateAll((cells) => {
    const counts: Record<string, number> = {};
    for (const cell of cells) {
      const key = String(cell.querySelectorAll(".lane").length) + (cell.querySelector(".more") ? "+" : "");
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  });
}

/**
 * The lanes that intersect their cell's day number, the digits and the weekday where the cell shows one
 * (docs/dev/en/reference/day-cell.md, "Layers", item 4), one line each: the cell's label, the lane's classes and both
 * rectangles (left, top, right, bottom). Only an overlap with an area counts; touching edges don't. The "+" is
 * not a lane and isn't compared.
 */
export async function numbersOverLanes(page: Page): Promise<string[]> {
  return page.locator("[role=gridcell]:has(.lane)").evaluateAll((cells) => {
    const found: string[] = [];
    const corners = (rect: DOMRect): string => [rect.left, rect.top, rect.right, rect.bottom].map((value) => value.toFixed(1)).join(", ");
    for (const cell of cells) {
      const number = cell.querySelector(".number");
      if (!number) continue;
      const range = document.createRange();
      range.selectNodeContents(number);
      const text = range.getBoundingClientRect();
      for (const lane of cell.querySelectorAll(".lane")) {
        const box = lane.getBoundingClientRect();
        const across = Math.min(text.right, box.right) - Math.max(text.left, box.left);
        const along = Math.min(text.bottom, box.bottom) - Math.max(text.top, box.top);
        if (across > 0 && along > 0) {
          const classes = lane.className.replace(/\s*svelte-\S+/g, "");
          found.push(`${cell.getAttribute("aria-label") ?? "?"}: ${classes} [${corners(box)}] over the number [${corners(text)}]`);
        }
      }
    }
    return found;
  });
}

/** The hint line's own live region; the main screen has another one for its revision notes. */
export function hintLive(page: Page): Locator {
  return page.getByTestId("hint-line").locator("[aria-live]");
}

/** Records every text the element gets from now on, as the page's `texts`, with its white space normalized as toHaveText does. */
export async function recordTexts(locator: Locator): Promise<void> {
  await locator.evaluate((element) => {
    const texts: string[] = [];
    Object.assign(window, { texts });
    new MutationObserver(() => texts.push(element.textContent.replace(/\s+/g, " ").trim())).observe(element, { childList: true, characterData: true, subtree: true });
  });
}

/** The texts recorded since recordTexts, each once in a row. */
export async function recorded(page: Page): Promise<string[]> {
  const texts = await page.evaluate(() => (window as unknown as { texts: string[] }).texts);
  return texts.filter((text, index) => text !== texts[index - 1]);
}

/** Opens the built gallery on one section, locale and mode (`?section=…&locale=…&mode=…`), or on the overview. */
export async function openGallery(page: Page, params: { section: string; locale: string; mode: string; scheme?: string } | undefined): Promise<void> {
  const search = params ? `?${new URLSearchParams(params).toString()}` : "";
  await open(page, GALLERY_URL + search);
}

// The specs run in Node; the project has no @types/node.
declare const process: { env: Record<string, string | undefined> };

/**
 * The browsers' environment without LD_LIBRARY_PATH, as in playwright.config.ts. A spec that sets its own
 * `launchOptions` replaces the config's and passes this again.
 */
export const BROWSER_ENV: Record<string, string> = Object.fromEntries(
  Object.entries(process.env).filter((entry): entry is [string, string] => entry[0] !== "LD_LIBRARY_PATH" && entry[1] !== undefined),
);

/** How the month columns' scroller sits around its last row, the month names repeated below the days. */
export interface ColumnsScroller {
  /** The months scroll sideways. */
  scrolls: boolean;
  /** The room a classic scrollbar takes below the content; 0 for an overlay scrollbar. */
  scrollbar: number;
  paddingEnd: number;
  /** From the block end of the last row to the block end of the scroller's client area (scrollbar excluded). */
  roomBelowLastRow: number;
}

/** Measures the month columns' scroller, the page's only grid. */
export async function columnsScroller(page: Page): Promise<ColumnsScroller> {
  return page.getByRole("grid").evaluate((element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    const clientEnd = box.top + element.clientTop + element.clientHeight;
    const cells = [...element.querySelectorAll(":scope > :last-child > *")];
    const lastEnd = Math.max(...cells.map((cell) => cell.getBoundingClientRect().bottom));
    return {
      scrolls: element.scrollWidth > element.clientWidth,
      scrollbar: element.offsetHeight - element.clientHeight - element.clientTop * 2,
      paddingEnd: parseFloat(getComputedStyle(element).paddingBlockEnd),
      roomBelowLastRow: clientEnd - lastEnd,
    };
  });
}

/** Fails the test if the page opened with `openApp` or `openGallery` had a CSP violation or an uncaught error. */
export async function expectNoPageProblems(page: Page): Promise<void> {
  const violations = await page.evaluate(() => window.__restlosCspViolations ?? ["the CSP recorder is missing"]);
  expect(violations, "CSP violations").toEqual([]);
  expect(pageErrors.get(page) ?? ["the page wasn't opened with openApp"], "page errors").toEqual([]);
}

/** Checks that the page, opened with `openApp` or `openGallery`, wrote no warning to the console. */
export function expectNoWarnings(page: Page): void {
  expect(pageWarnings.get(page) ?? [], "console warnings").toEqual([]);
}

/**
 * The limit of 300 ms for the look-ups at an open and at the start becomes 20 s: it is for a person, and a busy machine
 * may be slower. For every page load from now on. An open with a list counts its limit from the look-up's start, which
 * this doesn't stretch.
 */
export async function patientLookUps(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const wait = window.setTimeout.bind(window);
    window.setTimeout = ((run: () => void, ms?: number, ...rest: unknown[]) => wait(run, ms === 300 ? 20_000 : ms, ...rest)) as typeof window.setTimeout;
  });
}

/** The time stamps of all events stand still, for every page load from now on; `passEventTime` moves them on. */
export async function stopEventTime(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__eventTime = 1000;
    Object.defineProperty(Event.prototype, "timeStamp", { configurable: true, get: () => window.__eventTime });
  });
}

export async function passEventTime(page: Page, ms: number): Promise<void> {
  await page.evaluate((passed) => {
    window.__eventTime = (window.__eventTime ?? 0) + passed;
  }, ms);
}

/** Waits until the next press can't be the second one of a double press (docs/dev/en/reference/calendar-interaction.md, "Double press"). */
export const afterDoublePress = (page: Page): Promise<void> => page.waitForTimeout(550);

/**
 * Closes the dialog the way Chromium and the Firefox ESR do on an Escape without a user activation since the last
 * one: a `cancel` event the page can't prevent, then the close.
 */
export async function forceClose(dialog: Locator): Promise<void> {
  await dialog.evaluate((element: HTMLDialogElement) => {
    element.dispatchEvent(new Event("cancel", { cancelable: false }));
    element.close();
  });
}

// The specs run in Node; the project has no @types/node.
declare const Buffer: { from(text: string): unknown };

/** A JSON file for `setInputFiles`, with the given name and text. */
export function jsonFile(name: string, text: string): { name: string; mimeType: string; buffer: unknown } {
  return { name, mimeType: "application/json", buffer: Buffer.from(text) };
}

/** A calendar file to pick, with `text`. */
export function icsFile(name: string, text: string): { name: string; mimeType: string; buffer: unknown } {
  return { name, mimeType: "text/calendar", buffer: Buffer.from(text) };
}

/** The id and the name of the plan of the fixtures `urlaub-2028.urlaub.json` (revision 2) and `urlaub-2028-alt.urlaub.json` (revision 1). */
export const PLAN_2028 = "e2e-urlaub-2028";

/**
 * A calendar file of restlos for a plan over 2028 as the writer writes it (docs/dev/en/reference/calendar-file.md,
 * "Format"): an all-day event of a full day of leave for each of `days`. The event of a day in `moved` lies a week
 * later than its span, as after a move in a calendar. `head` replaces the calendar's own properties.
 */
export function ownIcs(
  name: string,
  options: { readonly revision?: number; readonly days: readonly string[]; readonly moved?: readonly string[]; readonly head?: readonly string[] },
): { name: string; mimeType: string; buffer: unknown } {
  const compact = (iso: string, later = 0): string => {
    const [year, month, day] = iso.split("-").map(Number) as [number, number, number];
    return new Date(Date.UTC(year, month - 1, day + later)).toISOString().slice(0, 10).replaceAll("-", "");
  };
  const head = options.head ?? ["X-WR-CALNAME:Urlaub 2028", `X-RESTLOS-PLAN:"${PLAN_2028}"`, `X-RESTLOS-REVISION:${String(options.revision ?? 2)}`, "X-RESTLOS-PERIOD:2028-01/2028-12"];
  const events = options.days.flatMap((iso, index) => {
    const shift = options.moved?.includes(iso) === true ? 7 : 0;
    return [
      "BEGIN:VEVENT",
      `UID:e2e-${String(index)}@restlos`,
      "DTSTAMP:20261126T120000Z",
      `DTSTART;VALUE=DATE:${compact(iso, shift)}`,
      `DTEND;VALUE=DATE:${compact(iso, shift + 1)}`,
      "SUMMARY:Urlaub",
      "TRANSP:OPAQUE",
      `X-RESTLOS-SPAN:${iso} 0 1 leave`,
      "END:VEVENT",
    ];
  });
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//restlos//restlos-urlaubsplaner//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...head, ...events, "END:VCALENDAR"];
  return icsFile(name, lines.map((line) => `${line}\r\n`).join(""));
}

/** The text of the example plan, the page's data block. */
export async function exampleText(page: Page): Promise<string> {
  const text = await page.locator("#example-plan").textContent();
  if (!text) throw new Error("The page has no example data block");
  return text;
}

/** The plan file `text` after `edit` changed its parsed form, as JSON text again. */
export function editedPlan(
  text: string,
  edit: (file: Record<string, unknown> & { contract: Record<string, unknown>; plan: Record<string, unknown> }) => void,
): string {
  const file = JSON.parse(text) as Record<string, unknown> & { contract: Record<string, unknown>; plan: Record<string, unknown> };
  edit(file);
  return JSON.stringify(file);
}

/** Opens `file` through the page's file input, as the file picker does. */
export async function openThroughInput(page: Page, file: ReturnType<typeof jsonFile>): Promise<void> {
  await page.locator("input[type=file]").setInputFiles(file);
}

/**
 * Slows the engine workers the page starts from now on, for the tests of the progress and of Cancel. An init
 * script, so it runs before `openApp`: it puts a prelude before the source of every `text/javascript` blob, which
 * is how the page starts its workers. With `stepDelay`, every `setTimeout` waits that many milliseconds and
 * `performance.now` advances by 1,000,000 per call, so the check runs one step per time slice. With
 * `messageDelay`, the worker handles each message that many milliseconds late, except the open of the built-in
 * example, so a test can open the example first. The app's code is unchanged.
 */
export async function slowWorker(page: Page, options: { messageDelay?: number; stepDelay?: number }): Promise<void> {
  await page.addInitScript((settings: { messageDelay?: number; stepDelay?: number }) => {
    const lines = ["(() => {", "const wait = self.setTimeout.bind(self);"];
    if (settings.stepDelay !== undefined) {
      lines.push(
        `self.setTimeout = (run, _delay, ...args) => wait(run, ${String(settings.stepDelay)}, ...args);`,
        "let now = 0;",
        'Object.defineProperty(performance, "now", { configurable: true, value: () => (now += 1000000) });',
      );
    }
    if (settings.messageDelay !== undefined) {
      lines.push(
        "let handler = null;",
        'Object.defineProperty(self, "onmessage", { configurable: true, get: () => handler, set: (value) => { handler = value; } });',
        "const example = (data) => data?.type === \"open\" && data.example === true;",
        `self.addEventListener("message", (event) => wait(() => handler?.(event), example(event.data) ? 0 : ${String(settings.messageDelay)}));`,
      );
    }
    lines.push("})();\n");
    const prelude = lines.join("\n");
    const Original = window.Blob;
    window.Blob = class extends Original {
      constructor(parts?: BlobPart[], options?: BlobPropertyBag) {
        super(options?.type === "text/javascript" ? [prelude, ...(parts ?? [])] : parts, options);
      }
    };
  }, options);
}

/** Records the type of each Blob whose URL the page makes from here on, as a download does; returns what reads them. */
export async function recordDownloadTypes(page: Page): Promise<() => Promise<readonly string[]>> {
  const types = await page.evaluateHandle(() => {
    const made: string[] = [];
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob: Blob | MediaSource): string => {
      if (blob instanceof Blob) made.push(blob.type);
      return original(blob);
    };
    return made;
  });
  return () => types.jsonValue();
}

/**
 * Takes File System Access's picker away before the page loads, so the app opens files through its file input,
 * as in the Firefox ESR, and a test can wait for the `filechooser` event. Changes nothing where the browser has no
 * such picker (Firefox, WebKit).
 */
export async function useFileInput(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if ("showOpenFilePicker" in window) Object.defineProperty(window, "showOpenFilePicker", { configurable: true, value: undefined });
  });
}

/**
 * Puts a stand-in for File System Access's picker in place before the page loads: it records its options in
 * `window.__pickerCalls` and gives one handle with `file`, or rejects as the user's cancel does. The handle
 * answers `requestPermission` with `permission` and records what it writes in `window.__writes`.
 */
export async function stubFilePicker(page: Page, file: { name: string; text: string } | "cancel", permission: "granted" | "denied" = "granted"): Promise<void> {
  await page.addInitScript(
    ({ picked, answer }: { picked: { name: string; text: string } | "cancel"; answer: "granted" | "denied" }) => {
      const calls: unknown[] = [];
      window.__pickerCalls = calls;
      const written = (window.__writes ??= []);
      Object.defineProperty(window, "showOpenFilePicker", {
        configurable: true,
        value: (options: unknown) => {
          calls.push(options);
          if (picked === "cancel") return Promise.reject(new DOMException("", "AbortError"));
          const handle = {
            kind: "file",
            name: picked.name,
            getFile: () => Promise.resolve(new File([picked.text], picked.name, { type: "application/json" })),
            requestPermission: () => Promise.resolve(answer),
            createWritable: () => {
              const parts: string[] = [];
              return Promise.resolve({
                write: (part: string) => Promise.resolve(void parts.push(part)),
                close: () => Promise.resolve(void written.push({ name: picked.name, text: parts.join("") })),
                abort: () => Promise.resolve(),
              });
            },
          };
          return Promise.resolve([handle]);
        },
      });
    },
    { picked: file, answer: permission },
  );
}

/**
 * Puts a stand-in for File System Access's save picker in place before the page loads: it records its options in
 * `window.__savePickerCalls` and gives a handle called `picked.name` that may write and records what it writes in
 * `window.__writes`, or rejects as the user's cancel does.
 */
export async function stubSavePicker(page: Page, picked: { name: string } | "cancel"): Promise<void> {
  await page.addInitScript((target: { name: string } | "cancel") => {
    const calls: unknown[] = [];
    window.__savePickerCalls = calls;
    const written = (window.__writes ??= []);
    Object.defineProperty(window, "showSaveFilePicker", {
      configurable: true,
      value: (options: unknown) => {
        calls.push(options);
        if (target === "cancel") return Promise.reject(new DOMException("", "AbortError"));
        const handle = {
          kind: "file",
          name: target.name,
          requestPermission: () => Promise.resolve("granted"),
          createWritable: () => {
            const parts: string[] = [];
            return Promise.resolve({
              write: (part: string) => Promise.resolve(void parts.push(part)),
              close: () => Promise.resolve(void written.push({ name: target.name, text: parts.join("") })),
              abort: () => Promise.resolve(),
            });
          },
        };
        return Promise.resolve(handle);
      },
    });
  }, picked);
}

/** What the stubbed handles of `stubFilePicker` and `stubSavePicker` wrote so far. */
export async function writes(page: Page): Promise<{ name: string; text: string }[]> {
  return page.evaluate(() => window.__writes ?? []);
}

/**
 * Takes File System Access's save picker away before the page loads, so a file without a handle is saved as a
 * download in every browser, as in the Firefox ESR. Changes nothing where the browser has no such picker.
 */
export async function useDownload(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if ("showSaveFilePicker" in window) Object.defineProperty(window, "showSaveFilePicker", { configurable: true, value: undefined });
  });
}

/**
 * Drags `files` and `text` onto the page and drops them, as synthetic `dragenter`, `dragover` and `drop` events on
 * `document.body` with one `DataTransfer`. Returns whether the page prevented the drop, which keeps the browser
 * from opening what was dropped in place of the app.
 */
export async function dropFiles(page: Page, files: { name: string; text: string }[], text?: string): Promise<boolean> {
  return page.evaluate(
    ({ dropped, plain }) => {
      const transfer = new DataTransfer();
      for (const file of dropped) transfer.items.add(new File([file.text], file.name, { type: "application/json" }));
      if (plain !== undefined) transfer.items.add(plain, "text/plain");
      const fire = (type: string): boolean => document.body.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }));
      fire("dragenter");
      fire("dragover");
      return !fire("drop");
    },
    { dropped: files, plain: text },
  );
}

/**
 * The text of a download, read in the page through a file input of its own: the specs have only the few Node declarations under `tests/`.
 * The input is removed again, so the app's file input stays the only one.
 */
export async function downloadedText(page: Page, download: Download): Promise<string> {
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
  const text = await input.evaluate((element) => {
    const file = element.files?.[0];
    element.remove();
    return file === undefined ? "" : file.text();
  });
  return text;
}
