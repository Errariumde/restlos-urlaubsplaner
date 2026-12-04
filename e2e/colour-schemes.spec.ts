// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The built-in colour schemes (docs/dev/en/reference/colors.md, "Colour schemes"): `data-scheme` on <html> switches
// the colour roles and the non-colour properties of the day cells, in light and dark mode, and without it the
// cells are Standard's again. The setting "Farbschema" (docs/dev/en/reference/settings.md) chooses it: at once, also
// by the arrow keys, stored, in place with the first content, followed by another tab, under forced colours, and axe.
// The browser print takes the chosen scheme's light values (docs/dev/en/reference/print.md, "Paper").
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { axeViolations, expectNoPageProblems, openApp, openExampleFromStart } from "./helpers.ts";

test.use({ locale: "de-DE", viewport: { width: 1280, height: 800 } });

const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);

/** A colour role as the browser computes it, for comparing with computed styles. */
const role = (page: Page, name: string): Promise<string> =>
  page.evaluate((value) => {
    const probe = document.createElement("span");
    probe.style.background = `var(${value})`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  }, name);

const setScheme = (page: Page, scheme: string | undefined): Promise<void> =>
  page.evaluate((value) => {
    if (value === undefined) delete document.documentElement.dataset.scheme;
    else document.documentElement.dataset.scheme = value;
  }, scheme);

interface Look {
  weekendHalo: string;
  ring: string;
  leaveFill: string;
}

async function look(page: Page): Promise<Look> {
  return {
    // The example: 2 January 2027 is a Saturday.
    weekendHalo: await cell(page, 1, 2)
      .locator(".number")
      .evaluate((node) => getComputedStyle(node).textShadow),
    ring: await page.locator(".cell.selected .ring").first().evaluate((node) => getComputedStyle(node).boxShadow),
    leaveFill: await page
      .locator(".cell.leave-full .fill")
      .first()
      .evaluate((node) => getComputedStyle(node).backgroundColor),
  };
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`High contrast switches the day cells' colours, halo and selection ring, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await openExampleFromStart(page);
    // 11 and 12 January 2027 are plain working days.
    await cell(page, 1, 11).focus();
    await page.keyboard.press("Shift+ArrowRight");
    await expect(cell(page, 1, 11)).toHaveAttribute("aria-selected", "true");

    const standardLeave = await role(page, "--r-leave-full");
    const standardSurface = await role(page, "--r-surface");
    const standard = await look(page);
    expect(standard.weekendHalo).toBe("none");
    expect(standard.ring).toMatch(/0px 0px 0px 2px inset.*0px 0px 0px 3px inset/);
    expect(standard.ring).toContain(standardSurface);
    expect(standard.leaveFill).toBe(standardLeave);

    await setScheme(page, "contrast");
    const surface = await role(page, "--r-surface");
    const leave = await role(page, "--r-leave-full");
    expect(leave).not.toBe(standardLeave);
    const contrast = await look(page);
    // Every day number has a halo in the surface colour, a weekend's too.
    expect(contrast.weekendHalo).not.toBe("none");
    expect(contrast.weekendHalo).toContain(surface);
    // The selection ring is 3 px with a 1 px gap in the surface colour inside it.
    expect(contrast.ring).toMatch(/0px 0px 0px 3px inset.*0px 0px 0px 4px inset/);
    expect(contrast.ring.split("inset,")[1]).toContain(surface);
    expect(contrast.leaveFill).toBe(leave);

    await setScheme(page, undefined);
    expect(await look(page)).toEqual(standard);
    await expectNoPageProblems(page);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`High contrast gives the day detail's mandatory leave label a halo in the text colour, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await openExampleFromStart(page);
    // The example: 27 December 2027 is a day of mandatory leave (a paid closure).
    await cell(page, 12, 27).focus();
    await page.keyboard.press("Enter");
    const label = page.getByRole("dialog").locator(".locked.mandatory .text");
    await expect(label).toHaveCount(1);
    const halo = (): Promise<string> => label.evaluate((node) => getComputedStyle(node).textShadow);
    expect(await halo()).toBe("none");

    await setScheme(page, "contrast");
    const text = await role(page, "--r-text");
    const contrast = await halo();
    // The label is the surface colour over stripes of mandatory leave and the surface: a 1 px halo on four sides.
    expect(contrast).toContain(text);
    expect(contrast.split(text).length - 1).toBe(4);
    expect(await label.evaluate((node) => getComputedStyle(node).color)).toBe(await role(page, "--r-surface"));

    await setScheme(page, undefined);
    expect(await halo()).toBe("none");
    await expectNoPageProblems(page);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`Colorblind-friendly fills leave in its blue with white digits and a halo for the mode, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await openExampleFromStart(page);
    await cell(page, 1, 11).focus();
    await page.keyboard.press("Shift+ArrowRight");
    await expect(cell(page, 1, 11)).toHaveAttribute("aria-selected", "true");
    const standardLeave = await role(page, "--r-leave-full");
    const standard = await look(page);

    await setScheme(page, "cvd");
    const leave = await role(page, "--r-leave-full");
    expect(leave).not.toBe(standardLeave);
    const cvd = await look(page);
    expect(cvd.leaveFill).toBe(leave);
    // Apart from its colours the scheme keeps Standard's look: no halo on a weekend's digits, a 2 px ring.
    expect(cvd.weekendHalo).toBe("none");
    expect(cvd.ring).toMatch(/0px 0px 0px 2px inset.*0px 0px 0px 3px inset/);
    const digits = page.locator(".cell.leave-full .number").first();
    expect(await digits.evaluate((node) => getComputedStyle(node).color)).toBe("rgb(255, 255, 255)");
    // The halo of the white digits: the text colour in light mode, where a white halo would vanish on the surface;
    // the surface colour in dark mode.
    const halo = await digits.evaluate((node) => getComputedStyle(node).textShadow);
    const expected = await role(page, colorScheme === "light" ? "--r-text" : "--r-surface");
    // Crisp, 1 px on all four sides.
    expect(halo.split(expected).length - 1).toBe(4);
    expect(halo).not.toContain("rgb(255, 255, 255)");

    await setScheme(page, undefined);
    expect(await look(page)).toEqual(standard);
    await expectNoPageProblems(page);
  });
}

/** Adds a half day of leave to the built-in example before it opens: 10 February 2027 is a plain Wednesday. */
const addHalfDay = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const block = document.getElementById("example-plan")!;
    const file = JSON.parse(block.textContent ?? "") as { plan: { days: unknown[] } };
    file.plan.days.push({ date: "2027-02-10", take: "1/2" });
    block.textContent = JSON.stringify(file);
  });

for (const colorScheme of ["light", "dark"] as const) {
  test(`a share's day number keeps the text colour in High contrast and Colorblind-friendly, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await addHalfDay(page);
    await openExampleFromStart(page);
    const share = cell(page, 2, 10);
    await expect(share).toHaveClass(/leave-part/);
    const number = share.locator(".number");
    const colour = (): Promise<string> => number.evaluate((node) => getComputedStyle(node).color);
    const halo = (): Promise<string> => number.evaluate((node) => getComputedStyle(node).textShadow);

    // Standard: the digits of leave, with its blurred halo in the surface colour.
    const standard = { colour: await colour(), halo: await halo() };
    expect(standard.colour).toBe(await role(page, "--r-on-leave"));
    expect(standard.halo).toContain(await role(page, "--r-surface"));

    // Most of a share's number stands on the surface: the text colour, with a halo in the surface colour that carries
    // it where the share's fill passes under it, not the surface-coloured or white digits of a whole day.
    for (const id of ["contrast", "cvd"] as const) {
      await setScheme(page, id);
      const text = await role(page, "--r-text");
      expect(await colour(), id).toBe(text);
      expect(await colour(), id).not.toBe(await role(page, "--r-on-leave"));
      const shadow = await halo();
      expect(shadow, id).toContain(await role(page, "--r-surface"));
      expect(shadow, id).not.toContain(text);
    }
    // High contrast's halo is crisp, 1 px on all four sides, as on its other text in the text colour.
    await setScheme(page, "contrast");
    expect((await halo()).split(await role(page, "--r-surface")).length - 1).toBe(4);

    await setScheme(page, undefined);
    expect({ colour: await colour(), halo: await halo() }).toEqual(standard);
    await expectNoPageProblems(page);
  });
}

/** Presses the mouse on `from` and moves it in steps to `to`, without releasing it. */
async function dragTo(page: Page, from: Locator, to: Locator): Promise<void> {
  await from.scrollIntoViewIfNeeded();
  const start = await from.boundingBox();
  const end = await to.boundingBox();
  if (!start || !end) throw new Error("A cell has no box");
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 12 });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`a drag that removes leave gives its digits the scheme's halo, crisp in High contrast, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openApp(page);
    await openExampleFromStart(page);
    // The example has leave from 2 to 13 August 2027; a drag that starts on it removes it.
    const day = cell(page, 8, 5);
    await expect(day).toHaveClass(/leave-full/);
    await dragTo(page, cell(page, 8, 4), cell(page, 8, 6));
    await expect(page.locator(".removing")).toHaveCount(1);
    await expect(day).toHaveClass(/previewed/);
    const number = day.locator(".number");
    const colour = (): Promise<string> => number.evaluate((node) => getComputedStyle(node).color);
    const halo = (): Promise<string> => number.evaluate((node) => getComputedStyle(node).textShadow);

    // Standard: the text colour with a blurred halo in the surface colour.
    const standard = { colour: await colour(), halo: await halo() };
    expect(standard.colour).toBe(await role(page, "--r-text"));
    expect(standard.halo).toContain(await role(page, "--r-surface"));
    expect(standard.halo).toContain("2px");

    // High contrast: crisp, 1 px on all four sides in the surface colour, as on its other text in the text colour.
    await setScheme(page, "contrast");
    const surface = await role(page, "--r-surface");
    expect(await colour()).toBe(await role(page, "--r-text"));
    const contrast = await halo();
    expect(contrast.split(surface).length - 1).toBe(4);
    expect(contrast).not.toContain("2px");
    expect(contrast).not.toContain(await role(page, "--r-text"));

    // Colorblind-friendly keeps Standard's halo, as on a share's number in the text colour.
    await setScheme(page, "cvd");
    expect(await halo()).toBe(standard.halo);

    await setScheme(page, undefined);
    expect({ colour: await colour(), halo: await halo() }).toEqual(standard);
    await page.mouse.up();
    await expect(day).toHaveAttribute("aria-label", /kein Urlaub/);
    await expectNoPageProblems(page);
  });
}

/** A colour role's light value, as the print root takes it whatever the mode (docs/dev/en/reference/print.md, "Paper"). */
const lightRole = (page: Page, name: string): Promise<string> =>
  page.evaluate((value) => {
    const probe = document.createElement("span");
    probe.style.colorScheme = "light";
    probe.style.fill = `var(${value})`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).fill;
    probe.remove();
    return colour;
  }, name);

/** The colours the browser print takes from the scheme, with the view's sheet mounted under print media. */
async function printLook(page: Page): Promise<{ share: string; lane: string; laneSlot: string; legendLine: string; legendSlot: string; shadows: string[]; images: string[] }> {
  await page.evaluate(() => void window.dispatchEvent(new Event("beforeprint")));
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".print-root [data-sheet]")).toBeVisible();
  const printed = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>("body > .print-root")!;
    const lane = root.querySelector<HTMLElement>(".paper-day .lane");
    const legendLine = root.querySelector<HTMLElement>(".legend .line");
    const all = [root, ...root.querySelectorAll<HTMLElement>("*")];
    return {
      share: getComputedStyle(root.querySelector(".shares .own")!).fill,
      lane: lane === null ? "" : getComputedStyle(lane).borderBlockEndColor,
      laneSlot: lane?.style.getPropertyValue("--lane-color") ?? "",
      legendLine: legendLine === null ? "" : getComputedStyle(legendLine).borderBlockEndColor,
      legendSlot: legendLine?.style.getPropertyValue("--lane-color") ?? "",
      // No halo and no pattern of the screen's day cells reaches the paper: the day types print as letters.
      shadows: [...new Set(all.map((node) => getComputedStyle(node).textShadow))],
      images: [...new Set(all.map((node) => getComputedStyle(node).backgroundImage))],
    };
  });
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => void window.dispatchEvent(new Event("afterprint")));
  return printed;
}

test("the browser print takes each scheme's light values and no pattern or halo, from dark mode", async ({ page }) => {
  await openApp(page);
  // A half day of leave, so the sheet has a share's fill.
  await addHalfDay(page);
  await openExampleFromStart(page);
  await page.getByRole("button", { name: "Kacheln", exact: true }).click();
  // The app's dark mode, which beats the system's light print.
  await page.getByRole("button", { name: "Dunkel", exact: true }).click();
  await expect(html(page)).toHaveCSS("color-scheme", "dark");

  const looks: Record<string, string> = {};
  for (const id of [undefined, "contrast", "cvd"] as const) {
    const name = id ?? "standard";
    await setScheme(page, id);
    const leave = await lightRole(page, "--r-leave-half");
    const printed = await printLook(page);
    expect(printed.share, name).toBe(leave);
    // A source's line in a cell and in the legend, in its accent slot, such as var(--r-accent-3).
    for (const [colour, slot] of [
      [printed.lane, printed.laneSlot],
      [printed.legendLine, printed.legendSlot],
    ]) {
      const accent = /^var\((--r-accent-\d)\)$/.exec(slot!)?.[1];
      expect(accent, `${name}: ${slot!}`).toBeDefined();
      expect(colour, `${name}: ${slot!}`).toBe(await lightRole(page, accent!));
    }
    expect(printed.shadows, name).toEqual(["none"]);
    expect(printed.images, name).toEqual(["none"]);
    looks[name] = printed.share;
  }
  // The schemes print their own leave colours.
  expect(new Set(Object.values(looks)).size).toBe(3);
  // From dark mode, High contrast prints its light leave blue, not its dark one.
  await setScheme(page, "contrast");
  expect(looks.contrast).not.toBe(await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.fill = "var(--r-leave-half)";
    document.body.append(probe);
    const colour = getComputedStyle(probe).fill;
    probe.remove();
    return colour;
  }));
  await expectNoPageProblems(page);
});

const settingsDialog = (page: Page): Locator => page.locator("dialog#settings");
const schemeGroup = (page: Page): Locator => settingsDialog(page).getByRole("group", { name: "Farbschema", exact: true });
const radio = (page: Page, name: string): Locator => schemeGroup(page).getByRole("radio", { name, exact: true });
const html = (page: Page): Locator => page.locator("html");
const scheme = (page: Page): Promise<string | null> => html(page).evaluate((node) => node.getAttribute("data-scheme"));
const leaveFill = (page: Page): Promise<string> =>
  page
    .locator(".cell.leave-full .fill")
    .first()
    .evaluate((node) => getComputedStyle(node).backgroundColor);

const HINT = "Gilt hell und dunkel.";
const FORCED_HINT = "Dein System-Kontrastdesign ersetzt gerade diese Farben.";

/** The wait for the storage at start, in milliseconds (src/ui/main.ts). */
const LIMIT_MS = 300;

/** Lets a page wait for its storage as long as the read takes, so a slow computer can't end the wait first. */
async function waitForRead(page: Page): Promise<void> {
  await page.addInitScript((limit: number) => {
    const original = window.setTimeout.bind(window);
    window.setTimeout = ((run: () => void, ms?: number) => original(run, ms === limit ? 60_000 : ms)) as typeof window.setTimeout;
  }, LIMIT_MS);
}

/** The value of the stored record of the colour scheme, read from the page's database. */
async function storedScheme(page: Page): Promise<unknown> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("urlaubsplaner");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(request.error?.message));
    });
    const record = await new Promise<unknown>((resolve, reject) => {
      const request = db.transaction("settings", "readonly").objectStore("settings").get("scheme");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(request.error?.message));
    });
    db.close();
    return (record as { value?: unknown } | undefined)?.value;
  });
}

/** Opens the settings dialog from the main screen's File menu. */
async function openSettings(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Datei", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "Dateibefehle und Einstellungen", exact: true });
  await menu.getByRole("button", { name: "Einstellungen…", exact: true }).click();
  await expect(settingsDialog(page).getByRole("heading", { level: 2 })).toBeFocused();
}

async function closeSettings(page: Page): Promise<void> {
  await settingsDialog(page).getByRole("button", { name: "Schließen", exact: true }).click();
  await expect(settingsDialog(page)).toBeHidden();
}

test("the setting chooses a scheme, which applies at once", async ({ page }) => {
  await openApp(page);
  await openExampleFromStart(page);
  const standardFill = await leaveFill(page);
  await openSettings(page);
  await expect(schemeGroup(page)).toHaveAccessibleDescription(HINT);
  await expect(schemeGroup(page).getByRole("radio")).toHaveCount(3);
  await expect(radio(page, "Standard")).toBeChecked();
  await expect(radio(page, "Standard")).toHaveAccessibleDescription("Ruhige Farben mit hellen Flächen für die Tagesarten.");
  await expect(radio(page, "Hoher Kontrast")).toHaveAccessibleDescription(
    "Wenn du schlecht siehst: kräftige Ränder, dunkle Muster auf den Tagesarten und Schrift mit stärkstem Kontrast.",
  );
  await expect(radio(page, "Farbenblind-freundlich")).toHaveAccessibleDescription(
    "Wenn du Rot und Grün oder Blau und Gelb schwer unterscheidest: Farben, die dabei unterscheidbar bleiben.",
  );
  expect(await scheme(page)).toBeNull();

  await radio(page, "Hoher Kontrast").click();
  // At once: the attribute and the colour are there as the click returns.
  expect(await scheme(page)).toBe("contrast");
  const contrastFill = await leaveFill(page);
  expect(contrastFill).not.toBe(standardFill);
  expect(contrastFill).toBe(await role(page, "--r-leave-full"));
  await expect(radio(page, "Hoher Kontrast")).toBeChecked();
  await expect(radio(page, "Hoher Kontrast")).toBeFocused();

  await radio(page, "Standard").click();
  expect(await scheme(page)).toBeNull();
  expect(await leaveFill(page)).toBe(standardFill);
  await expectNoPageProblems(page);
});

test("the arrow keys move through the schemes, each applied at once, and the focus stays on the radio", async ({ page }) => {
  await openApp(page);
  await openExampleFromStart(page);
  await openSettings(page);
  // The page of the dialog isn't drawn again: the element that shows it stays the same.
  await settingsDialog(page)
    .locator(".page")
    .evaluate((node) => Object.assign(window, { schemePage: node }));
  await radio(page, "Standard").focus();
  // Down to the last and back up, without the wrap from the last to the first, which WebKit doesn't do.
  for (const [key, name, id] of [
    ["ArrowDown", "Hoher Kontrast", "contrast"],
    ["ArrowDown", "Farbenblind-freundlich", "cvd"],
    ["ArrowUp", "Hoher Kontrast", "contrast"],
    ["ArrowUp", "Standard", null],
  ] as const) {
    await page.keyboard.press(key);
    expect(await scheme(page), `${key} to ${name}`).toBe(id);
    await expect(radio(page, name)).toBeChecked();
    await expect(radio(page, name)).toBeFocused();
  }
  expect(await settingsDialog(page).locator(".page").evaluate((node) => node === (window as unknown as { schemePage: Element }).schemePage)).toBe(true);
  await expectNoPageProblems(page);
});

test("the chosen scheme survives a reload and is in place with the first content", async ({ page }) => {
  await waitForRead(page);
  await openApp(page);
  await openExampleFromStart(page);
  await openSettings(page);
  await radio(page, "Farbenblind-freundlich").click();
  await expect.poll(() => storedScheme(page)).toBe("cvd");
  await closeSettings(page);
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector("#app > *") === null) return;
      observer.disconnect();
      Object.assign(window, { firstContent: document.documentElement.getAttribute("data-scheme") });
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "restlos", exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { firstContent: unknown }).firstContent)).toBe("cvd");
  await openExampleFromStart(page);
  await openSettings(page);
  await expect(radio(page, "Farbenblind-freundlich")).toBeChecked();
  await expectNoPageProblems(page);
});

test("another tab follows the chosen scheme at once", async ({ page, context, browserName }) => {
  test.skip(browserName === "webkit", "WebKit's BroadcastChannel delivers nothing on file:, not even within one page (2026-11-23).");
  const other = await context.newPage();
  for (const opened of [page, other]) {
    await waitForRead(opened);
    await openApp(opened);
    await openExampleFromStart(opened);
  }
  await openSettings(other);
  await openSettings(page);
  await radio(page, "Hoher Kontrast").click();
  await expect(html(other)).toHaveAttribute("data-scheme", "contrast");
  // The other tab's open dialog shows the choice too.
  await expect(radio(other, "Hoher Kontrast")).toBeChecked();
  await radio(page, "Standard").click();
  await expect(html(other)).not.toHaveAttribute("data-scheme");
  for (const opened of [page, other]) await expectNoPageProblems(opened);
});

test.describe("forced colours", () => {
  // WebKit matches the emulated media query but replaces no colour and has no `forced-color-adjust`.
  test.skip(({ browserName }) => browserName === "webkit", "WebKit forces no colours");

  test("win over High contrast: the day types keep their patterns, and the group says so", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active", colorScheme: "light" });
    await openApp(page);
    expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches && CSS.supports("forced-color-adjust", "none"))).toBe(true);
    await openExampleFromStart(page);
    await openSettings(page);
    await radio(page, "Hoher Kontrast").click();
    expect(await scheme(page)).toBe("contrast");
    await expect(schemeGroup(page)).toHaveAccessibleDescription(`${HINT} ${FORCED_HINT}`);
    await expect(schemeGroup(page).getByText(FORCED_HINT, { exact: true })).toBeVisible();
    await closeSettings(page);

    // The example: 11 January 2027 is a plain working day, 2 January a Saturday, 1 January New Year's Day and
    // 24 December a half working day.
    const image = (month: number, day: number): Promise<string> => cell(page, month, day).evaluate((node) => getComputedStyle(node, "::before").backgroundImage);
    const images = { workday: await image(1, 11), weekend: await image(1, 2), holiday: await image(1, 1), halfRequired: await image(12, 24) };
    expect(images.workday).toBe("none");
    expect(new Set(Object.values(images)).size, JSON.stringify(images)).toBe(4);

    // The hint follows the media query.
    await openSettings(page);
    await page.emulateMedia({ forcedColors: "none" });
    await expect(schemeGroup(page).getByText(FORCED_HINT, { exact: true })).toHaveCount(0);
    await expect(schemeGroup(page)).toHaveAccessibleDescription(HINT);
    await expectNoPageProblems(page);
  });
});

test.describe("axe", () => {
  test.use({ bypassCSP: true });
  test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");

  for (const colorScheme of ["light", "dark"] as const) {
    test(`the main screen and the open settings pass axe in each scheme, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await openApp(page);
      await openExampleFromStart(page);
      for (const name of ["Standard", "Hoher Kontrast", "Farbenblind-freundlich"]) {
        await openSettings(page);
        await radio(page, name).click();
        await expect(radio(page, name)).toBeChecked();
        expect(await axeViolations(page), `${name}, settings`).toEqual([]);
        await closeSettings(page);
        expect(await axeViolations(page), `${name}, main screen`).toEqual([]);
      }
      await expectNoPageProblems(page);
    });
  }
});
