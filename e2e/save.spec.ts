// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Save, Save as, Ctrl+S and Close on the toolbar (docs/dev/en/reference/file-operations.md, "Save", "Save as" and "Close";
// docs/dev/en/reference/controls.md, "Save button" and "File menu"). Firefox and WebKit download; Chromium writes
// through File System Access, which the tests stub.
import { expect, test, type Download, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import {
  axeViolations,
  downloadedText,
  dropFiles,
  editedPlan,
  exampleText,
  expectNoPageProblems,
  jsonFile,
  openApp,
  openEditedExample,
  openExampleFromStart,
  openThroughInput,
  stubFilePicker,
  stubSavePicker,
  useDownload,
  writes,
} from "./helpers.ts";

const title = (page: Page): Locator => page.getByRole("heading", { level: 1 });
const cell = (page: Page, month: number, day: number): Locator => page.locator(`[data-day="${String(dayFromYmd(2027, month, day))}"]`);
const button = (scope: Page | Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });

/** A plan file as the tests open it. */
interface PlanText {
  readonly id: string;
  readonly revision: number;
  readonly plan: { readonly days: readonly { readonly date: string; readonly take: string }[] };
}

/**
 * The example's text with the contract name `name` and revision 1. The default has no space: WebKit turns the
 * spaces of a download's name into underscores, which the app doesn't do. The tests where no browser rewrites the
 * name use a name with a space, the common case.
 */
async function musterAg(page: Page, name = "Muster-AG"): Promise<string> {
  return editedPlan(await exampleText(page), (file) => {
    file.contract.name = name;
    file.revision = 1;
  });
}

/** Plans a full day on 14 June 2027 with Space, so the plan has unsaved changes. */
async function book(page: Page): Promise<void> {
  await cell(page, 6, 14).focus();
  await page.keyboard.press(" ");
  await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /leave full/);
}

/** Opens the File menu and clicks its Close. */
async function closeFromMenu(page: Page): Promise<void> {
  await button(page, "File").click();
  await button(page.getByRole("dialog", { name: "File commands" }), "Close file").click();
}

/** The start screen shows, and its heading has the focus. */
async function expectStartScreen(page: Page): Promise<void> {
  await expect(title(page)).toHaveText("restlos");
  await expect(button(page, "View example")).toBeVisible();
  await expect(title(page)).toBeFocused();
}

/** Runs `act` and returns the download it starts; the wait starts before the action. */
async function downloadBy(page: Page, act: () => Promise<void>): Promise<Download> {
  const download = page.waitForEvent("download");
  await act();
  return download;
}

test.describe("in English", () => {
  test.use({ locale: "en-GB", viewport: { width: 1280, height: 800 } });

  test.describe("the download", () => {
    test.skip(({ browserName }) => browserName === "chromium", "Firefox and WebKit have no File System Access.");

    test("Save downloads Name.rev2 and reading it back gives the same plan", async ({ page }) => {
      await openApp(page);
      const text = await musterAg(page);
      await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", text));
      await expect(title(page)).toHaveText("Muster-AG");
      await book(page);
      const download = await downloadBy(page, () => button(page, "Save").click());
      expect(download.suggestedFilename()).toBe("Plan.rev2.urlaub.json");
      await expect(button(page, "Save")).toBeFocused();
      const saved = await downloadedText(page, download);
      const file = JSON.parse(saved) as PlanText;
      expect(file.revision).toBe(2);
      expect(file.id).toBe((JSON.parse(text) as PlanText).id);
      expect(file.plan.days).toContainEqual({ date: "2027-06-14", take: "1" });

      // Opening the downloaded file shows the booked day; the plan has no unsaved changes, so nothing asks.
      await openThroughInput(page, jsonFile("Plan.rev2.urlaub.json", saved));
      await expect(page.locator("dialog[open]")).toHaveCount(0);
      await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /leave full/);
      await expectNoPageProblems(page);
    });

    test("a second Save gives rev3", async ({ page }) => {
      await openApp(page);
      await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
      await expect(title(page)).toHaveText("Muster-AG");
      await book(page);
      const first = await downloadBy(page, () => button(page, "Save").click());
      expect(first.suggestedFilename()).toBe("Plan.rev2.urlaub.json");
      await cell(page, 6, 15).focus();
      await page.keyboard.press(" ");
      const second = await downloadBy(page, () => button(page, "Save").click());
      expect(second.suggestedFilename()).toBe("Plan.rev3.urlaub.json");
      expect((JSON.parse(await downloadedText(page, second)) as PlanText).revision).toBe(3);
      await expectNoPageProblems(page);
    });

    test("Save as suggests ContractName_2027 with a new id and revision 1", async ({ page, browserName }) => {
      // Firefox keeps the space of the suggested name; WebKit would turn it into an underscore.
      const name = browserName === "firefox" ? "Test AG" : "Muster-AG";
      await openApp(page);
      const text = await musterAg(page, name);
      await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", editedPlan(text, (file) => (file.revision = 4))));
      await expect(title(page)).toHaveText(name);
      const file = button(page, "File");
      await file.click();
      await expect(file).toHaveAttribute("aria-pressed", "true");
      const menu = page.getByRole("dialog", { name: "File commands" });
      await expect(menu).toBeVisible();
      const download = await downloadBy(page, () => button(menu, "Save as").click());
      expect(download.suggestedFilename()).toBe(`${name}_2027.urlaub.json`);
      await expect(menu).toBeHidden();
      await expect(file).toBeFocused();
      await expect(file).toHaveAttribute("aria-pressed", "false");
      const saved = JSON.parse(await downloadedText(page, download)) as PlanText;
      expect(saved.revision).toBe(1);
      expect(saved.id).not.toBe((JSON.parse(text) as PlanText).id);
      expect(saved.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
      await expectNoPageProblems(page);
    });

    test("Save as rule set lists the plan, downloads ContractName.regeln.json with the choice, and leaves the plan alone", async ({ page }) => {
      await openApp(page);
      await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
      await expect(title(page)).toHaveText("Muster-AG");
      const file = button(page, "File");
      await file.click();
      await button(page.getByRole("dialog", { name: "File commands" }), "Save as rule set…").click();
      const dialog = page.getByRole("dialog", { name: "Save as rule set", exact: true });
      await expect(dialog.getByRole("heading", { level: 2, name: "Save as rule set" })).toBeFocused();
      await expect(dialog).toHaveAccessibleDescription(/^This makes a new rule set\. For a new version of a rule set you already passed on, open it and choose “Edit rule set”\./);
      const goesIn = dialog.getByRole("region", { name: "Goes into the rule set" });
      await expect(goesIn.getByRole("listitem")).toHaveText([
        "Name: Muster-AG",
        "Place of work: Bavaria, Germany; local holidays: Assumption Day (municipality with a mostly Catholic population)",
        "Work week: Mon–Fri full and Sat–Sun free",
        "3 day rules",
      ]);
      // The personal source is no choice: it stays in the plan, by name.
      const sources = dialog.getByRole("group", { name: "Calendar sources" });
      await expect(sources.getByRole("checkbox")).toHaveCount(1);
      await expect(sources.getByRole("checkbox", { name: "Project phase" })).toBeChecked();
      await expect(dialog.getByRole("group", { name: "Templates" })).toContainText("None");
      await expect(dialog.getByRole("region", { name: "Stays in the plan" }).getByRole("listitem")).toHaveText([
        "Period, allowance, leave, notes and manually changed days",
        "Leave 2026",
      ]);
      await sources.getByRole("checkbox", { name: "Project phase" }).uncheck();
      const place = dialog.getByRole("checkbox", { name: "Include the state and the local holidays in the rule set" });
      await expect(place).toHaveAccessibleDescription("Without it, a new plan from the rule set asks for the state and the local holidays.");
      await place.uncheck();
      await expect(goesIn.getByRole("listitem").nth(1)).toHaveText("Place of work: Germany");
      const download = await downloadBy(page, () => button(dialog, "Save…").click());
      expect(download.suggestedFilename()).toBe("Muster-AG.regeln.json");
      await expect(dialog).toBeHidden();
      await expect(file).toBeFocused();
      await expect(page.getByTestId("hint-line")).toContainText("Downloaded the rule set as “Muster-AG.regeln.json”.");
      const saved = JSON.parse(await downloadedText(page, download)) as { kind: string; revision: number; contract: { region: object }; sources: readonly object[]; plan?: object };
      expect(saved).toMatchObject({ kind: "ruleSet", revision: 1, contract: { region: { country: "DE" } }, sources: [] });
      expect(saved.contract.region).toEqual({ country: "DE" });
      expect(saved.plan).toBeUndefined();
      // The plan on screen has no unsaved changes and keeps its file.
      await expect(page).toHaveTitle("Plan.rev1.urlaub.json – restlos");
      await expectNoPageProblems(page);
    });

    test("the example's Save as own file downloads ContractName_2027, and the note is gone", async ({ page }) => {
      await openEditedExample(page, { contract: { name: "Muster-AG" } });
      await expect(page.getByRole("banner")).toContainText("Example – changes are not saved");
      await expect(button(page, "Save")).toHaveCount(0);
      const download = await downloadBy(page, () => button(page, "Save as own file").click());
      expect(download.suggestedFilename()).toBe("Muster-AG_2027.urlaub.json");
      await expect(page.getByRole("banner")).not.toContainText("Example – changes are not saved");
      await expect(button(page, "Save")).toBeVisible();
      expect((JSON.parse(await downloadedText(page, download)) as PlanText).revision).toBe(1);
      await expectNoPageProblems(page);
    });

    test.describe("the prompt's Save", () => {
      test.skip(({ browserName }) => browserName !== "firefox", "The download path of the Firefox ESR.");

      test("the prompt's Save downloads first and then closes", async ({ page }) => {
        await openApp(page);
        await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
        await expect(title(page)).toHaveText("Muster-AG");
        await book(page);
        await closeFromMenu(page);
        const prompt = page.getByRole("dialog", { name: "Unsaved changes" });
        await expect(prompt).toContainText("If you close it");
        const download = await downloadBy(page, () => button(prompt, "Save").click());
        expect(download.suggestedFilename()).toBe("Plan.rev2.urlaub.json");
        expect((JSON.parse(await downloadedText(page, download)) as PlanText).plan.days).toContainEqual({ date: "2027-06-14", take: "1" });
        await expectStartScreen(page);
        await expect(page.locator("dialog[open]")).toHaveCount(0);
        await expectNoPageProblems(page);
      });

      test("the prompt's Save before Open shows the Open dialog after the save", async ({ page }) => {
        await openApp(page);
        await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
        await expect(title(page)).toHaveText("Muster-AG");
        await book(page);
        const open = button(page, "Open");
        await open.click();
        const prompt = page.getByRole("dialog", { name: "Unsaved changes" });
        await expect(prompt).toContainText("If you open another file");
        const download = await downloadBy(page, () => button(prompt, "Save").click());
        expect(download.suggestedFilename()).toBe("Plan.rev2.urlaub.json");
        const choose = page.getByRole("dialog", { name: "Open a file" });
        await expect(choose).toBeVisible();
        await expect(button(choose, "Choose file…")).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(page.locator("dialog[open]")).toHaveCount(0);
        // The plan stays, saved: Ctrl+O asks no more.
        await expect(title(page)).toHaveText("Muster-AG");
        await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /leave full/);
        await expect(open).toBeFocused();
        await page.keyboard.press("Control+o");
        await expect(choose).toBeVisible();
        await expect(prompt).toBeHidden();
        await page.keyboard.press("Escape");
        await expectNoPageProblems(page);
      });

      test("the prompt's Save before Ctrl+O shows the Open dialog after the save", async ({ page }) => {
        await openApp(page);
        await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
        await expect(title(page)).toHaveText("Muster-AG");
        await book(page);
        await page.keyboard.press("Control+o");
        const prompt = page.getByRole("dialog", { name: "Unsaved changes" });
        await expect(prompt).toContainText("If you open another file");
        const download = await downloadBy(page, () => button(prompt, "Save").click());
        expect(download.suggestedFilename()).toBe("Plan.rev2.urlaub.json");
        const choose = page.getByRole("dialog", { name: "Open a file" });
        await expect(choose).toBeVisible();
        await expect(button(choose, "Choose file…")).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(page.locator("dialog[open]")).toHaveCount(0);
        await expect(cell(page, 6, 14)).toBeFocused();
        await expectNoPageProblems(page);
      });

      test("the prompt's Save before a drop opens the dropped file after the save", async ({ page }) => {
        await openApp(page);
        const text = await musterAg(page);
        await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", text));
        await expect(title(page)).toHaveText("Muster-AG");
        await book(page);
        const dropped = editedPlan(text, (file) => (file.contract.name = "Other-AG"));
        expect(await dropFiles(page, [{ name: "other.urlaub.json", text: dropped }])).toBe(true);
        const prompt = page.getByRole("dialog", { name: "Unsaved changes" });
        await expect(prompt).toContainText("If you open another file");
        const download = await downloadBy(page, () => button(prompt, "Save").click());
        expect(download.suggestedFilename()).toBe("Plan.rev2.urlaub.json");
        expect((JSON.parse(await downloadedText(page, download)) as PlanText).plan.days).toContainEqual({ date: "2027-06-14", take: "1" });
        await expect(title(page)).toHaveText("Other-AG");
        await expect(page.locator("dialog[open]")).toHaveCount(0);
        await expectNoPageProblems(page);
      });
    });
  });

  test.describe("File System Access", () => {
    test.skip(({ browserName }) => browserName !== "chromium", "Only Chromium has File System Access.");

    test("Save writes into the opened file's handle and downloads nothing", async ({ page }) => {
      await openApp(page);
      const text = await musterAg(page);
      // The stubs are init scripts: they take effect with the next load.
      await stubFilePicker(page, { name: "Plan.rev1.urlaub.json", text });
      await stubSavePicker(page, "cancel");
      await openApp(page);
      const downloads: string[] = [];
      page.on("download", (download) => downloads.push(download.suggestedFilename()));
      await button(page, "Open file").click();
      await expect(title(page)).toHaveText("Muster-AG");
      await book(page);
      await button(page, "Save").click();
      await expect.poll(() => writes(page)).toHaveLength(1);
      const [written] = await writes(page);
      expect(written?.name).toBe("Plan.rev1.urlaub.json");
      const file = JSON.parse(written?.text ?? "") as PlanText;
      expect(file.revision).toBe(2);
      expect(file.plan.days).toContainEqual({ date: "2027-06-14", take: "1" });
      await expect(button(page, "Save")).toBeFocused();
      expect(await page.evaluate(() => window.__savePickerCalls)).toEqual([]);
      expect(downloads).toEqual([]);
      await expectNoPageProblems(page);
    });

    test("a refused permission falls back to the download", async ({ page }) => {
      await openApp(page);
      const text = await musterAg(page);
      await stubFilePicker(page, { name: "Plan.rev1.urlaub.json", text }, "denied");
      await openApp(page);
      await button(page, "Open file").click();
      await expect(title(page)).toHaveText("Muster-AG");
      await book(page);
      const download = await downloadBy(page, () => button(page, "Save").click());
      expect(download.suggestedFilename()).toBe("Plan.rev2.urlaub.json");
      expect(await writes(page)).toEqual([]);
      await expectNoPageProblems(page);
    });

    test("a cancelled save picker changes nothing", async ({ page }) => {
      await stubSavePicker(page, "cancel");
      await openApp(page);
      const downloads: string[] = [];
      page.on("download", (download) => downloads.push(download.suggestedFilename()));
      await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
      await expect(title(page)).toHaveText("Muster-AG");
      await book(page);
      await button(page, "Save").click();
      await expect.poll(() => page.evaluate(() => window.__savePickerCalls?.length)).toBe(1);
      // A second Save reaches the picker only after the first one ended: no save runs any more.
      await button(page, "Save").click();
      await expect.poll(() => page.evaluate(() => window.__savePickerCalls?.length)).toBe(2);
      const calls = await page.evaluate(() => window.__savePickerCalls);
      expect(calls?.[0]).toMatchObject({ suggestedName: "Plan.rev2.urlaub.json", types: [{ accept: { "application/json": [".json"] } }] });
      expect(downloads).toEqual([]);
      expect(await writes(page)).toEqual([]);
      await expect(button(page, "Undo")).toBeEnabled();
      await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /leave full/);
      await expectNoPageProblems(page);
    });

    test("a cancelled save picker in the prompt's Save keeps the plan open", async ({ page }) => {
      await stubSavePicker(page, "cancel");
      await openApp(page);
      await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
      await expect(title(page)).toHaveText("Muster-AG");
      await book(page);
      await closeFromMenu(page);
      const prompt = page.getByRole("dialog", { name: "Unsaved changes" });
      await button(prompt, "Save").click();
      await expect.poll(() => page.evaluate(() => window.__savePickerCalls?.length)).toBe(1);
      await expect(page.locator("dialog[open]")).toHaveCount(0);
      await expect(title(page)).toHaveText("Muster-AG");
      await expect(button(page, "Undo")).toBeEnabled();
      await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /leave full/);
      await expect(button(page, "File")).toBeFocused();
      expect(await writes(page)).toEqual([]);
      await expectNoPageProblems(page);
    });

    test("Save as writes into the picked handle", async ({ page }) => {
      await openApp(page);
      // A name with a space: the stub records exactly the name the app suggests.
      const text = await musterAg(page, "Test AG");
      await stubFilePicker(page, { name: "Plan.rev1.urlaub.json", text });
      await stubSavePicker(page, { name: "Copy.urlaub.json" });
      await openApp(page);
      await button(page, "Open file").click();
      await expect(title(page)).toHaveText("Test AG");
      await button(page, "File").click();
      await button(page.getByRole("dialog", { name: "File commands" }), "Save as").click();
      await expect.poll(() => writes(page)).toHaveLength(1);
      const [written] = await writes(page);
      expect(written?.name).toBe("Copy.urlaub.json");
      const file = JSON.parse(written?.text ?? "") as PlanText;
      expect(file.revision).toBe(1);
      expect(file.id).not.toBe((JSON.parse(text) as PlanText).id);
      expect(await page.evaluate(() => window.__savePickerCalls)).toMatchObject([{ suggestedName: "Test AG_2027.urlaub.json" }]);
      await expect(button(page, "File")).toBeFocused();
      await expectNoPageProblems(page);
    });
  });

  test.describe("Ctrl+S", () => {
    test.beforeEach(async ({ page }) => {
      await useDownload(page);
    });

    test("Ctrl+S saves, also with the focus in a control", async ({ page }) => {
      await openApp(page);
      await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
      await expect(title(page)).toHaveText("Muster-AG");
      await book(page);
      const first = await downloadBy(page, () => page.keyboard.press("Control+s"));
      expect(first.suggestedFilename()).toBe("Plan.rev2.urlaub.json");
      await expect(cell(page, 6, 14)).toBeFocused();
      const weeks = page.getByRole("checkbox", { name: "Calendar weeks" });
      await weeks.focus();
      const second = await downloadBy(page, () => page.keyboard.press("Control+s"));
      expect(second.suggestedFilename()).toBe("Plan.rev3.urlaub.json");
      await expect(weeks).toBeFocused();
      await expectNoPageProblems(page);
    });

    test("Ctrl+S on the start screen and with a dialog open does nothing and is prevented", async ({ page }) => {
      await openApp(page);
      const downloads: string[] = [];
      page.on("download", (download) => downloads.push(download.suggestedFilename()));
      // Added after the app's own listener on the window, so it sees what that listener did.
      await page.evaluate(() => {
        const prevented: boolean[] = [];
        Object.assign(window, { prevented });
        window.addEventListener("keydown", (event) => {
          if (event.key.toLowerCase() === "s" && event.ctrlKey) prevented.push(event.defaultPrevented);
        });
      });
      const prevented = (): Promise<boolean[]> => page.evaluate(() => (window as unknown as { prevented: boolean[] }).prevented);

      await page.keyboard.press("Control+s");
      await expect.poll(prevented).toEqual([true]);
      await expect(title(page)).toHaveText("restlos");

      await openExampleFromStart(page);
      await book(page);
      await page.keyboard.press("Control+o");
      await expect(page.getByRole("dialog", { name: "Unsaved changes" })).toBeVisible();
      await page.keyboard.press("Control+s");
      await expect.poll(prevented).toEqual([true, true]);
      await expect(page.locator("dialog[open]")).toHaveCount(1);
      await page.keyboard.press("Escape");
      await expect(page.locator("dialog[open]")).toHaveCount(0);
      // Nothing was saved: the plan still has its change, and no download came.
      await expect(button(page, "Undo")).toBeEnabled();
      await expect(page.getByRole("banner")).toContainText("Example – changes are not saved");
      expect(downloads).toEqual([]);
      await expectNoPageProblems(page);
    });
  });

  test.describe("Close", () => {
    test("Close without changes goes to the start screen, and its heading has the focus", async ({ page }) => {
      const workers: string[] = [];
      await openApp(page);
      await openExampleFromStart(page);
      page.on("worker", (worker) => workers.push(worker.url()));
      await closeFromMenu(page);
      await expect(page.locator("dialog[open]")).toHaveCount(0);
      await expectStartScreen(page);
      await expect(title(page)).toHaveAttribute("tabindex", "-1");
      // The example opens again from the start screen, in a fresh worker.
      await button(page, "View example").click();
      await expect(page.getByRole("banner")).toContainText("Example – changes are not saved");
      expect(workers).toHaveLength(1);
      await expectNoPageProblems(page);
    });

    test("Close with changes asks; Cancel and Escape keep everything", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      const name = await title(page).textContent();
      await book(page);
      const prompt = page.getByRole("dialog", { name: "Unsaved changes" });

      await closeFromMenu(page);
      await expect(prompt).toContainText("If you close it, they are lost.");
      await expect(button(prompt, "Cancel")).toBeFocused();
      await button(prompt, "Cancel").click();
      await expect(prompt).toBeHidden();
      await expect(button(page, "File")).toBeFocused();

      await closeFromMenu(page);
      await expect(prompt).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(prompt).toBeHidden();
      await expect(button(page, "File")).toBeFocused();

      await expect(title(page)).toHaveText(name ?? "");
      await expect(button(page, "Undo")).toBeEnabled();
      await expect(cell(page, 6, 14)).toHaveAttribute("aria-label", /leave full/);
      await expectNoPageProblems(page);
    });

    test("Don't save closes", async ({ page }) => {
      await useDownload(page);
      await openApp(page);
      const downloads: string[] = [];
      page.on("download", (download) => downloads.push(download.suggestedFilename()));
      await openExampleFromStart(page);
      await book(page);
      await closeFromMenu(page);
      await button(page.getByRole("dialog", { name: "Unsaved changes" }), "Don't save").click();
      await expect(page.locator("dialog[open]")).toHaveCount(0);
      await expectStartScreen(page);
      expect(downloads).toEqual([]);
      await expectNoPageProblems(page);
    });
  });

  test.describe("the unsaved state", () => {
    test.describe("with the download", () => {
      test.beforeEach(async ({ page }) => {
        await useDownload(page);
      });

      test("the title is 'Name – restlos' and gets '• ' after a change, which Save takes away, and so does undo back to the saved leave", async ({ page }) => {
        await openApp(page);
        await expect(page).toHaveTitle("restlos");
        await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
        await expect(page).toHaveTitle("Plan.rev1.urlaub.json – restlos");
        await book(page);
        await expect(page).toHaveTitle("• Plan.rev1.urlaub.json – restlos");
        await downloadBy(page, () => button(page, "Save").click());
        await expect(page).toHaveTitle("Plan.rev2.urlaub.json – restlos");
        await cell(page, 6, 15).focus();
        await page.keyboard.press(" ");
        await expect(page).toHaveTitle("• Plan.rev2.urlaub.json – restlos");
        await button(page, "Undo").click();
        await expect(page).toHaveTitle("Plan.rev2.urlaub.json – restlos");
        await closeFromMenu(page);
        await expect(page).toHaveTitle("restlos");
        await expectNoPageProblems(page);
      });

      test("the example's title is the contract name", async ({ page }) => {
        await openEditedExample(page, { contract: { name: "Muster-AG" } });
        await expect(page).toHaveTitle("Muster-AG – restlos");
        await book(page);
        await expect(page).toHaveTitle("• Muster-AG – restlos");
        await expectNoPageProblems(page);
      });

      test("the example shows its note and no status line until it is saved as its own file", async ({ page }) => {
        await openEditedExample(page, { contract: { name: "Muster-AG" } });
        const banner = page.getByRole("banner");
        await expect(banner).toContainText("Example – changes are not saved");
        await expect(page.getByTestId("file-status")).toHaveCount(0);
        await book(page);
        await expect(page.getByTestId("file-status")).toHaveCount(0);
        const download = await downloadBy(page, () => button(page, "Save as own file").click());
        expect(download.suggestedFilename()).toBe("Muster-AG_2027.urlaub.json");
        await expect(banner).not.toContainText("Example – changes are not saved");
        await expect(page.getByTestId("file-status")).toHaveText(/^Muster-AG_2027\.urlaub\.json – downloaded at \d\d:\d\d$/);
        await expect(page).toHaveTitle("Muster-AG_2027.urlaub.json – restlos");
        await expectNoPageProblems(page);
      });

      test.describe("beforeunload fires only with unsaved changes", () => {
        /** Opens a plan file, books a day and records the type of every dialog, which it dismisses. */
        async function openAndBook(page: Page): Promise<string[]> {
          await openApp(page);
          await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
          await expect(title(page)).toHaveText("Muster-AG");
          // Booking is also the user interaction without which no browser shows the dialog.
          await book(page);
          const dialogs: string[] = [];
          page.on("dialog", (dialog) => {
            dialogs.push(dialog.type());
            void dialog.dismiss();
          });
          return dialogs;
        }

        // Each case in a page of its own: WebKit doesn't run beforeunload again after a dismissed dialog.
        test("with a change, the browser asks, and dismissing its dialog keeps the page", async ({ page }) => {
          await openAndBook(page);
          const asked = page.waitForEvent("dialog");
          await page.close({ runBeforeUnload: true });
          expect((await asked).type()).toBe("beforeunload");
          await expect(title(page)).toHaveText("Muster-AG");
          expect(page.isClosed()).toBe(false);
        });

        test("without a change, after undo back to the opened leave, the page closes without asking", async ({ page, browserName }) => {
          const dialogs = await openAndBook(page);
          /** Whether a listener prevents a beforeunload event: what makes the browser ask. */
          const prevented = (): Promise<boolean> => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
          expect(await prevented()).toBe(true);
          await button(page, "Undo").click();
          await expect(page).toHaveTitle("Plan.rev1.urlaub.json – restlos");
          expect(await prevented()).toBe(false);
          // Playwright's WebKit doesn't close a page through page.close({ runBeforeUnload: true }) that has no dialog.
          if (browserName === "webkit") return;
          const closed = page.waitForEvent("close");
          await page.close({ runBeforeUnload: true });
          await closed;
          expect(dialogs).toEqual([]);
        });
      });

      test("the download note shows after the first download, closes with its button, and doesn't come back after the next download", async ({ page }) => {
        await openApp(page);
        await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
        await expect(title(page)).toHaveText("Muster-AG");
        const note = page.getByRole("note");
        await expect(note).toHaveCount(0);
        await book(page);
        await downloadBy(page, () => button(page, "Save").click());
        await expect(note).toBeVisible();
        await expect(note).toContainText("downloads folder");
        await expect(note).toContainText("Ask where to save files before downloading");
        await button(note, "Close note").click();
        await expect(note).toHaveCount(0);
        await expect(button(page, "Save")).toBeFocused();
        await cell(page, 6, 15).focus();
        await page.keyboard.press(" ");
        const second = await downloadBy(page, () => button(page, "Save").click());
        expect(second.suggestedFilename()).toBe("Plan.rev3.urlaub.json");
        await expect(page.getByTestId("file-status")).toContainText("downloaded at");
        await expect(note).toHaveCount(0);
        await expectNoPageProblems(page);
      });
    });

    test.describe("in Firefox", () => {
      test.skip(({ browserName }) => browserName !== "firefox", "The download path of the Firefox ESR.");

      test("the status line says unsaved changes, then 'downloaded at' with the time", async ({ page }) => {
        await openApp(page);
        await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
        const status = page.getByTestId("file-status");
        await expect(status).toHaveText("Plan.rev1.urlaub.json");
        await book(page);
        await expect(status).toHaveText("Plan.rev1.urlaub.json – unsaved changes");
        await downloadBy(page, () => button(page, "Save").click());
        await expect(status).toHaveText(/^Plan\.rev2\.urlaub\.json – downloaded at \d\d:\d\d$/);
        // Plain text: the hint line is the live region that says the save.
        await expect(status).not.toHaveAttribute("aria-live");
        await expect(page.getByTestId("hint-line")).toContainText("Downloaded as Plan.rev2.urlaub.json.");
        await expectNoPageProblems(page);
      });
    });

    test.describe("in Chromium", () => {
      test.skip(({ browserName }) => browserName !== "chromium", "Only Chromium has File System Access.");

      test("the status line says 'saved at' with the time after a write through the handle", async ({ page }) => {
        await openApp(page);
        const text = await musterAg(page);
        await stubFilePicker(page, { name: "Plan.rev1.urlaub.json", text });
        await openApp(page);
        await button(page, "Open file").click();
        const status = page.getByTestId("file-status");
        await expect(status).toHaveText("Plan.rev1.urlaub.json");
        await book(page);
        await expect(status).toHaveText("Plan.rev1.urlaub.json – unsaved changes");
        await button(page, "Save").click();
        await expect.poll(() => writes(page)).toHaveLength(1);
        await expect(status).toHaveText(/^Plan\.rev1\.urlaub\.json – saved at \d\d:\d\d$/);
        await expect(page).toHaveTitle("Plan.rev1.urlaub.json – restlos");
        await expectNoPageProblems(page);
      });

      test("the note doesn't show on the Chromium handle path", async ({ page }) => {
        await openApp(page);
        const text = await musterAg(page);
        await stubFilePicker(page, { name: "Plan.rev1.urlaub.json", text });
        await stubSavePicker(page, { name: "Copy.urlaub.json" });
        await openApp(page);
        await button(page, "Open file").click();
        await expect(title(page)).toHaveText("Muster-AG");
        await book(page);
        await button(page, "Save").click();
        await expect.poll(() => writes(page)).toHaveLength(1);
        await button(page, "File").click();
        await button(page.getByRole("dialog", { name: "File commands" }), "Save as").click();
        await expect.poll(() => writes(page)).toHaveLength(2);
        await expect(page.getByTestId("file-status")).toHaveText(/^Copy\.urlaub\.json – saved at \d\d:\d\d$/);
        await expect(page.getByRole("note")).toHaveCount(0);
        await expectNoPageProblems(page);
      });
    });
  });

  test("Escape closes the File menu, and File has the focus", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    const file = button(page, "File");
    await file.click();
    const menu = page.getByRole("dialog", { name: "File commands" });
    await expect(menu).toBeVisible();
    await expect(file).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(file).toBeFocused();
    await expect(file).toHaveAttribute("aria-pressed", "false");
    await expectNoPageProblems(page);
  });

  test.describe("axe", () => {
    test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
    // axe is injected as a script, which the app's CSP would block.
    test.use({ bypassCSP: true });

    test("the open File menu passes axe", async ({ page }) => {
      await openApp(page);
      await openExampleFromStart(page);
      await button(page, "File").click();
      await expect(page.getByRole("dialog", { name: "File commands" })).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);
      await expectNoPageProblems(page);
    });
  });
});

test.describe("compact toolbar at 375 px", () => {
  test.use({ locale: "en-GB", viewport: { width: 375, height: 700 } });

  test("the compact More menu holds New plan, Open, Save as, Save as rule set, Export as calendar file, Print and Close in that order", async ({ page }) => {
    await openApp(page);
    await openExampleFromStart(page);
    await expect(button(page, "Save as own file")).toBeVisible();
    await expect(button(page, "File")).toHaveCount(0);
    await button(page, "More").click();
    const menu = page.getByRole("dialog", { name: "More options" });
    await expect(menu).toBeVisible();
    const names = await menu.getByRole("button").evaluateAll((buttons) => buttons.map((element) => element.getAttribute("aria-label") ?? element.textContent.trim()));
    expect(names.slice(0, 7)).toEqual(["New plan…", "Open", "Save as", "Save as rule set…", "Export as calendar file…", "Print…", "Close file"]);
    expect(names.indexOf("Dark")).toBeGreaterThan(6);
    // Close in More goes to the start screen; the example has no changes, so nothing asks.
    await button(menu, "Close file").click();
    await expect(menu).toBeHidden();
    await expectStartScreen(page);
    await expectNoPageProblems(page);
  });

  test("Save as in More downloads, and More has the focus", async ({ page }) => {
    await useDownload(page);
    await openApp(page);
    await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
    await expect(title(page)).toHaveText("Muster-AG");
    const more = button(page, "More");
    await more.click();
    const menu = page.getByRole("dialog", { name: "More options" });
    await expect(menu).toBeVisible();
    const download = await downloadBy(page, () => button(menu, "Save as").click());
    expect(download.suggestedFilename()).toBe("Muster-AG_2027.urlaub.json");
    await expect(menu).toBeHidden();
    await expect(more).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("the download note's close button gives the focus to More", async ({ page }) => {
    await useDownload(page);
    await openApp(page);
    await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", await musterAg(page)));
    await expect(title(page)).toHaveText("Muster-AG");
    await book(page);
    await downloadBy(page, () => button(page, "Save").click());
    const note = page.getByRole("note");
    await expect(note).toBeVisible();
    await button(note, "Close note").click();
    await expect(note).toHaveCount(0);
    await expect(button(page, "More")).toBeFocused();
    await expectNoPageProblems(page);
  });
});
