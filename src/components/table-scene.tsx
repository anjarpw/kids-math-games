import { useMemo } from "react";
import type { ItemSet } from "@/items";
import { split } from "@/game/stocking";
import type { Place } from "@/items/types";

/** The width of the table top, in drawing units. Pieces wrap into rows inside it. */
const TABLE_WIDTH = 720;
const GAP = 16;
const MARGIN = 28;
/** Back to front: the tall boxes stand at the back, the small chunks lie at the front. */
const BACK_TO_FRONT: readonly Place[] = ["hundreds", "tens", "ones"];

type Laid = { key: string; place: Place; x: number; y: number };

/** A steady pseudo-random number in [-1, 1], so the same pieces always lie the same way. */
function wobble(seed: number): number {
  const s = Math.sin(seed * 12.9898) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

function lay(items: ItemSet, target: number) {
  const want = split(target);
  const laid: Laid[] = [];
  let top = MARGIN;

  for (const place of BACK_TO_FRONT) {
    const count = want[place];
    if (count === 0) continue;
    const { width, height } = items[place].size;
    const perRow = Math.max(1, Math.floor((TABLE_WIDTH - 2 * MARGIN + GAP) / (width + GAP)));
    // Rows overlap a little, as things do when lying close together on a table.
    const rowStep = height * 0.6;
    const rows = Math.ceil(count / perRow);

    for (let n = 0; n < count; n++) {
      const row = Math.floor(n / perRow);
      // Spread the last, shorter row evenly instead of leaving it on the left.
      const inRow = Math.min(perRow, count - row * perRow);
      const rowWidth = inRow * width + (inRow - 1) * GAP;
      const seed = target * 31 + place.length * 7 + n;
      laid.push({
        key: `${place}-${n}`,
        place,
        x: (TABLE_WIDTH - rowWidth) / 2 + (n % perRow) * (width + GAP) + wobble(seed) * 6,
        y: top + row * rowStep + wobble(seed + 0.5) * 5,
      });
    }
    top += (rows - 1) * rowStep + height + GAP / 2;
  }

  // Pieces further back are drawn first, so the ones in front cover them.
  laid.sort((a, b) => a.y + items[a.place].size.height - (b.y + items[b.place].size.height) || a.x - b.x);
  return { laid, height: top - GAP / 2 + MARGIN };
}

/**
 * The chocolate for one number, lying on a table: boxes, bars and chunks together,
 * with nothing drawn between them. The count is for the player to find.
 */
export function TableScene({ items, target }: { items: ItemSet; target: number }) {
  const { laid, height } = useMemo(() => lay(items, target), [items, target]);

  return (
    <svg
      className="table-scene"
      viewBox={`0 0 ${TABLE_WIDTH} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Boxes, bars and chunks of chocolate lying on a table. Count them."
    >
      {/* Every shadow lies flat on the table, under all the pieces. */}
      <g className="table-shadows">
        {laid.map(({ key, place, x, y }) => (
          <g key={key} transform={`translate(${x} ${y})`}>{items[place].shadow}</g>
        ))}
      </g>
      {laid.map(({ key, place, x, y }) => {
        const { componentRef: Piece } = items[place];
        return (
          <g key={key} transform={`translate(${x} ${y})`}>
            <Piece />
          </g>
        );
      })}
    </svg>
  );
}
