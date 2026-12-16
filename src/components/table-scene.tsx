import { useMemo, type CSSProperties } from "react";
import { LiveSvg } from "@/items/3d/piece-image";
import { Breakdown, SMALLER } from "./breakdown";
import type { ItemSet } from "@/items";
import { VALUE } from "@/game/stocking";
import type { Place } from "@/items/types";

/** Back to front: the tall boxes stand at the back, the small chunks lie at the front. */
const BACK_TO_FRONT: readonly Place[] = ["hundreds", "tens", "ones"];

/* The legend's labels: two lines under each piece, its name and then what it is worth. */
const KEY_FONT = 26;
const KEY_SECOND = KEY_FONT * 1.15; // from the first line's baseline to the second's

export const keyLabel = (items: ItemSet, place: Place) => `${items[place].name} = ${VALUE[place]}`;
/** The label's two lines: "box", then "100". */
const keyLines = (items: ItemSet, place: Place) => [items[place].name, String(VALUE[place])];
/** How wide the label is, roughly, for bold text: its longer line. */
const labelWidth = (items: ItemSet, place: Place) => Math.max(...keyLines(items, place).map((l) => l.length)) * KEY_FONT * 0.58;

/*
 * The legend: a white panel holding a grid, which is not drawn. A column for
 * each kind of piece, as wide as its piece or its label, whichever is wider;
 * each cell has the piece, drawn live on its own 3D canvas, standing on the
 * bottom line of a row as tall as the tallest piece, and its label under it.
 * Every size is in the pieces' drawing units, and a unit is a fixed share of
 * the legend's width, so the pieces keep their sizes next to each other and
 * everything grows and shrinks together.
 */
const GRID = {
  /** Room inside the panel round the grid; more above the pieces, about 20px on a tablet. */
  pad: { top: 51, side: 10, bottom: 24 },
  columnGap: 36,
  /** Between a piece and its label. */
  rowGap: 4,
  /** The panel's round corners. */
  corner: 24,
};
/** The label's lines, from one baseline to the next, for the size of the cell's text. */
const LINE = KEY_SECOND / KEY_FONT;
/** The panel is at least this many times as wide as it is tall: with few kinds its columns spread out across the wider panel, so the legend stays short. */
const LEGEND_SHAPE = 1.8;

/** The legend's grid for `places`, biggest piece first: each column and its width, the piece row's height, and the panel's width. */
function layLegend(items: ItemSet, places: readonly Place[]) {
  const shown = BACK_TO_FRONT.filter((p) => places.includes(p));
  const columns = shown.map((place) => ({ place, width: Math.max(items[place].size.width, labelWidth(items, place)) }));
  const pieceRow = Math.max(...shown.map((p) => items[p].size.height));
  const gridWidth = columns.reduce((sum, c) => sum + c.width, 0) + GRID.columnGap * (columns.length - 1);
  const height = GRID.pad.top + pieceRow + GRID.rowGap + 2 * KEY_FONT * LINE + GRID.pad.bottom;
  const width = Math.max(gridWidth + 2 * GRID.pad.side, height * LEGEND_SHAPE);
  return { columns, pieceRow, width };
}

/**
 * The legend, as the balance has it: one of each kind of piece in a row, each
 * with what it is worth under it, a bar or a box turning into the ten it is
 * made of and back. For the top of a game's board.
 */
export function Legend({ items, places }: { items: ItemSet; places: readonly Place[] }) {
  const { columns, pieceRow, width } = useMemo(() => layLegend(items, places), [items, places]);
  /** n drawing units, on screen: the legend is `width` units across. */
  const u = (n: number) => `calc(var(--u) * ${n})`;
  return (
    <div
      className="legend"
      // Its cameras are fixed: they do not swing with the mouse, on any page.
      data-still=""
      role="img"
      aria-label={`Key: ${columns.map((c) => `one ${keyLabel(items, c.place)}`).join(", ")}.`}
    >
      <div
        className="legend-panel"
        style={
          {
            "--u": `calc(100cqi / ${width})`,
            // Each column exactly as wide as its piece or label, so every piece is drawn to the same scale; the columns spread across the panel, any room left over shared out between and round them.
            gridTemplateColumns: columns.map((c) => u(c.width)).join(" "),
            columnGap: u(GRID.columnGap),
            padding: `${u(GRID.pad.top)} ${u(GRID.pad.side)} ${u(GRID.pad.bottom)}`,
            borderRadius: u(GRID.corner),
          } as CSSProperties
        }
      >
        {columns.map(({ place, width: w }) => {
          const { componentRef: Piece, size } = items[place];
          const smaller = SMALLER[place];
          // The piece in the middle of its cell, standing on the bottom line.
          const x = (w - size.width) / 2;
          const y = pieceRow - size.height;
          return (
            <div key={place} className="legend-cell">
              <LiveSvg viewBox={`0 0 ${w} ${pieceRow}`} style={{ aspectRatio: `${w} / ${pieceRow}` }} aria-hidden="true">
                <g data-group={`key-${place}`} data-room={`${x} ${y} ${size.width} ${size.height}`}>
                  <g transform={`translate(${x} ${y})`}>{smaller ? <Breakdown whole={items[place]} part={items[smaller]} /> : <Piece />}</g>
                </g>
              </LiveSvg>
              <div className="legend-label" style={{ fontSize: u(KEY_FONT), lineHeight: LINE, marginTop: u(GRID.rowGap) }}>
                {keyLines(items, place).map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
