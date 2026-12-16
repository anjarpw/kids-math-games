import { assemble } from "./assemble";
import { BAR_HEIGHT, CHOC_CELL as CELL, CHUNK_HEIGHT, LAYER } from "./3d/chocolate";
import { PieceImage } from "./3d/piece-image";
import { modelRect } from "./3d/registry";
import { COS, SIN, floorGrid } from "./iso";
import type { ItemSet, PiecePosition } from "./types";

/*
 * Chunks, bars and boxes of chocolate. The 3D models are in src/items/3d;
 * this lays their pictures out on the tray and in animations. Each model's
 * origin is its back corner on the ground.
 */

const CHUNK = modelRect("chocolate/ones");
const BAR = modelRect("chocolate/tens");
const BOX = modelRect("chocolate/hundreds");

// Bars and boxes are drawn smaller than full scale, so a tray of them stays compact.
const BAR_SCALE = 0.7;
const CHUNK_SIZE = { width: CHUNK.width, height: CHUNK.height };
const BAR_SIZE = { width: BAR.width * BAR_SCALE, height: BAR.height * BAR_SCALE };
const BOX_SIZE = { width: BOX.width * BAR_SCALE, height: BOX.height * BAR_SCALE };

const Chunk = () => <PieceImage id="chocolate/ones" scale={1} />;
const Bar = () => <PieceImage id="chocolate/tens" scale={BAR_SCALE} />;
const Box = () => <PieceImage id="chocolate/hundreds" scale={BAR_SCALE} />;

/*
 * Where the ten smaller pieces sit inside a bar and a box, for the animation
 * that turns ten into one. Listed in the order they arrive, which is also
 * back to front.
 */

/** Ten chunks in a bar's five-by-two grid. */
const CHUNKS_IN_BAR: PiecePosition[] = Array.from({ length: 10 }, (_, i) => ({ u: (i % 5) * CELL, v: Math.floor(i / 5) * CELL }))
  .sort((a, b) => a.u - b.u || a.v - b.v) // from the top-left end of the bar
  .map(({ u, v }) => ({
    x: (CHUNK.x + (u - v) * COS - BAR.x) * BAR_SCALE,
    y: (CHUNK.y + (u + v) * SIN - BAR.y) * BAR_SCALE,
    scale: BAR_SCALE,
  }));

/** Ten bars in a box's stack, bottom first. Both are drawn at the same scale. */
const BARS_IN_BOX: PiecePosition[] = Array.from({ length: 10 }, (_, i) => ({
  x: (BAR.x - BOX.x) * BAR_SCALE,
  y: (BAR.y - i * LAYER - BOX.y) * BAR_SCALE,
  scale: 1,
  lift: i * LAYER * BAR_SCALE,
}));

// Chunks close together, nearly touching; bars piled three high.
const CHUNKS = floorGrid(5, { size: CHUNK_SIZE, offset: CHUNK, foot: { u: CELL, v: CELL }, height: CHUNK_HEIGHT }, 1);
const BAR_FOOT = { u: 5 * CELL * BAR_SCALE, v: 2 * CELL * BAR_SCALE };
const BARS = floorGrid(3, { size: BAR_SIZE, offset: { x: BAR.x * BAR_SCALE, y: BAR.y * BAR_SCALE }, foot: BAR_FOOT, height: BAR_HEIGHT * BAR_SCALE }, 8, { count: 3, lift: BAR_HEIGHT * BAR_SCALE });
// Wider gaps for boxes, so tall stacks stand clear of each other.
const BOXES = floorGrid(3, { size: BOX_SIZE, offset: { x: BOX.x * BAR_SCALE, y: BOX.y * BAR_SCALE }, foot: BAR_FOOT, height: (9 * LAYER + BAR_HEIGHT) * BAR_SCALE }, 36);

export const chocolate: ItemSet = {
  id: "chocolate",
  subject: "chocolate",
  footnote: "*Do not lick the screen. It is not that kind of chocolate.",
  ones: {
    componentRef: Chunk,
    model: { id: "chocolate/ones", scale: 1 },
    name: "chunk",
    plural: "chunks",
    description: "A chunk is the smallest piece.",
    positionFn: CHUNKS.position,
    size: CHUNK_SIZE,
    area: CHUNKS.area,
    extent: CHUNKS.extent,
  },
  tens: {
    componentRef: Bar,
    model: { id: "chocolate/tens", scale: BAR_SCALE },
    name: "bar",
    plural: "bars",
    description: "A bar snaps into 10 chunks.",
    positionFn: BARS.position,
    size: BAR_SIZE,
    area: BARS.area,
    extent: BARS.extent,
    zoom: true,
    piecePositions: CHUNKS_IN_BAR,
    animateToPieces: assemble(CHUNKS_IN_BAR),
  },
  hundreds: {
    componentRef: Box,
    model: { id: "chocolate/hundreds", scale: BAR_SCALE },
    name: "box",
    plural: "boxes",
    description: "A box is 10 bars, stacked up.",
    positionFn: BOXES.position,
    size: BOX_SIZE,
    area: BOXES.area,
    extent: BOXES.extent,
    zoom: true,
    piecePositions: BARS_IN_BOX,
    animateToPieces: assemble(BARS_IN_BOX),
  },
};
