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

/** The bento box's lid, from above: red lacquer, a gold rim, "100x" and a fish. Drawn w (along u) by h (along v). */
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
    // A fish below: a body, a tail, an eye and a fin.
    const cx = w / 2;
    const cy = h * 0.68;
    const L = w * 0.3;
    ctx.fillStyle = "#ff8757";
    ctx.beginPath();
    ctx.ellipse(cx - L * 0.15, cy, L, L * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + L * 0.7, cy);
    ctx.lineTo(cx + L * 1.35, cy - L * 0.5);
    ctx.lineTo(cx + L * 1.35, cy + L * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffb48f";
    ctx.beginPath();
    ctx.moveTo(cx - L * 0.2, cy - L * 0.4);
    ctx.lineTo(cx + L * 0.25, cy - L * 0.75);
    ctx.lineTo(cx + L * 0.3, cy - L * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#fff6e0";
    ctx.lineWidth = 1.6;
    for (const dx of [0.05, 0.3]) {
      ctx.beginPath();
      ctx.arc(cx + L * dx - L * 0.6, cy, L * 0.32, -0.9, 0.9);
      ctx.stroke();
    }
    ctx.fillStyle = "#fff6e0";
    ctx.beginPath();
    ctx.arc(cx - L * 0.8, cy - L * 0.1, L * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d1d22";
    ctx.beginPath();
    ctx.arc(cx - L * 0.8, cy - L * 0.1, L * 0.055, 0, Math.PI * 2);
    ctx.fill();
  };
}

/* The bento box round ten rolls: black lacquer outside, red inside, and a lid that comes off to show them. */
const WALL = 4;
const LID = 3;
function bento(u: number, v: number, z: number) {
  const black = paint("#1d1d22", { rough: 0.35 });
  const red = paint("#b8262b", { rough: 0.4 });
  const top = z + 3;
  // Each wall: black outside, red facing the sushi.
  return group(
    block(-WALL, 0, -WALL, v + WALL, -2, top, [red, black, black, black, black, black]),
    block(u, u + WALL, -WALL, v + WALL, -2, top, [black, red, black, black, black, black]),
    block(0, u, -WALL, 0, -2, top, [black, black, black, black, red, black]),
    block(0, u, v, v + WALL, -2, top, [black, black, black, black, black, red]),
    // A thin gold line round the rim.
    block(-WALL, u + WALL, v + WALL, v + WALL + 0.3, top - 3, top - 2, paint("#d9a93a", { metal: 0.6, rough: 0.3 })),
    block(u + WALL, u + WALL + 0.3, -WALL, v + WALL, top - 3, top - 2, paint("#d9a93a", { metal: 0.6, rough: 0.3 })),
    // The lid: black at its edges, its top printed.
    wrapper(block(-WALL, u + WALL, -WALL, v + WALL, top, top + LID, [black, black, printed(u + 2 * WALL, v + 2 * WALL, drawLid(u + 2 * WALL, v + 2 * WALL), "#b8262b"), black, black, black])),
  );
}

export const SUSHI_KIT: CrateKit3D = {
  thing: { build: slice, cell: SUSHI_CELL },
  tray: { u: U, v: V, rim: MAT, slots, build: roll, holdsOwn: true },
  stack: { cols: 10, layers: 1, layer: MAT + 2 * R, trayHeight: MAT + 2 * R, build: bento },
};

export const sushiModels = crateModels(SUSHI_KIT);
