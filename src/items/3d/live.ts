import { COS, SIN, type Rect } from "./core";
import { modelRect } from "./registry";
import { fontsReady } from "./render";
import { canvasAtLeast, drawGroup, sharedCanvas, type Placed, type Slab, type Turn } from "./view";

/*
 * Browser only. A live region is an <svg> with a 2D canvas laid over it. The
 * svg lays things out with placeholders: <rect data-piece="egg/tens"> where a
 * piece stands, <polygon data-floor> for the surface under them. The shared
 * WebGL renderer draws them in 3D and the result is copied onto the canvas.
 * Plain 2D canvases have no limit on how many a page may have; WebGL ones do.
 *
 * Each region has a camera that swings round its groups of pieces on an arc,
 * following the pointer: further left, right, up or down, as the pointer is
 * across the window from the region. A group is everything under one
 * [data-group] element (or the whole svg); the camera aims at its middle.
 */

const DEGREES = Math.PI / 180;
/** How far the camera swings round the group, at most, either way. */
const MAX_YAW = 35 * DEGREES;
/**
 * How high the camera may look down from, above the ground: no lower than
 * LOWEST, with the pointer at the bottom, and no higher than HIGHEST, with it
 * at the top. At rest it is at the isometric angle, about 35°.
 */
const LOWEST = 28 * DEGREES;
const HIGHEST = 42 * DEGREES;
const ISOMETRIC = Math.asin(1 / Math.sqrt(3));
/** How quickly the camera catches up with the pointer, each frame. */
const EASE = 0.15;

export type Region = { svg: SVGSVGElement; canvas: HTMLCanvasElement; dirty: boolean; turn: Turn | null };

const regions = new Set<Region>();
let pointer: { x: number; y: number } | null = null;
let frame = 0;
let started = false;
let fontsLoaded = false;

function schedule() {
  if (!frame && typeof requestAnimationFrame !== "undefined") frame = requestAnimationFrame(tick);
}

export function touch(region?: Region) {
  if (region) region.dirty = true;
  else regions.forEach((r) => (r.dirty = true));
  schedule();
}

function start() {
  if (started) return;
  started = true;
  window.addEventListener(
    "pointermove",
    (e) => {
      pointer = { x: e.clientX, y: e.clientY };
      touch();
    },
    { passive: true },
  );
  window.addEventListener("resize", () => touch());
  fontsReady.then(() => {
    fontsLoaded = true;
    touch();
  });
}

export function addRegion(svg: SVGSVGElement, canvas: HTMLCanvasElement): Region {
  start();
  const region: Region = { svg, canvas, dirty: true, turn: null };
  regions.add(region);
  schedule();
  return region;
}

export function removeRegion(region: Region) {
  regions.delete(region);
}

function tick() {
  frame = 0;
  if (!fontsLoaded) return;
  let again = false;
  for (const r of regions) {
    // CSS animations inside the svg, such as a piece growing under the mouse, move pieces without telling anyone.
    const moving = r.svg.getAnimations({ subtree: true }).length > 0;
    if (!r.dirty && !moving) continue;
    r.dirty = drawRegion(r);
    // Keep drawing while anything moves: each frame of a transition is a new place.
    again ||= r.dirty || moving;
  }
  if (again) schedule();
}

/** The opacity the svg gives an element, from it up to the svg. */
function opacityIn(el: Element, svg: SVGSVGElement) {
  let o = 1;
  for (let e: Element | null = el; e && e !== svg; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
  return o;
}

/** The point on the ground that the isometric drawing shows at (x, y). */
const ground = (x: number, y: number) => ({ u: (y / SIN + x / COS) / 2, v: (y / SIN - x / COS) / 2 });

/** Where the pointer says the camera should be, for a region. */
function aim(svg: SVGSVGElement): Turn {
  if (!pointer) return { yaw: 0, pitch: 0 };
  const box = svg.getBoundingClientRect();
  const across = (pointer.x - (box.left + box.width / 2)) / (window.innerWidth / 2);
  const down = (pointer.y - (box.top + box.height / 2)) / (window.innerHeight / 2);
  const clamp = (n: number) => Math.max(-1, Math.min(1, n));
  const up = -clamp(down);
  return { yaw: MAX_YAW * clamp(across), pitch: up * (up > 0 ? HIGHEST - ISOMETRIC : ISOMETRIC - LOWEST) };
}

/** Draws every group in the region. Says whether the camera is still swinging, so it must be drawn again. */
function drawRegion(region: Region): boolean {
  const { svg, canvas } = region;
  const cssW = svg.clientWidth;
  const cssH = svg.clientHeight;
  const origin = svg.querySelector<SVGGElement>("[data-origin]");
  const root = origin?.getCTM();
  if (!cssW || !cssH || !root) return false;

  // The canvas reaches past the svg on every side, for things the camera swings out of it.
  const room = Math.round(Math.max(16, Math.min(140, 0.3 * Math.max(cssW, cssH))));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round((cssW + 2 * room) * dpr);
  const height = Math.round((cssH + 2 * room) * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    Object.assign(canvas.style, { left: `${-room}px`, top: `${-room}px`, width: `${cssW + 2 * room}px`, height: `${cssH + 2 * room}px` });
  }
  // What the whole canvas shows, in the svg's own units.
  const toUnits = root.inverse();
  const view: Rect = { x: (-room - root.e) / root.a, y: (-room - root.f) / root.d, width: (cssW + 2 * room) / root.a, height: (cssH + 2 * room) / root.d };

  // The camera eases towards where the pointer says it should be.
  const target = aim(svg);
  const now = region.turn ?? target;
  const turn = { yaw: now.yaw + (target.yaw - now.yaw) * EASE, pitch: now.pitch + (target.pitch - now.pitch) * EASE };
  const swinging = Math.abs(target.yaw - turn.yaw) + Math.abs(target.pitch - turn.pitch) > 0.002;
  region.turn = swinging ? turn : target;

  // Gather the groups, in the order they come.
  const groups = new Map<string, { placed: Placed[]; floor: Slab | null }>();
  const groupOf = (el: Element) => {
    const name = el.closest("[data-group]")?.getAttribute("data-group") ?? "";
    let g = groups.get(name);
    if (!g) groups.set(name, (g = { placed: [], floor: null }));
    return g;
  };
  for (const el of svg.querySelectorAll<SVGGraphicsElement>("rect[data-piece], polygon[data-floor]")) {
    const ctm = el.getCTM();
    const opacity = ctm ? opacityIn(el, svg) : 0;
    if (!ctm || opacity < 0.01) continue;
    // From the element's own units to the svg's.
    const m = toUnits.multiply(ctm);
    if (el instanceof SVGPolygonElement) {
      const corners = [...el.points].map((p) => ground(m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f));
      groupOf(el).floor = {
        u0: Math.min(...corners.map((c) => c.u)),
        u1: Math.max(...corners.map((c) => c.u)),
        v0: Math.min(...corners.map((c) => c.v)),
        v1: Math.max(...corners.map((c) => c.v)),
        edge: Number(el.dataset.floor),
      };
      continue;
    }
    const id = el.dataset.piece!;
    const scale = Number(el.dataset.scale) * m.a;
    // The placeholder's corner is the picture's corner: back to the model's own origin, on the ground.
    const r = modelRect(id);
    // Raised (by the CSS property --lift, in the svg's units), it stands on top of something, not further back.
    const lift = parseFloat(getComputedStyle(el).getPropertyValue("--lift")) || 0;
    const at = ground(m.e - r.x * scale, m.f - r.y * scale + lift);
    const marker = el.nextElementSibling;
    const wrapped = !!marker?.classList.contains("wrapper") && getComputedStyle(marker).display !== "none";
    groupOf(el).placed.push({ id, u: at.u, v: at.v, scale, wrapper: wrapped ? "show" : "hide", lift, opacity: opacity > 0.99 ? 1 : opacity });
  }

  canvasAtLeast(width, height);
  for (const g of groups.values()) {
    // See-through pieces last, so what is behind them is already drawn.
    g.placed.sort((a, b) => (b.opacity ?? 1) - (a.opacity ?? 1));
  }
  for (const g of groups.values()) drawGroup(g.placed, g.floor, view, { x: 0, y: 0, width, height }, region.turn);

  const source = sharedCanvas();
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, width, height);
  // The drawing is in the shared canvas's bottom-left corner.
  ctx.drawImage(source, 0, source.height - height, width, height, 0, 0, width, height);
  return swinging;
}
