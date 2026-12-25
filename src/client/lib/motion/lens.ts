/**
 * Liquid-glass refraction (docs/aidlc/74): an SVG displacement map used as a `backdrop-filter`. Chromium desktop only;
 * never on the header bar or scrolling cards, which would be bent again on every frame. Technique after the "Liquid
 * Glass Sheet" of transitions.dev (MIT).
 */
interface LensShape {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  /** How far in from the edge the rim bends, in px. */
  readonly rim: number;
  /** The furthest a pixel is moved, in px. */
  readonly bend: number;
}

interface ColourPart {
  readonly name: string;
  /** Share of the full bend this colour travels: the small difference is what fringes the rim like real glass. */
  readonly share: number;
  readonly matrix: string;
}

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const LENS_CLASS = "lens";
const MIN_CORES = 4;
const IDLE_FALLBACK_MS = 300;
const MAP_LONGEST_SIDE_PX = 480;
/** Mid grey in a displacement map: "do not move this pixel". */
const NEUTRAL = 128;
const OPAQUE = 255;
const LENS_BASE_COLOUR = "#fdfcfb";
const CHANNELS = 4;

/** The filter and its map cover exactly the surface they bend. */
const FULL_BOX: Readonly<Record<string, string>> = Object.fromEntries([
  ["x", "0"],
  ["y", "0"],
  ["width", "1"],
  ["height", "1"],
]);

const SHAPES: readonly LensShape[] = [
  { id: "lens-tab", width: 104, height: 36, radius: 18, rim: 13, bend: 9 },
  { id: "lens-sheet", width: 512, height: 640, radius: 44, rim: 34, bend: 30 },
];

const COLOUR_PARTS: readonly ColourPart[] = [
  { name: "red", share: 1, matrix: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { name: "green", share: 0.92, matrix: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { name: "blue", share: 0.84, matrix: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" },
];

interface ChromiumNavigator extends Navigator {
  readonly userAgentData?: { readonly brands?: readonly { readonly brand: string }[] };
}

function canBend(): boolean {
  const brands = (navigator as ChromiumNavigator).userAgentData?.brands ?? [];
  return (
    brands.some(({ brand }) => brand === "Chromium") &&
    navigator.hardwareConcurrency >= MIN_CORES &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-transparency: reduce)").matches &&
    !window.matchMedia("(prefers-contrast: more)").matches
  );
}

/** Red = sideways, green = down. The middle stays neutral; the push grows towards the edge and always points inwards. */
function drawMap({ width, height, radius, rim }: LensShape): string {
  const canvas = document.createElement("canvas");
  const scale = MAP_LONGEST_SIDE_PX / Math.max(width, height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) return "";
  const image = context.createImageData(canvas.width, canvas.height);
  for (let index = 0; index < canvas.width * canvas.height; index += 1) {
    const fromCentreX = ((index % canvas.width) + 0.5) / scale - width / 2;
    const fromCentreY = (Math.floor(index / canvas.width) + 0.5) / scale - height / 2;
    const across = Math.max(0, Math.abs(fromCentreX) - width / 2 + radius);
    const down = Math.max(0, Math.abs(fromCentreY) - height / 2 + radius);
    const distance = Math.hypot(across, down) || 1;
    const depth = Math.min(1, Math.max(0, radius - distance) / rim);
    const push = (1 - depth) ** 2 * (NEUTRAL - 1);
    const offset = index * CHANNELS;
    image.data[offset] = NEUTRAL - Math.sign(fromCentreX) * (across / distance) * push;
    image.data[offset + 1] = NEUTRAL - Math.sign(fromCentreY) * (down / distance) * push;
    image.data[offset + 2] = NEUTRAL;
    image.data[offset + 3] = OPAQUE;
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}

function svgNode(
  name: string,
  attributes: Readonly<Record<string, string>>,
  children: readonly SVGElement[] = [],
): SVGElement {
  const node = document.createElementNS(SVG_NAMESPACE, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

function buildFilter(shape: LensShape, map: string): SVGElement {
  const bent = COLOUR_PARTS.flatMap(({ name, share, matrix }) => [
    svgNode("feDisplacementMap", {
      in: "solid",
      in2: "map",
      scale: String((2 * shape.bend * share) / shape.width),
      xChannelSelector: "R",
      yChannelSelector: "G",
      result: `${name}-bent`,
    }),
    svgNode("feColorMatrix", { in: `${name}-bent`, values: matrix, result: name }),
  ]);
  return svgNode(
    "filter",
    { ...FULL_BOX, id: shape.id, primitiveUnits: "objectBoundingBox", "color-interpolation-filters": "sRGB" },
    [
      svgNode("feImage", { ...FULL_BOX, href: map, preserveAspectRatio: "none", result: "map" }),
      // A lens inside the header only sees the header's own pixels. The solid base hides the straight picture, so
      // nothing shows twice.
      svgNode("feFlood", { "flood-color": LENS_BASE_COLOUR, result: "base" }),
      svgNode("feMerge", { result: "solid" }, [
        svgNode("feMergeNode", { in: "base" }),
        svgNode("feMergeNode", { in: "SourceGraphic" }),
      ]),
      ...bent,
      svgNode("feBlend", { in: "red", in2: "green", mode: "screen", result: "red-green" }),
      svgNode("feBlend", { in: "red-green", in2: "blue", mode: "screen" }),
    ],
  );
}

function mountLens(): void {
  const filters: SVGElement[] = [];
  for (const shape of SHAPES) {
    const map = drawMap(shape);
    if (!map) return;
    filters.push(buildFilter(shape, map));
  }
  document.body.append(svgNode("svg", { width: "0", height: "0", "aria-hidden": "true", class: "lens-defs" }, filters));
  document.documentElement.classList.add(LENS_CLASS);
}

export function setupLens(): void {
  if (!canBend()) return;
  if ("requestIdleCallback" in window) window.requestIdleCallback(mountLens);
  else setTimeout(mountLens, IDLE_FALLBACK_MS);
}
