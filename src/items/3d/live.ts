import { COS, SIN, type Rect } from "./core";
import { modelRect } from "./registry";
import { fontsReady } from "./render";
import { canvasAtLeast, drawGroup, ELEVATION, FLAT_FOCAL, hitIn, sharedCanvas, type Placed, type Seen, type Slab, type Turn } from "./view";

/*
 * Browser only. A live region is an <svg> with a 2D canvas laid over it. The
 * svg lays things out with placeholders: <rect data-piece="egg/tens"> where a
 * piece stands, <polygon data-floor> for the surface under them. The shared
 * WebGL renderer draws them in 3D and the result is copied onto the canvas.
 * Plain 2D canvases have no limit on how many a page may have; WebGL ones do.
 *
 * A region can also be a world: an element holding several svgs, its canvas
 * laid over all of them, so their pieces stand on one ground, seen by one
 * camera, in the element's own pixels.
 *
 * Each region has a camera that swings round its groups of pieces on an arc,
 * following the pointer: further left, right, up or down, as the pointer is
 * across the window from the region. A group is everything under one
 * [data-group] element (or the whole svg); the camera aims at its middle.
 */

const DEGREES = Math.PI / 180;
/** How far the camera swings round the group, at most, either way: from its rest at 45° round, only a little. */
const MAX_YAW = 6 * DEGREES;
/**
 * How high the camera may look down from, above the ground: no lower than
 * LOWEST, with the pointer at the bottom, and no higher than HIGHEST, with it
 * at the top. At rest it is at ELEVATION, 45°.
 */
const LOWEST = 42 * DEGREES;
const HIGHEST = 48 * DEGREES;
/** How quickly the camera catches up with the pointer, each frame. */
const EASE = 0.15;

export type Region = {
  host: Element;
  canvas: HTMLCanvasElement;
  dirty: boolean;
  turn: Turn | null;
  /** Each group as it was last drawn: how it was seen, its pieces, and their placeholders. */
  seen: { seen: Seen; placed: Placed[]; els: Element[] }[];
};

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

/** A region of pieces drawn live: an svg, or a world, an element with svgs inside. */
export function addRegion(host: Element, canvas: HTMLCanvasElement): Region {
  start();
  const region: Region = { host, canvas, dirty: true, turn: null, seen: [] };
  regions.add(region);
  schedule();
  return region;
}

export function removeRegion(region: Region) {
  regions.delete(region);
}

/**
 * The placeholder of the piece drawn under a point of the screen, in a live
 * region inside `within`, as last drawn: the nearest one, if any.
 */
export function pick(clientX: number, clientY: number, within: Element, accept: (el: Element) => boolean = () => true): Element | null {
  let best: Element | null = null;
  for (const r of regions) {
    if (!within.contains(r.host)) continue;
    const box = r.canvas.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const x = ((clientX - box.left) / box.width) * 2 - 1;
    const y = 1 - ((clientY - box.top) / box.height) * 2;
    if (Math.abs(x) > 1 || Math.abs(y) > 1) continue;
    for (const g of r.seen) {
      const i = hitIn(g.seen, g.placed, x, y, (j) => accept(g.els[j]));
      // Groups are drawn in order, later ones over earlier: the last hit wins.
      if (i >= 0) best = g.els[i];
    }
  }
  return best;
}

function tick() {
  frame = 0;
  if (!fontsLoaded) return;
  let again = false;
  for (const r of regions) {
    // CSS animations inside the svg, such as a piece growing under the mouse, move pieces without telling anyone.
    const moving = r.host.getAnimations({ subtree: true }).length > 0;
    if (!r.dirty && !moving) continue;
    r.dirty = drawRegion(r);
    // Keep drawing while anything moves: each frame of a transition is a new place.
    again ||= r.dirty || moving;
  }
  if (again) schedule();
}

/** The opacity the region gives an element, from it up to the region's own element. */
function opacityIn(el: Element, host: Element) {
  let o = 1;
  for (let e: Element | null = el; e && e !== host; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
  return o;
}

/** The point on the ground that the isometric drawing shows at (x, y). */
const ground = (x: number, y: number) => ({ u: (y / SIN + x / COS) / 2, v: (y / SIN - x / COS) / 2 });

/** Where the pointer says the camera should be, for a region; inside [data-still], it stays at rest. */
function aim(host: Element): Turn {
  if (!pointer || host.closest("[data-still]")) return { yaw: 0, pitch: 0 };
  const box = host.getBoundingClientRect();
  const across = (pointer.x - (box.left + box.width / 2)) / (window.innerWidth / 2);
  const down = (pointer.y - (box.top + box.height / 2)) / (window.innerHeight / 2);
  const clamp = (n: number) => Math.max(-1, Math.min(1, n));
  const up = -clamp(down);
  return { yaw: MAX_YAW * clamp(across), pitch: up * (up > 0 ? HIGHEST - ELEVATION : ELEVATION - LOWEST) };
}

/** Draws every group in the region. Says whether the camera is still swinging, so it must be drawn again. */
function drawRegion(region: Region): boolean {
  const { host, canvas } = region;
  const world = !(host instanceof SVGSVGElement);
  const cssW = host.clientWidth;
  const cssH = host.clientHeight;
  // An svg works in its own units; a world in its pixels, from its top-left corner.
  const origin = world ? null : host.querySelector<SVGGElement>("[data-origin]");
  const box = host.getBoundingClientRect();
  const root = world ? new DOMMatrix([1, 0, 0, 1, 0, 0]) : origin?.getCTM();
  if (!cssW || !cssH || !root) return false;
  const toUnits = root.inverse();
  const fromScreen = new DOMMatrix([1, 0, 0, 1, -box.left, -box.top]);
  /** From an element's own units to the region's. */
  const toRegion = (el: SVGGraphicsElement) => {
    if (!world) {
      const ctm = el.getCTM();
      return ctm && toUnits.multiply(ctm);
    }
    const ctm = el.getScreenCTM();
    return ctm && fromScreen.multiply(ctm);
  };
  /** How many of the region's units an svg unit is, where the element is: lifts are in its svg's units. */
  const units = new Map<SVGSVGElement | null, number>();
  const unitOf = (el: SVGElement) => {
    if (!world) return 1;
    const svg = el.ownerSVGElement;
    let u = units.get(svg);
    if (u === undefined) {
      const o = svg?.querySelector<SVGGElement>(":scope > [data-origin]");
      u = (o && toRegion(o)?.a) || 1;
      units.set(svg, u);
    }
    return u;
  };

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
  const view: Rect = { x: (-room - root.e) / root.a, y: (-room - root.f) / root.d, width: (cssW + 2 * room) / root.a, height: (cssH + 2 * room) / root.d };

  // The camera eases towards where the pointer says it should be.
  const target = aim(host);
  const now = region.turn ?? target;
  const turn = { yaw: now.yaw + (target.yaw - now.yaw) * EASE, pitch: now.pitch + (target.pitch - now.pitch) * EASE };
  const swinging = Math.abs(target.yaw - turn.yaw) + Math.abs(target.pitch - turn.pitch) > 0.002;
  region.turn = swinging ? turn : target;

  // Gather the groups, in the order they come.
  const groups = new Map<string, { placed: Placed[]; els: Element[]; floor: Slab | null; room: Rect | null }>();
  /** The room a group keeps to on screen ([data-room], "x y width height" in its own units), in the svg's units. */
  const roomOf = (owner: SVGGraphicsElement | null): Rect | null => {
    const spec = owner?.getAttribute("data-room");
    const m = spec ? toRegion(owner!) : null;
    if (!spec || !m) return null;
    const [x, y, w, h] = spec.split(" ").map(Number);
    return { x: m.a * x + m.e, y: m.d * y + m.f, width: m.a * w, height: m.d * h };
  };
  const groupOf = (el: Element) => {
    const owner = el.closest<SVGGraphicsElement>("[data-group]");
    const name = owner?.getAttribute("data-group") ?? "";
    let g = groups.get(name);
    if (!g) groups.set(name, (g = { placed: [], els: [], floor: null, room: roomOf(owner) }));
    return g;
  };
  for (const el of host.querySelectorAll<SVGGraphicsElement>("rect[data-piece], polygon[data-floor]")) {
    const m = toRegion(el);
    const opacity = m ? opacityIn(el, host) : 0;
    if (!m || opacity < 0.01) continue;
    if (el instanceof SVGPolygonElement) {
      const corners = [...el.points].map((p) => ground(m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f));
      groupOf(el).floor = {
        u0: Math.min(...corners.map((c) => c.u)),
        u1: Math.max(...corners.map((c) => c.u)),
        v0: Math.min(...corners.map((c) => c.v)),
        v1: Math.max(...corners.map((c) => c.v)),
        edge: Number(el.dataset.floor) * unitOf(el),
      };
      continue;
    }
    const id = el.dataset.piece!;
    const scale = Number(el.dataset.scale) * m.a;
    // The placeholder's corner is the picture's corner: back to the model's own origin, on the ground.
    const r = modelRect(id);
    // Raised (by the CSS property --lift, in the svg's units), it stands on top of something, not further back.
    const style = getComputedStyle(el);
    // A part of a bigger piece rises (--rise) above where the bigger piece stands.
    const lift = ((parseFloat(style.getPropertyValue("--lift")) || 0) + (parseFloat(style.getPropertyValue("--rise")) || 0)) * unitOf(el);
    // Tipped (by --spin, in degrees), as a balance's beam is.
    const spin = parseFloat(style.getPropertyValue("--spin")) || 0;
    // Turned about the upright (by --turn, in degrees), as a spinning ring is.
    const turn = parseFloat(style.getPropertyValue("--turn")) || 0;
    // Tilted about its own across line (by --tilt, in degrees), before it is turned, as a pack leaning in a display is.
    const tilt = parseFloat(style.getPropertyValue("--tilt")) || 0;
    let at = ground(m.e - r.x * scale, m.f - r.y * scale + lift);
    // Turned with a bigger piece ([data-pivot], the point "x y" in its own units): about that piece's middle, not its own.
    const pivot = turn ? el.closest<SVGGraphicsElement>("[data-pivot]") : null;
    const p = pivot && host.contains(pivot) ? toRegion(pivot) : null;
    if (pivot && p) {
      const [px, py] = pivot.getAttribute("data-pivot")!.split(" ").map(Number);
      // The pivot stands as high as the bigger piece does: its --lift and its --rise (a piece up a pile), as for the piece itself above; else its middle comes out further back, and turning about it moves the piece sideways.
      const ps = getComputedStyle(pivot);
      const pivotLift = ((parseFloat(ps.getPropertyValue("--lift")) || 0) + (parseFloat(ps.getPropertyValue("--rise")) || 0)) * unitOf(pivot);
      const c = ground(p.a * px + p.c * py + p.e, p.b * px + p.d * py + p.f + pivotLift);
      const t = (turn * Math.PI) / 180;
      const du = at.u - c.u;
      const dv = at.v - c.v;
      at = { u: c.u + du * Math.cos(t) + dv * Math.sin(t), v: c.v - du * Math.sin(t) + dv * Math.cos(t) };
    }
    const marker = el.nextElementSibling;
    const wrapped = !!marker?.classList.contains("wrapper") && getComputedStyle(marker).display !== "none";
    groupOf(el).els.push(el);
    groupOf(el).placed.push({ id, u: at.u, v: at.v, scale, wrapper: wrapped ? "show" : "hide", lift, spin, turn, tilt, opacity: opacity > 0.99 ? 1 : opacity });
  }

  canvasAtLeast(width, height);
  for (const g of groups.values()) {
    // See-through pieces last, so what is behind them is already drawn.
    const order = g.placed.map((_, i) => i).sort((a, b) => (g.placed[b].opacity ?? 1) - (g.placed[a].opacity ?? 1));
    g.placed = order.map((i) => g.placed[i]);
    g.els = order.map((i) => g.els[i]);
  }
  // The svg's own box, in its units: the room a group may move into to stay in sight.
  const inside: Rect = { x: -root.e / root.a, y: -root.f / root.d, width: cssW / root.a, height: cssH / root.d };
  region.seen = [];
  for (const g of groups.values()) {
    // Inside [data-flat], nearly without perspective: piles stand straight.
    const seen = drawGroup(g.placed, g.floor, view, { x: 0, y: 0, width, height }, region.turn, g.room ?? inside, host.closest("[data-flat]") ? FLAT_FOCAL : undefined);
    if (seen) region.seen.push({ seen, placed: g.placed, els: g.els });
  }

  const source = sharedCanvas();
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, width, height);
  // The drawing is in the shared canvas's bottom-left corner.
  ctx.drawImage(source, 0, source.height - height, width, height, 0, 0, width, height);
  return swinging;
}
