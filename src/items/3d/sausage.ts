import { CapsuleGeometry, Mesh } from "three";
import { block, group, paint, printed, wrapper } from "./core";
import { crateModels, type CrateKit3D, type Slot } from "./crate";
import { labelledBox } from "./packaging";

/*
 * Sausages: one sausage lying down, a pack of ten side by side under clear
 * film, and a box of ten packs.
 */

const RADIUS = 4.5;
const LENGTH = 24; // between the round ends
const GAP = 10; // from one sausage to the next in a pack

const SKIN = paint("#c4553a", { rough: 0.45 });

let shape: CapsuleGeometry | undefined;

/** A sausage lying along v, the middle of it on (0, 0, 0). */
function sausage() {
  if (!shape) {
    shape = new CapsuleGeometry(RADIUS, LENGTH, 6, 16);
    shape.rotateX(Math.PI / 2);
    shape.translate(0, RADIUS, 0);
  }
  return new Mesh(shape, SKIN);
}

/* The pack: a card tray, ten sausages side by side, clear film over them and a label on top. */
const EDGE = 6;
const U = 10 * GAP + 2 * EDGE;
const V = LENGTH + 2 * RADIUS + 10;
const FLOOR = 1.5;
const PUFF = 2 * RADIUS + FLOOR + 1.5;
const slots: Slot[] = Array.from({ length: 10 }, (_, n) => ({ u: EDGE + (n + 0.5) * GAP, v: V / 2 }));

function sausageIcon(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#c4553a";
  ctx.beginPath();
  ctx.ellipse(10, 10, 8.5, 3.6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f0a088";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(5, 11);
  ctx.quadraticCurveTo(10, 6, 14, 6.5);
  ctx.stroke();
}

const STICKER_U = 44;
const STICKER_V = 18;

function pack() {
  // Printed fresh each time: the first build may come before the page's fonts are loaded.
  const sticker = printed(
    STICKER_U,
    STICKER_V,
    (ctx) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, STICKER_U, STICKER_V);
      ctx.fillStyle = "#c0392b";
      ctx.fillRect(0, 0, STICKER_U, 5);
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 4px 'Nunito Variable', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("FRANKS", STICKER_U / 2, 2.7);
      ctx.save();
      ctx.translate(3, 6.5);
      ctx.scale(0.5, 0.5);
      sausageIcon(ctx);
      ctx.restore();
      ctx.fillStyle = "#c0392b";
      ctx.font = "13px Bangers, sans-serif";
      ctx.fillText("10", STICKER_U / 2 + 2, 12.2);
      ctx.fillStyle = "#1b2a4e";
      ctx.font = "800 3.6px 'Nunito Variable', sans-serif";
      ctx.fillText("sausages", STICKER_U - 9.5, 12.5);
    },
    "#ffffff",
  );
  const card = paint("#f2e2b8", { rough: 0.8 });
  const film = paint("#e9f6ff", { opacity: 0.35, rough: 0.15 });
  const plain = paint("#ffffff");
  return group(
    block(0, U, 0, V, 0, FLOOR, card),
    // The film and its label come off, to show the sausages.
    wrapper(
      group(
        block(2, U - 2, 2, V - 2, FLOOR, PUFF, film),
        block(12, 40, 6, 10, PUFF, PUFF + 0.1, paint("#ffffff", { opacity: 0.5 })),
        block(U - STICKER_U - 8, U - 8, V - STICKER_V - 4, V - 4, PUFF, PUFF + 0.3, [plain, plain, sticker, plain, plain, plain]),
      ),
    ),
  );
}

export const SAUSAGE_KIT: CrateKit3D = {
  thing: { build: sausage, cell: LENGTH + 2 * RADIUS + 2 },
  tray: { u: U, v: V, rim: FLOOR, slots, build: pack },
  stack: {
    cols: 2,
    layers: 5,
    layer: PUFF + 1,
    trayHeight: PUFF,
    build: (u, v, z) => labelledBox(u, v, z, { brand: "FRANKS", word: "packs", colour: "#c0392b", icon: sausageIcon }),
  },
};

export const sausageModels = crateModels(SAUSAGE_KIT);
