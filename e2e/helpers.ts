// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { expect, type Locator, type Page } from "@playwright/test";

/** The file URL of the built app (npm run build). */
export const APP_URL: string = new URL("../dist/restlos-urlaubsplaner.html", import.meta.url).href;

declare global {
  interface Window {
    /** CSP violations of the page, recorded by the init script of `openApp`. */
    __restlosCspViolations?: string[];
    /** axe-core, injected by `axeViolations`. */
    axe: typeof import("axe-core");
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
 * for `expectNoPageProblems`.
 */
export async function openApp(page: Page): Promise<void> {
  await open(page, APP_URL);
}

/** Clicks the start screen's only button, which opens the built-in example, and waits for the main screen. */
export async function openExampleFromStart(page: Page): Promise<void> {
  await page.getByRole("button").click();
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
export async function openGallery(page: Page, params: { section: string; locale: string; mode: string } | undefined): Promise<void> {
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
