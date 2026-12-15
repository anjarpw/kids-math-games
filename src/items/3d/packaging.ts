import { block, frontLabel, group, paint, roundRect, wrapper } from "./core";

/* A closed cardboard box with a shop label, round a stack. */

const CARD = "#c99a62";
const TAPE = "#e9c88f";
const PAPER = "#fffaf0";
const INK = "#2e1a47";

export type ShopLabel = {
  /** The shop's name, on the label's coloured stripe. */
  brand: string;
  /** What ten of are inside, such as "sachets". */
  word: string;
  colour: string;
  /** A picture of what is inside, drawn in a 20 by 20 square. */
  icon: (ctx: CanvasRenderingContext2D) => void;
};

/**
 * A cardboard box round a stack u by v and z tall, taped along the top and
 * down one end, with a shop label on its long face saying 10 of what is inside.
 * It is packaging: it comes off on hover to show what it holds.
 */
export function labelledBox(u: number, v: number, z: number, label: ShopLabel) {
  const [u0, u1, v0, v1, z0, z1] = [-3, u + 3, -3, v + 3, -3, z + 3];
  const W = u1 - u0;
  const H = z1 - z0;
  const mv = (v0 + v1) / 2;
  const t = Math.min(7, (v1 - v0) / 6);
  // The label: as wide as fits, and never taller than half the face.
  const w = Math.min(W * 0.78, (H * 0.5) / 0.7);
  const h = w * 0.7;
  const labelZ = z0 + H * 0.58 - h / 2;

  return wrapper(
    group(
      block(u0, u1, v0, v1, z0, z1, paint(CARD, { rough: 0.95 })),
      // Tape along the top and down the end.
      block(u0 - 0.2, u1 + 0.3, mv - t, mv + t, z1, z1 + 0.4, paint(TAPE, { rough: 0.5 })),
      block(u1, u1 + 0.3, mv - t, mv + t, z1 - 16, z1 + 0.4, paint(TAPE, { rough: 0.5 })),
      // "This way up" arrows at the top left of the long face.
      frontLabel(u0 + 4, v1, z1 - 24, 22, 20, (ctx) => {
        ctx.strokeStyle = INK;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 2;
        for (const x of [6, 16]) {
          ctx.beginPath();
          ctx.moveTo(x, 18);
          ctx.lineTo(x, 4);
          ctx.moveTo(x - 4, 8);
          ctx.lineTo(x, 4);
          ctx.lineTo(x + 4, 8);
          ctx.stroke();
        }
      }),
      frontLabel(u0 + (W - w) / 2, v1, labelZ, w, h, (ctx) => {
        const stripe = h * 0.26;
        roundRect(ctx, 0, 0, w, h, 5);
        ctx.fillStyle = PAPER;
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = label.colour;
        ctx.fillRect(0, 0, w, stripe);
        ctx.restore();
        ctx.textAlign = "center";
        ctx.fillStyle = PAPER;
        ctx.font = `900 ${stripe * 0.62}px 'Nunito Variable', Arial, sans-serif`;
        ctx.fillText(label.brand, w / 2, stripe * 0.72);
        const icon = h * 0.52;
        ctx.save();
        ctx.translate(w * 0.06, stripe + (h - stripe - icon) / 2);
        ctx.scale(icon / 20, icon / 20);
        label.icon(ctx);
        ctx.restore();
        ctx.fillStyle = label.colour;
        ctx.font = `${h * 0.46}px Bangers, Impact, sans-serif`;
        ctx.fillText("10", w * 0.7, h * 0.74);
        ctx.fillStyle = INK;
        ctx.font = `900 ${h * 0.13}px 'Nunito Variable', Arial, sans-serif`;
        ctx.fillText(label.word.toUpperCase(), w * 0.7, h * 0.92);
      }),
    ),
  );
}
