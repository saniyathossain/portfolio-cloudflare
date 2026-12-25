/** Aurora gradient canvas — flowing Tahoe liquid-light field. */
import { onPointerMotionReady } from "./lib/pageReady";

/**
 * Centres and drifts are fractions of the canvas; speeds are radians per ms; radius is a fraction of min(width, height).
 */
interface AuroraBlob {
  rgb: string;
  alphaScale: number;
  driftX: number;
  driftY: number;
  speedX: number;
  speedY: number;
  phase: number;
  centerX: number;
  centerY: number;
  radius: number;
}

const BLOBS: readonly AuroraBlob[] = [
  {
    rgb: "110,108,240",
    alphaScale: 1.0,
    driftX: 0.15,
    driftY: 0.1,
    speedX: 0.01,
    speedY: 0.015,
    phase: 0.0,
    centerX: 0.14,
    centerY: 0.1,
    radius: 0.6,
  },
  {
    rgb: "10,132,255",
    alphaScale: 0.95,
    driftX: 0.13,
    driftY: 0.11,
    speedX: 0.012,
    speedY: 0.008,
    phase: 1.7,
    centerX: 0.86,
    centerY: 0.08,
    radius: 0.56,
  },
  {
    rgb: "63,208,224",
    alphaScale: 0.95,
    driftX: 0.16,
    driftY: 0.13,
    speedX: 0.007,
    speedY: 0.014,
    phase: 3.1,
    centerX: 0.82,
    centerY: 0.84,
    radius: 0.64,
  },
  {
    rgb: "255,220,175",
    alphaScale: 1.15,
    driftX: 0.09,
    driftY: 0.06,
    speedX: 0.006,
    speedY: 0.009,
    phase: 4.4,
    centerX: 0.78,
    centerY: 0.1,
    radius: 0.46,
  },
  {
    rgb: "255,159,10",
    alphaScale: 0.5,
    driftX: 0.12,
    driftY: 0.1,
    speedX: 0.013,
    speedY: 0.01,
    phase: 4.9,
    centerX: 0.1,
    centerY: 0.88,
    radius: 0.42,
  },
  {
    rgb: "255,92,138",
    alphaScale: 0.3,
    driftX: 0.15,
    driftY: 0.13,
    speedX: 0.009,
    speedY: 0.012,
    phase: 5.6,
    centerX: 0.42,
    centerY: 0.52,
    radius: 0.34,
  },
  {
    rgb: "177,95,44",
    alphaScale: 0.5,
    driftX: 0.11,
    driftY: 0.1,
    speedX: 0.011,
    speedY: 0.009,
    phase: 2.3,
    centerX: 0.7,
    centerY: 0.4,
    radius: 0.36,
  },
];

const FRAME_MS = 55; // ~18fps — drift is slow; fewer wakes = smoother main thread + better lab scores
const TIME_SCALE = 0.06;
const MAX_BUFFER_EDGE = 640;
const READY_WILL_CHANGE_RELEASE_MS = 1600;
const IDLE_TIMEOUT_MS = 2500;
const NO_IDLE_CALLBACK_DELAY_MS = 1200;

function findOrCreateCanvas(): HTMLCanvasElement {
  const existing = document.getElementById("auroraCanvas");
  if (existing instanceof HTMLCanvasElement) return existing;
  const canvas = document.createElement("canvas");
  canvas.id = "auroraCanvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.insertBefore(canvas, document.body.firstChild);
  return canvas;
}

/** Runs `callback` once the page is idle — a static first frame + CSS fallback cover the gap before it. */
function whenIdle(callback: () => void): void {
  if ("requestIdleCallback" in window) requestIdleCallback(callback, { timeout: IDLE_TIMEOUT_MS });
  else setTimeout(callback, NO_IDLE_CALLBACK_DELAY_MS);
}

class AuroraField {
  private width = 0;
  private height = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly context: CanvasRenderingContext2D,
  ) {
    this.resize();
  }

  /** Low-res buffer at DPR 1: the field is blurred anyway. */
  resize(): void {
    const { innerWidth, innerHeight } = window;
    const scale = Math.min(MAX_BUFFER_EDGE / Math.max(innerWidth, innerHeight), 1);
    this.width = Math.max(1, Math.round(innerWidth * scale));
    this.height = Math.max(1, Math.round(innerHeight * scale));
    this.canvas.width = this.width;
    this.canvas.height = this.height;
  }

  draw(time: number): void {
    this.context.clearRect(0, 0, this.width, this.height);
    this.context.globalCompositeOperation = "lighter";
    for (const blob of BLOBS) this.drawBlob(blob, time);
    this.context.globalCompositeOperation = "source-over";
  }

  private drawBlob(blob: AuroraBlob, time: number): void {
    const { width, height, context } = this;
    const centerX = (blob.centerX + blob.driftX * Math.sin(time * blob.speedX + blob.phase)) * width;
    const centerY = (blob.centerY + blob.driftY * Math.cos(time * blob.speedY + blob.phase * 1.3)) * height;
    const breathing = 0.9 + 0.1 * Math.sin(time * 0.006 + blob.phase);
    const radius = blob.radius * Math.min(width, height) * breathing;
    const gradient = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
    gradient.addColorStop(0, `rgba(${blob.rgb},${(0.34 * blob.alphaScale).toFixed(3)})`);
    gradient.addColorStop(0.5, `rgba(${blob.rgb},${(0.14 * blob.alphaScale).toFixed(3)})`);
    gradient.addColorStop(1, `rgba(${blob.rgb},0)`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  }
}

/** Repeats `draw` every FRAME_MS. setTimeout paces it, so the main thread wakes far less often than 60 times a second. */
class PaintLoop {
  private timer = 0;
  private animationFrame = 0;
  private running = false;

  constructor(private readonly draw: () => void) {}

  get isRunning(): boolean {
    return this.running;
  }

  readonly start = (): void => {
    if (this.running) return;
    this.running = true;
    this.tick();
  };

  readonly stop = (): void => {
    this.running = false;
    clearTimeout(this.timer);
    cancelAnimationFrame(this.animationFrame);
  };

  private readonly tick = (): void => {
    this.draw();
    this.animationFrame = requestAnimationFrame(() => {
      this.timer = window.setTimeout(this.tick, FRAME_MS);
    });
  };
}

function fadeIn(canvas: HTMLCanvasElement): void {
  document.documentElement.classList.add("has-aurora");
  requestAnimationFrame(() => {
    canvas.classList.add("is-ready");
    // Release the promoted layer once the fade-in settles: a persistent will-change costs compositor RAM.
    setTimeout(() => {
      canvas.style.willChange = "auto";
    }, READY_WILL_CHANGE_RELEASE_MS);
  });
}

/** Runs `callback` when idle after `load`, so the loop never competes with LCP. */
function afterLoad(callback: () => void): void {
  if (document.readyState === "complete") {
    whenIdle(callback);
    return;
  }
  const onLoad = (): void => {
    whenIdle(callback);
  };
  window.addEventListener("load", onLoad, { once: true });
}

function startAurora(): void {
  const canvas = findOrCreateCanvas();
  const context = canvas.getContext("2d");
  if (!context) return;

  const field = new AuroraField(canvas, context);
  const drawNow = (): void => {
    field.draw(performance.now() * TIME_SCALE);
  };
  const loop = new PaintLoop(drawNow);

  window.addEventListener("resize", () => {
    field.resize();
    if (!loop.isRunning) drawNow();
  });
  // Paused while the tab is hidden or the window blurred, to save battery.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) loop.stop();
    else loop.start();
  });
  window.addEventListener("blur", loop.stop);
  window.addEventListener("focus", loop.start);

  field.draw(0);
  fadeIn(canvas);
  afterLoad(loop.start);
}

onPointerMotionReady(startAurora);
