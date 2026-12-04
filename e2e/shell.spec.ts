// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { expect, test } from "@playwright/test";
import { expectNoPageProblems, openApp } from "./helpers.ts";

test("the built file carries the CSP first and makes no network request", async ({ page }) => {
  await openApp(page);
  const first = await page.evaluate(() => document.head.children[1]?.outerHTML ?? "");
  expect(first).toContain('http-equiv="Content-Security-Policy"');
  await expect(page.locator("h1")).toHaveText("restlos");
  // No code path that could reach the network, such as Vite's modulepreload polyfill.
  expect(await page.content()).not.toContain("fetch(");
  await expectNoPageProblems(page);
});

test("the page carries the icon as its favicon", async ({ page }) => {
  await openApp(page);
  const icons = page.locator('link[rel="icon"]');
  await expect(icons).toHaveCount(1);
  await expect(icons).toHaveAttribute("type", "image/svg+xml");
  const href = (await icons.getAttribute("href")) ?? "";
  expect(href.startsWith("data:image/svg+xml,")).toBe(true);
  expect(decodeURIComponent(href.slice("data:image/svg+xml,".length))).toContain('viewBox="0 0 64 64"');
  await expectNoPageProblems(page);
});

test("only WebKit's ResizeObserver loop message is ignored, and only in WebKit", async ({ page, browserName }) => {
  await openApp(page);
  const reported = page.waitForEvent("pageerror");
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error("ResizeObserver loop completed with undelivered notifications.");
    });
  });
  await reported;
  const problems = expectNoPageProblems(page);
  if (browserName === "webkit") await problems;
  else await expect(problems).rejects.toThrow(/ResizeObserver loop/);
});
