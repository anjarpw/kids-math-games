import { PieceImage } from "./3d/piece-image";
import { modelRect } from "./3d/registry";
import type { ArtConfig, ItemSet, Place } from "./types";

/*
 * The balance's own versions of some sets' pieces: where a piece is better
 * piled another way, a different model of it. A donut box has its lid shut,
 * so the boxes pile flat on one another, not each on the open lid of the one
 * under it.
 */

/** For each set, the pieces the balance draws from another model: by place, the model's id. */
const BALANCE_MODELS: Record<string, Partial<Record<Place, string>>> = {
  donut: { tens: "donut/tens/shut" },
};

/** `item` drawn from the model `id` instead, at the same scale; the pieces it opens into laid where they are inside it. */
function redrawn(item: ArtConfig, id: string): ArtConfig {
  const { scale } = item.model;
  const was = modelRect(item.model.id);
  const now = modelRect(id);
  // The smaller pieces are placed from the picture's corner, which moves with the picture.
  const dx = (was.x - now.x) * scale;
  const dy = (was.y - now.y) * scale;
  const Piece = () => <PieceImage id={id} scale={scale} />;
  return {
    ...item,
    componentRef: Piece,
    model: { id, scale },
    size: { width: now.width * scale, height: now.height * scale },
    piecePositions: item.piecePositions?.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
  };
}

const made = new Map<string, ItemSet>();

/** The set as the balance draws it: its own pieces, but for those BALANCE_MODELS draws from another model. */
export function balanceItems(items: ItemSet): ItemSet {
  const models = BALANCE_MODELS[items.id];
  if (!models) return items;
  let set = made.get(items.id);
  if (!set) {
    set = { ...items };
    for (const [place, id] of Object.entries(models) as [Place, string][]) set[place] = redrawn(items[place], id);
    made.set(items.id, set);
  }
  return set;
}
