import { useMemo } from "react";
import { LiveSvg } from "@/items/3d/piece-image";
import { Breakdown, HoverParts, partOf, SMALLER } from "./breakdown";
import type { ItemSet } from "@/items";
import { split, VALUE } from "@/game/stocking";
import type { Place } from "@/items/types";

/** The width of the table top, in drawing units. Pieces wrap into rows inside it. */
const TABLE_WIDTH = 720;
const GAP = 16;
const MARGIN = 28;
/** Back to front: the tall boxes stand at the back, the small chunks lie at the front. */
const BACK_TO_FRONT: readonly Place[] = ["hundreds", "tens", "ones"];

export type Laid = { key: string; place: Place; x: number; y: number; lift: number };

/* The legend's labels: two lines under each piece, its name and then what it is worth. */
const KEY_FONT = 26;
const KEY_SECOND = KEY_FONT * 1.15; // from the first line's baseline to the second's

export const keyLabel = (items: ItemSet, place: Place) => `${items[place].name} = ${VALUE[place]}`;
/** The label's two lines: "box", then "100". */
const keyLines = (items: ItemSet, place: Place) => [items[place].name, String(VALUE[place])];
/** How wide the label is, roughly, for bold text: its longer line. */
const labelWidth = (items: ItemSet, place: Place) => Math.max(...keyLines(items, place).map((l) => l.length)) * KEY_FONT * 0.58;

/**
 * Lays the pieces for `target` out on a table top `width` wide, as the
 * stocking tray does: each kind of piece in its own tidy grid (hundreds three
 * by three, tens and ones five by two), the grids side by side, biggest on the
 * left, and wrapping to a new row, further forward, when they do not fit
 * across. Gives each piece's top-left corner, its key as "tens-3", and the
 * height used.
 */
export function lay(items: ItemSet, target: number, width = TABLE_WIDTH) {
  const want = split(target);

  // Each kind's grid, from its own top-left corner.
  const blocks = BACK_TO_FRONT.filter((place) => want[place] > 0).map((place) => {
    const { positionFn, size } = items[place];
    const spots = Array.from({ length: want[place] }, (_, n) => positionFn(n));
    const left = Math.min(...spots.map((s) => s.x));
    const top = Math.min(...spots.map((s) => s.y));
    return {
      place,
      spots: spots.map((s) => ({ x: s.x - left, y: s.y - top, lift: s.lift ?? 0 })),
      width: Math.max(...spots.map((s) => s.x + size.width)) - left,
      height: Math.max(...spots.map((s) => s.y + size.height)) - top,
    };
  });

  // The grids in rows, as many side by side as fit across.
  const room = width - 2 * MARGIN;
  const rows: (typeof blocks)[] = [];
  for (const b of blocks) {
    const row = rows.at(-1);
    const used = row ? row.reduce((sum, r) => sum + r.width + GAP * 2, 0) : 0;
    if (row && used + b.width <= room) row.push(b);
    else rows.push([b]);
  }

  const laid: Laid[] = [];
  let top = MARGIN;
  for (const row of rows) {
    const rowWidth = row.reduce((sum, b) => sum + b.width, 0) + GAP * 2 * (row.length - 1);
    const rowHeight = Math.max(...row.map((b) => b.height));
    let x = (width - rowWidth) / 2;
    for (const b of row) {
      // Standing on the same line at the front of the row.
      const y = top + rowHeight - b.height;
      b.spots.forEach((s, n) => laid.push({ key: `${b.place}-${n}`, place: b.place, x: x + s.x, y: y + s.y, lift: s.lift }));
      x += b.width + GAP * 2;
    }
    top += rowHeight + GAP;
  }

  // Pieces further back are drawn first, so the ones in front cover them; in a pile, the lower first.
  const foot = (l: Laid) => l.y + l.lift + items[l.place].size.height;
  laid.sort((a, b) => foot(a) - foot(b) || a.lift - b.lift || a.x - b.x);
  return { laid, height: top - GAP + MARGIN };
}

/** Room on either side of the pile, so a piece at the edge is not cut. */
const SIDE_ROOM = 24;
const levelBoxes = new Map<string, { width: number; height: number }>();

/**
 * The room the biggest pile of the level needs, from any number up to `max`:
 * as wide as the widest, as tall as the tallest. A level is drawn at one scale
 * for all its numbers, and a level of small numbers is drawn bigger.
 */
export function levelBox(items: ItemSet, max: number, width = TABLE_WIDTH) {
  const key = `${items.id}/${max}/${width}`;
  let box = levelBoxes.get(key);
  if (!box) {
    box = { width: 0, height: 0 };
    for (let n = 1; n <= max; n++) {
      const { laid, height } = lay(items, n, width);
      const left = Math.min(...laid.map((l) => l.x));
      const right = Math.max(...laid.map((l) => l.x + items[l.place].size.width));
      box.width = Math.max(box.width, right - left + 2 * SIDE_ROOM);
      box.height = Math.max(box.height, height);
    }
    levelBoxes.set(key, box);
  }
  return box;
}

/**
 * The things for one number, lying on a table: the biggest packs, the middle
 * packs and the single things together, with nothing drawn between them. The
 * count is for the player to find. The legend above it (see Legend) shows
 * what each kind of piece is worth.
 */
export function TableScene({ items, target, places, max }: { items: ItemSet; target: number; places: readonly Place[]; max: number }) {
  const { laid, height } = useMemo(() => lay(items, target), [items, target]);
  const level = useMemo(() => levelBox(items, max), [items, max]);
  const keyText = places.map((p) => `one ${keyLabel(items, p)}`).join(", ");

  return (
    <LiveSvg
      className="table-scene"
      // As big as the level's biggest pile, this one in the middle of it.
      viewBox={`${(TABLE_WIDTH - level.width) / 2} ${(height - level.height) / 2} ${level.width} ${level.height}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`The ${items.subject}, lying on a table. Count them. Key: ${keyText}.`}
    >
      <g>
        {laid.map(({ key, place, x, y }) => (
          <g key={key} transform={`translate(${x} ${y})`}>
            <HoverParts item={items[place]} part={partOf(items, place)} />
          </g>
        ))}
      </g>
    </LiveSvg>
  );
}

/*
 * The legend's grid, which is not drawn: a column for each kind of piece, as
 * wide as its piece or its label, whichever is wider; a row for the pieces,
 * which stand on its bottom line, and under it a row for their labels. The
 * white panel goes round it.
 */
const GRID = {
  /** Room inside the panel round the grid; more above the pieces, about 20px on a tablet. */
  pad: { top: 51, side: 10, bottom: 24 },
  columnGap: 36,
  rowGap: 8,
  /** The label row: the first line's letters, down to the second's baseline, and room for its tails. */
  labelRow: KEY_FONT * 0.85 + KEY_SECOND + KEY_FONT * 0.25,
};
/** The panel is at least this many times as wide as it is tall: with few kinds the grid sits in the middle of a wider panel, so the legend stays short. */
const LEGEND_SHAPE = 1.8;

/** The legend's grid for `places`, biggest piece first: each column's left edge and width, the piece row's height, and the panel's size. */
function layLegend(items: ItemSet, places: readonly Place[]) {
  const shown = BACK_TO_FRONT.filter((p) => places.includes(p));
  const widths = shown.map((p) => Math.max(items[p].size.width, labelWidth(items, p)));
  const pieceRow = Math.max(...shown.map((p) => items[p].size.height));
  const gridWidth = widths.reduce((sum, w) => sum + w, 0) + GRID.columnGap * (shown.length - 1);
  const height = GRID.pad.top + pieceRow + GRID.rowGap + GRID.labelRow + GRID.pad.bottom;
  const width = Math.max(gridWidth + 2 * GRID.pad.side, height * LEGEND_SHAPE);
  let left = (width - gridWidth) / 2;
  const columns = shown.map((place, i) => {
    const column = { place, left, width: widths[i] };
    left += widths[i] + GRID.columnGap;
    return column;
  });
  return { columns, pieceRow, width, height };
}

/**
 * The legend, as the balance has it: one of each kind of piece in a row, each
 * with what it is worth under it, a bar or a box turning into the ten it is
 * made of and back. For the top of a game's board.
 */
export function Legend({ items, places }: { items: ItemSet; places: readonly Place[] }) {
  const { columns, pieceRow, width, height } = useMemo(() => layLegend(items, places), [items, places]);
  const labelTop = GRID.pad.top + pieceRow + GRID.rowGap;
  return (
    <LiveSvg
      className="legend"
      // Its camera is fixed: it does not swing with the mouse, on any page.
      data-still=""
      // Just the white panel, so its edges line up with the controls beside it.
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMinYMid meet"
      role="img"
      aria-label={`Key: ${columns.map((c) => `one ${keyLabel(items, c.place)}`).join(", ")}.`}
    >
      <rect width={width} height={height} rx={24} className="table-key-panel" />
      {columns.map(({ place, left, width: w }) => {
        const { componentRef: Piece, size } = items[place];
        const smaller = SMALLER[place];
        // The piece in the middle of its column, standing on the piece row's bottom line; its label in the middle under it.
        const x = left + (w - size.width) / 2;
        const y = GRID.pad.top + pieceRow - size.height;
        const middle = left + w / 2;
        return (
          <g key={place} data-group={`key-${place}`} data-room={`${x} ${y} ${size.width} ${size.height}`}>
            <g transform={`translate(${x} ${y})`}>{smaller ? <Breakdown whole={items[place]} part={items[smaller]} /> : <Piece />}</g>
            <text x={middle} y={labelTop + KEY_FONT * 0.85} textAnchor="middle" fontSize={KEY_FONT} className="table-key-label">
              {keyLines(items, place).map((line, i) => (
                <tspan key={i} x={middle} dy={i ? KEY_SECOND : 0}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </LiveSvg>
  );
}
