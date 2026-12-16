import { CylinderGeometry, Mesh } from "three";
import { at, block, group, inside, paint, printed, wrapper } from "./core";
import { crateModels, gridSlots, type CrateKit3D } from "./crate";

/*
 * Money: a one-dollar coin, a ten-dollar bill and a hundred-dollar bill. Our
 * own play money, not any country's. Each is one thin piece. A $10 bill stays
 * as it is on hover; a $100 bill opens up into a pile of the ten $10s it is
 * worth, spaced apart to count.
 */

const COIN_R = 7;
const COIN_H = 1.8;
const CELL = 16; // the floor a coin takes up, under a bill
const MARGIN = 4;
const U = 5 * CELL + 2 * MARGIN; // a bill's length
const V = 2 * CELL + 2 * MARGIN; // and width
const SHEET = 0.5; // a bill's thickness
const GAP = 4; // on hover, a hundred's ten tens stand apart in a tall pile, to count
const LAYERS = 10;

const GOLD = "#e8b931";
const INK = "#1b2a4e";

/** One coin's top: gold, a rim, and $1. */
function coinFace(ctx: CanvasRenderingContext2D, d: number) {
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(d / 2, d / 2, d / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#b8860b";
  ctx.lineWidth = d * 0.06;
  ctx.beginPath();
  ctx.arc(d / 2, d / 2, d * 0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#8a6408";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${d * 0.42}px 'Nunito Variable', sans-serif`;
  ctx.fillText("$1", d / 2, d * 0.54);
}

/** A one-dollar coin lying flat, the middle of it on (0, 0, 0). */
function coin() {
  const d = 2 * COIN_R;
  const top = printed(d, d, (ctx) => coinFace(ctx, d), GOLD);
  const edge = paint("#c99a1e", { rough: 0.35, metal: 0.5 });
  const mesh = new Mesh(new CylinderGeometry(COIN_R, COIN_R, COIN_H, 32), [edge, top, edge]);
  mesh.position.y = COIN_H / 2;
  return mesh;
}

type Note = { value: number; paper: string; deep: string; word: string };
const TEN: Note = { value: 10, paper: "#bfe5c4", deep: "#2f8a4a", word: "TEN" };
const HUNDRED: Note = { value: 100, paper: "#d6ccf5", deep: "#5b45b0", word: "ONE HUNDRED" };

/** A bill's face, U by V: its colour, a patterned border, the value in the corners and big in the middle, and a star. */
function billFace(note: Note) {
  return printed(
    U,
    V,
    (ctx) => {
      ctx.fillStyle = note.paper;
      ctx.fillRect(0, 0, U, V);
      // The border: a frame, and a row of little diamonds in it.
      ctx.strokeStyle = note.deep;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(2, 2, U - 4, V - 4);
      ctx.lineWidth = 0.5;
      ctx.strokeRect(4, 4, U - 8, V - 8);
      ctx.fillStyle = note.deep;
      for (let x = 6; x < U - 5; x += 4) {
        for (const y of [3, V - 3]) {
          ctx.beginPath();
          ctx.moveTo(x, y - 0.8);
          ctx.lineTo(x + 0.8, y);
          ctx.lineTo(x, y + 0.8);
          ctx.lineTo(x - 0.8, y);
          ctx.fill();
        }
      }
      // A round seal with a star, to the right.
      const cx = U * 0.72;
      const cy = V / 2;
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 10, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = note.deep;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = note.deep;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 3 : 7;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        ctx[i ? "lineTo" : "moveTo"](cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
      ctx.fill();
      // The value: big in the middle left, small in the corners, and in words.
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = note.deep;
      ctx.font = `900 ${note.value >= 100 ? 17 : 20}px 'Nunito Variable', sans-serif`;
      ctx.fillText(`$${note.value}`, U * 0.33, V * 0.45);
      ctx.font = "900 6px 'Nunito Variable', sans-serif";
      for (const [x, y] of [[11, 10], [U - 11, V - 9]]) ctx.fillText(String(note.value), x, y);
      ctx.fillStyle = INK;
      ctx.font = "800 3.6px 'Nunito Variable', sans-serif";
      ctx.fillText(`${note.word} DOLLARS`, U * 0.33, V * 0.78);
    },
    note.paper,
  );
}

/** A bill as a slab from the ground up to `top`: its face printed on top, its sides plain. */
function slab(note: Note, top: number) {
  const side = paint(note.paper, { rough: 0.8 });
  return block(0, U, 0, V, 0, top, [side, side, billFace(note), side, side, side]);
}

export const MONEY_KIT: CrateKit3D = {
  thing: { build: coin, cell: CELL },
  tray: {
    u: U,
    v: V,
    rim: 0,
    slots: gridSlots(CELL).map((s) => ({ u: s.u + MARGIN, v: s.v + MARGIN })),
    // A bill is just a bill: it does not open on hover to show coins. The slots only say where the coins fly to when ten become a bill.
    // Inside a hundred the tens are not drawn: they show only on hover, as the pile below.
    build: (open) => (open ? slab(TEN, SHEET) : group()),
    holdsOwn: true,
  },
  stack: {
    cols: 1,
    layers: LAYERS,
    layer: GAP,
    trayHeight: SHEET,
    // The hundred-dollar bill, as thin as any bill. On hover it is gone, and in its place a tall pile of ten $10 bills with gaps between, to count.
    build: () =>
      group(
        wrapper(slab(HUNDRED, SHEET)),
        inside(group(...Array.from({ length: LAYERS }, (_, l) => at(slab(TEN, SHEET), 0, 0, l * GAP)))),
      ),
  },
};

export const moneyModels = crateModels(MONEY_KIT);
