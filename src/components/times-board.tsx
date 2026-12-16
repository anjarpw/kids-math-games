"use client";

import { borders, clusters } from "@/game/times";
import { COS, SIN } from "@/items/3d/core";
import { LiveSvg, PieceImage } from "@/items/3d/piece-image";
import { modelRect } from "@/items/3d/registry";
import type { CellStyle } from "@/items/3d/times";
import { PITCH } from "@/items/3d/tour";
import { framedView, useGlidingView, type Camera, type ClearArea } from "./camera";

const EMPTY = "times/cell/empty";
/** How far out from the grid's edge the dimension lines lie, in cells. */
const OUT = 0.5;
/** Round the grid, for things: a ring of their surroundings this many cells wide. */
const RING = 1;

/** A number from 0 to 99 for each cell of the board, mixed up: which car or house it has, and its garden. */
const seedOf = (row: number, col: number) => {
  const r = row + 2;
  const c = col + 2;
  return (((r * 7 + c * 3) % 5) + 5 * ((r * 3 + c * 7 + r * c) % 20)) % 100;
};

/** Where a cell's middle is drawn: row 0 at the back, column 0 at the left; between cells too. */
const spot = (row: number, col: number) => ({ x: col * PITCH * Math.SQRT2 * COS, y: row * PITCH * Math.SQRT2 * SIN });

/**
 * The times grid, drawn live in 3D: a flat grid of `size` by `size` empty
 * cells, with an area of `rows` by `cols` from the back left corner raised
 * and coloured, each of its cells showing its count from the corner, row by
 * row, or carried by a thing (`look`): a car, a house, a nutcracker. The
 * area's cells are framed in clusters of ten or five, to count by. Unless
 * `measured` is false, dimension lines by the area's back and
 * left edges show its width and its length. Its camera stays put. With a
 * `label`, it is a picture the page describes; without, only decoration.
 */
export function TimesBoard({
  className,
  label,
  rows,
  cols,
  size = 10,
  measured = true,
  look = "number",
  numbered = false,
  area,
  camera = { zoom: 1, x: 0, y: 0 },
}: {
  className?: string;
  label?: string;
  rows: number;
  cols: number;
  size?: number;
  measured?: boolean;
  look?: CellStyle;
  /** Whether the boxes show their counts; without, they are to be counted. */
  numbered?: boolean;
  /** With the board's clear area, the filled boxes (and one more row and column, and the numbers along the top and left) are framed in the middle of it, as near as it can, nudged by `camera`. */
  area?: ClearArea | null;
  camera?: Camera;
}) {
  const items: { key: string; id: string; at: { x: number; y: number }; data?: string }[] = [];
  // Things have their surroundings round the grid too; plain blocks just the grid.
  const ring = look === "number" ? 0 : RING;
  for (let row = -ring; row < size + ring; row++)
    for (let col = -ring; col < size + ring; col++) {
      const onGrid = row >= 0 && col >= 0 && row < size && col < size;
      const inside = row < rows && col < cols && onGrid;
      const id = inside
        ? `times/cell/${row}/${numbered ? row * cols + col + 1 : 0}${look === "number" ? "" : `/${look}/${seedOf(row, col)}`}`
        : look === "number"
          ? EMPTY
          : `times/cell/empty/${look}/${seedOf(row, col)}`;
      // Only the grid's own cells take a tap.
      items.push({ key: `${row}-${col}`, id, at: spot(row, col), data: onGrid ? `${row} ${col}` : undefined });
    }
  const blocks = clusters({ x: 0, y: 0, w: cols, h: rows });
  if (look === "number")
    // Blocks: a raised frame round each cluster.
    for (const b of blocks) items.push({ key: `frame-${b.x}-${b.y}-${b.w}-${b.h}`, id: `times/frame/${b.w}/${b.h}/${look}`, at: spot(b.y + (b.h - 1) / 2, b.x + (b.w - 1) / 2) });
  // Otherwise the borders between clusters, flat on the ground: roads, parking lines, a carpet's border.
  else for (const c of borders(blocks)) items.push({ key: `sep-${c.row}-${c.col}`, id: `times/sep/${look}/${c.mask}`, at: spot(c.row - 0.5, c.col - 0.5) });
  if (measured) {
    // The width along the back edge, the length down the left one.
    // Out past the ring, if any.
    items.push({ key: "across", id: `times/measure/across/${cols}`, at: spot(-0.5 - ring - OUT, (cols - 1) / 2) });
    items.push({ key: "down", id: `times/measure/down/${rows}`, at: spot((rows - 1) / 2, -0.5 - ring - OUT) });
  }
  // Each is placed by its own picture's corner, and the view takes them all in.
  const placed = items.map((item) => ({ ...item, rect: modelRect(item.id) }));
  const left = Math.min(...placed.map((p) => p.at.x + p.rect.x));
  const top = Math.min(...placed.map((p) => p.at.y + p.rect.y));
  const right = Math.max(...placed.map((p) => p.at.x + p.rect.x + p.rect.width));
  const bottom = Math.max(...placed.map((p) => p.at.y + p.rect.y + p.rect.height));
  const whole = { x: left, y: top, width: right - left, height: bottom - top };
  // The camera's focus: the boxes filled so far and one more row and column, to stretch into; from the board's top-left corner, so the numbers along the top and the left stay in sight.
  const near = placed.filter(({ key }) => {
    const cell = /^(-?\d+)-(-?\d+)$/.exec(key);
    return !!cell && Number(cell[1]) <= rows && Number(cell[2]) <= cols;
  });
  const focusRight = Math.max(...near.map((p) => p.at.x + p.rect.x + p.rect.width));
  const focusBottom = Math.max(...near.map((p) => p.at.y + p.rect.y + p.rect.height));
  const focus = { x: left, y: top, width: focusRight - left, height: focusBottom - top };
  const viewBox = useGlidingView(area ? framedView(focus, area, camera, whole) : [whole.x, whole.y, whole.width, whole.height]);
  return (
    <LiveSvg
      viewBox={viewBox}
      className={className}
      preserveAspectRatio="xMidYMid meet"
      data-still
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true, focusable: false })}
    >
      {placed.map(({ key, id, at, rect, data }) => (
        <g key={key} data-cell={data} transform={`translate(${at.x + rect.x} ${at.y + rect.y})`}>
          <PieceImage id={id} scale={1} />
        </g>
      ))}
    </LiveSvg>
  );
}

/** One filled cell on its own, drawn live: for choosing how the area looks. */
export function CellIcon({ look, className }: { look: CellStyle; className?: string }) {
  const id = `times/cell/0/0${look === "number" ? "" : `/${look}/0`}`;
  const r = modelRect(id);
  return (
    <LiveSvg viewBox={`${r.x} ${r.y} ${r.width} ${r.height}`} className={className} style={{ aspectRatio: `${r.width} / ${r.height}` }} aria-hidden="true" focusable="false">
      <g transform={`translate(${r.x} ${r.y})`}>
        <PieceImage id={id} scale={1} />
      </g>
    </LiveSvg>
  );
}
