#!/usr/bin/env bash
# Lighthouse mobile + desktop for several "name=url" targets, N runs each; prints one line per run and the medians.
#   scripts/lh-matrix.sh 3 legacy=http://127.0.0.1:8801/ new=http://127.0.0.1:8803/
set -euo pipefail
RUNS="$1"; shift
export CHROME_PATH="${CHROME_PATH:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
OUT="$(mktemp -d)"
for form in mobile desktop; do
  extra=""; [ "$form" = desktop ] && extra="--preset=desktop"
  for run in $(seq 1 "$RUNS"); do
    for target in "$@"; do
      name="${target%%=*}"; url="${target#*=}"
      npx lighthouse "$url" --quiet $extra --chrome-flags="--headless=new" --output=json \
        --output-path="$OUT/${name}_${form}_${run}.json" >/dev/null 2>&1
    done
  done
done
node - "$OUT" "$@" <<'NODE'
const [dir, ...targets] = process.argv.slice(2);
const names = targets.map((target) => target.split("=")[0]);
const median = (values) => [...values].sort((left, right) => left - right)[Math.floor(values.length / 2)];
const fs = require("node:fs");
for (const form of ["mobile", "desktop"]) {
  for (const name of names) {
    const runs = fs.readdirSync(dir)
      .filter((fileName) => fileName.startsWith(`${name}_${form}_`))
      .map((fileName) => JSON.parse(fs.readFileSync(`${dir}/${fileName}`, "utf8")));
    const score = (category) => Math.round(median(runs.map((report) => report.categories[category].score)) * 100);
    const audit = (auditId) => median(runs.map((report) => report.audits[auditId].numericValue));
    console.log(`${form.padEnd(8)} ${name.padEnd(8)}`,
      `perf ${score("performance")}`,
      `a11y ${score("accessibility")}`,
      `bp ${score("best-practices")}`,
      `seo ${score("seo")}`,
      `| FCP ${(audit("first-contentful-paint") / 1000).toFixed(2)}s`,
      `LCP ${(audit("largest-contentful-paint") / 1000).toFixed(2)}s`,
      `TBT ${Math.round(audit("total-blocking-time"))}ms`,
      `CLS ${audit("cumulative-layout-shift").toFixed(3)}`,
      `SI ${(audit("speed-index") / 1000).toFixed(2)}s`,
      `bytes ${Math.round(audit("total-byte-weight") / 1024)}KB`);
  }
}
NODE
