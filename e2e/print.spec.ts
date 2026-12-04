// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Printing (docs/dev/en/reference/print.md, "Printing" and "The wall sheets"): the print root and its mount rules,
// Ctrl+P in each view through the browser's print events, which the tests send themselves since headless browsers
// can't show a print dialog, what print media shows with and without a dialog or a popover open, the light scheme
// in a dark mode, and in Chromium each sheet's pages, size and orientation in a PDF.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoPageProblems, openApp, openExampleFromStart } from "./helpers.ts";

test.use({ locale: "en-GB", colorScheme: "light", viewport: { width: 1280, height: 800 } });

const root = (page: Page): Locator => page.locator("body > section.print-root");
const sheet = (page: Page): Locator => root(page).locator("[data-sheet]");
const pageStyle = (page: Page): Locator => page.locator("head > style#print-page");
const button = (within: Page | Locator, name: string): Locator => within.getByRole("button", { name, exact: true });

const beforePrint = (page: Page): Promise<void> => page.evaluate(() => void window.dispatchEvent(new Event("beforeprint")));
const afterPrint = (page: Page): Promise<void> => page.evaluate(() => void window.dispatchEvent(new Event("afterprint")));

/** A day of leave: its ISO date for a whole day, or the date with its share. */
type LeaveDay = string | { readonly date: string; readonly take: string };

/** Opens the app and the example, its period changed to end at `to` (a year and month), with `sources` more calendar sources and leave on `days` too. */
async function openExample(page: Page, to = "2027-12", sources = 0, days: readonly LeaveDay[] = []): Promise<void> {
  await openApp(page);
  await page.evaluate(
    ({ end, count, more }) => {
      const block = document.getElementById("example-plan");
      if (!block?.textContent) throw new Error("The page has no example data block");
      const file = JSON.parse(block.textContent) as { plan: { range: { to: string }; days: unknown[] }; sources: unknown[] };
      file.plan.range.to = end;
      for (const day of more) file.plan.days.push(typeof day === "string" ? { date: day, take: "1" } : day);
      // Each on a day of its own, with a long name.
      for (let index = 0; index < count; index++) {
        const date = `2027-${String((index % 12) + 1).padStart(2, "0")}-${String(10 + Math.floor(index / 12)).padStart(2, "0")}`;
        const name = `Source ${String(index + 1)} with a rather long name for the legend`;
        file.sources.push({ id: `extra-${String(index)}`, name: { de: name, en: name }, type: "info", color: { slot: "accent-1" }, visible: true, entries: [{ match: { type: "once", date }, name }] });
      }
      block.textContent = JSON.stringify(file);
    },
    { end: to, count: sources, more: days },
  );
  await openExampleFromStart(page);
}

/** Nothing of the sheet is left, and the page is as it was. */
async function expectRemoved(page: Page, title: string): Promise<void> {
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveClass(/\bprinting\b/);
  await expect(pageStyle(page)).toHaveCount(0);
  await expect(page).toHaveTitle(title);
}

test.describe("Ctrl+P", () => {
  test("the print root is a hidden child of body, empty until a print", async ({ page }) => {
    await openExample(page);
    await expect(root(page)).toHaveCount(1);
    await expect(root(page)).toHaveAttribute("aria-hidden", "true");
    await expect(root(page)).toBeHidden();
    await expect(sheet(page)).toHaveCount(0);
  });

  test("in the tiles view prints the month tiles, and afterprint removes them", async ({ page }) => {
    await openExample(page);
    const title = await page.title();
    await beforePrint(page);
    await expect(sheet(page)).toHaveAttribute("data-sheet", "tiles");
    await expect(page.locator("html")).toHaveClass(/\bprinting\b/);
    await expect(pageStyle(page)).toHaveJSProperty("textContent", "@page { size: 210mm 297mm; margin: 10mm; }");
    await expect(page).toHaveTitle(`Leave 2027 – ${title}`);
    await expect(sheet(page).locator("h1")).toHaveText("Leave 2027");
    await expect(sheet(page).locator(".tile")).toHaveCount(12);
    // The app's calendar weeks, and no allowance line.
    await expect(sheet(page).locator(".tile").first().locator(".head").first()).toHaveText("Wk");
    await expect(sheet(page).getByText(/^Allowance/)).toHaveCount(0);
    await afterPrint(page);
    await expectRemoved(page, title);
  });

  test("in the columns view prints the year band, and the next key or pointer input removes it", async ({ page }) => {
    await openExample(page);
    await button(page, "Columns").click();
    const title = await page.title();
    await beforePrint(page);
    await expect(sheet(page)).toHaveAttribute("data-sheet", "band");
    await expect(pageStyle(page)).toHaveJSProperty("textContent", "@page { size: 297mm 210mm; margin: 10mm; }");
    await expect(sheet(page).locator("tbody tr")).toHaveCount(31);
    await expect(sheet(page).locator("thead th")).toHaveText(["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]);
    // 1 January 2027 is a public holiday, a Friday; 4 January is in the first calendar week and has another plan's leave.
    const january = sheet(page).locator("tbody tr").nth(0).locator("td").first();
    await expect(january).toContainText("Fri");
    await expect(january).toContainText("H");
    await expect(january).toContainText("New Year's Day");
    await expect(sheet(page).locator("tbody tr").nth(3).locator("td").first()).toContainText("Wk 1");
    await page.keyboard.press("Shift");
    await expectRemoved(page, title);
    await beforePrint(page);
    await expect(sheet(page)).toHaveAttribute("data-sheet", "band");
    await page.locator("body").dispatchEvent("pointerdown");
    await expectRemoved(page, title);
  });

  test("follows the app's alignment and calendar weeks", async ({ page }) => {
    await openExample(page);
    await button(page, "Columns").click();
    await page.getByRole("checkbox", { name: "Align by weekday" }).check();
    await page.getByRole("checkbox", { name: "Calendar weeks" }).uncheck();
    await beforePrint(page);
    const rows = sheet(page).locator("tbody tr");
    await expect(rows.first().locator("th")).toHaveText("Mon");
    // January 2027 starts on a Friday: its column is empty until the fifth row.
    await expect(rows.nth(3).locator("td").first()).toBeEmpty();
    await expect(rows.nth(4).locator("td").first()).toContainText("1");
    await expect(sheet(page).getByText(/^Wk \d+$/)).toHaveCount(0);
    await afterPrint(page);
  });

  test("mounts the sheet of the view anew at every print", async ({ page }) => {
    await openExample(page);
    await beforePrint(page);
    await expect(sheet(page)).toHaveAttribute("data-sheet", "tiles");
    await beforePrint(page);
    await expect(sheet(page)).toHaveCount(1);
    await afterPrint(page);
    await button(page, "Columns").click();
    await beforePrint(page);
    await expect(sheet(page)).toHaveAttribute("data-sheet", "band");
    await afterPrint(page);
  });

  test("on the start screen mounts no sheet: the page prints as it is", async ({ page }) => {
    await openApp(page);
    await beforePrint(page);
    await expect(sheet(page)).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveClass(/\bprinting\b/);
  });
});

test.describe("print media", () => {
  test("shows only the sheet, also with a popover and a dialog open", async ({ page }) => {
    await openExample(page);
    // A popover that only a script closes; the app's menus close themselves when print media changes the layout.
    await page.evaluate(() => {
      const popover = document.createElement("div");
      popover.popover = "manual";
      popover.id = "test-popover";
      popover.textContent = "A popover";
      document.body.append(popover);
      popover.showPopover();
    });
    const popover = page.locator("#test-popover");
    await expect(popover).toBeVisible();
    await beforePrint(page);
    await page.emulateMedia({ media: "print" });
    await expect(root(page)).toBeVisible();
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator("#app")).toBeHidden();
    expect(await popover.evaluate((element) => ({ open: element.matches(":popover-open"), display: getComputedStyle(element).display }))).toEqual({ open: true, display: "none" });
    await page.emulateMedia({ media: "screen" });
    await expect(popover).toBeVisible();
    await afterPrint(page);
    await expect(root(page)).toBeHidden();
    await popover.evaluate((element) => (element as HTMLElement).hidePopover());

    await button(page, "File").click();
    await button(page, "Export as calendar file…").click();
    const dialog = page.locator("dialog[open]");
    await expect(dialog).toBeVisible();
    await beforePrint(page);
    await page.emulateMedia({ media: "print" });
    await expect(sheet(page)).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.locator("#app")).toBeHidden();
    await page.emulateMedia({ media: "screen" });
    await expect(dialog).toBeVisible();
    await expect(root(page)).toBeHidden();
  });

  test("without a mounted sheet shows the app", async ({ page }) => {
    await openExample(page);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("#app")).toBeVisible();
    await expect(root(page)).toBeHidden();
  });

  /** The print root's and a day's colours, and the page's, under print media with the view's sheet mounted. */
  async function paperLooks(page: Page, forcedColors: "active" | "none" = "none"): Promise<Record<string, string>> {
    await beforePrint(page);
    await page.emulateMedia({ media: "print", forcedColors });
    return await page.evaluate(() => {
      const sheetRoot = document.querySelector<HTMLElement>("body > .print-root")!;
      const day = document.querySelector<HTMLElement>(".print-root .paper-day");
      return {
        scheme: getComputedStyle(sheetRoot).colorScheme,
        ink: getComputedStyle(sheetRoot).color,
        paper: getComputedStyle(sheetRoot).backgroundColor,
        body: getComputedStyle(document.body).backgroundColor,
        html: getComputedStyle(document.documentElement).colorScheme,
        day: day ? getComputedStyle(day).color : "",
      };
    });
  }

  const PAPER_LOOKS = { scheme: "light", ink: "rgb(0, 0, 0)", paper: "rgb(255, 255, 255)", body: "rgb(255, 255, 255)", html: "light", day: "rgb(0, 0, 0)" };

  test.describe("in the app's dark mode", () => {
    test("prints in the light scheme on white paper, black text", async ({ page }) => {
      await openExample(page);
      await button(page, "Dark").click();
      await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
      expect(await paperLooks(page)).toEqual(PAPER_LOOKS);
      await page.emulateMedia({ media: "screen" });
      await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe("rgb(255, 255, 255)");
    });
  });

  test.describe("in forced colours, the system dark", () => {
    test.skip(({ browserName }) => browserName !== "chromium", "only Chromium emulates forced colours");
    test.use({ colorScheme: "dark" });

    test("prints black on white all the same", async ({ page }) => {
      await openExample(page);
      expect(await paperLooks(page, "active")).toEqual(PAPER_LOOKS);
      expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
    });
  });

  test("a share's letter stays whole in its cell, and the share's text isn't cut, on the tiles and the band", async ({ page }) => {
    // Wednesday to Friday, and a Monday, which starts a calendar week, in February 2027.
    const shares = [
      { date: "2027-02-10", take: "1/32" },
      { date: "2027-02-11", take: "31/32" },
      { date: "2027-02-12", take: "3/32" },
      { date: "2027-02-15", take: "1/16" },
    ];
    await openExample(page, "2027-12", 0, shares);
    for (const view of ["Tiles", "Columns"]) {
      await button(page, view).click();
      await beforePrint(page);
      await page.emulateMedia({ media: "print" });
      const days =
        view === "Tiles"
          ? shares.map(({ date }) => sheet(page).locator(".tile").nth(1).locator(".paper-day", { has: page.locator(".label", { hasText: new RegExp(`^${String(Number(date.slice(8)))}$`) }) }))
          : shares.map(({ date }) => sheet(page).locator("tbody tr").nth(Number(date.slice(8)) - 1).locator("td").nth(1).locator(".paper-day"));
      for (const [index, day] of days.entries()) {
        const fit = await day.evaluate((element) => {
          const cell = element.parentElement!.getBoundingClientRect();
          const inside = (box: DOMRect): boolean => box.left >= cell.left - 0.5 && box.right <= cell.right + 0.5 && box.top >= cell.top - 0.5 && box.bottom <= cell.bottom + 0.5;
          const letter = element.querySelector<HTMLElement>(".letter");
          const share = element.querySelector<HTMLElement>(".share");
          const whole = document.querySelector<HTMLElement>(".print-root .paper-day .marks");
          return {
            letter: letter?.textContent,
            share: share?.textContent,
            letterInside: letter !== null && inside(letter.getBoundingClientRect()),
            shareInside: share !== null && inside(share.getBoundingClientRect()) && share.scrollWidth <= share.clientWidth,
            letterSize: letter === null ? "" : getComputedStyle(letter).fontSize,
            wholeSize: whole === null ? "" : getComputedStyle(whole).fontSize,
          };
        });
        expect(fit, `${view} ${shares[index]!.date}`).toEqual({ letter: "L", share: shares[index]!.take, letterInside: true, shareInside: true, letterSize: fit.wholeSize, wholeSize: fit.wholeSize });
      }
      await page.emulateMedia({ media: "screen" });
      await afterPrint(page);
    }
  });

  test("the legend lists every printed source, as many lines as it needs, and every source number in a cell is in it", async ({ page }) => {
    await openExample(page, "2027-12", 30);
    for (const view of ["Tiles", "Columns"]) {
      await button(page, view).click();
      await beforePrint(page);
      await page.emulateMedia({ media: "print" });
      const legend = sheet(page).locator(".legend").first();
      await expect(legend.locator("li", { hasText: /^\s*\d+ Source \d+ with/ })).toHaveCount(30);
      const fits = await legend.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const items = [...element.children].map((item) => item.getBoundingClientRect());
        return element.scrollHeight <= element.clientHeight && items.every((item) => item.bottom <= box.bottom + 0.5 && item.right <= box.right + 0.5);
      });
      expect(fits).toBe(true);
      // The months come after the legend.
      const below = await sheet(page).evaluate((element) => {
        const legendBox = element.querySelector(".legend")!.getBoundingClientRect();
        const months = element.querySelector(".tile, table")!.getBoundingClientRect();
        return months.top >= legendBox.bottom;
      });
      expect(below).toBe(true);
      const listed = new Set((await legend.locator("li").allTextContents()).map((text) => text.trim().split(" ")[0]));
      const numbers = (await sheet(page).locator(".numbers").allTextContents()).flatMap((text) => text.trim().split(" "));
      expect(numbers.length).toBeGreaterThan(0);
      expect(numbers.filter((number) => !listed.has(number))).toEqual([]);
      await page.emulateMedia({ media: "screen" });
      await afterPrint(page);
    }
  });
});

test.describe("the print dialog", () => {
  /** Each call of `window.print`: the sheet mounted then, and the event it came in. Headless Firefox never returns from the real one. */
  async function stubPrint(page: Page): Promise<void> {
    await page.addInitScript(() => {
      const calls: { sheet: string | null; event: string | undefined; title: string }[] = [];
      Object.assign(window, { printCalls: calls });
      window.print = () => {
        calls.push({ sheet: document.querySelector("body > .print-root [data-sheet]")?.getAttribute("data-sheet") ?? null, event: window.event?.type, title: document.title });
      };
    });
  }
  const printCalls = (page: Page): Promise<{ sheet: string | null; event: string | undefined; title: string }[]> =>
    page.evaluate(() => (window as unknown as { printCalls: { sheet: string | null; event: string | undefined; title: string }[] }).printCalls);

  const dialog = (page: Page): Locator => page.locator("dialog#print-dialog");
  const title = (page: Page): Locator => dialog(page).getByRole("heading", { level: 2 });
  const printButton = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Print…|Drucken…)$/ });
  const radio = (page: Page, name: RegExp): Locator => dialog(page).getByRole("radio", { name });
  const rows = (page: Page): Locator => dialog(page).getByRole("group", { name: /^(Periods on the sheet|Zeiträume auf dem Blatt)$/ });
  const OVERVIEW = /^Leave overview \(A4 portrait\)/;
  const BAND = /^Year band \(A4 landscape\)/;
  const TILES = /^Month tiles \(A4 portrait\)/;

  /** Opens the dialog from the File or More menu. */
  async function openDialog(page: Page): Promise<void> {
    await page.getByRole("button", { name: /^(File|Datei|More|Mehr)$/ }).click();
    await page.getByRole("button", { name: /^(Print…|Drucken…)$/ }).click();
    await expect(title(page)).toBeFocused();
    // A click within half a second near the menu's entry would be the second press of a double one, which does nothing.
    await page.waitForTimeout(500);
  }

  /** Presses Tab until `target` has the focus, at most `most` times. */
  async function tabTo(page: Page, target: Locator, most = 4): Promise<void> {
    for (let press = 0; press < most && !(await target.evaluate((element) => element === document.activeElement)); press++) await page.keyboard.press("Tab");
    await expect(target).toBeFocused();
  }

  async function start(page: Page): Promise<void> {
    await stubPrint(page);
    await openExample(page);
    await openDialog(page);
  }

  /** Chooses the leave overview and waits for its rows. */
  async function overview(page: Page): Promise<void> {
    await radio(page, OVERVIEW).check();
    await expect(rows(page).getByRole("checkbox").first()).toBeVisible();
    await expect(rows(page)).not.toHaveAttribute("aria-busy");
  }

  for (const [width, opener, menu] of [
    [1280, "Datei", "Dateibefehle und Einstellungen"],
    [375, "Mehr", "Weitere Optionen"],
  ] as const) {
    test.describe(`at ${String(width)} px in German`, () => {
      test.use({ locale: "de-DE", viewport: { width, height: 800 } });

      test("the entry comes after the calendar file; the dialog starts at its title and gives the focus back", async ({ page }) => {
        await stubPrint(page);
        await openExample(page);
        await button(page, opener).click();
        const names = (await page.getByRole("dialog", { name: menu, exact: true }).getByRole("button").allTextContents()).map((name) => name.trim());
        const at = names.indexOf("Drucken…");
        expect(names.slice(at - 1, at + 2)).toEqual(["Als Kalenderdatei exportieren…", "Drucken…", "Datei schließen"]);
        await button(page, "Drucken…").click();
        await expect(title(page)).toHaveText("Drucken");
        await expect(title(page)).toBeFocused();
        // The month tiles view's sheet, and the choice's description.
        await expect(radio(page, /^Monatskacheln \(A4 hoch\)/)).toBeChecked();
        await expect(dialog(page).getByRole("group", { name: "Blatt" })).toHaveAccessibleDescription("Die Einstellungen darunter wechseln mit dem Blatt.");
        await expect(sheet(page)).toHaveAttribute("data-sheet", "tiles");
        await page.keyboard.press("Escape");
        await expect(dialog(page)).toBeHidden();
        await expect(button(page, opener)).toBeFocused();
        await expect(sheet(page)).toHaveCount(0);
        await expect(page.locator("html")).not.toHaveClass(/\bprinting\b/);
        await button(page, opener).click();
        await button(page, "Drucken…").click();
        await button(dialog(page), "Schließen").click();
        await expect(dialog(page)).toBeHidden();
        await expect(button(page, opener)).toBeFocused();
        expect(await printCalls(page)).toEqual([]);
        await expectNoPageProblems(page);
      });
    });
  }

  test("each sheet prints inside the press, mounted, with the heading in the title; the focus stays on Print…", async ({ page }) => {
    await start(page);
    const appTitle = await page.evaluate(() => document.title.replace(/^Leave 2027 – /, ""));
    await radio(page, BAND).check();
    await expect(radio(page, BAND)).toBeFocused();
    await expect(dialog(page).getByRole("checkbox", { name: "Align by weekday" })).toBeVisible();
    await printButton(page).click();
    await expect(printButton(page)).toBeFocused();
    await radio(page, TILES).check();
    await expect(dialog(page).getByRole("checkbox", { name: "Align by weekday" })).toHaveCount(0);
    await printButton(page).click();
    await overview(page);
    await printButton(page).click();
    await expect(printButton(page)).toBeFocused();
    expect(await printCalls(page)).toEqual([
      { sheet: "band", event: "click", title: `Leave 2027 – ${appTitle}` },
      { sheet: "tiles", event: "click", title: `Leave 2027 – ${appTitle}` },
      { sheet: "overview", event: "click", title: `Leave overview 2027 – ${appTitle}` },
    ]);
    // No announcement: the browser's print dialog spoke.
    for (const region of await dialog(page).locator("[aria-live=polite]").all()) await expect(region).toBeEmpty();
    // The next opening has the sheet printed last.
    await page.keyboard.press("Escape");
    await openDialog(page);
    await expect(radio(page, OVERVIEW)).toBeChecked();
  });

  test("the wall sheets' switches and heading go onto the sheet; the allowance is off at first", async ({ page }) => {
    await start(page);
    await radio(page, BAND).check();
    const heading = dialog(page).getByRole("textbox", { name: "Heading" });
    await expect(heading).toHaveValue("Leave 2027");
    await heading.fill("Team wall");
    await dialog(page).getByRole("checkbox", { name: "Align by weekday" }).check();
    await dialog(page).getByRole("checkbox", { name: "Calendar weeks" }).uncheck();
    await expect(dialog(page).getByRole("checkbox", { name: "Print the allowance" })).not.toBeChecked();
    await dialog(page).getByRole("checkbox", { name: "Print the allowance" }).check();
    await dialog(page).getByRole("checkbox", { name: "Print calendar sources" }).uncheck();
    await page.emulateMedia({ media: "print" });
    await expect(sheet(page).locator("h1")).toHaveText("Team wall");
    await expect(sheet(page).locator("tbody tr").first().locator("th")).toHaveText("Mon");
    await expect(sheet(page).getByText(/^Wk \d+$/)).toHaveCount(0);
    await expect(sheet(page).getByText(/^Allowance 30 · planned/)).toBeVisible();
    await expect(sheet(page).locator(".lane")).toHaveCount(0);
    await expect(dialog(page)).toBeHidden();
    await page.emulateMedia({ media: "screen" });
    // The app's own settings stay as they were.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("checkbox", { name: "Calendar weeks" })).toBeChecked();
  });

  test("the rows: all ticked, Alle and Keine with the count announced, and no row ticked gives the alert on the rows", async ({ page }) => {
    await start(page);
    await overview(page);
    const boxes = rows(page).getByRole("checkbox");
    const total = await boxes.count();
    expect(total).toBeGreaterThan(3);
    for (const box of await boxes.all()) await expect(box).toBeChecked();
    await expect(rows(page)).toHaveAccessibleDescription(`${String(total)} of ${String(total)} periods`);
    // One sentence per row.
    await expect(boxes.first()).toHaveAccessibleName(/^\d\d\/\d\d(\/\d{4})?–\d\d\/\d\d\/2027: [\d½¼¾]+ days?, (mandatory )?leave/);
    await button(dialog(page), "None").click();
    await expect(button(dialog(page), "None")).toBeFocused();
    for (const box of await boxes.all()) await expect(box).not.toBeChecked();
    await expect(dialog(page).locator(".live[aria-live=polite]")).toHaveText(`0 of ${String(total)} periods`);
    await printButton(page).click();
    await expect(rows(page)).toBeFocused();
    await expect(dialog(page).getByRole("alert")).toHaveText("Choose at least one period.");
    await expect(rows(page)).toHaveAccessibleDescription(`0 of ${String(total)} periods Choose at least one period.`);
    expect(await printCalls(page)).toEqual([]);
    await button(dialog(page), "All").click();
    await expect(dialog(page).getByRole("alert")).toHaveCount(0);
    await expect(dialog(page).locator(".live[aria-live=polite]")).toHaveText(`${String(total)} of ${String(total)} periods`);
    await boxes.nth(1).uncheck();
    await expect(rows(page)).toHaveAccessibleDescription(`${String(total - 1)} of ${String(total)} periods`);
  });

  test("on paper: the heading, the name, gap lines, the sum, the allowance and the signature lines", async ({ page }) => {
    await start(page);
    await overview(page);
    await dialog(page).getByRole("textbox", { name: "Heading" }).fill("Leave request 2027");
    await expect(dialog(page).getByRole("textbox", { name: "Heading" })).toHaveAccessibleDescription("For example “Leave request 2027” if you hand the sheet in.");
    await dialog(page).getByRole("textbox", { name: "Your name (not stored)" }).fill("Anna Example");
    const boxes = rows(page).getByRole("checkbox");
    await boxes.nth(1).uncheck();
    await boxes.nth(2).uncheck();
    await expect(rows(page)).not.toHaveAttribute("aria-busy");
    const signatures = dialog(page).getByRole("checkbox", { name: "Lines for signatures" });
    await expect(signatures).not.toBeChecked();
    await signatures.check();
    const total = await boxes.count();
    await page.emulateMedia({ media: "print" });
    const paper = sheet(page);
    await expect(paper).toHaveAttribute("data-sheet", "overview");
    await expect(paper.locator("h1")).toHaveText("Leave request 2027");
    await expect(paper.getByText("Anna Example").first()).toBeVisible();
    await expect(paper.getByText(/^As of \d\d\/\d\d\/\d{4}$/)).toBeVisible();
    await expect(paper.locator("thead th")).toHaveText(["From", "To", "Days", "Kind", "Note", "Left"]);
    const lines = paper.locator("tbody tr");
    // The two rows left out make one grey gap line between the first and the fourth row.
    await expect(lines.nth(1)).toHaveClass(/\bgap\b/);
    await expect(lines.nth(1)).toContainText("not listed");
    await expect(paper.locator("tbody tr.gap")).toHaveCount(1);
    await expect(lines).toHaveCount(total - 1);
    // The last line's Left is the plan's.
    await expect(lines.last().locator("td").last()).toHaveText("8");
    await expect(paper.getByText(/^Total: /)).toBeVisible();
    await expect(paper.getByText("Allowance 30 · Planned 22 · Left 8 (as planned by me)")).toBeVisible();
    await expect(paper.getByText(/^Only days with required work count/)).toBeVisible();
    await expect(paper.locator(".signature .label")).toHaveText(["Name", "Substitute", "Date, signature", "Date, manager's signature"]);
    await expect(paper.locator(".signature .line").first()).toHaveText("Anna Example");
    // A record, never a request or an approval.
    expect(await paper.innerText()).not.toMatch(/approved|applied for/i);
    await page.emulateMedia({ media: "screen" });
  });

  test("a double press and a held Enter print once each", async ({ page }) => {
    await start(page);
    await printButton(page).dblclick({ delay: 60 });
    await expect.poll(async () => (await printCalls(page)).length).toBe(1);
    await page.waitForTimeout(300);
    expect(await printCalls(page)).toHaveLength(1);
    await printButton(page).focus();
    for (let press = 0; press < 12; press += 1) {
      await page.keyboard.down("Enter");
      await page.waitForTimeout(33);
    }
    await page.keyboard.up("Enter");
    await page.waitForTimeout(300);
    expect(await printCalls(page)).toHaveLength(2);
  });

  test("while the overview's answer is on its way, Print… is unavailable: a press prints nothing then or later, every print is inside a click", async ({ page }) => {
    // The worker gets a request for the overview only once the test lets it.
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the worker as `this`
      const original = Worker.prototype.postMessage;
      const hold = { on: false, waiting: [] as (() => void)[] };
      Object.assign(window, { hold });
      Worker.prototype.postMessage = function (this: Worker, message: { type?: string }) {
        if (hold.on && message.type === "printOverview") hold.waiting.push(() => original.call(this, message));
        else original.call(this, message);
      };
    });
    await start(page);
    await overview(page);
    await page.evaluate(() => ((window as unknown as { hold: { on: boolean } }).hold.on = true));
    await rows(page).getByRole("checkbox").first().uncheck();
    await expect(printButton(page)).toHaveAttribute("aria-disabled", "true");
    // A click and Enter: the focus stays, and nothing prints. Playwright waits for an enabled button unless forced.
    await printButton(page).click({ force: true });
    await expect(printButton(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    expect(await printCalls(page)).toEqual([]);
    await page.evaluate(() => {
      const { hold } = window as unknown as { hold: { on: boolean; waiting: (() => void)[] } };
      hold.on = false;
      hold.waiting.forEach((send) => send());
    });
    await expect(printButton(page)).not.toHaveAttribute("aria-disabled");
    await page.waitForTimeout(300);
    expect(await printCalls(page)).toEqual([]);
    await printButton(page).click();
    await page.keyboard.press("Enter");
    // A wall sheet never waits.
    await radio(page, BAND).check();
    await printButton(page).click();
    const calls = await printCalls(page);
    expect(calls.map((call) => call.sheet)).toEqual(["overview", "overview", "band"]);
    expect(calls.map((call) => call.event)).toEqual(["click", "click", "click"]);
  });

  /** Before the app opens: the worker gets a request for the overview only once `release` lets it, while `hold(page, true)` is on. */
  async function holdAnswers(page: Page): Promise<void> {
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the worker as `this`
      const original = Worker.prototype.postMessage;
      const held = { on: false, waiting: [] as (() => void)[] };
      Object.assign(window, { held });
      Worker.prototype.postMessage = function (this: Worker, message: { type?: string }) {
        if (held.on && message.type === "printOverview") held.waiting.push(() => original.call(this, message));
        else original.call(this, message);
      };
    });
  }
  const hold = (page: Page, on: boolean): Promise<void> => page.evaluate((value) => void ((window as unknown as { held: { on: boolean } }).held.on = value), on);
  /** Sends the held requests and holds no more. */
  const release = (page: Page): Promise<void> =>
    page.evaluate(() => {
      const { held } = window as unknown as { held: { on: boolean; waiting: (() => void)[] } };
      held.on = false;
      held.waiting.splice(0).forEach((send) => send());
    });

  test("a key that went down while Print… was unavailable prints nothing on its repeats; a fresh press prints once", async ({ page }) => {
    await holdAnswers(page);
    await start(page);
    await overview(page);
    await hold(page, true);
    await rows(page).getByRole("checkbox").first().uncheck();
    await printButton(page).focus();
    await expect(printButton(page)).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.down("Enter");
    await release(page);
    await expect(printButton(page)).not.toHaveAttribute("aria-disabled");
    // Playwright sends the keydowns of a key that is down as repeats.
    for (let press = 0; press < 4; press += 1) {
      await page.keyboard.down("Enter");
      await page.waitForTimeout(33);
    }
    await page.keyboard.up("Enter");
    await page.waitForTimeout(300);
    expect(await printCalls(page)).toEqual([]);
    await page.keyboard.press("Enter");
    await expect.poll(async () => (await printCalls(page)).map((call) => [call.sheet, call.event])).toEqual([["overview", "click"]]);
    await page.waitForTimeout(300);
    expect(await printCalls(page)).toHaveLength(1);
  });

  test("before the first answer the rows are only busy; Keine and at once Print… give the alert and print nothing", async ({ page }) => {
    await holdAnswers(page);
    await stubPrint(page);
    await openExample(page);
    await hold(page, true);
    await openDialog(page);
    await radio(page, OVERVIEW).check();
    await expect(rows(page)).toHaveAttribute("aria-busy", "true");
    await expect(button(dialog(page), "All")).toHaveCount(0);
    await expect(button(dialog(page), "None")).toHaveCount(0);
    await expect(rows(page).getByText(/ of \d+ periods$/)).toHaveCount(0);
    await release(page);
    await expect(rows(page).getByRole("checkbox").first()).toBeVisible();
    await hold(page, true);
    await button(dialog(page), "None").click();
    await expect(rows(page)).toHaveAttribute("aria-busy", "true");
    await printButton(page).click();
    await expect(rows(page)).toBeFocused();
    await expect(dialog(page).getByRole("alert")).toHaveText("Choose at least one period.");
    expect(await printCalls(page)).toEqual([]);
    await release(page);
    await page.waitForTimeout(300);
    expect(await printCalls(page)).toEqual([]);
  });

  test("a worker that died: no rows and neither All nor None, the engine error on every sheet, and a press prints nothing", async ({ page }) => {
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the worker as `this`
      const original = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (this: Worker, message: { type?: string }) {
        if ((window as unknown as { dies?: boolean }).dies === true && message.type === "printOverview") this.onerror?.(new ErrorEvent("error"));
        else original.call(this, message);
      };
    });
    await stubPrint(page);
    await openExample(page);
    await page.evaluate(() => Object.assign(window, { dies: true }));
    await openDialog(page);
    await radio(page, OVERVIEW).check();
    const text = await page.locator(".engine-error").innerText();
    await expect(dialog(page).getByRole("alert")).toHaveText(text);
    await expect(rows(page).getByRole("checkbox")).toHaveCount(0);
    await expect(button(dialog(page), "All")).toHaveCount(0);
    await expect(button(dialog(page), "None")).toHaveCount(0);
    await printButton(page).click();
    await expect(dialog(page).getByRole("alert")).toHaveText(text);
    expect(await printCalls(page)).toEqual([]);
    await radio(page, BAND).check();
    await expect(dialog(page).getByRole("alert")).toHaveText(text);
  });

  test("a worker that dies while the dialog is open: the engine error at once, and neither Print… nor Download prints or downloads on any sheet", async ({ page }) => {
    await page.addInitScript(() => {
      const workers: Worker[] = [];
      Object.assign(window, { workers });
      const Original = window.Worker;
      window.Worker = class extends Original {
        constructor(...args: ConstructorParameters<typeof Worker>) {
          super(...args);
          workers.push(this);
        }
      };
    });
    await stubPrint(page);
    await openExample(page);
    await openDialog(page);
    await radio(page, BAND).check();
    await dialog(page).locator("details > summary").click();
    const downloadButton = dialog(page).getByRole("button", { name: "Download", exact: true });
    await expect(downloadButton).toBeVisible();
    await expect(dialog(page).getByRole("alert")).toHaveCount(0);
    const made: unknown[] = [];
    page.on("download", (download) => made.push(download));
    // The worker dies as a crash ends it: it stops, and its error event comes.
    await page.evaluate(() => {
      for (const worker of (window as unknown as { workers: Worker[] }).workers) {
        worker.terminate();
        worker.onerror?.(new ErrorEvent("error"));
      }
    });
    const text = await page.locator(".engine-error").innerText();
    await expect(dialog(page).getByRole("alert")).toHaveText(text);
    for (const choice of [BAND, TILES, OVERVIEW]) {
      await radio(page, choice).check();
      await expect(dialog(page).getByRole("alert")).toHaveText(text);
      await downloadButton.click();
      await expect(dialog(page).getByRole("alert")).toHaveText(text);
      await page.waitForTimeout(600);
      await printButton(page).click();
      await expect(dialog(page).getByRole("alert")).toHaveText(text);
      await page.waitForTimeout(600);
    }
    await page.waitForTimeout(300);
    expect(made).toEqual([]);
    expect(await printCalls(page)).toEqual([]);
    await expect(dialog(page).locator("details [aria-live=polite]")).toBeEmpty();
  });

  test("a failed answer is said only while the overview is chosen", async ({ page }) => {
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the worker as `this`
      const original = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (this: Worker, message: { type?: string }) {
        // Without its ticks in the form it reads, the worker can't answer.
        const broken = (window as unknown as { broken?: boolean }).broken === true && message.type === "printOverview";
        original.call(this, broken ? { ...message, ticked: 5 } : message);
      };
    });
    await start(page);
    await overview(page);
    await page.evaluate(() => Object.assign(window, { broken: true }));
    await rows(page).getByRole("checkbox").first().uncheck();
    await expect(dialog(page).getByRole("alert")).toHaveText("The periods couldn't be computed.");
    await radio(page, BAND).check();
    await expect(dialog(page).getByRole("alert")).toHaveCount(0);
    await radio(page, OVERVIEW).check();
    await expect(dialog(page).getByRole("alert")).toHaveText("The periods couldn't be computed.");
  });

  for (const [width, height, rootSize] of [
    [1280, 700, 16],
    [375, 700, 32],
  ] as const) {
    test.describe(`at ${String(width)} × ${String(height)} px with a ${String(rootSize)} px root`, () => {
      test.use({ viewport: { width, height } });

      test("the alert for no row ticked is in view after the press", async ({ page }) => {
        await start(page);
        await page.evaluate((px) => void (document.documentElement.style.fontSize = `${String(px)}px`), rootSize);
        await overview(page);
        await button(dialog(page), "None").click();
        await expect(rows(page)).not.toHaveAttribute("aria-busy");
        await printButton(page).click();
        await expect(rows(page)).toBeFocused();
        await expect(dialog(page).getByRole("alert")).toHaveText("Choose at least one period.");
        const inView = (): Promise<boolean> =>
          dialog(page).evaluate((element) => {
            const box = element.querySelector(".content")!.getBoundingClientRect();
            const alert = element.querySelector("[role=alert]")!.getBoundingClientRect();
            return alert.top >= box.top - 0.5 && alert.bottom <= box.bottom + 0.5 && alert.left >= box.left - 0.5 && alert.right <= box.right + 0.5;
          });
        await expect.poll(inView).toBe(true);
        expect(await printCalls(page)).toEqual([]);
      });

      test("with the dialog scrolled down, the press brings the rows' legend into view along with the alert", async ({ page }) => {
        await start(page);
        await page.evaluate((px) => void (document.documentElement.style.fontSize = `${String(px)}px`), rootSize);
        await overview(page);
        await button(dialog(page), "None").click();
        await expect(rows(page)).not.toHaveAttribute("aria-busy");
        await dialog(page).evaluate((element) => {
          const content = element.querySelector(".content")!;
          content.scrollTop = content.scrollHeight;
        });
        await printButton(page).click();
        await expect(rows(page)).toBeFocused();
        await expect(dialog(page).getByRole("alert")).toHaveText("Choose at least one period.");
        const inView = (): Promise<{ legend: boolean; alert: boolean }> =>
          dialog(page).evaluate((element) => {
            const box = element.querySelector(".content")!.getBoundingClientRect();
            const within = (selector: string): boolean => {
              const part = element.querySelector(selector)!.getBoundingClientRect();
              return part.top >= box.top - 0.5 && part.bottom <= box.bottom + 0.5 && part.left >= box.left - 0.5 && part.right <= box.right + 0.5;
            };
            return { legend: within(".rows > legend"), alert: within("[role=alert]") };
          });
        await expect.poll(inView).toEqual({ legend: true, alert: true });
        expect(await printCalls(page)).toEqual([]);
      });
    });
  }

  test("a long heading wraps on the wall sheets, and nothing of it is cut", async ({ page }) => {
    await start(page);
    const long = "Urlaubsantragsübersichtsformularbeschreibung für das ganze Team der Abteilung Nord und Süd im Jahr 2027";
    expect(long.length).toBeGreaterThanOrEqual(100);
    for (const choice of [BAND, TILES]) {
      await radio(page, choice).check();
      await dialog(page).getByRole("textbox", { name: "Heading" }).fill(long);
      await page.emulateMedia({ media: "print" });
      const heading = sheet(page).locator("h1").first();
      await expect(heading).toHaveText(long);
      const fit = await heading.evaluate((element) => {
        const head = element.parentElement!;
        const page = element.closest(".page")!.getBoundingClientRect();
        const box = element.getBoundingClientRect();
        return { wide: element.scrollWidth <= element.clientWidth, high: head.scrollHeight <= head.clientHeight, inside: box.right <= page.right + 0.5 };
      });
      expect(fit).toEqual({ wide: true, high: true, inside: true });
      // The legend and the months come after it.
      const below = await sheet(page).evaluate((element) => element.querySelector(".tile, table")!.getBoundingClientRect().top >= element.querySelector("h1")!.getBoundingClientRect().bottom);
      expect(below).toBe(true);
      await page.emulateMedia({ media: "screen" });
    }
  });

  test("an empty heading leaves out the heading line on every sheet and keeps the rest of the head", async ({ page }) => {
    await start(page);
    for (const choice of [BAND, TILES, OVERVIEW]) {
      await radio(page, choice).check();
      if (choice === OVERVIEW) await expect(rows(page)).not.toHaveAttribute("aria-busy");
      await dialog(page).getByRole("textbox", { name: "Heading" }).fill("");
      if (choice !== OVERVIEW) await dialog(page).getByRole("checkbox", { name: "Print the allowance" }).check();
      await page.emulateMedia({ media: "print" });
      await expect(sheet(page).locator("h1")).toHaveCount(0);
      await expect(sheet(page).getByText(choice === OVERVIEW ? /^As of / : /^Allowance 30 · planned/).first()).toBeVisible();
      await page.emulateMedia({ media: "screen" });
    }
  });

  test("Ctrl+P with the dialog open prints the dialog's sheet, and afterprint and input leave it", async ({ page }) => {
    await start(page);
    await radio(page, BAND).check();
    await beforePrint(page);
    await expect(sheet(page)).toHaveAttribute("data-sheet", "band");
    await afterPrint(page);
    await page.keyboard.press("Shift");
    await expect(sheet(page)).toHaveAttribute("data-sheet", "band");
  });

  test.describe("at 375 px", () => {
    test.use({ viewport: { width: 375, height: 700 } });

    test("keyboard alone chooses, ticks and prints; nothing scrolls sideways", async ({ page }) => {
      await stubPrint(page);
      await openExample(page);
      await button(page, "More").focus();
      await page.keyboard.press("Enter");
      await page.getByRole("button", { name: "Print…", exact: true }).focus();
      await page.keyboard.press("Enter");
      await expect(title(page)).toBeFocused();
      // The content's scrolling box may come first.
      await tabTo(page, radio(page, TILES));
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("ArrowUp");
      await expect(radio(page, OVERVIEW)).toBeChecked();
      await expect(radio(page, OVERVIEW)).toBeFocused();
      await expect(rows(page).getByRole("checkbox").first()).toBeVisible();
      // Heading, name, then Alle and Keine, then the first row.
      await tabTo(page, button(dialog(page), "All"), 3);
      await tabTo(page, rows(page).getByRole("checkbox").first(), 2);
      await page.keyboard.press("Space");
      await expect(rows(page).getByRole("checkbox").first()).not.toBeChecked();
      await printButton(page).focus();
      // Available again once the answer for the new ticks is there.
      await expect(printButton(page)).not.toHaveAttribute("aria-disabled");
      await page.keyboard.press("Enter");
      await expect.poll(async () => (await printCalls(page)).map((call) => [call.sheet, call.event])).toEqual([["overview", "click"]]);
      await expect(printButton(page)).toBeFocused();
      const beyond = await dialog(page).evaluate((element) => {
        const edge = element.getBoundingClientRect().right;
        return [...element.querySelectorAll("*")].filter((inner) => inner.getBoundingClientRect().right > edge + 0.5).map((inner) => inner.outerHTML.slice(0, 80));
      });
      expect(beyond).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(button(page, "More")).toBeFocused();
    });
  });
});

test.describe("the PDF", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "only Chromium makes a PDF");

  /** The pages of a PDF of the page, with their width and height in points. */
  async function pdfPages(page: Page): Promise<string[]> {
    // A Node.js Buffer, which is a Uint8Array; the tests have no Node.js types.
    const bytes = (await page.pdf({ preferCSSPageSize: true })) as unknown as Uint8Array;
    const pdf = new TextDecoder("latin1").decode(bytes);
    return [...pdf.matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)].map((box) => `${String(Math.round(Number(box[1])))}×${String(Math.round(Number(box[2])))}`);
  }

  const A4_PORTRAIT = "595×842";
  const A4_LANDSCAPE = "842×595";

  test("prints a year as one page of tiles in portrait and one of the band in landscape", async ({ page }) => {
    await openExample(page);
    const title = await page.title();
    expect(await pdfPages(page)).toEqual([A4_PORTRAIT]);
    await expectRemoved(page, title);
    await button(page, "Columns").click();
    expect(await pdfPages(page)).toEqual([A4_LANDSCAPE]);
    await page.getByRole("checkbox", { name: "Align by weekday" }).check();
    expect(await pdfPages(page)).toEqual([A4_LANDSCAPE]);
  });

  test("a modal dialog and its backdrop stay off paper", async ({ page }) => {
    await openExample(page);
    // Node.js Buffers, which are Uint8Arrays; the tests have no Node.js types.
    const without = (await page.pdf({ preferCSSPageSize: true })) as unknown as Uint8Array;
    await button(page, "File").click();
    await button(page, "Export as calendar file…").click();
    await expect(page.locator("dialog[open]")).toBeVisible();
    const withDialog = (await page.pdf({ preferCSSPageSize: true })) as unknown as Uint8Array;
    // The same pages; a backdrop or the dialog would add drawing to the page's content.
    expect(Math.abs(withDialog.length - without.length)).toBeLessThan(64);
    expect(await pdfPages(page)).toEqual([A4_PORTRAIT]);
  });

  test("a legend with many sources moves the tiles down, and a row of tiles that no longer fits begins a page", async ({ page }) => {
    await openExample(page, "2029-12", 45);
    const pages = await pdfPages(page);
    expect(pages.length).toBeGreaterThan(3);
    expect(new Set(pages)).toEqual(new Set([A4_PORTRAIT]));
  });

  test("prints the leave overview from the dialog on A4 portrait, over two pages with many rows", async ({ page }) => {
    // Three single days a month in 2028 and 2029: a row each, where the day has required work.
    const days = ["2028", "2029"].flatMap((year) => Array.from({ length: 12 }, (_, month) => ["05", "13", "21"].map((day) => `${year}-${String(month + 1).padStart(2, "0")}-${day}`)).flat());
    await openExample(page, "2029-12", 0, days);
    await page.evaluate(() => (window.print = () => undefined));
    await button(page, "File").click();
    await button(page, "Print…").click();
    await page.waitForTimeout(500);
    await page.getByRole("radio", { name: /^Leave overview/ }).check();
    await expect(page.locator("dialog#print-dialog fieldset[aria-busy]")).toHaveCount(0);
    await expect(sheet(page)).toHaveAttribute("data-sheet", "overview");
    await expect.poll(() => sheet(page).locator("tbody tr").count()).toBeGreaterThan(40);
    expect(await pdfPages(page)).toEqual([A4_PORTRAIT, A4_PORTRAIT]);
    // The dialog's sheet stays after the print.
    await expect(sheet(page)).toHaveAttribute("data-sheet", "overview");
  });

  test("prints 36 months on three pages of each sheet", async ({ page }) => {
    await openExample(page, "2029-12");
    expect(await pdfPages(page)).toEqual([A4_PORTRAIT, A4_PORTRAIT, A4_PORTRAIT]);
    await button(page, "Columns").click();
    expect(await pdfPages(page)).toEqual([A4_LANDSCAPE, A4_LANDSCAPE, A4_LANDSCAPE]);
    await page.getByRole("checkbox", { name: "Align by weekday" }).check();
    expect(await pdfPages(page)).toEqual([A4_LANDSCAPE, A4_LANDSCAPE, A4_LANDSCAPE]);
  });
});
