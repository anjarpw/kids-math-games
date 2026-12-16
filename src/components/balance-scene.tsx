import { useMemo, type CSSProperties } from "react";
import { LiveSvg, PieceImage } from "@/items/3d/piece-image";
import { COS, SIN } from "@/items/3d/core";
import { modelBox, modelRect } from "@/items/3d/registry";
import type { ItemSet } from "@/items";
import type { Place } from "@/items/types";
import type { Puzzle } from "@/game/balance";
import { split } from "@/game/stocking";
import { HoverParts, partOf } from "./breakdown";

/*
 * Model units: the scale is laid out in 3D, X across it, Z towards the
 * viewer, Y up, and each part is shown where the camera sees it.
 */

/** Degrees the scale and its pieces are turned from the ground's own axes; at 45 they would face the screen square on. */
const FRAME = 35;
const F = (FRAME * Math.PI) / 180;
/** The scale's parts are built square to the screen, so they turn the rest of the way. */
const PART_TURN = FRAME - 45;

const PAD = 22; // inside a tray, round its pieces
const ROW_GAP = 26; // between the hundreds and the row in front of them
const BLOCK_GAP = 30; // between the tens and the ones
const GAUGE_GAP = 210; // between the trays, where the gauge stands
const SIDE = 36; // the body past the trays, at the sides
const BACK = 30; // and behind them
const FRONT = 64; // and in front of them, where the displays are
const BODY = 80; // how tall the body is
const STEM = 40; // how much of a tray's stem shows over the body
const TRAY_Y = BODY + STEM + 6; // the top of a tray's floor
const DIP = 16; // how far a tray goes down at most
const NEEDLE_MAX = 55; // degrees the needle leans at most
const GAUGE = { width: 186, depth: 60, height: 270, dialY: 182, radius: 74 };
const SCREEN_H = 56;
const DIGIT = 40;
const PITCH = 30;
/** The key is drawn bigger than the pieces in the trays, so its labels can be read. */

/**
 * How the pieces of a place stand in a grid: so many front to back in a
 * column, so far apart. Deep columns make the scale reach down the screen,
 * rather than across it, and two of them hold the 19 a tray can have once a
 * bigger piece is broken into ten.
 */
const ACROSS: Record<Place, number> = { hundreds: 5, tens: 10, ones: 10 };
const SPACE: Record<Place, number> = { hundreds: 14, tens: 10, ones: 8 };

/** Where a point of the scale shows on screen, in drawing units. */
function onScreen(X: number, Z: number, Y: number) {
  const u = X * Math.cos(F) + Z * Math.sin(F);
  const v = -X * Math.sin(F) + Z * Math.cos(F);
  return { x: (u - v) * COS, y: (u + v) * SIN - Y };
}

/** How much ground a piece of a place covers, turned with the scale, and where that is from its origin. */
function footing(items: ItemSet, place: Place) {
  const { id, scale } = items[place].model;
  const b = modelBox(id);
  return {
    x0: b.min.x * scale,
    z0: b.min.z * scale,
    w: (b.max.x - b.min.x) * scale,
    d: (b.max.z - b.min.z) * scale,
    h: b.max.y * scale,
  };
}
type Foot = ReturnType<typeof footing>;

/** The grid `n` pieces of a place make: columns of `ACROSS` pieces, front to back, side by side. */
function grid(foot: Foot, place: Place, n: number) {
  const a = ACROSS[place];
  const g = SPACE[place];
  const cols = Math.ceil(n / a);
  const rows = Math.min(n, a);
  return {
    w: n ? cols * foot.w + (cols - 1) * g : 0,
    d: n ? rows * foot.d + (rows - 1) * g : 0,
    at: (i: number) => ({
      x: Math.floor(i / a) * (foot.w + g),
      z: (i % a) * (foot.d + g),
    }),
  };
}

type Spot = { key: string; place: Place; X: number; Z: number };

/**
 * The room one number needs at most (`room` of each place), and where the
 * pieces of `value` go in it: the hundreds at the back, the tens and ones
 * side by side in front of them, each row in the middle. Corners are from
 * the room's back-left.
 */
function zone(feet: Record<Place, Foot>, places: readonly Place[], room: Record<Place, number>) {
  const back = places.filter((p) => p === "hundreds");
  const front = places.filter((p) => p !== "hundreds");
  const full = (p: Place) => grid(feet[p], p, room[p]);
  const rowW = (row: Place[], size: (p: Place) => { w: number }) => {
    const shown = row.filter((p) => size(p).w > 0);
    return (
      shown.reduce((s, p) => s + size(p).w, 0) +
      BLOCK_GAP * Math.max(0, shown.length - 1)
    );
  };
  const backD = Math.max(0, ...back.map((p) => full(p).d));
  const frontD = Math.max(0, ...front.map((p) => full(p).d));
  const width = Math.max(rowW(back, full), rowW(front, full));
  const frontZ = back.length ? backD + ROW_GAP : 0;
  const depth = frontZ + frontD;

  /** Where the pieces go: for a number, or for so many of each place, which may be more than nine. */
  function lay(value: number | Record<Place, number>, name: string): Spot[] {
    const digits = typeof value === "number" ? split(value) : value;
    const spots: Spot[] = [];
    for (const [row, z, d] of [
      [back, 0, backD],
      [front, frontZ, frontD],
    ] as const) {
      const blocks = row.map((p) => ({ p, g: grid(feet[p], p, digits[p]) }));
      let x = (width - rowW(row, (p) => blocks.find((b) => b.p === p)!.g)) / 2;
      for (const { p, g } of blocks) {
        if (!g.w) continue;
        for (let i = 0; i < digits[p]; i++) {
          const at = g.at(i);
          spots.push({
            key: `${name}-${p}-${i}`,
            place: p,
            X: x + at.x,
            Z: z + (d - g.d) / 2 + at.z,
          });
        }
        x += g.w + BLOCK_GAP;
      }
    }
    return spots;
  }
  return { width, depth, lay };
}

/** How heavy one side is against the other: from -1 (the right is much heavier) to 1, and 0 when they match. */
function lean(left: number, right: number) {
  if (left === right) return 0;
  const share = Math.min(1, Math.abs(left - right) / Math.max(left, right));
  return Math.sign(left - right) * (0.4 + 0.6 * share);
}

/**
 * A part of the scale, its origin at (X, Z, Y). Inside a riding tray it
 * takes the tray's height (--lift) from there, so it says none of its own.
 */
function Part({
  id,
  X,
  Z,
  Y,
  own = true,
  style,
}: {
  id: string;
  X: number;
  Z: number;
  Y: number;
  own?: boolean;
  style?: CSSProperties;
}) {
  const r = modelRect(id);
  const at = onScreen(X, Z, Y);
  return (
    <g
      style={
        {
          transform: `translate(${at.x + r.x}px, ${at.y + r.y}px)`,
          "--turn": PART_TURN,
          ...(own ? { "--lift": Y } : {}),
          ...style,
        } as CSSProperties
      }
    >
      <PieceImage id={id} scale={1} />
    </g>
  );
}

/** The pieces in a tray, turned to line up with it. Their parts, on hover, turn with them. */
function Pieces({
  items,
  spots,
  x,
  z,
  className,
}: {
  items: ItemSet;
  spots: Spot[];
  x: number;
  z: number;
  className?: string;
}) {
  return (
    <>
      {spots.map(({ key, place, X, Z }) => {
        const { id, scale } = items[place].model;
        const r = modelRect(id);
        const b = modelBox(id);
        // The piece's corner is at (X, Z): its origin is that far from its corner.
        const at = onScreen(
          x + X - b.min.x * scale,
          z + Z - b.min.z * scale,
          TRAY_Y,
        );
        const rx = r.x * scale;
        const ry = r.y * scale;
        return (
          <g
            key={key}
            className={`balance-piece ${className ?? ""}`}
            data-pivot={`${-rx} ${-ry}`}
            style={
              {
                transform: `translate(${at.x + rx}px, ${at.y + ry}px)`,
                "--turn": FRAME,
              } as CSSProperties
            }
          >
            <HoverParts item={items[place]} part={partOf(items, place)} />
          </g>
        );
      })}
    </>
  );
}

/** A display on the front of the body: a number in glowing digits, right-aligned; an "add" one in yellow, with a plus. */
function Display({
  X,
  Z,
  value,
  kind,
}: {
  X: number;
  Z: number;
  value: number;
  kind: "plain" | "add";
}) {
  const cells = kind === "add" ? 4 : 3;
  const width = cells * PITCH + 26;
  const y = (BODY - SCREEN_H) / 2;
  const text = String(value).padStart(3, "_");
  const chars = kind === "add" ? ["+", ...text] : [...text];
  return (
    <>
      <Part id={`balance/screen/${width}/${SCREEN_H}`} X={X} Z={Z} Y={y} />
      {chars.map((ch, i) => (
        <Part
          key={i}
          id={`balance/digit/${DIGIT}/${kind}/${ch}`}
          X={X + (i - (cells - 1) / 2) * PITCH}
          Z={Z + 5}
          Y={y + SCREEN_H / 2}
        />
      ))}
    </>
  );
}

/**
 * A modern scale in 3D. The left tray holds the bigger number. The right
 * tray is wider: one part holds the smaller number, which stays, and the
 * other, on a yellow mat, holds what the player adds. The heavier side goes
 * down a little, and the needle on the dial in the middle leans to it,
 * standing straight up, on the green, when the sides weigh the same. A
 * display under each part shows how many it holds. The key on the left says
 * what each piece is worth.
 *
 * The scale and its pieces are turned a little from the screen, all the same
 * way, so the pieces stand square in the trays.
 */
export function BalanceScene({
  items,
  puzzle,
  adding,
  counts,
  places,
  room: most,
}: {
  items: ItemSet;
  puzzle: Puzzle;
  adding: number;
  /** What the player added, so many of each place: a broken-up piece can leave more than nine. */
  counts: Record<Place, number>;
  places: readonly Place[];
  /** The most of each place a tray has room for. */
  room: Record<Place, number>;
}) {
  const room = useMemo(() => {
    const feet = {
      hundreds: footing(items, "hundreds"),
      tens: footing(items, "tens"),
      ones: footing(items, "ones"),
    };
    return { feet, ...zone(feet, places, most) };
  }, [items, places, most]);

  const depth = room.depth + 2 * PAD;
  const leftW = room.width + 2 * PAD;
  const rightX = leftW + GAUGE_GAP;
  const rightW = 2 * room.width + 3 * PAD;
  const divide = PAD + room.width + PAD / 2; // where the right tray's mat starts
  const total = rightX + rightW;
  const gaugeX = leftW + GAUGE_GAP / 2;
  const gaugeZ = depth / 2;
  const tallest = Math.max(...places.map((p) => room.feet[p].h));

  // On screen: everything the scale can reach, and the key to its left.
  const corners = [];
  for (const [x0, x1, z0, z1, y0, y1] of [
    [-SIDE, total + SIDE, -BACK, depth + FRONT, 0, BODY],
    [0, total, 0, depth, TRAY_Y - DIP, TRAY_Y + DIP + tallest],
    [
      gaugeX - GAUGE.width / 2,
      gaugeX + GAUGE.width / 2,
      gaugeZ - GAUGE.depth / 2,
      gaugeZ + GAUGE.depth / 2,
      BODY,
      BODY + GAUGE.height,
    ],
  ]) {
    for (const X of [x0, x1])
      for (const Z of [z0, z1])
        for (const Y of [y0, y1]) corners.push(onScreen(X, Z, Y));
  }
  const MARGIN = 40;
  const sx0 = Math.min(...corners.map((c) => c.x)) - MARGIN;
  const sx1 = Math.max(...corners.map((c) => c.x)) + MARGIN;
  const sy0 = Math.min(...corners.map((c) => c.y)) - MARGIN;
  const sy1 = Math.max(...corners.map((c) => c.y)) + MARGIN;
  const top = sy0;
  const bottom = sy1;

  const weight = lean(puzzle.left, puzzle.right + adding);
  // The heavier side goes down; on screen, lower by dy is lower by dy in 3D.
  const drop = weight * DIP;
  const riding = (dy: number) =>
    ({
      transform: `translateY(${dy}px)`,
      "--lift": TRAY_Y - dy,
    }) as CSSProperties;
  const reading = weight > 0 ? "left" : weight < 0 ? "right" : null;

  return (
    <LiveSvg
      className="balance-scene"
      viewBox={`${sx0} ${top} ${sx1 - sx0} ${bottom - top}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`A scale. The left tray holds ${puzzle.left}. The right tray holds ${puzzle.right}, and ${adding} you added. ${reading ? `The needle leans to the ${reading}: that side is heavier.` : "The needle points straight up: they weigh the same."}`}
    >
      {/* The scale keeps to its own room, clear of the key. */}
      <g
        data-group="scale"
        data-room={`${sx0} ${sy0} ${sx1 - sx0} ${sy1 - sy0}`}
      >
        <Part
          id={`balance/body/${-SIDE}/${Math.round(total + SIDE)}/${-BACK}/${Math.round(depth + FRONT)}/${BODY}`}
          X={0}
          Z={0}
          Y={0}
        />
        <Part
          id={`balance/gauge/${GAUGE.width}/${GAUGE.depth}/${GAUGE.height}/${GAUGE.dialY}/${GAUGE.radius}`}
          X={gaugeX}
          Z={gaugeZ}
          Y={BODY}
        />
        <Part
          id={`balance/needle/${Math.round(GAUGE.radius * 0.8)}`}
          X={gaugeX}
          Z={gaugeZ + GAUGE.depth / 2 + 2}
          Y={BODY + GAUGE.dialY}
          style={
            {
              "--spin": weight * NEEDLE_MAX,
              transition: "--spin 0.9s cubic-bezier(0.3, 1.3, 0.5, 1)",
            } as CSSProperties
          }
        />
        <Display
          X={PAD + room.width / 2}
          Z={depth + FRONT}
          value={puzzle.left}
          kind="plain"
        />
        <Display
          X={rightX + PAD + room.width / 2}
          Z={depth + FRONT}
          value={puzzle.right}
          kind="plain"
        />
        <Display
          X={rightX + divide + PAD / 2 + room.width / 2}
          Z={depth + FRONT}
          value={adding}
          kind="add"
        />

        <g className="balance-box" style={riding(drop)}>
          <Part
            id={`balance/tray/${Math.round(leftW)}/${Math.round(depth)}/0/${STEM + 20}`}
            X={0}
            Z={0}
            Y={TRAY_Y}
            own={false}
          />
          <Pieces
            items={items}
            spots={room.lay(puzzle.left, "left")}
            x={PAD}
            z={PAD}
          />
        </g>
        <g className="balance-box" style={riding(-drop)}>
          <Part
            id={`balance/tray/${Math.round(rightW)}/${Math.round(depth)}/${Math.round(divide)}/${STEM + 20}`}
            X={rightX}
            Z={0}
            Y={TRAY_Y}
            own={false}
          />
          <Pieces
            items={items}
            spots={room.lay(puzzle.right, "fixed")}
            x={rightX + PAD}
            z={PAD}
          />
          <Pieces
            items={items}
            spots={room.lay(counts, "added")}
            x={rightX + divide + PAD / 2}
            z={PAD}
            className="balance-piece-added"
          />
        </g>
      </g>
    </LiveSvg>
  );
}
