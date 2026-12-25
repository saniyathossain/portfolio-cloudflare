#!/usr/bin/env bash
# Median-friendly Lighthouse comparison: N mobile runs for each "name=url" argument, same machine, same flags.
#   scripts/lh-runs.sh 3 legacy=http://127.0.0.1:8801/ new=http://127.0.0.1:8803/
set -euo pipefail
RUNS="$1"; shift
export CHROME_PATH="${CHROME_PATH:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
OUT="$(mktemp -d)"
for run in $(seq 1 "$RUNS"); do
  for target in "$@"; do
    name="${target%%=*}"; url="${target#*=}"
    npx lighthouse "$url" --quiet --chrome-flags="--headless=new" --output=json \
      --output-path="$OUT/${name}_${run}.json" --only-categories=performance >/dev/null 2>&1
    node - "$OUT/${name}_${run}.json" "${name} run${run}" <<'NODE'
const [reportPath, label] = process.argv.slice(2);
const { audits, categories } = JSON.parse(require("node:fs").readFileSync(reportPath, "utf8"));
const shown = (auditId) => audits[auditId].displayValue;
console.log(label.padEnd(12), "perf", Math.round(categories.performance.score * 100),
  "| FCP", shown("first-contentful-paint"), "| LCP", shown("largest-contentful-paint"),
  "| TBT", shown("total-blocking-time"), "| CLS", shown("cumulative-layout-shift"));
NODE
  done
done
