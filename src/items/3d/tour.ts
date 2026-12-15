import { CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type Material, type Object3D } from "three";
import { group, paint } from "./core";
import { tokenModel } from "./tour-tokens";

/*
 * The hundred board for the number tour, in 3D: a flat grid, a piece per cell
 * so each can light up on its own, "tour/tile/37/plain". Each cell is white,
 * edged with a line, its number small in its bottom right corner, where a
 * token standing in it does not hide it; each row of ten has its numbers in a
 * colour of its own, so the tens stand out. And the tokens that tour it,
 * "tour/token/unicorn".
 *
 * A cell is built square to the screen (turned 45° from the ground's axes),
 * its origin its middle, on the ground.
 */

export const TILE = 64; // a cell's side
/** From one cell's middle to the next one's: they touch. */
export const PITCH = TILE;

/** How a cell looks: as it is, under the pointer, where the tour starts, on its trail, or where it ended, right. */
export type Look = "plain" | "hover" | "start" | "path" | "right";

/** A colour for each row of ten's numbers, back to front. */
const ROWS = ["#e5484d", "#ea6c0a", "#c08a00", "#3f9b2f", "#0f9c79", "#1f86d6", "#4f5bd5", "#8e4ec6", "#d23f97", "#9a6a3a"];
const LIT: Record<Exclude<Look, "plain" | "hover">, { face: string; ink: string }> = {
  start: { face: "#ff8c42", ink: "#ffffff" },
  path: { face: "#ffd23f", ink: "#2e1a47" },
  right: { face: "#2fb86f", ink: "#ffffff" },
};

function colours(n: number, look: Look) {
  const ink = ROWS[Math.floor((n - 1) / 10)];
  return look === "plain" ? { face: "#ffffff", ink } : look === "hover" ? { face: "#e2ebff", ink } : LIT[look];
}

/** A cell: its colour, its edge, and its number in the bottom right corner. */
function top(n: number, look: Look): Material {
  const { face, ink } = colours(n, look);
  if (typeof document === "undefined") return paint(face);
  const size = 192;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = face;
  ctx.fillRect(0, 0, size, size);
  // The grid's line: half of it at each cell's edge, so two cells side by side make one whole line.
  ctx.strokeStyle = "#b9c2d6";
  ctx.lineWidth = size * 0.04;
  ctx.strokeRect(0, 0, size, size);
  ctx.fillStyle = ink;
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.font = `900 ${size * 0.3}px 'Nunito Variable', sans-serif`;
  ctx.fillText(String(n), size * 0.9, size * 0.88);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, roughness: 0.6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25 });
}

/** One numbered cell: flat, no thickness at all. */
export function tile(n: number, look: Look) {
  const cell = new Mesh(new PlaneGeometry(TILE, TILE), top(n, look));
  cell.rotation.x = -Math.PI / 2;
  const square = new Group();
  square.add(cell);
  square.rotation.y = Math.PI / 4;
  return group(square);
}

/** Builds "tour/tile/<n>/<look>" and "tour/token/<kind>". */
export function tourModel(params: string[]): Object3D {
  if (params[0] === "tile") return tile(Number(params[1]), params[2] as Look);
  if (params[0] === "token") return tokenModel(params[1]);
  throw new Error(`no tour part ${params.join("/")}`);
}
