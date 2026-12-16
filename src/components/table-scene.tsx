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

/* The key down the left: one of each piece, drawn at the same scale as the pile, with what it is worth. */
const KEY_PAD = 20;
const KEY_FONT = 26;
const KEY_LINE = 40; // room for a label under its piece
const KEY_GAP = 18;
/** The label is two lines, the name and then what it is worth: room for the second. */
const KEY_SECOND = KEY_FONT * 1.15;

export const keyLabel = (items: ItemSet, place: Place) => `${items[place].name} = ${VALUE[place]}`;
/** The label's two lines: "box", then "100". */
const keyLines = (items: ItemSet, place: Place) => [items[place].name, String(VALUE[place])];
/** How wide the label is, roughly, for bold text: its longer line. */
const labelWidth = (items: ItemSet, place: Place) => Math.max(...keyLines(items, place).map((l) => l.length)) * KEY_FONT * 0.58;

export function layKey(items: ItemSet, places: readonly Place[]) {
  const shown = BACK_TO_FRONT.filter((p) => places.includes(p));
  // Wide enough for the widest piece, and for its label (a rough width for bold text).
  const inner = Math.max(...shown.map((p) => Math.max(items[p].size.width, labelWidth(items, p))));
  const width = inner + 2 * KEY_PAD;
  let top = MARGIN;
  const entries = shown.map((place) => {
    const { width: w, height: h } = items[place].size;
    const entry = { place, x: KEY_PAD + (inner - w) / 2, y: top + KEY_PAD, label: top + KEY_PAD + h + KEY_LINE * 0.75 };
    top += h + KEY_LINE + KEY_SECOND + KEY_GAP;
    return entry;
  });
  return { entries, width, height: top - KEY_GAP + 2 * KEY_PAD + MARGIN, inner };
}

/** The key in a row: the pieces side by side, standing on one line, each with its label under it. */
export function layKeyRow(items: ItemSet, places: readonly Place[]): KeyLayout {
  const shown = BACK_TO_FRONT.filter((p) => places.includes(p));
  const tallest = Math.max(...shown.map((p) => items[p].size.height));
  let x = KEY_PAD;
  const entries = shown.map((place) => {
    const { width: w, height: h } = items[place].size;
    const room = Math.max(w, labelWidth(items, place));
    const entry = { place, x: x + (room - w) / 2, y: MARGIN + KEY_PAD + tallest - h, label: MARGIN + KEY_PAD + tallest + KEY_LINE * 0.75, labelX: x + room / 2 };
    x += room + KEY_GAP * 2;
    return entry;
  });
  return { entries, width: x - KEY_GAP * 2 + KEY_PAD, height: MARGIN + 2 * KEY_PAD + tallest + KEY_LINE + KEY_SECOND + MARGIN };
}

type KeyLayout = { entries: { place: Place; x: number; y: number; label: number; labelX?: number }[]; width: number; height: number };

/**
 * The key: one of each kind of piece, at the same scale as the pile, and what
 * it is worth. A bar or a box changes back and forth into the ten pieces it is
 * made of. Its top-left corner is at (0, 0).
 */
export function TableKey({ items, keyLayout: key }: { items: ItemSet; keyLayout: KeyLayout }) {
  return (
    <g className="table-key">
      <rect x={KEY_PAD / 2} y={MARGIN} width={key.width - KEY_PAD} height={key.height - 2 * MARGIN} rx={24} className="table-key-panel" />
      {key.entries.map(({ place, x, y, label, labelX }) => {
        const { componentRef: Piece } = items[place];
        const smaller = SMALLER[place];
        return (
          <g key={place} data-group={`key-${place}`} data-room={`${x} ${y} ${items[place].size.width} ${items[place].size.height}`}>
            <g transform={`translate(${x} ${y})`}>{smaller ? <Breakdown whole={items[place]} part={items[smaller]} /> : <Piece />}</g>
            <text x={labelX ?? key.width / 2} y={label} textAnchor="middle" fontSize={KEY_FONT} className="table-key-label">
              {keyLines(items, place).map((line, i) => (
                <tspan key={i} x={labelX ?? key.width / 2} dy={i ? KEY_SECOND : 0}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </g>
  );
}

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

/**
 * The legend, as the balance has it: one of each kind of piece in a row, each
 * with what it is worth under it, a bar or a box turning into the ten it is
 * made of and back. For the top of a game's board.
 */
/** Extra room in the legend's panel above its pieces, in the picture's units: about 20px on a tablet. */
const LEGEND_TOP = 31;
/** The legend is at least this many times as wide as it is tall. */
const LEGEND_SHAPE = 1.8;

export function Legend({ items, places }: { items: ItemSet; places: readonly Place[] }) {
  const laid = useMemo(() => layKeyRow(items, places), [items, places]);
  // With few kinds, the row is widened, its pieces in the middle, so the legend keeps a low shape and stays short.
  const tall = laid.height - 2 * MARGIN + LEGEND_TOP;
  const wide = Math.max(laid.width - KEY_PAD, tall * LEGEND_SHAPE);
  const shift = (wide - (laid.width - KEY_PAD)) / 2;
  const key = { ...laid, width: wide + KEY_PAD, entries: laid.entries.map((e) => ({ ...e, x: e.x + shift, labelX: (e.labelX ?? 0) + shift })) };
  return (
    <LiveSvg
      className="legend"
      // Cropped to the white panel, so its edges line up with the controls beside it.
      viewBox={`${KEY_PAD / 2} ${MARGIN - LEGEND_TOP} ${key.width - KEY_PAD} ${key.height - 2 * MARGIN + LEGEND_TOP}`}
      preserveAspectRatio="xMinYMid meet"
      role="img"
      aria-label={`Key: ${key.entries.map((e) => `one ${keyLabel(items, e.place)}`).join(", ")}.`}
    >
      {/* More room above the pieces: the panel, grown upward; the key's own panel lies over its lower part. */}
      <rect x={KEY_PAD / 2} y={MARGIN - LEGEND_TOP} width={key.width - KEY_PAD} height={key.height - 2 * MARGIN + LEGEND_TOP} rx={24} className="table-key-panel" />
      <TableKey items={items} keyLayout={key} />
    </LiveSvg>
  );
}
