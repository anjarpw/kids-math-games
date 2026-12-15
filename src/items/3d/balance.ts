import {
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Path,
  PlaneGeometry,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
  type Material,
  type Object3D,
} from "three";
import { block, group, paint, printed } from "./core";

/*
 * The balance, in 3D: a modern scale. A white body with a metal tray on
 * each side, a tower in the middle with a dial whose needle leans to the
 * heavier side, and a digital display under each part of a tray.
 *
 * Each part is built square to the screen: x runs left to right, z out of the
 * screen towards the viewer, y up. The page turns every part a little (with
 * --turn) so the scale lines up with the pieces it holds.
 */

/** Turns a group so its x runs left to right on screen and its z towards the viewer. */
const square = (...objects: Object3D[]) => {
  const g = new Group();
  g.add(...objects);
  g.rotation.y = Math.PI / 4;
  return group(g);
};

const SHELL = paint("#f4f6f9", { rough: 0.4 });
const FOOT = paint("#3a4250", { rough: 0.9 });
const METAL = paint("#e4e9ef", { metal: 0.35, rough: 0.32 });
const CHROME = paint("#eef1f5", { metal: 0.75, rough: 0.2 });
const BEZEL = paint("#2b323c", { rough: 0.5 });
const MAT = paint("#ffe48a", { rough: 0.9 });
const RED = paint("#e5484d", { rough: 0.4 });

/** A rounded rectangle from (x0, y0) to (x1, y1), as a shape, or as a hole in one. */
function rounded<T extends Path>(x0: number, y0: number, x1: number, y1: number, radius: number, path: T): T {
  const r = Math.max(0.1, Math.min(radius, (x1 - x0) / 2, (y1 - y0) / 2));
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0);
  path.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x1, y1 - r);
  path.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  path.lineTo(x0 + r, y1);
  path.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x0, y0 + r);
  path.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

/** A flat shape (its x across, its y towards the viewer) made solid from height y0 up to y1. */
function flat(shape: Shape, y0: number, y1: number, material: Material) {
  const g = new ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 10 });
  // Its depth goes down from y1; its y comes towards the viewer.
  g.rotateX(Math.PI / 2);
  g.translate(0, y1, 0);
  return new Mesh(g, material);
}

/** An upright shape (x across, y up) made solid from z0 to z1, towards the viewer. */
function upright(shape: Shape, z0: number, z1: number, material: Material) {
  const g = new ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 12 });
  g.translate(0, 0, z0);
  return new Mesh(g, material);
}

/**
 * The body everything stands on: a low white slab with round corners, from
 * (x0, z0) to (x1, z1), `height` tall, on a dark foot. Its origin is on the
 * ground, at x = 0, z = 0.
 */
export function body(x0: number, x1: number, z0: number, z1: number, height: number) {
  return square(flat(rounded(x0 + 8, z0 + 8, x1 - 8, z1 - 8, 30, new Shape()), 0, 6, FOOT), flat(rounded(x0, z0, x1, z1, 38, new Shape()), 6, height, SHELL));
}

/**
 * A metal tray: a floor with round corners and a rim round it, `width`
 * across and `depth` deep from its back-left corner at the origin, the
 * floor's top at the origin's height. Past `split` across there is a yellow
 * mat, where the player adds pieces. A chrome stem under its middle goes
 * down `stem`, into the body.
 */
export function tray(width: number, depth: number, split: number, stem: number) {
  const T = 6; // the floor's thickness
  const H = 16; // the rim's height over the floor
  const W = 6; // the rim's thickness
  const R = 26;
  const rim = rounded(0, 0, width, depth, R, new Shape());
  rim.holes.push(rounded(W, W, width - W, depth - W, R - W, new Path()));
  const parts: Object3D[] = [flat(rounded(0, 0, width, depth, R, new Shape()), -T, 0, METAL), flat(rim, 0, H, METAL)];
  if (split > 0 && split < width) {
    // A low chrome divider, and the mat past it.
    parts.push(block(split - 2, split + 2, W, depth - W, 0, H * 0.5, CHROME));
    const x0 = split + 10;
    const x1 = width - W - 8;
    parts.push(flat(rounded(x0, W + 8, x1, depth - W - 8, 14, new Shape()), 0, 0.8, MAT));
    // "add here", printed at the back of the mat.
    const w = Math.min(x1 - x0 - 20, 150);
    const h = w * 0.26;
    const label = printed(w, h, (ctx) => {
      ctx.fillStyle = "#ffe48a";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#a7791a";
      ctx.font = `900 ${h * 0.66}px 'Nunito Variable', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("add here", w / 2, h * 0.55);
    });
    parts.push(block((x0 + x1 - w) / 2, (x0 + x1 + w) / 2, W + 14, W + 14 + h, 0.8, 1.1, [MAT, MAT, label, MAT, MAT, MAT]));
  }
  // Under the middle: a round plate and the stem.
  const plate = new Mesh(new CylinderGeometry(34, 34, 5, 32), CHROME);
  plate.position.set(width / 2, -T - 2.5, depth / 2);
  const rod = new Mesh(new CylinderGeometry(8, 8, stem, 20), CHROME);
  rod.position.set(width / 2, -T - stem / 2, depth / 2);
  parts.push(plate, rod);
  return square(...parts);
}

/**
 * The tower in the middle: `width` across, `depth` deep and `height` tall,
 * standing on its origin, with a round dial of `radius` on its front,
 * `dialY` up. The dial shows a green middle, where the sides weigh the same.
 */
export function gauge(width: number, depth: number, height: number, dialY: number, radius: number) {
  const front = depth / 2;
  const tower = upright(rounded(-width / 2, 0, width / 2, height, width * 0.3, new Shape()), -depth / 2, front, SHELL);
  const size = radius * 2;
  const face = printed(size, size, (ctx) => {
    const c = radius;
    ctx.fillStyle = "#fbfcfe";
    ctx.fillRect(0, 0, size, size);
    // Up is where it balances; the needle swings up to 60° either way.
    const at = (deg: number, r: number) => [c + Math.sin((deg * Math.PI) / 180) * r, c - Math.cos((deg * Math.PI) / 180) * r + radius * 0.18];
    const arc = (from: number, to: number, color: string, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(c, c + radius * 0.18, radius * 0.7, ((from - 90) * Math.PI) / 180, ((to - 90) * Math.PI) / 180);
      ctx.stroke();
    };
    arc(-62, -7, "#cfdcf5", radius * 0.14);
    arc(7, 62, "#cfdcf5", radius * 0.14);
    arc(-7, 7, "#33c46b", radius * 0.18);
    ctx.strokeStyle = "#5b6676";
    ctx.lineCap = "round";
    for (let d = -60; d <= 60; d += 10) {
      const [x0, y0] = at(d, radius * (d % 30 === 0 ? 0.5 : 0.56));
      const [x1, y1] = at(d, radius * 0.62);
      ctx.lineWidth = d % 30 === 0 ? radius * 0.045 : radius * 0.025;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.fillStyle = "#33c46b";
    ctx.font = `900 ${radius * 0.36}px 'Nunito Variable', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("=", c, radius * 0.2);
  });
  const dial = new Mesh(new CircleGeometry(radius, 48), face);
  dial.position.set(0, dialY, front + 0.6);
  const ring = new Mesh(new TorusGeometry(radius + 2, 4, 10, 48), CHROME);
  ring.position.set(0, dialY, front + 1);
  return square(tower, dial, ring);
}

/** The needle: `length` long, pointing up from its pivot, the origin, with a cap over the pivot. */
export function needle(length: number) {
  const w = Math.max(3, length * 0.07);
  const shape = new Shape();
  shape.moveTo(-w, -length * 0.18);
  shape.lineTo(w, -length * 0.18);
  shape.lineTo(w * 0.35, length);
  shape.lineTo(-w * 0.35, length);
  shape.closePath();
  const pointer = upright(shape, 0, 2, RED);
  const cap = new Mesh(new CylinderGeometry(w * 2.2, w * 2.2, 4, 24), RED);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = 3;
  return square(pointer, cap);
}

/* The displays: a dark screen, and glowing digits of seven segments on it. */

/** A display `width` across and `height` tall, on the front of the body: its origin is the middle of its bottom edge, at the back. */
export function screen(width: number, height: number) {
  const glass = printed(width, height, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, "#18211f");
    g.addColorStop(1, "#0d1412");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  });
  const b = 4;
  return square(block(-width / 2 - b, width / 2 + b, 0, 3, -b, height + b, BEZEL), block(-width / 2, width / 2, 3, 4, 0, height, [BEZEL, BEZEL, BEZEL, BEZEL, glass, BEZEL]));
}

const SEGMENTS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  _: "",
};
const LIT: Record<string, string> = { plain: "#7dffb4", add: "#ffd24a" };

const glyphs = new Map<string, Material>();
/** One character of a display, as a picture: lit segments, and the unlit ones faint behind them. */
function glyph(kind: string, ch: string): Material {
  const key = `${kind}|${ch}`;
  let m = glyphs.get(key);
  if (m) return m;
  const w = 40;
  const h = 64;
  const scale = 3;
  const canvas = typeof document === "undefined" ? null : document.createElement("canvas");
  if (!canvas) return paint(LIT[kind] ?? LIT.plain);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  const color = LIT[kind] ?? LIT.plain;
  const t = 6; // a segment's thickness
  const p = 4; // the margin
  const mid = h / 2;
  const bars: Record<string, [number, number, number, number]> = {
    a: [p + t * 0.6, p, w - 2 * p - t * 1.2, t],
    g: [p + t * 0.6, mid - t / 2, w - 2 * p - t * 1.2, t],
    d: [p + t * 0.6, h - p - t, w - 2 * p - t * 1.2, t],
    f: [p, p + t * 0.6, t, mid - p - t * 0.7],
    b: [w - p - t, p + t * 0.6, t, mid - p - t * 0.7],
    e: [p, mid + t * 0.1, t, mid - p - t * 0.7],
    c: [w - p - t, mid + t * 0.1, t, mid - p - t * 0.7],
  };
  const draw = (names: string, fill: string, glow: number) => {
    ctx.fillStyle = fill;
    ctx.shadowColor = fill;
    ctx.shadowBlur = glow;
    for (const n of names) {
      const [x, y, bw, bh] = bars[n];
      ctx.beginPath();
      ctx.roundRect(x, y, bw, bh, t / 2);
      ctx.fill();
    }
  };
  draw("abcdefg", "rgba(255, 255, 255, 0.035)", 0);
  if (ch === "+") {
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.roundRect(w / 2 - t / 2, mid - 12, t, 24, t / 2);
    ctx.roundRect(w / 2 - 12, mid - t / 2, 24, t, t / 2);
    ctx.fill();
  } else draw(SEGMENTS[ch] ?? "", color, 6);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  m = new MeshBasicMaterial({ map, transparent: true });
  glyphs.set(key, m);
  return m;
}

/** One character of a display, `height` tall, its middle at the origin, facing the viewer. */
export function digit(height: number, kind: string, ch: string) {
  return square(new Mesh(new PlaneGeometry(height * 0.625, height), glyph(kind, ch)));
}

/**
 * Builds "balance/body/-40/1300/-30/420/70", "balance/tray/600/400/300/60",
 * "balance/gauge/170/56/250/168/64", "balance/needle/54",
 * "balance/screen/120/48" or "balance/digit/34/add/7".
 */
export function balanceModel(params: string[]): Object3D {
  const [kind, ...n] = params;
  const v = n.map(Number);
  if (kind === "body") return body(v[0], v[1], v[2], v[3], v[4]);
  if (kind === "tray") return tray(v[0], v[1], v[2], v[3]);
  if (kind === "gauge") return gauge(v[0], v[1], v[2], v[3], v[4]);
  if (kind === "needle") return needle(v[0]);
  if (kind === "screen") return screen(v[0], v[1]);
  if (kind === "digit") return digit(v[0], n[1], n[2]);
  throw new Error(`no balance part ${params.join("/")}`);
}
