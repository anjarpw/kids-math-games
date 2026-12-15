import { useMemo } from "react";
import { LiveSvg } from "@/items/3d/piece-image";
import { Breakdown, SMALLER } from "./breakdown";
import type { ItemSet } from "@/items";
import { split, VALUE } from "@/game/stocking";
import type { Place } from "@/items/types";

/** The width of the table top, in drawing units. Pieces wrap into rows inside it. */
const TABLE_WIDTH = 720;
const GAP = 16;
const MARGIN = 28;
/** Back to front: the tall boxes stand at the back, the small chunks lie at the front. */
const BACK_TO_FRONT: readonly Place[] = ["hundreds", "tens", "ones"];

export type Laid = { key: string; place: Place; x: number; y: number };

/* The key down the left: one of each piece, drawn at the same scale as the pile, with what it is worth. */
const KEY_PAD = 20;
const KEY_FONT = 26;
const KEY_LINE = 40; // room for a label under its piece
const KEY_GAP = 18;

export const keyLabel = (items: ItemSet, place: Place) => `${items[place].name} = ${VALUE[place]}`;

export function layKey(items: ItemSet, places: readonly Place[]) {
  const shown = BACK_TO_FRONT.filter((p) => places.includes(p));
  // Wide enough for the widest piece, and for its label (a rough width for bold text).
  const inner = Math.max(...shown.map((p) => Math.max(items[p].size.width, keyLabel(items, p).length * KEY_FONT * 0.58)));
  const width = inner + 2 * KEY_PAD;
  let top = MARGIN;
  const entries = shown.map((place) => {
    const { width: w, height: h } = items[place].size;
    const entry = { place, x: KEY_PAD + (inner - w) / 2, y: top + KEY_PAD, label: top + KEY_PAD + h + KEY_LINE * 0.75 };
    top += h + KEY_LINE + KEY_GAP;
    return entry;
  });
  return { entries, width, height: top - KEY_GAP + 2 * KEY_PAD + MARGIN, inner };
}

/**
 * The key: one of each kind of piece, at the same scale as the pile, and what
 * it is worth. A bar or a box changes back and forth into the ten pieces it is
 * made of. Its top-left corner is at (0, 0).
 */
export function TableKey({ items, keyLayout: key }: { items: ItemSet; keyLayout: ReturnType<typeof layKey> }) {
  return (
    <g className="table-key">
      <rect x={KEY_PAD / 2} y={MARGIN} width={key.width - KEY_PAD} height={key.height - 2 * MARGIN} rx={24} className="table-key-panel" />
      {key.entries.map(({ place, x, y, label }) => {
        const { componentRef: Piece } = items[place];
        const smaller = SMALLER[place];
        return (
          <g key={place} data-group={`key-${place}`}>
            <g transform={`translate(${x} ${y})`}>{smaller ? <Breakdown whole={items[place]} part={items[smaller]} /> : <Piece />}</g>
            <text x={key.width / 2} y={label} textAnchor="middle" fontSize={KEY_FONT} className="table-key-label">
              {keyLabel(items, place)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** A steady pseudo-random number in [-1, 1], so the same pieces always lie the same way. */
function wobble(seed: number): number {
  const s = Math.sin(seed * 12.9898) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Lays the pieces for `target` out on a table top `width` wide: biggest at
 * the back, a row of each kind, wrapping when a row is full. Gives each
 * piece's top-left corner, its key as "tens-3", and the height used.
 */
export function lay(items: ItemSet, target: number, width = TABLE_WIDTH) {
  const want = split(target);
  const laid: Laid[] = [];
  let top = MARGIN;

  for (const place of BACK_TO_FRONT) {
    const count = want[place];
    if (count === 0) continue;
    const { width: w, height: h } = items[place].size;
    const perRow = Math.max(1, Math.floor((width - 2 * MARGIN + GAP) / (w + GAP)));
    // Rows overlap a little, as things do when lying close together on a table.
    const rowStep = h * 0.6;
    const rows = Math.ceil(count / perRow);

    for (let n = 0; n < count; n++) {
      const row = Math.floor(n / perRow);
      // Spread the last, shorter row evenly instead of leaving it on the left.
      const inRow = Math.min(perRow, count - row * perRow);
      const rowWidth = inRow * w + (inRow - 1) * GAP;
      const seed = target * 31 + place.length * 7 + n;
      laid.push({
        key: `${place}-${n}`,
        place,
        x: (width - rowWidth) / 2 + (n % perRow) * (w + GAP) + wobble(seed) * 6,
        y: top + row * rowStep + wobble(seed + 0.5) * 5,
      });
    }
    top += (rows - 1) * rowStep + h + GAP / 2;
  }

  // Pieces further back are drawn first, so the ones in front cover them.
  laid.sort((a, b) => a.y + items[a.place].size.height - (b.y + items[b.place].size.height) || a.x - b.x);
  return { laid, height: top - GAP / 2 + MARGIN };
}

/**
 * The things for one number, lying on a table: the biggest packs, the middle
 * packs and the single things together, with nothing drawn between them. The
 * count is for the player to find. A key on the left shows one of each kind
 * of piece in `places`, at its real size beside the pile, and what it is worth.
 */
export function TableScene({ items, target, places }: { items: ItemSet; target: number; places: readonly Place[] }) {
  const { laid, height } = useMemo(() => lay(items, target), [items, target]);
  const key = useMemo(() => layKey(items, places), [items, places]);
  const sceneHeight = Math.max(height, key.height);
  const keyText = key.entries.map((e) => `one ${keyLabel(items, e.place)}`).join(", ");

  return (
    <LiveSvg
      className="table-scene"
      viewBox={`0 0 ${key.width + TABLE_WIDTH} ${sceneHeight}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`${items.title.replace(/ Count$/, "")} lying on a table. Count them. Key: ${keyText}.`}
    >
      <TableKey items={items} keyLayout={key} />
      <g transform={`translate(${key.width} ${(sceneHeight - height) / 2})`}>
        {laid.map(({ key, place, x, y }) => {
          const { componentRef: Piece } = items[place];
          return (
            <g key={key} transform={`translate(${x} ${y})`}>
              <Piece />
            </g>
          );
        })}
      </g>
    </LiveSvg>
  );
}
