/**
 * Deterministic content hash over public/. `exclude` must list every file that holds a copy of the hash, or it never
 * converges.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const PUBLIC = join(import.meta.dirname, "..", "..", "public");

const HASH_ALGORITHM = "sha256";
const HASH_LENGTH = 12;
const SOURCE_MAP_SUFFIX = ".map";

function toPosixPath(filePath: string): string {
  return filePath.replace(/\\/g, "/");
}

function collectFiles(directory: string, skippedPaths: ReadonlySet<string>, collected: string[]): string[] {
  for (const name of readdirSync(directory).sort()) {
    const fullPath = join(directory, name);
    const relativePath = toPosixPath(relative(PUBLIC, fullPath));
    if (statSync(fullPath).isDirectory()) collectFiles(fullPath, skippedPaths, collected);
    else if (!skippedPaths.has(relativePath) && !fullPath.endsWith(SOURCE_MAP_SUFFIX)) collected.push(fullPath);
  }
  return collected;
}

export function computeHash(exclude: readonly string[], extraContent = ""): string {
  const files = collectFiles(PUBLIC, new Set(exclude), []);
  const hash = createHash(HASH_ALGORITHM);
  for (const file of files) {
    hash.update(toPosixPath(relative(PUBLIC, file)));
    hash.update(readFileSync(file));
  }
  hash.update(extraContent);
  return hash.digest("hex").slice(0, HASH_LENGTH);
}
