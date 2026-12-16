export const TIMES_TITLE = "The Times Grid";

/** The biggest the grid goes: ten rows of ten. */
export const SIDE = 10;

/** A times sum, m × n, each 1 to 10: an area of m rows of n. */
export type Product = { m: number; n: number };

const upTo = (max: number) => 1 + Math.floor(Math.random() * max);

export function randomProduct(previous?: Product): Product {
  for (;;) {
    const p = { m: upTo(SIDE), n: upTo(SIDE) };
    if (!previous || p.m !== previous.m || p.n !== previous.n) return p;
  }
}

/** Whether an area of rows by columns is m × n, either way round: 4 rows of 5 or 5 rows of 4. */
export const fits = (p: Product, rows: number, cols: number) => (rows === p.m && cols === p.n) || (rows === p.n && cols === p.m);

export type Direction = "up" | "down" | "left" | "right";

/** The area after an arrow: down and up add or take away a row, right and left a column; never less than 1, nor more than 10. */
export function stretch(rows: number, cols: number, direction: Direction): { rows: number; cols: number } | null {
  const r = rows + (direction === "down" ? 1 : direction === "up" ? -1 : 0);
  const c = cols + (direction === "right" ? 1 : direction === "left" ? -1 : 0);
  return r >= 1 && r <= SIDE && c >= 1 && c <= SIDE ? { rows: r, cols: c } : null;
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A block of cells: from column x and row y, w columns wide and h rows long. */
export type Block = { x: number; y: number; w: number; h: number };

/**
 * The area's cells in clusters of ten (or five), to count them by.
 *
 * - A side of 10: lines of 10 along it, each a cluster.
 * - Both sides 5 or more (and neither 10):
 *   - both even, or both odd: lines of 5 along the shorter side (across, if
 *     they are the same), paired into clusters of 2 by 5 along the longer;
 *     a line left over is a cluster of 1 by 5. The strip beside them is
 *     clustered in its turn, so every line of 5 in it counts too. So 6 by 8 is
 *     four clusters of 5 by 2 and a 1 by 5; 7 by 9 is four of 5 by 2, a 5 by
 *     1, and a 2 by 5.
 *   - one even and one odd: the odd side splits into 5 and the rest, 5 by E
 *     and (O − 5) by E, each clustered the same way. So 7 by 6 is three
 *     clusters of 5 by 2, and a 2 by 5.
 * - Otherwise a side of 5 is lines of 5 along it, paired the same way; a
 *   longer side of 6 to 9 splits into 5 and the rest; and a block shorter than
 *   5 both ways is left as it is.
 */
export function clusters(area: Block): Block[] {
  const { x, y, w, h } = area;
  /** Lines of `len` running across (or down), `count` of them side by side, grouped `per` to a cluster. */
  const lines = (across: boolean, len: number, count: number, per: number): Block[] =>
    Array.from({ length: Math.ceil(count / per) }, (_, i) => {
      const wid = Math.min(per, count - i * per);
      return across ? { x, y: y + i * per, w: len, h: wid } : { x: x + i * per, y, w: wid, h: len };
    });
  if (w === 10 || h === 10) return w === 10 ? lines(true, 10, h, 1) : lines(false, 10, w, 1);
  // A side of 5 (alone, or with any other): lines of 5 along it, in pairs.
  if (w === 5 || h === 5) return w === 5 ? lines(true, 5, h, 2) : lines(false, 5, w, 2);
  if (w >= 5 && h >= 5) {
    // Alike: lines of 5 along the shorter side, in pairs along the longer; the strip left beside them clustered in its turn, so a line of 5 there is a 5 at least.
    if (w % 2 === h % 2)
      return w <= h
        ? [...lines(true, 5, h, 2), ...clusters({ x: x + 5, y, w: w - 5, h })]
        : [...lines(false, 5, w, 2), ...clusters({ x, y: y + 5, w, h: h - 5 })];
    // One odd: split it into 5 and the rest.
    return w % 2 === 1
      ? [...clusters({ x, y, w: 5, h }), ...clusters({ x: x + 5, y, w: w - 5, h })]
      : [...clusters({ x, y, w, h: 5 }), ...clusters({ x, y: y + 5, w, h: h - 5 })];
  }
  if (Math.max(w, h) > 5) {
    // Split the long side into 5 and the rest.
    return w >= h
      ? [...clusters({ x, y, w: 5, h }), ...clusters({ x: x + 5, y, w: w - 5, h })]
      : [...clusters({ x, y, w, h: 5 }), ...clusters({ x, y: y + 5, w, h: h - 5 })];
  }
  return [];
}

/** Which ways border lines leave a corner of the grid: bits for north (back), east (right), south (front) and west (left). */
export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;

/**
 * The borders round the clusters, as what meets at each corner of the grid:
 * a straight line, an L, a T, a cross, or an end. Clusters side by side share
 * the border between them. Corners are (row, col) from 0 to the area's rows
 * and columns, the corner at the back left of cell (row, col); each comes
 * with its mask of NORTH, EAST, SOUTH and WEST.
 */
export function borders(blocks: Block[]): { row: number; col: number; mask: number }[] {
  // Edges along a row line (between rows i - 1 and i, at column j), and down a column line.
  const across = new Set<string>();
  const down = new Set<string>();
  for (const b of blocks) {
    for (let j = b.x; j < b.x + b.w; j++) {
      across.add(`${b.y} ${j}`);
      across.add(`${b.y + b.h} ${j}`);
    }
    for (let i = b.y; i < b.y + b.h; i++) {
      down.add(`${i} ${b.x}`);
      down.add(`${i} ${b.x + b.w}`);
    }
  }
  const corners = new Map<string, { row: number; col: number; mask: number }>();
  const mark = (row: number, col: number, bit: number) => {
    const key = `${row} ${col}`;
    const c = corners.get(key) ?? { row, col, mask: 0 };
    c.mask |= bit;
    corners.set(key, c);
  };
  for (const e of across) {
    const [i, j] = e.split(" ").map(Number);
    mark(i, j, EAST);
    mark(i, j + 1, WEST);
  }
  for (const e of down) {
    const [i, j] = e.split(" ").map(Number);
    mark(i, j, SOUTH);
    mark(i + 1, j, NORTH);
  }
  return [...corners.values()];
}
