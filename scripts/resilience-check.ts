#!/usr/bin/env node
/**
 * Cases a visitor can meet: Experience rows open, a menu jump on a phone lands on its section, a page from an older
 * build recovers with one reload, and an installed copy works offline.
 * BASE=http://127.0.0.1:8787/ node scripts/resilience-check.ts   (exit 1 on failure)
 */
import type { Page } from "puppeteer-core";
import {
  centerAndClickHandle,
  launchBrowser,
  READY_SELECTOR,
  READY_TIMEOUT_MS,
  requireEnv,
  sleep,
} from "./lib/browser.ts";
import { logDone, logError } from "./lib/console.ts";
import uiContent from "../src/content/ui.json" with { type: "json" };

const BASE = requireEnv("BASE");
const { shell } = uiContent;
const JUMP_SECTION = "education";
const ROW_SELECTOR = ".exp-row";
const ROW_ANIMATION_MS = 900;
const RECOVERY_MS = 6000;
const PRECACHE_MS = 4000;
const STALE_CHUNK = "/_astro/HeroCards.";

const browser = await launchBrowser();
let failures = 0;

function check(name: string, passed: boolean, detail: string): void {
  if (passed) logDone(`${name}: ${detail}`);
  else {
    failures += 1;
    logError(`${name}: ${detail}`);
  }
}

async function openPage(url: string): Promise<Page> {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: "load" });
  await page.waitForSelector(READY_SELECTOR, { timeout: READY_TIMEOUT_MS });
  return page;
}

/** Clicks every row and returns how many panels ended up open with visible text. */
async function openRows(page: Page): Promise<string> {
  const rows = await page.$$(ROW_SELECTOR);
  for (const row of rows) await centerAndClickHandle(row, ROW_ANIMATION_MS);
  const opened = await page.$$eval(
    ".exp-details.is-open",
    (panels) => panels.filter((panel) => panel.clientHeight > 40 && panel.textContent.trim() !== "").length,
  );
  return `${String(opened)}/${String(rows.length)} rows open`;
}

const isComplete = (summary: string): boolean => /^([1-9]\d*)\/\1 /.test(summary);

async function checkRows(): Promise<void> {
  const page = await openPage(BASE);
  const summary = await openRows(page);
  check("experience", isComplete(summary), summary);
  await page.close();
}

async function checkSectionJump(): Promise<void> {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.goto(`${BASE}#${JUMP_SECTION}`, { waitUntil: "load" });
  await page.waitForSelector(READY_SELECTOR, { timeout: READY_TIMEOUT_MS });
  await sleep(RECOVERY_MS / 2);
  const top = await page.$eval(`#${JUMP_SECTION}`, (section) => Math.round(section.getBoundingClientRect().top));
  const wanted = shell.scrollOffsetPx;
  check(
    "section jump",
    Math.abs(top - wanted) <= shell.scrollSettle.tolerancePx,
    `${String(top)}px from the top (want ${String(wanted)})`,
  );
  await page.close();
}

async function checkStaleBuild(): Promise<void> {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  let documents = 0;
  const messages: string[] = [];
  page.on("console", (message) => messages.push(message.text()));
  page.on("request", (request) => {
    if (request.isNavigationRequest()) documents += 1;
    if (request.url().includes(STALE_CHUNK)) void request.respond({ status: 404, body: "" });
    else void request.continue();
  });
  await page.goto(BASE, { waitUntil: "load" });
  await sleep(RECOVERY_MS * 2);
  const summary = await openRows(page);
  const logged = messages.some((text) => text.includes("who=IslandRecovery what=island_hydration_failed"));
  check("stale build", documents === 2 && logged, `${String(documents)} loads (want 2), 5W line ${String(logged)}`);
  check("stale build rows", isComplete(summary), summary);
  await context.close();
}

async function checkOffline(): Promise<void> {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "load" });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await sleep(PRECACHE_MS);
  await page.setOfflineMode(true);
  const worker = await browser.waitForTarget((target) => target.url().endsWith("/sw.js"));
  const session = await worker.createCDPSession();
  await session.send("Network.enable");
  await session.send("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await page.reload({ waitUntil: "load" });
  await sleep(PRECACHE_MS);
  const pendingIslands = await page.$$eval("astro-island[ssr]:not([client=visible])", (islands) =>
    islands.map((island) => island.getAttribute("component-url")).join(", "),
  );
  const summary = await openRows(page);
  check(
    "offline",
    isComplete(summary) && pendingIslands === "",
    `${summary}, islands not started: ${pendingIslands || "none"}`,
  );
  await context.close();
}

try {
  // One at a time: three pages painting at once starve each other in headless Chrome.
  await checkRows();
  await checkSectionJump();
  await checkStaleBuild();
  await checkOffline();
} finally {
  await browser.close();
}
process.exitCode = failures === 0 ? 0 : 1;
