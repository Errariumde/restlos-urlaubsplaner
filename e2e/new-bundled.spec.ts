// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The rule sets from restlos in New (docs/dev/en/reference/new-plan.md, "Rule sets from restlos"): the way after
// "Leerer Plan", the list without a choice, its options' checked dates and states, the details of the chosen rule set,
// the scroll to them after a click and none after the arrow keys, the field error, also at a phone's width, a rule
// set with a state and one without, Back from the first step and from the list, a failed open in the footer, the
// summary's mark and Create, and axe. The checked dates come from the rule set files. The clock is fixed at
// 21 November 2026, so the period starts in 2027.
import { expect, test, type Locator, type Page } from "@playwright/test";
import banken from "../examples/rules/banken.regeln.json" with { type: "json" };
import bauhauptgewerbe from "../examples/rules/bauhauptgewerbe.regeln.json" with { type: "json" };
import karneval from "../examples/rules/karneval-rheinland.regeln.json" with { type: "json" };
import metall from "../examples/rules/metall-elektro-bw.regeln.json" with { type: "json" };
import oeffentlicherDienst from "../examples/rules/oeffentlicher-dienst.regeln.json" with { type: "json" };
import versicherungen from "../examples/rules/versicherungen.regeln.json" with { type: "json" };
import { dayFromIso } from "../src/engine/days.ts";
import { formatDate } from "../src/ui/i18n/format.ts";
import { axeViolations, expectNoPageProblems, openApp, slowWorker } from "./helpers.ts";

test.use({ locale: "de-DE" });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-21T12:00:00"));
});

interface RuleSetFile {
  readonly contract: { readonly references: Readonly<Record<string, { readonly checked: string }>> };
}

/** The oldest `checked` date of the file's references, formatted as the page formats it. */
function checkedDate(file: RuleSetFile): string {
  const oldest = Object.values(file.contract.references)
    .map(({ checked }) => checked)
    .sort()[0]!;
  return formatDate(dayFromIso(oldest), "de", "longNoWeekday");
}

/** The list's line "Zuletzt geprüft am …" for the file. */
const checkedLine = (file: RuleSetFile): string => `Zuletzt geprüft am ${checkedDate(file)}`;

// The names stay written out, so that a renamed rule set fails here on purpose.
const METALL = "Metall- und Elektroindustrie Baden-Württemberg (MTV 2024)";
const BANKEN = "Banken (MTV privates Bankgewerbe 2024, MTV Volks- und Raiffeisenbanken 2025)";
/** The six rule sets from restlos by name, in German collation, with the line of their checked date. */
const RULE_SETS: readonly { readonly name: string; readonly checked: string }[] = [
  { name: BANKEN, checked: checkedLine(banken) },
  { name: "Bauhauptgewerbe (BRTV 2022)", checked: checkedLine(bauhauptgewerbe) },
  { name: "Karneval im Rheinland (betriebliche Praxis, Vorschlag, Stand 2026)", checked: checkedLine(karneval) },
  { name: METALL, checked: checkedLine(metall) },
  { name: "Öffentlicher Dienst (TVöD 2025, TV-L 2026, TV-H 2024)", checked: checkedLine(oeffentlicherDienst) },
  { name: "Versicherungen (MTV 2026)", checked: checkedLine(versicherungen) },
];
const NAMES = RULE_SETS.map(({ name }) => name);
const BANKEN_CHECKED = checkedLine(banken);
const METALL_CHECKED = checkedLine(metall);
const WARNING =
  "Prüfe das Regelwerk an deinem eigenen Arbeitsvertrag und Tarifvertrag. Es gibt keine Gewähr, dass es stimmt, vollständig oder aktuell ist.";
const GROUP_HINT = "Unter der Liste stehen die Grundlagen des gewählten Regelwerks. Passt keines, gehe zurück und wähle „Leerer Plan“.";
const REQUIRED = "Wähle ein Regelwerk.";

const newDialog = (page: Page): Locator => page.getByRole("dialog", { name: /^(Neuer Plan|New plan)$/ });
const waysHeading = (page: Page): Locator => newDialog(page).getByRole("heading", { name: "Wie willst du anfangen?", exact: true });
const ways = (page: Page): Locator =>
  newDialog(page).getByRole("button", { name: /^(Plan für den nächsten Zeitraum|Leerer Plan|Regelwerk von restlos|Aus Regelwerk-Datei…)$/ });
const bundledWay = (page: Page): Locator => newDialog(page).getByRole("button", { name: "Regelwerk von restlos", exact: true });
const listHeading = (page: Page): Locator => newDialog(page).getByRole("heading", { level: 3, name: "Welches Regelwerk passt zu dir?", exact: true });
const group = (page: Page): Locator => newDialog(page).getByRole("group", { name: "Regelwerk", exact: true });
const option = (page: Page, name: string): Locator => group(page).getByRole("radio", { name, exact: true });
const details = (page: Page): Locator => newDialog(page).getByRole("region");
const stepHeading = (page: Page, name: string): Locator => newDialog(page).getByRole("heading", { name, exact: true });
const action = (page: Page, name: string): Locator => newDialog(page).getByRole("button", { name, exact: true });
const allowance = (page: Page): Locator => newDialog(page).getByRole("textbox", { name: "Kontingent in Tagen", exact: true });
const summary = (page: Page): Locator => newDialog(page).getByRole("region", { name: "Deine Angaben", exact: true });
const title = (page: Page): Locator => page.getByRole("heading", { level: 1 });

/** The row of the summary whose label is `label`, label and value. */
const row = (page: Page, label: string): Locator =>
  summary(page).locator("dl > div").filter({ has: page.getByRole("term").filter({ hasText: label }) });

/** A summary row's value and, below it on a line of its own, its mark, or no mark. */
async function expectRow(page: Page, label: string, value: string, mark?: string): Promise<void> {
  const lines = row(page, label).locator("dd > span");
  await expect(lines).toHaveText(mark === undefined ? [value] : [value, mark]);
  if (mark === undefined) return;
  const [top, below] = await Promise.all([lines.nth(0).boundingBox(), lines.nth(1).boundingBox()]);
  expect(below!.y).toBeGreaterThanOrEqual(top!.y + top!.height - 1);
}

/** The start screen's "Neuer Plan", then "Regelwerk von restlos" and the list with the focus on its heading. */
async function openList(page: Page): Promise<void> {
  await openApp(page);
  await page.getByRole("button", { name: "Neuer Plan", exact: true }).click();
  await expect(waysHeading(page)).toBeFocused();
  await bundledWay(page).click();
  await expect(listHeading(page)).toBeFocused();
}

test("the way sits after Leerer Plan and shows the list without a choice", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Neuer Plan", exact: true }).click();
  await expect(waysHeading(page)).toBeFocused();
  await expect(ways(page)).toHaveText([/^Leerer Plan/, /^Regelwerk von restlos/, /^Aus Regelwerk-Datei…/]);
  await bundledWay(page).click();
  await expect(listHeading(page)).toBeFocused();
  // No step line and no language switch; the warning describes the page's fieldset.
  await expect(newDialog(page)).not.toContainText(/Schritt \d/);
  await expect(newDialog(page).getByRole("group", { name: "Sprache / Language", exact: true })).toHaveCount(0);
  await expect(newDialog(page).getByRole("group", { name: "Welches Regelwerk passt zu dir?", exact: true })).toHaveAccessibleDescription(WARNING);
  await expect(group(page)).toHaveAccessibleDescription(GROUP_HINT);
  await expect(group(page).getByRole("radio")).toHaveCount(NAMES.length);
  for (const [index, { name, checked }] of RULE_SETS.entries()) {
    await expect(group(page).getByRole("radio").nth(index)).toHaveAccessibleName(name);
    await expect(option(page, name)).not.toBeChecked();
    await expect(option(page, name)).toHaveAccessibleDescription(name === METALL ? `${checked} · Gilt in Baden-Württemberg` : checked);
  }
  await expect(details(page)).toHaveCount(0);
  // The first button is the title row's "?", an icon button without text.
  await expect(newDialog(page).getByRole("button")).toHaveText(["", "Abbrechen", "Zurück", "Weiter"]);
  await expect(newDialog(page).getByRole("status")).toHaveText("");
  await expect(newDialog(page).getByRole("alert")).toHaveCount(0);
  await expectNoPageProblems(page);
});

test.describe("Weiter without a choice", () => {
  test("Weiter without a choice shows the error on the group", async ({ page }) => {
    await openList(page);
    await action(page, "Weiter").click();
    await expect(newDialog(page).getByText(REQUIRED, { exact: true })).toBeVisible();
    await expect(group(page)).toHaveAccessibleDescription(`${GROUP_HINT} ${REQUIRED}`);
    await expect(option(page, BANKEN)).toBeFocused();
    await expect(option(page, BANKEN)).toHaveAccessibleDescription(`${BANKEN_CHECKED} ${REQUIRED}`);
    await expect(listHeading(page)).toBeVisible();
    // The next choice removes the error.
    await option(page, METALL).check();
    await expect(newDialog(page).getByText(REQUIRED, { exact: true })).toHaveCount(0);
    await expect(group(page)).toHaveAccessibleDescription(GROUP_HINT);
    await expectNoPageProblems(page);
  });

  test("at a phone's width the error comes into view, with the focus on the first radio", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await openList(page);
    await action(page, "Weiter").click();
    await expect(option(page, BANKEN)).toBeFocused();
    await expect(newDialog(page).getByText(REQUIRED, { exact: true })).toBeInViewport({ ratio: 1 });
    await expectNoPageProblems(page);
  });
});

test("Metall-Elektro BW: the details, two steps and the summary's mark, then Create", async ({ page }) => {
  await openList(page);
  await expect(option(page, METALL)).toHaveAccessibleDescription(`${METALL_CHECKED} · Gilt in Baden-Württemberg`);
  await expect(newDialog(page).getByText(`${METALL_CHECKED} · Gilt in Baden-Württemberg`, { exact: true })).toBeVisible();
  await option(page, METALL).check();
  await expect(option(page, METALL)).toBeChecked();
  // The details: the name, the description, the basis with the link, the version and the checked date, and the place.
  await expect(details(page)).toHaveAccessibleName(METALL);
  await expect(details(page).getByRole("heading", { level: 4 })).toHaveText(METALL);
  await expect(details(page).getByRole("heading", { level: 5 })).toHaveText("Grundlagen");
  const link = details(page).getByRole("link");
  await expect(link).toHaveText(
    "Manteltarifvertrag für Beschäftigte der Metall- und Elektroindustrie in Baden-Württemberg (MTV), § 27 und § 35.4 (Webseite, öffnet einen neuen Tab)",
  );
  await expect(link).toHaveAttribute("href", /^https:\/\/baden-wuerttemberg\.igmetall\.de\//);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noreferrer");
  const reference = details(page).getByRole("listitem");
  await expect(reference).toContainText(
    "Abschluss und gültig ab 12. November 2024 (ersetzt den MTV vom 11. November 2021 in der Fassung vom 22. Oktober 2022)",
  );
  await expect(reference).toContainText(METALL_CHECKED);
  await expect(details(page)).toContainText("Gilt in Baden-Württemberg; das Bundesland ist damit festgelegt.");
  // Not part of the radio's description: the arrow keys read only the name and the date.
  await expect(option(page, METALL)).toHaveAccessibleDescription(`${METALL_CHECKED} · Gilt in Baden-Württemberg`);

  await action(page, "Weiter").click();
  const first = "Schritt 1 von 2: Deine Arbeitszeit";
  await expect(stepHeading(page, first)).toBeFocused();
  await expect(newDialog(page).getByText(`Regelwerk: ${METALL}`, { exact: true })).toBeVisible();
  await expect(newDialog(page)).toHaveAccessibleDescription(`Regelwerk: ${METALL}`);
  await action(page, "Weiter").click();
  await expect(stepHeading(page, "Schritt 2 von 2: Zeitraum und Kontingent")).toBeFocused();
  await allowance(page).fill("30");
  await expect(summary(page).locator("dt").first()).toHaveText("Regelwerk");
  await expectRow(page, "Regelwerk", METALL, `von restlos, zuletzt geprüft am ${checkedDate(metall)} – prüfe es an deinem Vertrag`);
  await expectRow(page, "Arbeitsort", "Baden-Württemberg, Deutschland", "aus dem Regelwerk");
  await action(page, "Plan anlegen").click();
  await expect(newDialog(page)).toBeHidden();
  await expect(title(page)).toHaveText(METALL);
  await expect(page).toHaveTitle("• Neuer Plan – restlos");
  await expectNoPageProblems(page);
});

test.describe("the details after a choice", () => {
  // At both sizes the details' heading starts at least partly below the content box's edge before the scroll.
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 375, height: 740 },
  ]) {
    test(`a click scrolls the details' heading into view, and the place line comes first, at ${String(viewport.width)} px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openList(page);
      await option(page, METALL).click();
      const heading = details(page).getByRole("heading", { level: 4 });
      await expect(heading).toHaveText(METALL);
      await expect(heading).toBeInViewport({ ratio: 1 });
      // The place line is the first line under the heading, before the description.
      await expect(details(page).locator("h4 + p")).toHaveText("Gilt in Baden-Württemberg; das Bundesland ist damit festgelegt.");
      await option(page, BANKEN).click();
      await expect(heading).toHaveText(BANKEN);
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(details(page).locator("h4 + p")).toHaveText("Das Bundesland wählst du im nächsten Schritt.");
      await expectNoPageProblems(page);
    });
  }

  test("a choice by the arrow keys keeps the focused radio in view", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await openList(page);
    await page.keyboard.press("Tab");
    await expect(option(page, BANKEN)).toBeFocused();
    for (const name of NAMES.slice(1)) {
      await page.keyboard.press("ArrowDown");
      await expect(option(page, name)).toBeFocused();
      await expect(option(page, name)).toBeChecked();
      await expect(details(page)).toHaveAccessibleName(name);
      await expect(option(page, name)).toBeInViewport({ ratio: 1 });
    }
    await expectNoPageProblems(page);
  });
});

test("Banken: the place step first, and Zurück returns to the list with the choice", async ({ page }) => {
  await openList(page);
  await expect(option(page, BANKEN)).toHaveAccessibleDescription(BANKEN_CHECKED);
  await option(page, BANKEN).check();
  await expect(details(page)).toContainText("Das Bundesland wählst du im nächsten Schritt.");
  await expect(details(page).getByRole("listitem")).toHaveCount(2);
  // Enter on the chosen radio submits the page.
  await option(page, BANKEN).press("Enter");
  await expect(stepHeading(page, "Schritt 1 von 3: Wo arbeitest du?")).toBeFocused();
  await expect(newDialog(page)).toHaveAccessibleDescription(`Regelwerk: ${BANKEN}`);
  await expect(newDialog(page).getByRole("combobox", { name: "Bundesland", exact: true })).toBeVisible();
  await action(page, "Zurück").click();
  await expect(listHeading(page)).toBeVisible();
  await expect(option(page, BANKEN)).toBeChecked();
  await expect(option(page, BANKEN)).toBeFocused();
  await expect(details(page)).toHaveAccessibleName(BANKEN);
  // The way's hint for a picked rule set isn't set.
  await action(page, "Zurück").click();
  await expect(bundledWay(page)).toBeFocused();
  await expect(newDialog(page).getByRole("button", { name: "Aus Regelwerk-Datei…", exact: true })).toHaveAccessibleDescription(
    "Hat dein Arbeitgeber ein Regelwerk (.regeln.json), übernimmt der Plan dessen Regeln.",
  );
  await expectNoPageProblems(page);
});

test("Zurück on the list returns to the ways with the focus on the way", async ({ page }) => {
  await openList(page);
  await option(page, METALL).check();
  await action(page, "Zurück").click();
  await expect(waysHeading(page)).toBeVisible();
  await expect(bundledWay(page)).toBeFocused();
  // The choice stays while the dialog is open, and goes with Cancel.
  await bundledWay(page).click();
  await expect(listHeading(page)).toBeFocused();
  await expect(option(page, METALL)).toBeChecked();
  await action(page, "Abbrechen").click();
  await expect(newDialog(page)).toBeHidden();
  await page.getByRole("button", { name: "Neuer Plan", exact: true }).click();
  await bundledWay(page).click();
  await expect(listHeading(page)).toBeFocused();
  await expect(group(page).getByRole("radio", { checked: true })).toHaveCount(0);
  await expectNoPageProblems(page);
});

test("while the rule set opens, Weiter is unavailable and the footer says Wird geladen …", async ({ page }) => {
  // Every worker answers two seconds late: the open waits long enough for the loading status.
  await slowWorker(page, { messageDelay: 2000 });
  await openList(page);
  await option(page, METALL).check();
  await action(page, "Weiter").click();
  await expect(action(page, "Weiter")).toHaveAttribute("aria-disabled", "true");
  await expect(newDialog(page).getByRole("status")).toHaveText("Wird geladen …");
  await expect(stepHeading(page, "Schritt 1 von 2: Deine Arbeitszeit")).toBeFocused();
  await expectNoPageProblems(page);
});

test("a rule set that fails to open shows the alert in the footer, and the next choice removes it", async ({ page }) => {
  // Banken's first rule cites a reference its contract lacks, so the worker reports an Error, which a rule set from
  // restlos never has. The data block is changed when the page is parsed, before the app's script reads it.
  await page.addInitScript(() => {
    document.addEventListener("readystatechange", () => {
      if (document.readyState !== "interactive") return;
      const block = document.getElementById("rule-sets");
      if (!block?.textContent) throw new Error("The page has no rule-sets data block");
      const entries = JSON.parse(block.textContent) as { key: string; file: { contract: { rules: { references?: string[] }[] } } }[];
      const rule = entries.find((entry) => entry.key === "banken")?.file.contract.rules[0];
      if (rule === undefined) throw new Error("Banken has no rule");
      rule.references = ["missing"];
      block.textContent = JSON.stringify(entries);
    });
  });
  await openApp(page);
  await page.getByRole("button", { name: "Neuer Plan", exact: true }).click();
  await bundledWay(page).click();
  await expect(listHeading(page)).toBeFocused();
  await option(page, BANKEN).check();
  await action(page, "Weiter").click();
  const alert = newDialog(page).getByRole("alert");
  await expect(alert).toHaveText(`„${BANKEN}“ lässt sich wegen eines Fehlers in restlos nicht öffnen. Wähle ein anderes Regelwerk oder gehe zurück.`);
  await expect(listHeading(page)).toBeVisible();
  await expect(option(page, BANKEN)).toBeChecked();
  await expect(page.getByRole("dialog", { name: /öffnen$/ })).toHaveCount(0);
  // The next choice removes the alert, and that rule set opens.
  await option(page, METALL).check();
  await expect(alert).toHaveCount(0);
  await action(page, "Weiter").click();
  await expect(stepHeading(page, "Schritt 1 von 2: Deine Arbeitszeit")).toBeFocused();
  await expectNoPageProblems(page);
});

test.describe("axe", () => {
  test.skip(({ browserName }) => browserName === "webkit", "axe runs in Chromium and Firefox.");
  // axe is injected as a script, which the app's CSP would block.
  test.use({ bypassCSP: true });

  for (const width of [320, 1280]) {
    for (const colorScheme of ["light", "dark"] as const) {
      test.describe(`${String(width)} px, ${colorScheme}`, () => {
        test.use({ colorScheme, viewport: { width, height: 800 } });

        test("axe finds nothing on the list", async ({ page }) => {
          await openList(page);
          expect(await axeViolations(page)).toEqual([]);
          await option(page, METALL).check();
          await expect(details(page)).toHaveAccessibleName(METALL);
          expect(await axeViolations(page)).toEqual([]);
        });
      });
    }
  }
});
