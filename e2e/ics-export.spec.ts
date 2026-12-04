// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The dialog "Als Kalenderdatei exportieren" (docs/dev/en/reference/calendar-file.md, "The dialog"): its entries in the
// menus, each choice with the file read back from the download, errors and the focus, the languages, a browser that
// can't hash, the example and a plan never saved, a large file, the narrow widths, and the file read back into the next
// year's plan in "Leave from another plan…" as its plan file is.
import { expect, test, type Download, type Locator, type Page } from "@playwright/test";
import {
  axeViolations,
  downloadedText,
  editedPlan,
  exampleText,
  expectNoPageProblems,
  icsFile,
  jsonFile,
  openApp,
  openExampleFromStart,
  openThroughInput,
  recordDownloadTypes,
  recordTexts,
  recorded,
  stubSavePicker,
  useDownload,
  writes,
} from "./helpers.ts";
import { dayFromYmd } from "../src/engine/days.ts";

test.use({ locale: "en-US", colorScheme: "light", timezoneId: "Europe/Berlin", viewport: { width: 1280, height: 800 } });

const ID = "11111111-2222-4333-8444-555555555555";
/** A run from Monday to Monday, half a day in the morning of Wednesday 16 June, and leave on a Saturday, which costs nothing. */
const DAYS = [
  { date: "2027-06-04", take: "1" },
  { date: "2027-06-07", take: "1" },
  { date: "2027-06-16", take: "1/2", part: "start" },
  { date: "2027-06-19", take: "1" },
];

const dialog = (page: Page): Locator => page.locator("dialog#ics-export");
const title = (page: Page): Locator => dialog(page).getByRole("heading", { level: 2 });
const button = (within: Page | Locator, name: string): Locator => within.getByRole("button", { name, exact: true });
const exportButton = (page: Page): Locator => dialog(page).getByRole("button", { name: /^(Export|Exportieren)$/ });
const titleField = (page: Page): Locator => dialog(page).getByRole("textbox", { name: /^(Event title|Titel der Termine)$/ });
const box = (page: Page, name: string): Locator => dialog(page).getByRole("checkbox", { name, exact: true });
const TIMED = "Full days with times instead of all-day";
const STRETCHES = "Consecutive days as one event";
const HOLIDAYS = "Include public holidays";
const zone = (page: Page): Locator => dialog(page).getByRole("combobox", { name: /^(Time zone|Zeitzone)/ });
const field = (page: Page, name: string): Locator => dialog(page).getByLabel(name, { exact: true });
const preview = (page: Page): Locator => dialog(page).locator("p[tabindex='-1']");
const live = (page: Page): Locator => dialog(page).locator("[aria-live=polite]");
const alert = (page: Page): Locator => dialog(page).getByRole("alert");

async function openPlan(page: Page, edit: Parameters<typeof editedPlan>[1] = () => undefined): Promise<void> {
  await openApp(page);
  const text = editedPlan(await exampleText(page), (file) => {
    file.id = ID;
    file.sources = [];
    file.contract.rules = [];
    file.plan.days = DAYS;
    edit(file);
  });
  await openThroughInput(page, jsonFile("Plan.urlaub.json", text));
  await expect(page.getByTestId("file-status")).toHaveText("Plan.urlaub.json");
}

/** Opens the dialog from the File menu, and waits for its first preview. */
async function openDialog(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^(File|Datei)$/ }).click();
  await page.getByRole("button", { name: /^(Export as calendar file…|Als Kalenderdatei exportieren…)$/ }).click();
  await expect(title(page)).toBeFocused();
  await expect(preview(page)).not.toBeEmpty();
}

async function start(page: Page, edit?: Parameters<typeof editedPlan>[1]): Promise<void> {
  await openPlan(page, edit);
  await openDialog(page);
}

/** What an export's events say: `SUMMARY DTSTART DTEND`. */
const eventsOf = (text: string): string[] => {
  const lines = text.replaceAll("\r\n ", "").split("\r\n");
  const values = (name: string): string[] => lines.filter((line) => line.startsWith(name)).map((line) => line.slice(line.indexOf(":") + 1));
  const [titles, starts, ends] = [values("SUMMARY"), values("DTSTART"), values("DTEND")];
  return titles.map((event, index) => `${event} ${starts[index] ?? ""} ${ends[index] ?? ""}`);
};
const uidsOf = (text: string): string[] => [...text.matchAll(/^UID:(.*)\r$/gm)].map((match) => match[1] ?? "");

async function exported(page: Page, press = () => exportButton(page).click()): Promise<{ readonly name: string; readonly text: string }> {
  const waiting = page.waitForEvent("download");
  await press();
  const file = await waiting;
  return { name: file.suggestedFilename(), text: await downloadedText(page, file) };
}

/** Counts the downloads from here on. */
function downloads(page: Page): Download[] {
  const made: Download[] = [];
  page.on("download", (download) => made.push(download));
  return made;
}

/** A change of the choices is answered. */
async function idle(page: Page): Promise<void> {
  await expect(preview(page)).not.toHaveAttribute("aria-busy");
}

test.describe("the menus", () => {
  for (const [width, opener, menu] of [
    [1280, "Datei", "Dateibefehle und Einstellungen"],
    [375, "Mehr", "Weitere Optionen"],
  ] as const) {
    test.describe(`at ${String(width)} px in German`, () => {
      test.use({ locale: "de-DE", viewport: { width, height: 800 } });

      test("the entry comes after Als Regelwerk speichern… and before Drucken…; the dialog starts at its title and gives the focus back", async ({ page }) => {
        await openPlan(page);
        await button(page, opener).click();
        const names = await page.getByRole("dialog", { name: menu, exact: true }).getByRole("button").allTextContents();
        const at = names.map((name) => name.trim()).indexOf("Als Kalenderdatei exportieren…");
        expect(names.slice(at - 1, at + 2).map((name) => name.trim())).toEqual(["Als Regelwerk speichern…", "Als Kalenderdatei exportieren…", "Drucken…"]);
        await button(page, "Als Kalenderdatei exportieren…").click();
        await expect(title(page)).toHaveText("Als Kalenderdatei exportieren");
        await expect(title(page)).toBeFocused();
        await expect(dialog(page)).toHaveAccessibleDescription(/^Eine \.ics-Datei mit deinem Urlaub/);
        await page.keyboard.press("Escape");
        await expect(dialog(page)).toBeHidden();
        await expect(button(page, opener)).toBeFocused();
        await button(page, opener).click();
        await button(page, "Als Kalenderdatei exportieren…").click();
        await button(dialog(page), "Schließen").click();
        await expect(dialog(page)).toBeHidden();
        await expect(button(page, opener)).toBeFocused();
        await expectNoPageProblems(page);
      });
    });
  }
});

test.describe("the file", () => {
  test("holds what the preview says; the dialog stays open with the focus, and the live line has the name", async ({ page }) => {
    await start(page);
    await expect(preview(page)).toHaveText("3 events from 4 Jun 2027 to 16 Jun 2027, for example “Leave” on 4 Jun 2027.");
    await expect(exportButton(page)).toHaveAccessibleDescription(
      "3 events from 4 Jun 2027 to 16 Jun 2027, for example “Leave” on 4 Jun 2027. One day with leave that costs nothing is left out.",
    );
    await recordTexts(live(page));
    const types = await recordDownloadTypes(page);
    const { name, text } = await exported(page);
    expect(name).toBe("Leave_2027.ics");
    expect(await types()).toEqual(["text/calendar;charset=utf-8"]);
    expect(text).toContain("X-WR-CALNAME:Leave 2027\r\n");
    expect(text).toContain(`X-RESTLOS-PLAN:"${ID}"\r\n`);
    expect(eventsOf(text)).toEqual(["Leave 20270604 20270605", "Leave 20270607 20270608", "Leave (½\\, morning) 20270616T060000Z 20270616T100000Z"]);
    await expect(live(page)).toHaveText("Downloaded as Leave_2027.ics.");
    await expect(live(page)).toBeInViewport();
    await expect(exportButton(page)).toBeFocused();
    // The same message again is a change of the text, and the ids stay.
    expect(uidsOf((await exported(page)).text)).toEqual(uidsOf(text));
    await expect.poll(async () => (await page.evaluate(() => (window as unknown as { texts: string[] }).texts)).length).toBeGreaterThan(1);
    expect(new Set(await recorded(page))).toEqual(new Set(["", "Downloaded as Leave_2027.ics."]));
    await expectNoPageProblems(page);
  });

  test("full days with times, which makes the stretches unavailable", async ({ page }) => {
    await start(page);
    await box(page, STRETCHES).click();
    await expect(preview(page)).toHaveText(/^2 events/);
    expect(eventsOf((await exported(page)).text)[0]).toBe("Leave 20270604 20270608");
    await box(page, TIMED).click();
    await expect(live(page)).toBeEmpty();
    await expect(box(page, STRETCHES)).toHaveAttribute("aria-disabled", "true");
    await expect(box(page, STRETCHES)).not.toBeChecked();
    await expect(box(page, STRETCHES)).toHaveAccessibleDescription("Only for all-day events.");
    await box(page, STRETCHES).click({ force: true });
    await expect(box(page, STRETCHES)).not.toBeChecked();
    expect(eventsOf((await exported(page)).text)[0]).toBe("Leave 20270604T060000Z 20270604T143000Z");
    await box(page, TIMED).click();
    await expect(box(page, STRETCHES)).toBeChecked();
    await expect(box(page, STRETCHES)).toHaveAccessibleDescription(/^Weekends and holidays in between are included/);
  });

  test("one stretch: the preview has its first and its last day, as the file", async ({ page }) => {
    await start(page, (file) => (file.plan.days = [7, 8, 9, 10, 11, 14, 15, 16, 17, 18].map((day) => ({ date: `2027-06-${String(day).padStart(2, "0")}`, take: "1" }))));
    await box(page, STRETCHES).click();
    await expect(preview(page)).toHaveText("One event from 7 Jun 2027 to 18 Jun 2027, for example “Leave”.");
    expect(eventsOf((await exported(page)).text)).toEqual(["Leave 20270607 20270619"]);
  });

  test("public holidays", async ({ page }) => {
    await start(page);
    await box(page, HOLIDAYS).click();
    await expect(preview(page)).toHaveText("16 events from 1 Jan 2027 to 26 Dec 2027, for example “New Year's Day” on 1 Jan 2027.");
    const { text } = await exported(page);
    expect(eventsOf(text)[0]).toMatch(/20270101 20270102$/);
    expect(text).toContain("TRANSP:TRANSPARENT\r\n");
  });

  test("half-day times, which the device remembers, and the zone of the events with a time", async ({ page }) => {
    await start(page);
    await expect(zone(page)).toHaveValue("Europe/Berlin");
    await field(page, "Morning to").fill("11:00");
    await field(page, "Morning to").blur();
    await expect(dialog(page).getByRole("group", { name: "Half-day times" })).toHaveAccessibleDescription("Full day: 08:00–16:30 For half days and parts. Also used for imports. The app remembers the times on this device.");
    await idle(page);
    expect(eventsOf((await exported(page)).text)[2]).toContain("20270616T060000Z 20270616T090000Z");
    await zone(page).selectOption("America/New_York");
    expect(eventsOf((await exported(page)).text)[2]).toContain("20270616T120000Z 20270616T150000Z");
    await button(dialog(page), "Default times").click();
    await expect(field(page, "Morning from")).toBeFocused();
    expect(eventsOf((await exported(page)).text)[2]).toContain("20270616T120000Z 20270616T160000Z");
  });

  test("has no zone without an event with a time", async ({ page }) => {
    await start(page, (file) => (file.plan.days = DAYS.slice(0, 2)));
    await expect(zone(page)).toHaveCount(0);
    await box(page, TIMED).click();
    await expect(zone(page)).toBeVisible();
    await box(page, TIMED).click();
    await expect(zone(page)).toHaveCount(0);
  });

  test("choices stay for the plan on screen, and go with it", async ({ page }) => {
    await start(page);
    await titleField(page).fill("Away");
    await box(page, HOLIDAYS).click();
    await page.keyboard.press("Escape");
    await openDialog(page);
    await expect(titleField(page)).toHaveValue("Away");
    await expect(box(page, HOLIDAYS)).toBeChecked();
    await page.keyboard.press("Escape");
    await openThroughInput(page, jsonFile("Other.urlaub.json", editedPlan(await exampleText(page), (file) => (file.id = ID.replace("1", "2")))));
    await expect(page.getByTestId("file-status")).toHaveText("Other.urlaub.json");
    await openDialog(page);
    await expect(titleField(page)).toHaveValue("Leave");
    await expect(box(page, HOLIDAYS)).not.toBeChecked();
  });
});

test.describe("read back", () => {
  const cell = (page: Page, year: number, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(year, month, day))}"]`);
  const sources = (page: Page): Locator => page.getByRole("dialog", { name: "Calendar sources" });

  test("into the next year's plan, as its plan file: the days over New Year are charged only in the plan that charged them", async ({ page }) => {
    let planText = "";
    await openPlan(page, (file) => {
      file.plan.range = { from: "2027-01", to: "2028-01" };
      file.plan.days = [
        { date: "2027-12-30", take: "1" },
        { date: "2027-12-31", take: "1" },
        { date: "2028-01-03", take: "1" },
        { date: "2028-01-04", take: "1" },
      ];
      planText = JSON.stringify(file);
    });
    await expect(cell(page, 2028, 1, 3)).toHaveAttribute("aria-label", /costs/);
    await openDialog(page);
    const { name, text } = await exported(page);
    await button(dialog(page), "Close").click();
    // The next year's plan, without the plan's own leave, which the calendar file brings.
    await page.getByRole("button", { name: "File", exact: true }).click();
    await page.getByRole("dialog", { name: "File commands and settings" }).getByRole("button", { name: "New plan…", exact: true }).click();
    const create = page.getByRole("dialog", { name: "New plan" });
    await create.getByRole("button", { name: "Plan for the next period", exact: true }).click();
    await create.getByRole("checkbox", { name: "Show this plan's leave in the new plan", exact: true }).uncheck();
    await create.getByRole("textbox", { name: "Allowance in days", exact: true }).fill("30");
    await create.getByRole("button", { name: "Create plan", exact: true }).click();
    await expect(create).toBeHidden();
    await expect(cell(page, 2028, 1, 3)).toHaveAttribute("aria-label", /working day, no leave$/);
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await page.getByRole("dialog", { name: "Plan commands" }).getByRole("button", { name: "Calendar sources…", exact: true }).click();
    const pick = async (file: { name: string; mimeType: string; buffer: unknown }): Promise<void> => {
      const chooser = page.waitForEvent("filechooser");
      await button(sources(page), "Leave from another plan…").click();
      await (await chooser).setFiles(file);
    };
    await pick(icsFile(name, text));
    await expect(sources(page).getByRole("heading", { level: 3, name: `Leave from “${name}”` })).toBeFocused();
    await expect(sources(page).getByText("2 of these days lie in this plan's period.")).toBeVisible();
    await button(sources(page), "Add").click();
    await expect(sources(page).getByRole("status")).toHaveText("Added “Leave Jan 2027 – Jan 2028”. 30 days left.");
    const labels = async (): Promise<string[]> =>
      Promise.all([cell(page, 2028, 1, 3), cell(page, 2028, 1, 4)].map(async (day) => (await day.getAttribute("aria-label")) ?? ""));
    const fromIcs = await labels();
    for (const label of fromIcs) {
      expect(label).toMatch(/leave from another plan/);
      expect(label).not.toMatch(/costs/);
    }
    // The plan file of the same plan shows the same days: it replaces the source with the same leave.
    await pick(jsonFile("Plan.urlaub.json", planText));
    await expect(sources(page).getByText("2 of these days lie in this plan's period.")).toBeVisible();
    await button(sources(page), "Replace").click();
    await expect(sources(page).getByRole("status")).toHaveText("Replaced “Leave Jan 2027 – Jan 2028”. 30 days left.");
    expect(await labels()).toEqual(fromIcs);
    await expectNoPageProblems(page);
  });
});

test.describe("errors", () => {
  test("an empty and a long title take the focus and say why", async ({ page }) => {
    await start(page);
    const made = downloads(page);
    await titleField(page).fill(" ");
    await exportButton(page).click();
    await expect(titleField(page)).toBeFocused();
    await expect(titleField(page)).toHaveAttribute("aria-invalid", "true");
    await expect(titleField(page)).toHaveAccessibleDescription(/Enter a title\.$/);
    await titleField(page).fill("x".repeat(64));
    await expect(titleField(page)).not.toHaveAttribute("aria-invalid");
    await titleField(page).press("Enter");
    await expect(titleField(page)).toHaveAccessibleDescription(/The title can have at most 63 characters\.$/);
    await expect(titleField(page)).toBeFocused();
    expect(made).toEqual([]);
    await titleField(page).fill("A;‮B, C");
    const { name, text } = await exported(page, () => titleField(page).press("Enter"));
    expect(name).toMatch(/_2027\.ics$/);
    expect(eventsOf(text)[0]).toBe("A\\;B\\, C 20270604 20270605");
    await expect(titleField(page)).toBeFocused();
  });

  test("an invalid half-day time keeps the last valid ones, and the press moves there", async ({ page }) => {
    await start(page);
    const made = downloads(page);
    await field(page, "Afternoon to").fill("12:00");
    await field(page, "Afternoon to").blur();
    await expect(field(page, "Afternoon to")).toHaveAttribute("aria-invalid", "true");
    await expect(preview(page)).toHaveText(/^3 events/);
    await expect(live(page)).toHaveText("Not all times are valid yet. Until then, 08:00–12:00 and 12:30–16:30 apply.");
    await exportButton(page).click();
    await expect(field(page, "Afternoon to")).toBeFocused();
    expect(made).toEqual([]);
    await page.keyboard.press("Escape");
    await openDialog(page);
    await expect(field(page, "Afternoon to")).toHaveValue("16:30");
  });

  test("without an event the press moves to the preview", async ({ page }) => {
    await start(page, (file) => (file.plan.days = [{ date: "2027-06-19", take: "1" }]));
    const made = downloads(page);
    await expect(preview(page)).toHaveText("No leave days to export.");
    await exportButton(page).click();
    await expect(preview(page)).toBeFocused();
    await expect(preview(page)).toBeInViewport();
    expect(made).toEqual([]);
  });

  test("a worker that fails is said in the dialog, and the choices stay", async ({ page }) => {
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the worker as `this`
      const original = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (this: Worker, message: { type?: string }) {
        // Without its choices the worker can't answer.
        const broken = (window as unknown as { broken?: boolean }).broken === true && message.type === "icsEvents";
        original.call(this, broken ? { ...message, options: undefined } : message);
      };
    });
    await start(page);
    const made = downloads(page);
    await page.evaluate(() => Object.assign(window, { broken: true }));
    await box(page, HOLIDAYS).click();
    await expect(alert(page)).toHaveText("The events couldn't be computed.");
    await expect(box(page, HOLIDAYS)).toBeChecked();
    await expect(box(page, HOLIDAYS)).toBeFocused();
    await expect(preview(page)).toBeEmpty();
    await exportButton(page).click();
    await expect(alert(page)).toHaveText("The events couldn't be computed.");
    expect(made).toEqual([]);
    await page.evaluate(() => Object.assign(window, { broken: false }));
    expect(eventsOf((await exported(page)).text).length).toBeGreaterThan(10);
    await expect(alert(page)).toHaveCount(0);
  });
});

test("a worker that died is said, and a press says it again", async ({ page }) => {
  await page.addInitScript(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the worker as `this`
    const original = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: { type?: string }) {
      if ((window as unknown as { dies?: boolean }).dies === true && message.type === "icsEvents") this.onerror?.(new ErrorEvent("error"));
      else original.call(this, message);
    };
  });
  await start(page);
  await page.evaluate(() => Object.assign(window, { dies: true }));
  await box(page, HOLIDAYS).click();
  // The words of the main screen's engine error, with what can be restored after the reload.
  const text = await page.locator(".engine-error").innerText();
  expect(text).toMatch(/^restlos stopped working because of an error\. Reload the page; /);
  await expect(alert(page)).toHaveText(text);
  await exportButton(page).click();
  await expect(alert(page)).toHaveText(text);
  await expect(exportButton(page)).toBeFocused();
});

test.describe("presses", () => {
  test("a press while the worker answers makes one file, of the choices that show then", async ({ page }) => {
    // The worker gets a request for events only once the test lets it.
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the worker as `this`
      const original = Worker.prototype.postMessage;
      const hold = { on: false, waiting: [] as (() => void)[] };
      Object.assign(window, { hold });
      Worker.prototype.postMessage = function (this: Worker, message: { type?: string }) {
        if (hold.on && message.type === "icsEvents") hold.waiting.push(() => original.call(this, message));
        else original.call(this, message);
      };
    });
    await start(page);
    await page.evaluate(() => ((window as unknown as { hold: { on: boolean } }).hold.on = true));
    const made = downloads(page);
    await box(page, HOLIDAYS).click();
    await expect(preview(page)).toHaveAttribute("aria-busy", "true");
    await expect(preview(page)).toHaveText(/^3 events/);
    const { text } = await exported(page, async () => {
      await exportButton(page).click();
      await titleField(page).press("Enter");
      expect(made).toEqual([]);
      await page.evaluate(() => (window as unknown as { hold: { waiting: (() => void)[] } }).hold.waiting.forEach((send) => send()));
    });
    expect(eventsOf(text).length).toBeGreaterThan(10);
    await page.waitForTimeout(500);
    expect(made).toHaveLength(1);
  });

  test("a double press and a held Enter export one file each", async ({ page }) => {
    await start(page);
    const made = downloads(page);
    const first = page.waitForEvent("download");
    await exportButton(page).dblclick({ delay: 60 });
    await first;
    await page.waitForTimeout(500);
    expect(made).toHaveLength(1);
    for (const target of [exportButton(page), titleField(page)]) {
      await target.focus();
      const before = made.length;
      const next = page.waitForEvent("download");
      for (let press = 0; press < 12; press += 1) {
        await page.keyboard.down("Enter");
        await page.waitForTimeout(33);
      }
      await page.keyboard.up("Enter");
      await next;
      await page.waitForTimeout(500);
      expect(made).toHaveLength(before + 1);
    }
  });
});

test("the language of another tab: the untouched title follows, a typed one stays, and the file is in it", async ({ page, context, browserName }) => {
  test.skip(browserName === "webkit", "WebKit's BroadcastChannel delivers nothing on file:.");
  await start(page);
  const other = await context.newPage();
  await openApp(other);
  await other.getByRole("button", { name: "DE", exact: true }).click();
  await page.bringToFront();
  await expect(title(page)).toHaveText("Als Kalenderdatei exportieren");
  await expect(titleField(page)).toHaveValue("Urlaub");
  const file = await exported(page);
  expect(file.name).toBe("Urlaub_2027.ics");
  expect(eventsOf(file.text)[2]).toContain("Urlaub (½\\, vormittags)");
  await titleField(page).fill("x".repeat(70));
  expect(eventsOf((await exported(page)).text)[0]).toMatch(/^x{70} /);
  await other.bringToFront();
  await other.getByRole("button", { name: "EN", exact: true }).click();
  await page.bringToFront();
  await expect(title(page)).toHaveText("Export as calendar file");
  await expect(titleField(page)).toHaveValue("x".repeat(70));
  await exportButton(page).click();
  await expect(titleField(page)).toBeFocused();
  await expect(titleField(page)).toHaveAttribute("aria-invalid", "true");
});

test("half-day times set in another tab's settings show in the open dialog and go into the file", async ({ page, context, browserName }) => {
  test.skip(browserName === "webkit", "WebKit's BroadcastChannel delivers nothing on file:.");
  await start(page);
  const other = await context.newPage();
  await openApp(other);
  await button(other, "Settings…").click();
  const settings = other.locator("dialog#settings");
  await settings.getByLabel("Morning to", { exact: true }).fill("11:00");
  await settings.getByLabel("Morning to", { exact: true }).blur();
  await expect(settings.getByText("Full day: 08:00–16:30")).toBeVisible();
  await page.bringToFront();
  await expect(field(page, "Morning to")).toHaveValue("11:00");
  await idle(page);
  expect(eventsOf((await exported(page)).text)[2]).toContain("20270616T060000Z 20270616T090000Z");
  await expectNoPageProblems(other);
});

test.describe("without WebCrypto", () => {
  const NO_HASH = "This browser lacks the function restlos uses to give events fixed IDs.";

  test("the dialog says so before and after, and the ids are random", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(Crypto.prototype, "subtle", { configurable: true, value: undefined }));
    await start(page);
    await expect(dialog(page).locator(".notice")).toContainText(NO_HASH);
    const [first, second] = [(await exported(page)).text, (await exported(page)).text];
    await expect(live(page)).toContainText("Downloaded as Leave_2027.ics.");
    await expect(live(page)).toContainText(NO_HASH);
    const ids = [...uidsOf(first), ...uidsOf(second)];
    expect(new Set(ids).size).toBe(6);
    for (const id of ids) expect(id).toMatch(/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/);
  });

  test("a digest that rejects is said after the export only", async ({ page }) => {
    await page.addInitScript(() => {
      SubtleCrypto.prototype.digest = () => Promise.reject(new Error("no"));
    });
    await start(page);
    await expect(dialog(page)).not.toContainText(NO_HASH);
    await exported(page);
    await expect(live(page)).toContainText(NO_HASH);
  });
});

test.describe("a plan without a lasting id", () => {
  test("the example", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await openDialog(page);
    await expect(titleField(page)).toHaveValue("Leave (example)");
    await expect(dialog(page)).toContainText("This is the example. If you save it as your own file, its events get other IDs.");
    const { name } = await exported(page);
    // WebKit's driver writes the spaces of a name as underscores.
    expect(name.replace("Leave_(", "Leave (")).toBe("Leave (example)_2027.ics");
    await expect(live(page)).toHaveText("Downloaded as Leave (example)_2027.ics.");
  });

  test("a plan never saved, until its first save", async ({ page }) => {
    await openApp(page);
    await button(page, "New plan").click();
    const made = page.getByRole("dialog", { name: "New plan" });
    await made.getByRole("button", { name: /^Empty plan/ }).click();
    await made.getByRole("combobox", { name: "State" }).selectOption("BE");
    await button(made, "Continue").click();
    await expect(made.getByRole("heading", { name: /^Step 2/ })).toBeFocused();
    await button(made, "Continue").click();
    await made.getByRole("textbox", { name: "Allowance in days" }).fill("30");
    await button(made, "Create plan").click();
    await expect(made).toBeHidden();
    await openDialog(page);
    await expect(dialog(page)).toContainText("This plan isn't saved yet. After its first save, its events get other IDs, so it's better to save first.");
    await expect(preview(page)).toHaveText("No leave days to export.");
  });

  /** What a file says of its plan: its `X-RESTLOS-PLAN` and revision. */
  const planOf = (text: string): string[] => text.split("\r\n").filter((line) => /^X-RESTLOS-(PLAN|REVISION):/.test(line));
  const UNSAVED = "This plan isn't saved yet. After its first save, its events get other IDs, so it's better to save first.";
  const EXAMPLE = "This is the example. If you save it as your own file, its events get other IDs.";

  /** Creates an empty plan for Berlin and books Monday 14 June 2027. */
  async function newPlan(page: Page): Promise<void> {
    await openApp(page);
    await button(page, "New plan").click();
    const made = page.getByRole("dialog", { name: "New plan" });
    await made.getByRole("button", { name: /^Empty plan/ }).click();
    await made.getByRole("combobox", { name: "State" }).selectOption("BE");
    await button(made, "Continue").click();
    await expect(made.getByRole("heading", { name: /^Step 2/ })).toBeFocused();
    await button(made, "Continue").click();
    await made.getByRole("textbox", { name: "Allowance in days" }).fill("30");
    await button(made, "Create plan").click();
    await expect(made).toBeHidden();
    const day = page.locator(`[data-day="${String(dayFromYmd(2027, 6, 14))}"]`);
    await day.focus();
    await page.keyboard.press(" ");
    await expect(day).toHaveAttribute("aria-label", /leave full/);
  }

  /** Exports, closes the dialog, saves with "Save" ("Save as own file" in the example) and opens the dialog again; the saved plan's id. */
  async function exportAndSave(page: Page, way: "download" | "picker", save = "Save"): Promise<{ readonly before: string; readonly id: string }> {
    const before = (await exported(page)).text;
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    let saved: string;
    if (way === "download") {
      const waiting = page.waitForEvent("download");
      await button(page, save).click();
      saved = await downloadedText(page, await waiting);
    } else {
      await button(page, save).click();
      await expect.poll(async () => (await writes(page)).length).toBe(1);
      saved = (await writes(page))[0]?.text ?? "";
    }
    await expect(page.getByTestId("file-status")).not.toHaveText("Not saved yet");
    await openDialog(page);
    return { before, id: (JSON.parse(saved) as { id: string }).id };
  }

  for (const way of ["download", "picker"] as const) {
    test(`a new plan's first save gives its events other ids, saved by ${way}`, async ({ page }) => {
      if (way === "download") await useDownload(page);
      else await stubSavePicker(page, { name: "Mine.urlaub.json" });
      await newPlan(page);
      await openDialog(page);
      await expect(dialog(page)).toContainText(UNSAVED);
      const { before, id } = await exportAndSave(page, way);
      await expect(dialog(page).locator(".notice")).toHaveCount(0);
      const after = (await exported(page)).text;
      expect(planOf(after)).toEqual([`X-RESTLOS-PLAN:"${id}"`, "X-RESTLOS-REVISION:1"]);
      expect(planOf(before)[0]).not.toBe(planOf(after)[0]);
      expect(uidsOf(before)).toHaveLength(1);
      expect(uidsOf(after)).toHaveLength(1);
      expect(uidsOf(after)[0]).not.toBe(uidsOf(before)[0]);
      // From then on the ids stay.
      expect(uidsOf((await exported(page)).text)).toEqual(uidsOf(after));
    });
  }

  test("the example's save as an own file gives its events other ids", async ({ page }) => {
    await useDownload(page);
    await openApp(page);
    await openExampleFromStart(page);
    await openDialog(page);
    await expect(dialog(page)).toContainText(EXAMPLE);
    const { before, id } = await exportAndSave(page, "download", "Save as own file");
    await expect(dialog(page).locator(".notice")).toHaveCount(0);
    await expect(titleField(page)).toHaveValue("Leave");
    const after = (await exported(page)).text;
    expect(planOf(after)).toEqual([`X-RESTLOS-PLAN:"${id}"`, "X-RESTLOS-REVISION:1"]);
    expect(planOf(before)[0]).not.toBe(planOf(after)[0]);
    const kept = new Set(uidsOf(before));
    expect(uidsOf(after).filter((uid) => kept.has(uid))).toEqual([]);
  });

  test("Ctrl+S with the dialog open saves nothing: the notice stays, and so do the ids", async ({ page }) => {
    await useDownload(page);
    await newPlan(page);
    await openDialog(page);
    const made = downloads(page);
    const before = (await exported(page)).text;
    await page.keyboard.press("Control+s");
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page)).toContainText(UNSAVED);
    const after = (await exported(page)).text;
    expect(made.map((download) => download.suggestedFilename())).toEqual(["Leave_2027.ics", "Leave_2027.ics"]);
    expect(planOf(after)).toEqual(planOf(before));
    expect(uidsOf(after)).toEqual(uidsOf(before));
  });

  test("a save that ends while the dialog is open takes the notice away, and the next file has the saved id", async ({ page }) => {
    // A save picker that answers only when the test lets it.
    await page.addInitScript(() => {
      const written: { name: string; text: string }[] = [];
      let release: () => void = () => undefined;
      const picked = new Promise<void>((resolve) => (release = resolve));
      Object.assign(window, { release: () => release(), written });
      Object.defineProperty(window, "showSaveFilePicker", {
        configurable: true,
        value: async () => {
          await picked;
          const parts: string[] = [];
          return {
            kind: "file",
            name: "Mine.urlaub.json",
            requestPermission: () => Promise.resolve("granted"),
            createWritable: () =>
              Promise.resolve({
                write: (part: string) => Promise.resolve(void parts.push(part)),
                close: () => Promise.resolve(void written.push({ name: "Mine.urlaub.json", text: parts.join("") })),
                abort: () => Promise.resolve(),
              }),
          };
        },
      });
    });
    await newPlan(page);
    await button(page, "Save").click();
    await openDialog(page);
    await expect(dialog(page)).toContainText(UNSAVED);
    const before = (await exported(page)).text;
    await page.evaluate(() => (window as unknown as { release: () => void }).release());
    await expect(dialog(page).locator(".notice")).toHaveCount(0);
    const saved = await page.evaluate(() => (window as unknown as { written: { text: string }[] }).written[0]?.text ?? "");
    const after = (await exported(page)).text;
    expect(planOf(after)).toEqual([`X-RESTLOS-PLAN:"${(JSON.parse(saved) as { id: string }).id}"`, "X-RESTLOS-REVISION:1"]);
    expect(planOf(after)[0]).not.toBe(planOf(before)[0]);
    expect(uidsOf(after)[0]).not.toBe(uidsOf(before)[0]);
  });

  test("a saved one says nothing", async ({ page }) => {
    await start(page);
    await expect(dialog(page).locator(".notice")).toHaveCount(0);
  });
});

test("a file over 1 MB says that Google Calendar doesn't take it", async ({ page }) => {
  test.slow();
  const date = (day: number): string => new Date(Date.UTC(2027, 0, 1 + day)).toISOString().slice(0, 10);
  const days = Array.from({ length: 1095 }, (_, day) => date(day));
  await start(page, (file) => {
    file.contract.week = [{ from: "2027-01-01", required: { mon: "1", tue: "1", wed: "1", thu: "1", fri: "1", sat: "1", sun: "1" } }];
    file.plan.range = { from: "2027-01", to: "2029-12" };
    // Two events on each day: mandatory leave at its start, own leave at its end.
    file.plan.days = days.map((day) => ({ date: day, take: "1/4", part: "end" }));
    file.contract.minUnit = "1/4";
    file.sources = [
      {
        id: "closed", name: { de: "A", en: "A" }, type: "mandatory", color: { slot: "accent-3" }, visible: true,
        entries: days.map((day) => ({ date: day, take: "1/4", part: "start" })),
      },
    ];
  });
  await titleField(page).fill("🌴".repeat(63));
  await exported(page);
  await expect(live(page)).toContainText("Downloaded as");
  await expect(live(page)).toContainText("The file is larger than 1 MB. Google Calendar doesn't accept it.");
});

test.describe("narrow and large", () => {
  for (const width of [1280, 375, 320]) {
    for (const large of [false, true]) {
      test.describe(`${String(width)} px in German${large ? ", text at 200 %" : ""}`, () => {
        test.use({ locale: "de-DE", viewport: { width, height: 800 } });

        test("nothing scrolls sideways, and the buttons are in view", async ({ page }) => {
          await page.addInitScript(() => Object.defineProperty(Crypto.prototype, "subtle", { configurable: true, value: undefined }));
          await openPlan(page);
          await page.getByRole("button", { name: /^(Datei|Mehr)$/ }).click();
          await button(page, "Als Kalenderdatei exportieren…").click();
          await expect(preview(page)).not.toBeEmpty();
          if (large) await page.evaluate(() => void (document.documentElement.style.fontSize = "32px"));
          await titleField(page).fill("Urlaubsabwesenheitsnotizen".repeat(2));
          await exported(page);
          await expect(live(page)).toBeInViewport();
          const beyond = await dialog(page).evaluate((element) => {
            const edge = element.getBoundingClientRect().right;
            return [...element.querySelectorAll("*")].filter((inner) => inner.getBoundingClientRect().right > edge + 0.5).map((inner) => inner.outerHTML.slice(0, 80));
          });
          expect(beyond).toEqual([]);
          for (const name of ["Schließen", "Exportieren"]) await expect(button(dialog(page), name)).toBeInViewport({ ratio: 1 });
          await expectNoPageProblems(page);
        });
      });
    }
  }

  test("keyboard alone reaches and sets everything", async ({ page }) => {
    await start(page);
    await expect(title(page)).toBeFocused();
    await titleField(page).focus();
    await page.keyboard.press("Tab");
    await expect(box(page, TIMED)).toBeFocused();
    await page.keyboard.press("Space");
    await page.keyboard.press("Tab");
    await expect(box(page, STRETCHES)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(box(page, STRETCHES)).not.toBeChecked();
    await exportButton(page).focus();
    const { text } = await exported(page, () => page.keyboard.press("Enter"));
    expect(eventsOf(text)[0]).toContain("20270604T060000Z");
  });

  test.describe("axe", () => {
    test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
    // axe is injected as a script, which the app's CSP would block.
    test.use({ bypassCSP: true });

    for (const width of [1280, 375]) {
      for (const colorScheme of ["light", "dark"] as const) {
        test.describe(`${String(width)} px, ${colorScheme}`, () => {
          test.use({ colorScheme, viewport: { width, height: 800 } });

          test("the dialog with its errors and its messages passes axe", async ({ page }) => {
            await page.addInitScript(() => Object.defineProperty(Crypto.prototype, "subtle", { configurable: true, value: undefined }));
            await openPlan(page);
            await page.getByRole("button", { name: /^(File|More)$/ }).click();
            await button(page, "Export as calendar file…").click();
            await expect(preview(page)).not.toBeEmpty();
            await box(page, TIMED).click();
            await exported(page);
            expect(await axeViolations(page)).toEqual([]);
            await field(page, "Morning to").fill("07:00");
            await titleField(page).fill("");
            await exportButton(page).click();
            await expect(titleField(page)).toHaveAttribute("aria-invalid", "true");
            expect(await axeViolations(page)).toEqual([]);
          });
        });
      }
    }
  });
});
