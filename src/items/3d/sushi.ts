import { CylinderGeometry, Mesh } from "three";
import { block, group, paint, printed, wrapper } from "./core";
import { crateModels, type CrateKit3D, type Slot } from "./crate";

/*
 * Sushi: a slice of maki standing with its cut face up, a roll of ten slices
 * lying in a log on a bamboo mat, and a bento box holding ten rolls side by side.
 */

const R = 8; // a slice's radius
const H = 12; // how tall a slice stands
export const SUSHI_CELL = 2 * R + 1;

const NORI = paint("#22382b", { rough: 0.7 });
const RICE = paint("#fbf7ee", { rough: 0.9 });
const SALMON = paint("#ff8757", { rough: 0.5 });
const CUCUMBER = paint("#6fbf4a", { rough: 0.6 });
const AVOCADO = paint("#c8d96a", { rough: 0.6 });

let slices: { wrap: CylinderGeometry; filling: CylinderGeometry; bit: CylinderGeometry } | undefined;

/** One slice of maki on (0, 0, 0): seaweed round the outside, rice, and salmon, cucumber and avocado in the middle. */
function slice(rot = 0) {
  slices ??= {
    // Side, top and bottom: seaweed round the side, the cut rice on top and bottom.
    wrap: new CylinderGeometry(R, R, H, 24).translate(0, H / 2, 0),
    filling: new CylinderGeometry(3.4, 3.4, 0.8, 16).translate(0, H + 0.2, 0),
    bit: new CylinderGeometry(1.6, 1.6, 0.9, 10).translate(0, H + 0.25, 0),
  };
  const cucumber = new Mesh(slices.bit, CUCUMBER);
  cucumber.position.set(3.2, 0, 1.6);
  const avocado = new Mesh(slices.bit, AVOCADO);
  avocado.position.set(-2.2, 0, 3);
  const s = group(new Mesh(slices.wrap, [NORI, RICE, RICE]), new Mesh(slices.filling, SALMON), cucumber, avocado);
  s.rotation.y = (rot * Math.PI) / 180;
  return s;
}

/*
 * A roll: a log of ten slices lying on their sides, cut faces to each other,
 * on a bamboo mat. A hair of a gap between slices shows where they are cut.
 */
const STEP = H + 1.5; // from one slice to the next along the log
const END = 5; // mat beyond each end of the log
const U = 10 * STEP + 2 * END;
const V = 2 * R + 3;
const MAT = 2.5;
const slots: Slot[] = Array.from({ length: 10 }, (_, n) => ({ u: END + (n + 0.5) * STEP, v: V / 2 }));

/** A slice lying on its side in the log, its middle at (u, v), its cut faces along u. */
function lyingSlice(u: number, v: number, rot: number) {
  const s = slice(rot);
  // Its axis, up when standing, turns to lie along u; then it rests on the mat.
  const lie = group(s);
  s.position.y = -H / 2;
  lie.rotation.z = -Math.PI / 2;
  lie.position.set(u, MAT + R, v);
  return lie;
}

let matTop: ReturnType<typeof printed> | undefined;
function roll() {
  matTop ??= printed(
    U,
    V,
    (ctx) => {
      // Bamboo slats across the mat, with a thread down it.
      for (let x = 0; x < U; x += 4) {
        ctx.fillStyle = (x / 4) % 2 ? "#c9b06a" : "#d8c27f";
        ctx.fillRect(x, 0, 4, V);
      }
      ctx.fillStyle = "#7a6a3a";
      ctx.fillRect(0, V * 0.25, U, 0.6);
      ctx.fillRect(0, V * 0.75, U, 0.6);
    },
    "#d8c27f",
  );
  const edge = paint("#b59a55", { rough: 0.9 });
  return group(block(0, U, 0, V, 0, MAT, [edge, edge, matTop, edge, edge, edge]), ...slots.map((s, n) => lyingSlice(s.u, s.v, (n * 47) % 360)));
}

/** The bento box's lid, from above: red lacquer, a gold rim, "100x" and a sushi roll with chopsticks. Drawn w (along u) by h (along v). */
function drawLid(w: number, h: number) {
  return (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = "#b8262b";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#e3b341";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    // "100x" across the top half.
    ctx.fillStyle = "#fff6e0";
    ctx.font = `900 ${Math.round(w * 0.3)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("100x", w / 2, h * 0.3);
    // A sushi roll below, its cut end to the left, and chopsticks over it.
    const cx = w / 2;
    const cy = h * 0.72;
    const L = w * 0.3;
    const ry = L * 0.32; // half the log's height
    const rx = ry * 0.55; // its round ends, seen at a slant
    const left = cx - L * 0.95;
    const right = cx + L * 0.75;
    // The log: seaweed, rounded at the far end, a sheen along its top and lines where it is cut.
    ctx.fillStyle = "#22382b";
    ctx.beginPath();
    ctx.ellipse(right, cy, rx, ry, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(left, cy + ry);
    ctx.lineTo(left, cy - ry);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fillRect(left, cy - ry * 0.7, right - left, ry * 0.22);
    ctx.strokeStyle = "#3d5e47";
    ctx.lineWidth = 1;
    for (let k = 1; k < 5; k++) {
      const x = left + (k * (right - left)) / 5;
      ctx.beginPath();
      ctx.moveTo(x, cy - ry);
      ctx.lineTo(x, cy + ry);
      ctx.stroke();
    }
    // The cut end: a ring of seaweed, rice, and salmon, cucumber and avocado in the middle.
    const oval = (x: number, y: number, a: number, b: number, colour: string) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    oval(left, cy, rx, ry, "#22382b");
    oval(left, cy, rx * 0.82, ry * 0.86, "#fbf7ee");
    oval(left, cy, rx * 0.4, ry * 0.4, "#ff8757");
    oval(left + rx * 0.3, cy - ry * 0.55, rx * 0.2, ry * 0.15, "#6fbf4a");
    oval(left - rx * 0.25, cy + ry * 0.55, rx * 0.2, ry * 0.15, "#c8d96a");
    // A pair of chopsticks, thick at the back and thin at the tips, which close in on the roll.
    const stick = (x0: number, y0: number, x1: number, y1: number) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const nx = -(y1 - y0) / len;
      const ny = (x1 - x0) / len;
      const at = (t: number) => {
        const half = L * (0.042 - 0.024 * t);
        return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, dx: nx * half, dy: ny * half };
      };
      const piece = (t0: number, t1: number, colour: string) => {
        const a = at(t0);
        const b = at(t1);
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(a.x + a.dx, a.y + a.dy);
        ctx.lineTo(b.x + b.dx, b.y + b.dy);
        ctx.lineTo(b.x - b.dx, b.y - b.dy);
        ctx.lineTo(a.x - a.dx, a.y - a.dy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#7a4a22";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      };
      piece(0, 1, "#ecc98e");
      piece(0, 0.22, "#8a4b24");
    };
    const top = cy - ry;
    stick(cx + L * 1.35, top - L * 0.3, cx - L * 0.4, top - L * 0.05);
    stick(cx + L * 1.4, top - L * 0.1, cx - L * 0.35, top + L * 0.02);
  };
}

/*
 * The bento box round ten rolls: black lacquer outside, red inside, and a lid
 * that comes off to show them. Gold lines along its edges, so two black boxes
 * side by side or one on another can be told apart.
 */
const WALL = 4;
const LID = 3;
function bento(u: number, v: number, z: number) {
  const black = paint("#1d1d22", { rough: 0.35 });
  const red = paint("#b8262b", { rough: 0.4 });
  const top = z + 3;
  const gold = paint("#d9a93a", { metal: 0.6, rough: 0.3 });
  const [u0, u1, v0, v1] = [-WALL, u + WALL, -WALL, v + WALL];
  const T = 0.3; // how far a line stands out of its face
  const L = 1.2; // how wide a line is
  // Each wall: black outside, red facing the sushi.
  return group(
    block(-WALL, 0, -WALL, v + WALL, -2, top, [red, black, black, black, black, black]),
    block(u, u + WALL, -WALL, v + WALL, -2, top, [black, red, black, black, black, black]),
    block(0, u, -WALL, 0, -2, top, [black, black, black, black, red, black]),
    block(0, u, v, v + WALL, -2, top, [black, black, black, black, black, red]),
    // Gold lines on the faces that show (the front, +v, and the end, +u): round the rim, along the bottom, and up the corners.
    block(u0, u1, v1, v1 + T, top - 3, top - 2, gold),
    block(u1, u1 + T, v0, v1, top - 3, top - 2, gold),
    block(u0, u1, v1, v1 + T, -2, -2 + L, gold),
    block(u1, u1 + T, v0, v1, -2, -2 + L, gold),
    block(u0, u0 + L, v1, v1 + T, -2, top, gold),
    block(u1 - L, u1, v1, v1 + T, -2, top, gold),
    block(u1, u1 + T, v0, v0 + L, -2, top, gold),
    // And round the top of the lid, coming off with it.
    wrapper(group(block(u0, u1, v1, v1 + T, top + LID - L, top + LID, gold), block(u1, u1 + T, v0, v1, top + LID - L, top + LID, gold))),
    // The lid: black at its edges, its top printed.
    wrapper(block(-WALL, u + WALL, -WALL, v + WALL, top, top + LID, [black, black, printed(u + 2 * WALL, v + 2 * WALL, drawLid(u + 2 * WALL, v + 2 * WALL), "#b8262b"), black, black, black])),
  );
}

/*
 * The roll is drawn above lying along u; it stands turned a quarter round
 * (about the upright line, +v towards +u), so it lies along v, a line of ten
 * slices, and moved U along v to have its back corner on (0, 0, 0) again. A
 * point (u, v) of it goes to (v, U - u).
 */
const TURNED_SLOTS: Slot[] = slots.map((s) => ({ u: s.v, v: U - s.u }));
function turnedRoll() {
  const r = roll();
  r.rotation.y = Math.PI / 2;
  r.position.z = U;
  return group(r);
}

export const SUSHI_KIT: CrateKit3D = {
  thing: { build: slice, cell: SUSHI_CELL },
  tray: { u: V, v: U, rim: MAT, slots: TURNED_SLOTS, build: turnedRoll, holdsOwn: true },
  // The ten rolls side by side across them (along u): the bento lies the same way.
  stack: { cols: 10, colsAlong: "u", layers: 1, layer: MAT + 2 * R, trayHeight: MAT + 2 * R, build: bento },
};

export const sushiModels = crateModels(SUSHI_KIT);
