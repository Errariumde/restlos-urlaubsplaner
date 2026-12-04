// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The help's guides and the topics added with them (docs/dev/en/reference/help.md, "The dialog" and "Rendering"):
// each topic opens from its entry point, or through Contents when it has none, with its title and anchors, and
// Escape gives the focus back to the entry point.
import { expect, test, type Download, type Locator, type Page } from "@playwright/test";
import { dayFromYmd } from "../src/engine/days.ts";
import { editedPlan, exampleText, expectNoPageProblems, jsonFile, openApp, openThroughInput, useDownload } from "./helpers.ts";

test.use({ locale: "de-DE", viewport: { width: 1280, height: 800 } });

const helpDialog = (page: Page): Locator => page.getByRole("dialog", { name: "Hilfe", exact: true });
const contents = (page: Page): Locator => helpDialog(page).getByRole("heading", { level: 2, name: "Inhalt", exact: true });
const button = (scope: Page | Locator, name: string): Locator => scope.getByRole("button", { name, exact: true });
const topicLink = (page: Page, name: string): Locator => helpDialog(page).getByRole("link", { name, exact: true });
const title = (page: Page, name: string): Locator => helpDialog(page).getByRole("heading", { level: 2, name, exact: true });
const anchor = (page: Page, id: string): Locator => helpDialog(page).locator(`[data-anchor="${id}"]`);
/** The help dialog's scrolling content. */
const scroller = (page: Page): Locator => helpDialog(page).locator(".content");

/** Opens the topic `name` through Contents from the start screen's "Hilfe", which it returns. */
async function openThroughContents(page: Page, name: string): Promise<Locator> {
  await openApp(page);
  const help = button(page, "Hilfe");
  await help.click();
  await expect(contents(page)).toBeFocused();
  await topicLink(page, name).click();
  await expect(title(page, name)).toBeFocused();
  return help;
}

test.describe("part-time", () => {
  const PART_TIME = "Teilzeit einrichten";

  test("part-time: Contents opens the how-to first under Anleitungen, with its links", async ({ page }) => {
    await openApp(page);
    const help = button(page, "Hilfe");
    await help.click();
    await expect(contents(page)).toBeFocused();
    // The tutorial's group comes first, then the how-tos, with this one first.
    await expect(helpDialog(page).getByRole("heading", { level: 3 })).toHaveText(["Erste Schritte", "Anleitungen", "Nachschlagen", "Hintergrund", "Über restlos"]);
    await expect(helpDialog(page).locator("h3 + ul").nth(1).getByRole("link").first()).toHaveText(PART_TIME);
    await topicLink(page, PART_TIME).click();
    await expect(title(page, PART_TIME)).toBeFocused();
    await expect(topicLink(page, "Tagesdetail")).not.toHaveCount(0);
    await expect(topicLink(page, "Teilzeit zählen")).not.toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(help).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("part-time: the working time of New plan and of Plan settings links to it", async ({ page }) => {
    for (const topic of ["Neuer Plan", "Planeinstellungen"]) {
      await openThroughContents(page, topic);
      const link = topicLink(page, PART_TIME);
      await expect(link).toHaveCount(1);
      // The link sits in the section "working-time": after its heading, before the next section's.
      const start = await anchor(page, "working-time").elementHandle();
      const end = await anchor(page, "period").elementHandle();
      expect(
        await link.evaluate(
          (element, [from, to]) =>
            (from!.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
            (element.compareDocumentPosition(to!) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
          [start, end],
        ),
      ).toBe(true);
      await link.click();
      await expect(title(page, PART_TIME)).toBeFocused();
      await button(helpDialog(page), "Zurück").click();
      await expect(link).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(helpDialog(page)).toBeHidden();
    }
    await expectNoPageProblems(page);
  });
});

test.describe("calendar-apps", () => {
  const CALENDAR_APPS = "Urlaub in deinen Kalender bringen";

  test("calendar-apps: Contents opens the how-to with its anchors", async ({ page }) => {
    const help = await openThroughContents(page, CALENDAR_APPS);
    for (const id of ["separate-calendar", "subscription", "apps"]) await expect(anchor(page, id)).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(help).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("calendar-apps: the topics of the calendar file and the calendar sources link to it", async ({ page }) => {
    await openThroughContents(page, "Kalenderdatei");
    await expect(topicLink(page, "Kalender-Apps")).toHaveCount(2);
    await topicLink(page, "Kalender-Apps").first().click();
    await expect(title(page, CALENDAR_APPS)).toBeFocused();
    await button(page, "Inhalt").click();
    await topicLink(page, "Kalenderquellen").click();
    await expect(title(page, "Kalenderquellen")).toBeFocused();
    await topicLink(page, "Kalender-Apps").click();
    await expect(anchor(page, "apps")).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("share-rules", () => {
  const SHARE_RULES = "Regeln des Arbeitgebers als Regelwerk weitergeben";

  test("share-rules: Contents opens the how-to with its anchors, and its link opens the update's section", async ({ page }) => {
    const help = await openThroughContents(page, SHARE_RULES);
    for (const id of ["decide", "make", "pass-on", "create", "new-version", "update"]) await expect(anchor(page, id)).toHaveCount(1);
    await expect(topicLink(page, "Neuer Plan, Aus einem Regelwerk")).toHaveCount(1);
    await topicLink(page, "Regeln aus einem Regelwerk aktualisieren").click();
    await expect(anchor(page, "update")).toBeFocused();
    await expect(title(page, "Regelwerke")).toBeAttached();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(help).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("share-rules: the decision leads to the steps for a new version, and they link to Ein Regelwerk bearbeiten", async ({ page }) => {
    await openThroughContents(page, SHARE_RULES);
    await topicLink(page, "Eine neue Version machen").click();
    const steps = anchor(page, "new-version");
    await expect(steps).toBeFocused();
    await expect(steps).toHaveText("Eine neue Version des Regelwerks machen");
    await expect(helpDialog(page).getByRole("listitem").filter({ hasText: "Drücke „Regelwerk bearbeiten“." })).toHaveCount(1);
    await topicLink(page, "Regelwerke, Ein Regelwerk bearbeiten").click();
    await expect(anchor(page, "edit")).toBeFocused();
    await expect(title(page, "Regelwerke")).toBeAttached();
    await expectNoPageProblems(page);
  });

  test("share-rules: the calendar-apps how-to links to it", async ({ page }) => {
    await openThroughContents(page, "Urlaub in deinen Kalender bringen");
    await topicLink(page, SHARE_RULES).click();
    await expect(title(page, SHARE_RULES)).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("typst-data", () => {
  const TYPST_DATA = "Typst-Daten";

  test("typst-data: Contents opens the topic and its field table", async ({ page }) => {
    const help = await openThroughContents(page, TYPST_DATA);
    for (const id of ["shapes", "texts", "images", "fields"]) await expect(anchor(page, id)).toHaveCount(1);

    // The generated field table, in German, with a row per field and the long paths as code.
    const table = helpDialog(page).getByRole("group", { name: "Tabelle" }).locator("table").filter({ hasText: "wall.months[].days[].marks[]" });
    await expect(table).toHaveCount(1);
    await expect(table.getByRole("columnheader")).toHaveText(["Pfad", "Typ", "Beschreibung"]);
    await expect(table.locator("tbody tr").first().locator("td").first()).toHaveText("api");
    await expect(table.locator("code", { hasText: /^wall\.months\[\]\.days\[\]\.marks\[\]\.letter$/ })).toHaveCount(1);

    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(help).toBeFocused();
    await expectNoPageProblems(page);
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 375, height: 700 } });

    test("typst-data: the field table scrolls in its own box at 375 px", async ({ page }) => {
      await openThroughContents(page, TYPST_DATA);
      const box = helpDialog(page).getByRole("group", { name: "Tabelle" }).filter({ hasText: "wall.months[].days[].marks[]" });
      await expect(box).toHaveCount(1);
      expect((await helpDialog(page).boundingBox())!.width).toBeLessThanOrEqual(375);
      await box.scrollIntoViewIfNeeded();
      expect(await box.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
      await expect(box).toHaveAttribute("tabindex", "0");
      expect(await scroller(page).evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
      const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, window: window.innerWidth }));
      expect(widths.scroll).toBeLessThanOrEqual(widths.window);
      await expectNoPageProblems(page);
    });
  });
});

test.describe("firefox-saving", () => {
  const FIREFOX_SAVING = "In Firefox die alte Datei überschreiben";

  /** Opens a plan file, plans a day and saves it as a download, as in the Firefox ESR; returns the download note. */
  async function downloadNote(page: Page): Promise<Locator> {
    await useDownload(page);
    await openApp(page);
    const text = editedPlan(await exampleText(page), (file) => {
      file.revision = 1;
    });
    await openThroughInput(page, jsonFile("Plan.rev1.urlaub.json", text));
    const status = page.getByTestId("file-status");
    await expect(status).toHaveText("Plan.rev1.urlaub.json");
    await page.locator(`[data-day="${String(dayFromYmd(2027, 6, 14))}"]`).focus();
    await page.keyboard.press(" ");
    await expect(status).toHaveText("Plan.rev1.urlaub.json – ungespeicherte Änderungen");
    const download: Promise<Download> = page.waitForEvent("download");
    await button(page, "Speichern").click();
    expect((await download).suggestedFilename()).toBe("Plan.rev2.urlaub.json");
    const note = page.getByRole("note").filter({ hasText: "Die Datei liegt in deinem Download-Ordner." });
    await expect(note).toBeVisible();
    return note;
  }

  test("firefox-saving: the download note's Mehr dazu opens the how-to", async ({ page }) => {
    const note = await downloadNote(page);
    const more = button(note, `Mehr dazu: ${FIREFOX_SAVING}`);
    await expect(more).toHaveText("Mehr dazu");
    await more.click();
    await expect(title(page, FIREFOX_SAVING)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(more).toBeFocused();

    // After the help, the note's own close button still closes it, and Save takes the focus.
    await button(note, "Hinweis schließen").click();
    await expect(note).toHaveCount(0);
    await expect(button(page, "Speichern")).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("firefox-saving: the note's sentence stays its own paragraph, with the button after it in the Tab order", async ({ page }) => {
    const note = await downloadNote(page);
    const sentence = note.locator("p");
    await expect(sentence).toHaveCount(1);
    await expect(sentence).toHaveText(/^Die Datei liegt in deinem Download-Ordner\..*„Jedes Mal nachfragen, wo eine Datei gespeichert werden soll“ ein\.$/);
    await expect(note.getByRole("button")).toHaveText(["Mehr dazu", ""]);
    const more = button(note, `Mehr dazu: ${FIREFOX_SAVING}`);
    // The button follows the sentence, and Tab goes from it to the close button.
    expect(
      await sentence.evaluate((p, button) => {
        const position = p.compareDocumentPosition(button);
        return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 && !(position & Node.DOCUMENT_POSITION_CONTAINED_BY);
      }, await more.elementHandle()),
    ).toBe(true);
    await more.focus();
    await page.keyboard.press("Tab");
    await expect(button(note, "Hinweis schließen")).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("counting", () => {
  const COUNTING = "Wie restlos Urlaub zählt";
  const PART_TIME_COUNTING = "Teilzeit zählen";

  test("counting: Contents opens the explanation under Hintergrund", async ({ page }) => {
    await openApp(page);
    const help = button(page, "Hilfe");
    await help.click();
    await expect(contents(page)).toBeFocused();
    // The first explanation brings the group "Hintergrund", the last group of the topics (the About section follows it), with this topic in it.
    await expect(helpDialog(page).getByRole("heading", { level: 3 }).nth(-2)).toHaveText("Hintergrund");
    await expect(helpDialog(page).locator("h3 + ul").nth(-2).getByRole("link")).toHaveText([COUNTING, PART_TIME_COUNTING]);
    await topicLink(page, COUNTING).click();
    await expect(title(page, COUNTING)).toBeFocused();
    await expect(topicLink(page, "Tagesdetail")).not.toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(help).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("counting: the day detail's required work, cost and leave bar link to it", async ({ page }) => {
    await openThroughContents(page, "Tagesdetail");
    const links = topicLink(page, COUNTING);
    await expect(links).toHaveCount(3);
    for (const index of [0, 1, 2]) {
      await links.nth(index).click();
      await expect(title(page, COUNTING)).toBeFocused();
      await button(helpDialog(page), "Zurück").click();
      await expect(links.nth(index)).toBeFocused();
    }
    await expectNoPageProblems(page);
  });

  test("part-time-counting: the explanation and counting link each other", async ({ page }) => {
    const help = await openThroughContents(page, PART_TIME_COUNTING);
    await topicLink(page, COUNTING).first().click();
    await expect(title(page, COUNTING)).toBeFocused();
    const back = topicLink(page, PART_TIME_COUNTING);
    await expect(back).toHaveCount(1);
    await back.click();
    await expect(title(page, PART_TIME_COUNTING)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(help).toBeFocused();
    await expectNoPageProblems(page);
  });
});

test.describe("day-rules", () => {
  const DAY_RULES = "Feiertage und Tagesregeln";

  test("day-rules: Contents opens the topic with its anchors and links", async ({ page }) => {
    const help = await openThroughContents(page, DAY_RULES);
    for (const id of ["holidays", "rules", "outdated"]) await expect(anchor(page, id)).toHaveCount(1);
    await expect(topicLink(page, "Wie restlos Urlaub zählt")).not.toHaveCount(0);
    // The link to the day detail's reasons goes to that anchor, and the one to its change by hand to that one.
    await topicLink(page, "Gründe").click();
    await expect(anchor(page, "reasons")).toBeFocused();
    await expect(title(page, "Tagesdetail")).toBeVisible();
    await button(helpDialog(page), "Zurück").click();
    await topicLink(page, "Tagesdetail").last().click();
    await expect(anchor(page, "by-hand")).toBeFocused();
    await expect(title(page, "Tagesdetail")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(help).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("day-rules: the day detail and the calendar sources link to it", async ({ page }) => {
    // The day detail links the topic, the calendar sources its section on outdated holiday data.
    for (const [topic, target] of [["Tagesdetail", undefined], ["Kalenderquellen", "outdated"]] as const) {
      await openThroughContents(page, topic);
      const link = topicLink(page, DAY_RULES);
      await expect(link).toHaveCount(1);
      await link.click();
      await expect(target === undefined ? title(page, DAY_RULES) : anchor(page, target)).toBeFocused();
      await expect(title(page, DAY_RULES)).toBeVisible();
      await button(helpDialog(page), "Zurück").click();
      await expect(link).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(helpDialog(page)).toBeHidden();
    }
    await expectNoPageProblems(page);
  });
});

test.describe("calendar", () => {
  const CALENDAR = "Der Kalender";

  test("calendar: Contents opens the topic with its anchors and links", async ({ page }) => {
    const help = await openThroughContents(page, CALENDAR);
    for (const id of ["views", "marking", "selection", "allowance-bar", "problems"]) await expect(anchor(page, id)).toHaveCount(1);
    for (const topic of ["day-detail", "keyboard-shortcuts", "counting", "day-rules"]) {
      await expect(helpDialog(page).locator(`a[href="#${topic}"]`)).not.toHaveCount(0);
    }
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(help).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("calendar: the day detail and the keyboard shortcuts link to it", async ({ page }) => {
    // The day detail links the problems, the views, the day cells (the topic's title), the problems again and the
    // marking; the shortcuts link the marking and the views.
    for (const [topic, targets] of [
      ["Tagesdetail", ["problems", "views", undefined, "problems", "marking"]],
      ["Tastenkürzel", ["marking", "views"]],
    ] as const) {
      await openThroughContents(page, topic);
      const links = helpDialog(page).locator('a[href="#calendar"]');
      await expect(links).toHaveCount(targets.length);
      for (const [index, target] of targets.entries()) {
        await links.nth(index).click();
        await expect(target === undefined ? title(page, CALENDAR) : anchor(page, target)).toBeFocused();
        await expect(title(page, CALENDAR)).toBeVisible();
        await button(helpDialog(page), "Zurück").click();
        await expect(links.nth(index)).toBeFocused();
      }
      await page.keyboard.press("Escape");
      await expect(helpDialog(page)).toBeHidden();
    }
    await expectNoPageProblems(page);
  });
});

test.describe("notes-and-changes", () => {
  const NOTES = "Notizen und von Hand geänderte Tage";

  test("notes-and-changes: Contents opens the topic with its anchors and links", async ({ page }) => {
    const help = await openThroughContents(page, NOTES);
    for (const id of ["rows", "jump", "remove", "exceptions"]) await expect(anchor(page, id)).toHaveCount(1);
    for (const topic of ["day-detail", "calendar"]) await expect(helpDialog(page).locator(`a[href="#${topic}"]`)).not.toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(help).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("notes-and-changes: the calendar's problems and the day detail link to its exceptions", async ({ page }) => {
    for (const topic of ["Der Kalender", "Tagesdetail"]) {
      await openThroughContents(page, topic);
      const link = helpDialog(page).locator('a[href="#notes-and-changes"]');
      await expect(link).toHaveCount(1);
      await link.click();
      await expect(anchor(page, "exceptions")).toBeFocused();
      await expect(title(page, NOTES)).toBeVisible();
      await button(helpDialog(page), "Zurück").click();
      await expect(link).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(helpDialog(page)).toBeHidden();
    }
    await expectNoPageProblems(page);
  });
});

test.describe("first-plan", () => {
  const FIRST_PLAN = "Dein erster Plan";
  const firstSteps = (page: Page): Locator => button(page.getByRole("main"), "Neu hier? Erste Schritte");

  test("first-plan: the start screen's link opens the tutorial and Escape returns to the link", async ({ page }) => {
    await openApp(page);
    const link = firstSteps(page);
    await link.click();
    await expect(title(page, FIRST_PLAN)).toBeFocused();
    for (const id of ["new-plan", "marking", "day-detail", "allowance", "saving", "printing"]) await expect(anchor(page, id)).toHaveCount(1);
    for (const topic of ["new-plan", "part-time", "calendar", "day-detail", "counting", "files", "print", "keyboard-shortcuts"]) {
      await expect(helpDialog(page).locator(`a[href="#${topic}"]`)).not.toHaveCount(0);
    }
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    await expect(link).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("first-plan: Weiterlesen offers the tutorial after it was read", async ({ page }) => {
    await openApp(page);
    await firstSteps(page).click();
    await expect(title(page, FIRST_PLAN)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(helpDialog(page)).toBeHidden();
    const help = button(page, "Hilfe");
    await help.click();
    await expect(contents(page)).toBeFocused();
    // The tutorial is the first topic of the Contents page, under Erste Schritte.
    await expect(helpDialog(page).getByRole("heading", { level: 3 }).first()).toHaveText("Erste Schritte");
    await expect(helpDialog(page).locator("h3 + ul").first().getByRole("link").first()).toHaveText(FIRST_PLAN);
    await topicLink(page, `Weiterlesen: ${FIRST_PLAN}`).click();
    await expect(title(page, FIRST_PLAN)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(help).toBeFocused();
    await expectNoPageProblems(page);
  });

  test("first-plan: the link follows Neuer Plan in the Tab order and is not the first focus", async ({ page, browserName }) => {
    await openApp(page);
    const key = browserName === "webkit" ? "Alt+Tab" : "Tab";
    const link = firstSteps(page);
    await expect(link).not.toBeFocused();
    await page.keyboard.press(key);
    await expect(page.getByRole("main").getByRole("button", { name: "DE", exact: true })).toBeFocused();
    await button(page, "Neuer Plan").focus();
    const reached: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press(key);
      reached.push(await page.evaluate(() => document.activeElement?.textContent.trim() ?? ""));
    }
    expect(reached).toEqual(["Datei öffnen", "Beispiel ansehen", "Neu hier? Erste Schritte"]);
    // The link lies below the ways and above the line on "Datei öffnen".
    const line = page.getByRole("main").getByText("„Datei öffnen“ öffnet einen gespeicherten Plan oder ein Regelwerk deines Arbeitgebers.");
    const [ways, own, below] = await Promise.all([button(page, "Neuer Plan").boundingBox(), link.boundingBox(), line.boundingBox()]);
    expect(own!.y).toBeGreaterThanOrEqual(ways!.y + ways!.height);
    expect(below!.y).toBeGreaterThanOrEqual(own!.y + own!.height);
    await expectNoPageProblems(page);
  });
});
