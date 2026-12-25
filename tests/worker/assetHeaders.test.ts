import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildSecurityHeaders } from "../../src/worker/security/headers";

const HEADER_RULES = readFileSync("public/_headers", "utf8")
  .split("\n")
  .filter((line) => line !== "" && !line.startsWith("#"));
const folders = HEADER_RULES.filter((line) => line.startsWith("/"));

describe("files served without the Worker", () => {
  it("lists the same folders in _headers and in wrangler.toml", () => {
    const patterns = /^run_worker_first = (\[.*\])$/m.exec(readFileSync("wrangler.toml", "utf8"))?.[1] ?? "[]";
    const excluded = (JSON.parse(patterns) as string[]).filter((pattern) => pattern.startsWith("!"));
    expect(folders).toEqual(excluded.map((pattern) => pattern.slice(1)));
  });

  it("sends the values the Worker would send", () => {
    const workerHeaders = buildSecurityHeaders("https://saniyat.com/");
    for (const name of [
      "Cross-Origin-Resource-Policy",
      "Referrer-Policy",
      "Strict-Transport-Security",
      "X-Content-Type-Options",
      "X-Frame-Options",
    ]) {
      const lines = HEADER_RULES.filter((line) => line === `  ${name}: ${workerHeaders[name] ?? ""}`);
      expect(lines, name).toHaveLength(folders.length);
    }
  });
});
