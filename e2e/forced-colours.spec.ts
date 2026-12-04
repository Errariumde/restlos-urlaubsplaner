// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Forced colours (Windows contrast themes, docs/dev/en/reference/accessibility.md, "Forced colours"): the day types
// keep patterns of their own in system colours, the legend's swatches draw them as the cells do, the "+" of a
// fourth lane shows, dashed and dotted lanes keep their line style in CanvasText, and the allowance bar shows the
// plan. Playwright's `forcedColors` emulation, in light and dark system colours.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { expectNoPageProblems, openApp, openEditedExample, openExampleFromStart, openExampleWithLanes, openGallery } from "./helpers.ts";

test.use({ locale: "de-DE", viewport: { width: 1280, height: 800 } });

const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);

/** The background image of the day type's layer: the cell's `::before`, or the swatch's, where the pattern is drawn. */
const dayTypeImage = (element: Locator): Promise<string> => element.evaluate((node) => getComputedStyle(node, "::before").backgroundImage);

/** A system colour as the browser computes it, for comparing with computed styles. */
const systemColour = (page: Page, name: string): Promise<string> =>
  page.evaluate((value) => {
    const probe = document.createElement("span");
    probe.style.cssText = `forced-color-adjust: none; background: ${value}`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  }, name);

async function forced(page: Page, colorScheme: "light" | "dark"): Promise<void> {
  await page.emulateMedia({ forcedColors: "active", colorScheme });
}

// WebKit matches the emulated media query but replaces no colour and has no `forced-color-adjust`.
test.skip(({ browserName }) => browserName === "webkit", "WebKit forces no colours");

/** The emulation took: a broken one fails here instead of passing on unforced colours. */
async function expectForcedColours(page: Page): Promise<void> {
  const forces = await page.evaluate(() => ({
    media: matchMedia("(forced-colors: active)").matches,
    adjust: CSS.supports("forced-color-adjust", "none"),
  }));
  expect(forces).toEqual({ media: true, adjust: true });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`the day types differ in forced colours, ${colorScheme}`, async ({ page }) => {
    await forced(page, colorScheme);
    await openApp(page);
    await expectForcedColours(page);
    await openExampleFromStart(page);
    const highlight = await systemColour(page, "Highlight");
    // The example: 11 January 2027 is a plain working day (4 January carries the frame of another plan's leave),
    // 2 January a Saturday, 1 January New Year's Day and 24 December a half working day.
    const values = {
      workday: await dayTypeImage(cell(page, 1, 11)),
      weekend: await dayTypeImage(cell(page, 1, 2)),
      holiday: await dayTypeImage(cell(page, 1, 1)),
      halfRequired: await dayTypeImage(cell(page, 12, 24)),
    };
    await expect(cell(page, 1, 11)).toHaveClass(/\bworkday\b/);
    await expect(cell(page, 1, 2)).toHaveClass(/\bweekend\b/);
    await expect(cell(page, 1, 1)).toHaveClass(/\bholiday\b/);
    await expect(cell(page, 12, 24)).toHaveClass(/\bhalfRequired\b/);
    // The month tiles: the day number of a weekend sits on a Canvas backplate over the hatch.
    const weekendNumber = cell(page, 1, 2).locator(".number");
    expect(await weekendNumber.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(await systemColour(page, "Canvas"));
    // Planned leave stays the strongest mark: its fill is Highlight.
    const planned = page.locator(".cell.leave-full .fill").first();
    expect(await planned.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(highlight);
    await expectNoPageProblems(page);

    // The example has no paid closure: the gallery's day-cell section has one.
    await openGallery(page, { section: "day-cell", locale: "de", mode: colorScheme });
    const free = await dayTypeImage(page.locator(".cell.free").first());

    const all = { ...values, free };
    expect(all.workday).toBe("none");
    expect(new Set(Object.values(all)).size, JSON.stringify(all)).toBe(5);
    for (const [kind, value] of Object.entries(all)) expect(value, kind).not.toContain(highlight);
    await expectNoPageProblems(page);
  });
}

test("the + of a fourth lane shows in forced colours", async ({ page }) => {
  await forced(page, "light");
  await openExampleWithLanes(page);
  await expectForcedColours(page);
  const more = cell(page, 9, 16).locator(".more");
  await expect(more).toHaveCount(1);
  const style = await more.evaluate((node) => ({
    image: getComputedStyle(node).backgroundImage,
    colour: getComputedStyle(node).backgroundColor,
    adjust: getComputedStyle(node).forcedColorAdjust,
  }));
  expect(style.image).not.toBe("none");
  expect(style.image).toContain(await systemColour(page, "CanvasText"));
  // On a Canvas square: in the month columns the "+" lies over the lanes, which are CanvasText too.
  expect(style.colour).toBe(await systemColour(page, "Canvas"));
  expect(style.adjust).toBe("none");
  await expectNoPageProblems(page);
});

test("dashed and dotted lanes keep their line style in CanvasText in forced colours", async ({ page }) => {
  await forced(page, "light");
  await openExampleWithLanes(page);
  await expectForcedColours(page);
  const canvasText = await systemColour(page, "CanvasText");
  for (const style of ["dashed", "dotted"] as const) {
    const lane = page.locator(`.lane.${style}`).first();
    await expect(lane).toHaveCount(1);
    // The lane's line is its `::before`.
    const image = await lane.evaluate((node) => getComputedStyle(node, "::before").backgroundImage);
    expect(image, style).toContain("repeating-linear-gradient");
    expect(image, style).toContain(canvasText);
  }
  await expectNoPageProblems(page);

  await openGallery(page, { section: "allowance", locale: "de", mode: "light" });
  for (const style of ["dashed", "dotted"] as const) {
    const image = await page.locator(`.line.${style}`).first().evaluate((node) => getComputedStyle(node).backgroundImage);
    expect(image, style).toContain("repeating-linear-gradient");
    expect(image, style).toContain(canvasText);
  }
  await expectNoPageProblems(page);
});

test("the legend's swatches draw the day types as the cells do", async ({ page }) => {
  await forced(page, "light");
  await openGallery(page, { section: "day-cell", locale: "de", mode: "light" });
  await expectForcedColours(page);
  const kinds = ["weekend", "holiday", "halfRequired", "free"] as const;
  const cells: Record<string, string> = {};
  // The first half working day of the section is the one with its work in the morning, as in the legend.
  for (const kind of kinds) cells[kind] = await dayTypeImage(page.locator(`.cell.${kind}`).first());
  await expectNoPageProblems(page);

  await openGallery(page, { section: "allowance", locale: "de", mode: "light" });
  for (const kind of kinds) {
    const swatch = await dayTypeImage(page.locator(`.swatch.${kind}`).first());
    expect(swatch, kind).not.toBe("none");
    expect(swatch, kind).toBe(cells[kind]);
  }
  await expectNoPageProblems(page);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`the allowance bar shows the plan in forced colours, ${colorScheme}`, async ({ page }) => {
    await forced(page, colorScheme);
    // The example's leave with an allowance of 5 days: the plan is over it and the warning line shows.
    await openEditedExample(page, { plan: { allowance: "5" } });
    await expectForcedColours(page);
    const bar = page.locator(".bar-block").first();
    await expect(bar.locator(".warning")).toBeVisible();
    const highlight = await systemColour(page, "Highlight");
    const canvasText = await systemColour(page, "CanvasText");
    const style = await bar.evaluate((block) => {
      const part = (name: string): CSSStyleDeclaration => getComputedStyle(block.querySelector(`.${name}`) as Element);
      return {
        planned: part("planned").backgroundColor,
        over: part("over").backgroundImage,
        tick: part("tick").backgroundColor,
        track: part("track").borderTopColor,
      };
    });
    expect(style.planned).toBe(highlight);
    expect(style.over).not.toBe("none");
    expect(style.over).toContain(canvasText);
    expect(style.tick).toBe(canvasText);
    expect(style.track).toBe(canvasText);
    await expectNoPageProblems(page);
  });
}
