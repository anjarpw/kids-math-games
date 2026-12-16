import { modelRect } from "./registry";
import { canvasAtLeast, drawGroup, hasWrapper, STILL, type WrapperMode } from "./view";

/*
 * Browser only. Still pictures of the pieces, facing straight ahead, for the
 * pieces that fly about in animations and under a finger while dragging.
 */

/** Most pixels across a picture. */
const MAX_PIXELS = 2048;

/** A model's pictures: everything but its packaging, and its packaging on its own (if it has any). */
export type Layers = { base: string; wrapper?: string };

export const fontsReady: Promise<unknown> =
  typeof document === "undefined"
    ? Promise.resolve()
    : // Labels are painted with the page's fonts, so they must be loaded first.
      Promise.all([document.fonts.load("24px Bangers"), document.fonts.load("900 24px 'Nunito Variable'")]).catch(() => {});

function picture(id: string, width: number, height: number, mode: WrapperMode): Promise<string> {
  const source = canvasAtLeast(width, height);
  drawGroup([{ id, u: 0, v: 0, scale: 1, wrapper: mode }], null, modelRect(id), { x: 0, y: 0, width, height }, STILL);
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  // The drawing is in the shared canvas's bottom-left corner.
  out.getContext("2d")!.drawImage(source, 0, source.height - height, width, height, 0, 0, width, height);
  return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error("no picture"))), "image/png"));
}

async function renderLayers(id: string, scale: number): Promise<Layers> {
  await fontsReady;
  const rect = modelRect(id);
  const px = Math.min(4 * scale, MAX_PIXELS / Math.max(rect.width, rect.height));
  const width = Math.max(1, Math.round(rect.width * px));
  const height = Math.max(1, Math.round(rect.height * px));
  if (!hasWrapper(id)) return { base: await picture(id, width, height, "show") };
  return { base: await picture(id, width, height, "base"), wrapper: await picture(id, width, height, "only") };
}

/* One picture at a time, each made once. */
let queue: Promise<unknown> = Promise.resolve();
const made = new Map<string, Promise<Layers>>();

export function piecePictures(id: string, scale: number): Promise<Layers> {
  let p = made.get(id);
  if (!p) {
    p = queue.then(() => renderLayers(id, scale));
    queue = p.catch(() => {});
    made.set(id, p);
  }
  return p;
}
