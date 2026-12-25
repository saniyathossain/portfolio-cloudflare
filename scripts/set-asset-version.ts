#!/usr/bin/env node
/**
 * Stamps a content-derived ?v= into boot.ts. index.html and boot.min.js are excluded because they hold a copy of the
 * value (the boot source is hashed without it); sw.js has its own hash (hash-sw.ts).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { computeHash } from "./lib/build-hash.ts";
import { logDone } from "./lib/console.ts";

const ROOT = join(import.meta.dirname, "..");
const BOOT_SOURCE = join(ROOT, "src/client/boot.ts");
const EARLY_HINTS_SOURCE = join(ROOT, "src/worker/http/earlyHints.ts");
const HASH_EXCLUDES = ["index.html", "assets/js/boot.min.js", "sw.js"];

const VERSION_LINE = /const ASSET_V = "[^"]+";/;

const bootSource = readFileSync(BOOT_SOURCE, "utf8");
const hash = computeHash(HASH_EXCLUDES, bootSource.replace(VERSION_LINE, ""));
writeFileSync(BOOT_SOURCE, bootSource.replace(VERSION_LINE, `const ASSET_V = "${hash}";`));

// The Worker's Early Hints preloads for styles.min.css and bismillah.svg need the same version so they point at the
// files the browser will actually request.
const earlyHintsSource = readFileSync(EARLY_HINTS_SOURCE, "utf8")
  .replace(/styles\.min\.css\?v=[^>]+>/, `styles.min.css?v=${hash}>`)
  .replace(/bismillah\.svg\?v=[^>]+>/, `bismillah.svg?v=${hash}>`);
writeFileSync(EARLY_HINTS_SOURCE, earlyHintsSource);

logDone(`Asset version: ${hash}`);
