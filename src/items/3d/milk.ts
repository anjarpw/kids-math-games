import { ExtrudeGeometry, Mesh, Shape, Vector2, type Material } from "three";
import { block, group, paint, printed } from "./core";
import { crateModels, gridSlots, type CrateKit3D } from "./crate";
import { labelledBox } from "./packaging";

export const MILK_CELL = 24;
const A = 10; // half the width of a carton
const H = 44; // how tall its sides are
const PEAK = 6; // how much the gable rises

const CYAN = "#3cc6dd";
const WHITE = "#ffffff";

/** The cow on the front of a carton: a face 2A wide and H tall. */
function drawCow(ctx: CanvasRenderingContext2D) {
  const y = (n: number) => H + n; // from the old drawing, which counted up from the bottom
  ctx.fillStyle = CYAN;
  ctx.fillRect(0, 0, 2 * A, H);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillRect(0, 0, 2 * A, 7);
  ctx.fillRect(0, H - 6, 2 * A, 6);
  const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, rot = 0) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  };
  ellipse(A, y(-24), 7.5, 6.5, WHITE);
  ellipse(A - 7.5, y(-28), 2.6, 1.6, WHITE, -0.5);
  ellipse(A + 7.5, y(-28), 2.6, 1.6, WHITE, 0.5);
  ellipse(A - 3.5, y(-27), 2.6, 2.2, "#2a3140");
  ellipse(A + 5, y(-22), 1.6, 2, "#2a3140");
  ellipse(A, y(-20), 4.8, 3, "#ffb3c7");
  ellipse(A - 1.8, y(-20), 0.7, 0.7, "#c0607c");
  ellipse(A + 1.8, y(-20), 0.7, 0.7, "#c0607c");
  ellipse(A - 2.8, y(-24.5), 0.9, 0.9, "#2a3140");
  ellipse(A + 2.8, y(-24.5), 0.9, 0.9, "#2a3140");
}

let cowFace: Material | undefined;
let roof: ExtrudeGeometry | undefined;

/** A tetrapack standing on the ground, with a cow on its front. */
function carton() {
  cowFace ??= printed(2 * A, H, drawCow, CYAN);
  const side = paint(CYAN, { rough: 0.5 });
  if (!roof) {
    const triangle = new Shape([new Vector2(-A, 0), new Vector2(A, 0), new Vector2(0, PEAK)]);
    roof = new ExtrudeGeometry(triangle, { depth: 2 * A, bevelEnabled: false });
    roof.rotateY(Math.PI / 2);
    roof.translate(-A, H, 0);
  }
  return group(
    block(-A, A, -A, A, 0, H, [side, side, side, side, cowFace, side]),
    new Mesh(roof, side),
    block(-A, A, -1, 1, H + PEAK - 1, H + PEAK + 2.5, paint(WHITE, { rough: 0.5 })),
  );
}

/* The white tray. */
const U = 5 * MILK_CELL;
const V = 2 * MILK_CELL;
const RIM = 8;

function tray() {
  return group(block(0, U, 0, V, 0, RIM, paint("#eef3f7")), block(3, U - 3, 3, V - 3, RIM, RIM + 0.2, paint("#cfe9f2")));
}

function milkIcon(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#8fe6f2";
  ctx.beginPath();
  ctx.moveTo(5, 7);
  ctx.lineTo(10, 2);
  ctx.lineTo(15, 7);
  ctx.fill();
  ctx.fillStyle = "#35c4dc";
  ctx.fillRect(5, 7, 10, 13);
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.arc(10, 13, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a3140";
  ctx.beginPath();
  ctx.arc(9, 12.5, 1, 0, Math.PI * 2);
  ctx.fill();
}

export const MILK_KIT: CrateKit3D = {
  thing: { build: carton, cell: MILK_CELL },
  tray: { u: U, v: V, rim: RIM, slots: gridSlots(MILK_CELL), build: tray },
  stack: {
    cols: 2,
    layers: 5,
    layer: 60,
    trayHeight: RIM + H + PEAK + 2.5,
    build: (u, v, z) => labelledBox(u, v, z, { brand: "MOO MILK", word: "boxes", colour: "#1fa3bd", icon: milkIcon }),
  },
};

export const milkModels = crateModels(MILK_KIT);
