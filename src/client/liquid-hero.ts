/** Hero liquid cursor-reveal canvas (Lumora after base + before brush). */
import { onPointerMotionReady } from "./lib/pageReady";

interface Point {
  posX: number;
  posY: number;
}

const BRUSH_FRACTION = 0.34;
const DECAY = 0.016;
const IDLE_MAX = 120;
const IDLE_FADE_STEP = 0.004;
const MAX_FADE = 0.5;
const MAX_INTERPOLATED_POINTS = 60;
const BRUSH_IMAGE_SRC = "/assets/img/saniyat-hossain-1800.webp";
const COVER_FILTER = "saturate(1.25) contrast(1.06) brightness(1.03)";

function readObjectPosition(image: HTMLImageElement): Point {
  const raw = getComputedStyle(image).objectPosition.trim().split(/\s+/);
  const positionX = parseFloat(raw[0] ?? "");
  const positionY = parseFloat(raw[1] ?? raw[0] ?? "");
  return {
    posX: Number.isFinite(positionX) ? positionX / 100 : 0.5,
    posY: Number.isFinite(positionY) ? positionY / 100 : 0.5,
  };
}

interface HeroElements {
  container: HTMLElement;
  baseImage: HTMLImageElement;
  brushImage: HTMLImageElement;
  canvas: HTMLCanvasElement;
}

function findHeroElements(): HeroElements | null {
  const container = document.getElementById("heroLiquid");
  const baseImage = document.getElementById("heroBaseImg");
  const brushImage = document.getElementById("heroBrushImg");
  const canvas = document.getElementById("heroCanvas");
  if (!container) return null;
  if (!(baseImage instanceof HTMLImageElement) || !(brushImage instanceof HTMLImageElement)) return null;
  if (!(canvas instanceof HTMLCanvasElement)) return null;
  return { container, baseImage, brushImage, canvas };
}

interface Surface {
  readonly canvas: HTMLCanvasElement;
  readonly context: CanvasRenderingContext2D;
}

function surfaceOf(canvas: HTMLCanvasElement): Surface | null {
  const context = canvas.getContext("2d");
  return context && { canvas, context };
}

/** Draws `source` over the whole surface, like CSS `object-fit: cover` at `position`. */
function drawCovering({ canvas, context }: Surface, source: HTMLImageElement, position: Point): void {
  const scale = Math.max(canvas.width / source.naturalWidth, canvas.height / source.naturalHeight);
  const width = source.naturalWidth * scale;
  const height = source.naturalHeight * scale;
  context.filter = COVER_FILTER;
  context.drawImage(
    source,
    (canvas.width - width) * position.posX,
    (canvas.height - height) * position.posY,
    width,
    height,
  );
  context.filter = "none";
}

class LiquidHero {
  private readonly pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  private radius = 0;
  private points: Point[] = [];
  private lastPoint: Point | null = null;
  private idleFrames = 0;
  private animationFrame = 0;

  constructor(
    private readonly elements: HeroElements,
    private readonly screen: Surface,
    private readonly cover: Surface,
    private readonly brush: Surface,
  ) {}

  start(): void {
    const { container, baseImage, brushImage } = this.elements;
    const redrawCover = (): void => {
      this.drawCover();
    };
    baseImage.addEventListener("load", redrawCover);
    brushImage.addEventListener("load", redrawCover);
    this.resize();
    new ResizeObserver(() => {
      this.resize();
    }).observe(container);

    const forgetLastPoint = (): void => {
      this.lastPoint = null;
    };
    const paintAt = (event: PointerEvent): void => {
      this.queuePoint(event.clientX, event.clientY);
      if (!this.animationFrame) this.animationFrame = requestAnimationFrame(this.tick);
    };
    container.addEventListener("pointermove", paintAt, { passive: true });
    container.addEventListener(
      "pointerdown",
      (event) => {
        forgetLastPoint();
        paintAt(event);
      },
      { passive: true },
    );
    container.addEventListener("pointerleave", forgetLastPoint);
  }

  private resize(): void {
    const { canvas } = this.screen;
    const rect = this.elements.container.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * this.pixelRatio));
    canvas.height = Math.max(1, Math.floor(rect.height * this.pixelRatio));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    this.radius = Math.min(rect.width, rect.height) * BRUSH_FRACTION * this.pixelRatio;
    this.cover.canvas.width = canvas.width;
    this.cover.canvas.height = canvas.height;
    const diameter = Math.ceil(this.radius * 2);
    this.brush.canvas.width = diameter;
    this.brush.canvas.height = diameter;
    this.drawCover();
  }

  private drawCover(): void {
    const { baseImage, brushImage } = this.elements;
    const { canvas, context } = this.cover;
    context.clearRect(0, 0, canvas.width, canvas.height);
    const source = brushImage.complete && brushImage.naturalWidth ? brushImage : baseImage;
    if (!source.complete || !source.naturalWidth) return;
    drawCovering(this.cover, source, readObjectPosition(baseImage));
  }

  /** One soft round piece of the cover image, painted at `point`. */
  private stamp(point: Point): void {
    const { canvas, context } = this.brush;
    const diameter = canvas.width;
    if (diameter === 0) return;
    const center = this.radius;
    const left = point.posX - center;
    const top = point.posY - center;
    context.clearRect(0, 0, diameter, diameter);
    const gradient = context.createRadialGradient(center, center, 0, center, center, center);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.55, "rgba(255,255,255,0.82)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, diameter, diameter);
    context.globalCompositeOperation = "source-in";
    context.drawImage(this.cover.canvas, left, top, diameter, diameter, 0, 0, diameter, diameter);
    context.globalCompositeOperation = "source-over";
    this.screen.context.drawImage(canvas, left, top);
  }

  private readonly tick = (): void => {
    const { canvas, context } = this.screen;
    const isDrawing = this.points.length > 0;
    this.idleFrames = isDrawing ? 0 : this.idleFrames + 1;
    if (this.idleFrames > IDLE_MAX) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      this.animationFrame = 0; // idle: the loop stops, the next pointer move restarts it
      return;
    }
    context.globalCompositeOperation = "destination-out";
    context.fillStyle = `rgba(0,0,0,${Math.min(DECAY + this.idleFrames * IDLE_FADE_STEP, MAX_FADE)})`;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = "source-over";
    for (const point of this.points) this.stamp(point);
    this.points = [];
    this.animationFrame = requestAnimationFrame(this.tick);
  };

  private isOutsideCanvas({ posX, posY }: Point): boolean {
    const { canvas } = this.screen;
    const { radius } = this;
    return posX < -radius || posY < -radius || posX > canvas.width + radius || posY > canvas.height + radius;
  }

  private queuePoint(clientX: number, clientY: number): void {
    const rect = this.screen.canvas.getBoundingClientRect();
    const point: Point = {
      posX: (clientX - rect.left) * this.pixelRatio,
      posY: (clientY - rect.top) * this.pixelRatio,
    };
    if (this.isOutsideCanvas(point)) {
      this.lastPoint = null;
      return;
    }
    if (this.lastPoint) this.interpolate(this.lastPoint, point);
    else this.points.push(point);
    this.lastPoint = point;
  }

  private interpolate(from: Point, to: Point): void {
    const deltaX = to.posX - from.posX;
    const deltaY = to.posY - from.posY;
    const step = Math.max(this.radius * 0.3, 1);
    const count = Math.min(Math.ceil(Math.hypot(deltaX, deltaY) / step), MAX_INTERPOLATED_POINTS);
    for (let index = 1; index <= count; index++) {
      const progress = index / count;
      this.points.push({ posX: from.posX + deltaX * progress, posY: from.posY + deltaY * progress });
    }
  }
}

function startLiquidHero(): void {
  const elements = findHeroElements();
  if (!elements) return;
  // Loaded here, so phones and reduced motion never pay for it; reuses the largest hero image.
  if (!elements.brushImage.src) elements.brushImage.src = BRUSH_IMAGE_SRC;

  const screen = surfaceOf(elements.canvas);
  const cover = surfaceOf(document.createElement("canvas"));
  const brush = surfaceOf(document.createElement("canvas"));
  if (screen && cover && brush) new LiquidHero(elements, screen, cover, brush).start();
}

onPointerMotionReady(startLiquidHero);
