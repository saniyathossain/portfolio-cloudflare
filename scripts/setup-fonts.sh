#!/usr/bin/env bash
# Check the self-hosted woff2 fonts (latin) used by the site and the outage pages. All are SIL OFL 1.1; licences sit beside them.
#  - Allo text (variable 400-700) + Allo title (600, large sizes): committed files, no npm package exists (doc 74).
#  - Geist Mono (outage pages): copied from the pinned @fontsource-variable devDependency when missing.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="$ROOT/public/assets/fonts"
mkdir -p "$OUT_DIR"

require_font() { # <committed file>
  local out="$OUT_DIR/$1"
  if [[ -s "$out" ]]; then
    echo "Font exists: $out ($(wc -c < "$out") bytes)"
  else
    echo "Missing $out — restore it with: git checkout -- public/assets/fonts/$1" >&2
    exit 1
  fi
}

copy_font() { # <output file> <node_modules source>
  local out="$OUT_DIR/$1" source="$ROOT/node_modules/$2"
  if [[ ! -s "$out" && -f "$source" ]]; then
    cp "$source" "$out"
    echo "Copied $out"
  fi
  require_font "$1"
}
require_font allo-text-latin.woff2
require_font allo-title-latin.woff2
copy_font geist-mono-latin.woff2 "@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2"
